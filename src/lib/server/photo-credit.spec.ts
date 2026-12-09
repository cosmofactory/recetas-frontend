import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	galiciaDetail,
	tortilla,
	tortillaGalRecipe,
	type CatalogSource,
	type Photos
} from '../../testutil/catalog';
import { createFakeFetch, respondJson } from '../../testutil/fake-fetch';
import { captureLogLines, type LogLine } from '../../testutil/log-capture';
import { apiCredit, creditedBundle, CREDITED_RECIPE } from '../../testutil/credited-bundle';
import { createApiSource } from './api-source.ts';
import { createMockSource } from './mock/mock-source.ts';
import { validCredit, validCreditedPhotos } from './photo-credit.ts';

// CNT-6 review: a credit's URLs become link hrefs, so they are checked once
// at the server boundary (like withValidTileColor), in both data sources:
// sourceUrl and licenseUrl must be https:, authorUrl (if any) http: or
// https:. A credit that fails is logged (one error naming the photo) and
// becomes null; a Credits-list item with a failing credit is dropped.

type Credit = NonNullable<Photos['credit']>;

const GOOD: Credit = apiCredit(CREDITED_RECIPE.credit);
const OWNER = 'tortilla-gal';

afterEach(() => vi.restoreAllMocks());

const creditErrors = (lines: LogLine[], owner: string) =>
	lines.filter(
		(line) =>
			line.level === 'ERROR' &&
			/photo credit/.test(String(line.msg)) &&
			JSON.stringify(line).includes(`"${owner}"`)
	);

describe('validCredit', () => {
	const valid: [string, Credit][] = [
		['a Commons credit', GOOD],
		['an http author page', { ...GOOD, authorUrl: 'http://www.flickr.com/people/x/' }],
		['an https author page', { ...GOOD, authorUrl: 'https://commons.wikimedia.org/wiki/User:X' }]
	];
	for (const [what, credit] of valid) {
		it(`keeps ${what} and logs nothing`, () => {
			const log = captureLogLines();
			expect(validCredit(credit, OWNER)).toBe(credit);
			expect(log.lines()).toEqual([]);
		});
	}

	it('keeps null (a generated photo) and logs nothing', () => {
		const log = captureLogLines();
		expect(validCredit(null, OWNER)).toBeNull();
		expect(log.lines()).toEqual([]);
	});

	const invalid: [string, Partial<Credit>][] = [
		['a javascript: source', { sourceUrl: 'javascript:alert(1)' }],
		['an http source', { sourceUrl: 'http://commons.wikimedia.org/wiki/File:X.jpg' }],
		['a relative source', { sourceUrl: '/wiki/File:X.jpg' }],
		['an empty source', { sourceUrl: '' }],
		['an http deed', { licenseUrl: 'http://creativecommons.org/licenses/by/4.0/' }],
		['a data: deed', { licenseUrl: 'data:text/html,<p>x</p>' }],
		['a javascript: author page', { authorUrl: 'javascript:alert(1)' }],
		['an ftp author page', { authorUrl: 'ftp://example.org/x' }],
		['a garbled author page', { authorUrl: 'not a url' }]
	];
	for (const [what, change] of invalid) {
		it(`nulls ${what} and logs one error naming the photo`, () => {
			const log = captureLogLines();
			expect(validCredit({ ...GOOD, ...change }, OWNER)).toBeNull();
			expect(creditErrors(log.lines(), OWNER)).toHaveLength(1);
		});
	}
});

describe('validCreditedPhotos', () => {
	it('drops an item whose credit fails, keeps the rest in order', () => {
		captureLogLines();
		const item = (recipeKey: string, credit: Credit) => ({
			dishKey: 'tortilla',
			dishName: 'Tortilla',
			dishNameEs: 'Tortilla',
			regionKey: 'gal',
			regionName: 'Galicia',
			variationSlug: null,
			recipeKey,
			name: 'Betanzos',
			nameEs: 'Betanzos',
			credit
		});
		const list = [
			item('a', GOOD),
			item('b', { ...GOOD, sourceUrl: 'javascript:x' }),
			item('c', GOOD)
		];
		expect(validCreditedPhotos(list).map((i) => i.recipeKey)).toEqual(['a', 'c']);
	});
});

function apiSourceAnswering(body: unknown): CatalogSource {
	const fake = createFakeFetch(respondJson(200, body));
	return createApiSource({ baseUrl: 'http://backend:8080', fetch: fake.fetch, timeoutMs: 1000 });
}

const BAD: Credit = { ...GOOD, sourceUrl: 'javascript:alert(1)' };
const withCredit = (photos: Photos, credit: Credit | null): Photos => ({ ...photos, credit });

describe('the API source validates credits', () => {
	it('/v1/dishes: nulls a bad dish and variation credit, keeps a good one', async () => {
		const log = captureLogLines();
		const [gal, ...rest] = tortilla.variations;
		const dish = {
			...tortilla,
			photos: withCredit(tortilla.photos, BAD),
			variations: [{ ...gal, photos: withCredit(gal.photos, BAD) }, ...rest]
		};
		const good = { ...tortilla, key: 'other', photos: withCredit(tortilla.photos, GOOD) };
		const [gotBad, gotGood] = await apiSourceAnswering([dish, good]).listDishes('en');
		expect(gotBad.photos.credit).toBeNull();
		expect(gotBad.variations[0].photos.credit).toBeNull();
		expect(gotGood.photos.credit).toEqual(GOOD);
		expect(creditErrors(log.lines(), tortilla.key)).toHaveLength(1);
	});

	it('/v1/dishes/{key}, /v1/regions/{key} and the recipe null a bad credit', async () => {
		captureLogLines();
		const gal = tortilla.variations[0];
		const dish = { ...tortilla, variations: [{ ...gal, photos: withCredit(gal.photos, BAD) }] };
		const got = await apiSourceAnswering(dish).getDish('en', 'tortilla');
		expect(got.variations[0].photos.credit).toBeNull();
		const [row] = galiciaDetail.variations;
		const region = {
			...galiciaDetail,
			variations: [{ ...row, photos: withCredit(row.photos, BAD) }]
		};
		const gotRegion = await apiSourceAnswering(region).getRegion('en', 'gal');
		expect(gotRegion.variations[0].photos.credit).toBeNull();
		const recipe = { ...tortillaGalRecipe, photos: withCredit(tortillaGalRecipe.photos, BAD) };
		const ref = { dishKey: 'tortilla', regionKey: 'gal' };
		expect((await apiSourceAnswering(recipe).getRecipe('en', ref)).photos.credit).toBeNull();
	});
});

describe('the mock source validates credits', () => {
	it('a bad bundle credit is null on the recipe and left out of the Credits list', async () => {
		const log = captureLogLines();
		const input = creditedBundle();
		const dish = input.dishes.find((d) => d.key === CREDITED_RECIPE.dishKey)!;
		const variation = dish.variations.find((v) => v.regionKey === CREDITED_RECIPE.regionKey)!;
		variation.photos = { ...variation.photos, credit: { ...CREDITED_RECIPE.credit, ...BAD } };
		const source = createMockSource(input);
		const recipe = await source.getRecipe('en', CREDITED_RECIPE);
		expect(recipe.photos.credit).toBeNull();
		const keys = (await source.listPhotoCredits('en')).map((item) => item.recipeKey);
		expect(keys).not.toContain(variation.recipeKey);
		expect(creditErrors(log.lines(), variation.recipeKey).length).toBeGreaterThan(0);
	});
});
