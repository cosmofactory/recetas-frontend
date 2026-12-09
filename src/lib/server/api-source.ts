import createClient from 'openapi-fetch';
import type { paths } from '#lib/api/schema.d.ts';
import { NotFoundError, UnavailableError } from './api-errors.ts';
import { createListCache, type ListFetchResult } from './catalog-cache.ts';
import type { CatalogSource, Dish, Lang, Recipe, Region } from './catalog-source.ts';
import { FIRST_SERVER_ERROR, NOT_FOUND, NOT_MODIFIED, OK } from '#lib/http-status.ts';
import { resilientFetch } from './resilient-fetch.ts';
import { tracingMiddleware } from './api-tracing.ts';
import { withValidTileColor } from './region-colour.ts';
import {
	validCreditedPhotos,
	withValidCredit,
	withValidDishCredits,
	withValidRegionCredits
} from './photo-credit.ts';

// The CatalogSource backed by the Go API (api/openapi.yaml), reached over the
// internal network (stack.md X4). The /v1/regions and /v1/dishes lists go
// through the per-locale list cache; detail calls always hit the API. Each
// call is one CLIENT span (api-tracing.ts), retry included: the middleware
// wraps resilientFetch.

export const DEFAULT_LIST_TTL_MS = 60_000;

export type ApiSourceOptions = {
	baseUrl: string;
	fetch: typeof globalThis.fetch;
	timeoutMs: number;
	listTtlMs?: number;
	now?: () => number;
};

type Client = ReturnType<typeof createClient<paths>>;
type ApiResult<T> = { data?: T; response: Response };

export function createApiSource(options: ApiSourceOptions): CatalogSource {
	const client = createClient<paths>({
		baseUrl: options.baseUrl,
		fetch: resilientFetch(options.fetch, options.timeoutMs)
	});
	client.use(tracingMiddleware());
	const cache = { ttlMs: options.listTtlMs ?? DEFAULT_LIST_TTL_MS, now: options.now ?? Date.now };
	const regions = createListCache({ fetchList: listRegions(client), ...cache });
	const dishes = createListCache({ fetchList: listDishes(client), ...cache });
	return {
		listRegions: (lang) => regions.get(lang),
		listDishes: (lang) => dishes.get(lang),
		listPhotoCredits: listPhotoCredits(client),
		...detailCalls(client)
	};
}

// The detail calls skip the list cache: each is one API request.
function detailCalls(
	client: Client
): Omit<CatalogSource, 'listRegions' | 'listDishes' | 'listPhotoCredits'> {
	return {
		getRegion: async (lang, regionKey) =>
			withValidRegionCredits(
				withValidTileColor(
					await one(
						client.GET('/v1/regions/{regionKey}', {
							params: { path: { regionKey }, query: { lang } }
						})
					)
				)
			),
		getDish: async (lang, dishKey) =>
			withValidDishCredits(
				await one(
					client.GET('/v1/dishes/{dishKey}', { params: { path: { dishKey }, query: { lang } } })
				)
			),
		...recipeCalls(client)
	};
}

function recipeCalls(client: Client): Pick<CatalogSource, 'getRecipe' | 'getSpainWideRecipe'> {
	const recipe = async (pending: Promise<ApiResult<Recipe>>) => {
		const found = await one(pending);
		return withValidCredit(found, found.recipeKey);
	};
	return {
		getRecipe: (lang, path) =>
			recipe(
				client.GET('/v1/dishes/{dishKey}/variations/{regionKey}/recipe', {
					params: { path, query: { lang } }
				})
			),
		getSpainWideRecipe: (lang, path) =>
			recipe(
				client.GET('/v1/dishes/{dishKey}/variations/esp/{variationSlug}/recipe', {
					params: { path, query: { lang } }
				})
			)
	};
}

// Colours and credits are checked once per fetched list, not on every cached read.
function listRegions(client: Client) {
	return async (lang: Lang, etag?: string): Promise<ListFetchResult<Region[]>> => {
		const result = await list(
			client.GET('/v1/regions', { params: { query: { lang } }, headers: validator(etag) })
		);
		if (result.status === NOT_MODIFIED) return result;
		return { ...result, body: result.body.map(withValidTileColor) };
	};
}

function listDishes(client: Client) {
	return async (lang: Lang, etag?: string): Promise<ListFetchResult<Dish[]>> => {
		const result = await list(
			client.GET('/v1/dishes', { params: { query: { lang } }, headers: validator(etag) })
		);
		if (result.status === NOT_MODIFIED) return result;
		return { ...result, body: result.body.map(withValidDishCredits) };
	};
}

// Read only by the Credits page, so it skips the list cache like a detail call.
function listPhotoCredits(client: Client) {
	return async (lang: Lang) =>
		validCreditedPhotos(
			(await one(client.GET('/v1/photo-credits', { params: { query: { lang } } }))).credits
		);
}

function validator(etag?: string): Record<string, string> {
	return etag ? { 'if-none-match': etag } : {};
}

async function one<T>(pending: Promise<ApiResult<T>>): Promise<T> {
	const { data, response } = await settle(pending);
	if (response.ok && data !== undefined) return data;
	throw failure(response);
}

async function list<T>(pending: Promise<ApiResult<T>>): Promise<ListFetchResult<T>> {
	const { data, response } = await settle(pending);
	if (response.status === NOT_MODIFIED) return { status: NOT_MODIFIED };
	if (response.ok && data !== undefined) {
		return { status: OK, body: data, etag: response.headers.get('etag') ?? undefined };
	}
	throw failure(response);
}

async function settle<T>(pending: Promise<ApiResult<T>>): Promise<ApiResult<T>> {
	try {
		return await pending;
	} catch (err) {
		throw new UnavailableError('backend unreachable', { cause: err });
	}
}

function failure({ status, url }: Response): Error {
	const message = `backend answered ${status} for ${url}`;
	if (status === NOT_FOUND) return new NotFoundError(message);
	if (status >= FIRST_SERVER_ERROR) return new UnavailableError(message);
	return new Error(message);
}
