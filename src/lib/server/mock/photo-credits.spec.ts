import { describe, expect, it } from 'vitest';
import bundle from './content.bundle.json';
import type { CatalogSource, Lang, Photos } from '../../../testutil/catalog';
import {
	apiCredit,
	CREDITED_DISH,
	CREDITED_RECIPE,
	CREDITED_VARIATIONS,
	creditedBundle,
	expectedCreditedPhotos,
	type ApiCredit,
	type CreditedPhotoItem,
	type CreditedVariation
} from '../../../testutil/credited-bundle';
import { loadExport } from '../../../testutil/load-export';

// CNT-6, the mock source (DATA_SOURCE=mock) answers like the API after the
// backend's CNT-6 PR (recetas-backend#25, api/openapi.yaml):
// - Every `photos` object carries `credit` (required, nullable): the bundle's
//   `photos.credit` with `authorUrl` and `title` as null when missing, else
//   null. The vendored bundle has no credits, so it serves null everywhere.
// - A new CatalogSource method, `listPhotoCredits(lang)`, resolves to the
//   `credits` array of GET /v1/photo-credits (the API's object unwrapped,
//   like the other lists): each variation with a credited photo, in dish
//   order, then the dish's variation order; dish-level credits are left out.
//   Names are localised, the Spanish names ride along as *Es, and a Spanish
//   (esp) variation has regionName null and its slug.

type CreateMockSource = (input: unknown) => CatalogSource;
type WithCredits = CatalogSource & { listPhotoCredits(lang: Lang): Promise<CreditedPhotoItem[]> };

const LANGS: Lang[] = ['en', 'es', 'ru'];

async function mockSource(input: unknown = bundle): Promise<WithCredits> {
	const create = await loadExport<CreateMockSource>(
		'src/lib/server/mock/mock-source.ts',
		'createMockSource'
	);
	return create(input) as WithCredits;
}

// A missing method fails as an assertion, not a TypeError.
async function photoCredits(source: WithCredits, lang: Lang): Promise<CreditedPhotoItem[]> {
	expect(source.listPhotoCredits, 'want listPhotoCredits on the CatalogSource').toBeTypeOf(
		'function'
	);
	return source.listPhotoCredits(lang);
}

const creditOf = (photos: Photos) => (photos as Photos & { credit?: ApiCredit | null }).credit;

// Every photos object a locale's catalog serves, named for the failure message.
async function everyPhotos(source: CatalogSource, lang: Lang): Promise<[string, Photos][]> {
	const dishes = await source.listDishes(lang);
	const found: [string, Photos][] = [];
	for (const dish of dishes) {
		found.push([`dish ${dish.key}`, dish.photos]);
		for (const v of dish.variations) found.push([`${dish.key}/${v.recipeKey}`, v.photos]);
	}
	for (const region of await source.listRegions(lang)) {
		const detail = await source.getRegion(lang, region.key);
		for (const v of detail.variations)
			found.push([`region ${region.key}/${v.recipeKey}`, v.photos]);
	}
	return found;
}

function recipeOf(source: CatalogSource, lang: Lang, ref: CreditedVariation) {
	if (!ref.variationSlug) {
		return source.getRecipe(lang, { dishKey: ref.dishKey, regionKey: ref.regionKey });
	}
	return source.getSpainWideRecipe(lang, {
		dishKey: ref.dishKey,
		variationSlug: ref.variationSlug
	});
}

describe('mock photos: credit null without a credit (CNT-6)', () => {
	for (const lang of LANGS) {
		it(`${lang}: every dish, variation and region row sends credit: null`, async () => {
			const all = await everyPhotos(await mockSource(), lang);
			const wrong = all.filter(([, photos]) => creditOf(photos) !== null).map(([name]) => name);
			expect(wrong, `got photos without credit: null: ${wrong.slice(0, 5).join(', ')}`).toEqual([]);
		});
	}

	it('every recipe of the vendored bundle sends credit: null', async () => {
		const source = await mockSource();
		const tortilla = await source.getRecipe('en', { dishKey: 'tortilla', regionKey: 'gal' });
		const allioli = await source.getSpainWideRecipe('en', {
			dishKey: 'allioli',
			variationSlug: 'allioli-de-morter'
		});
		expect([creditOf(tortilla.photos), creditOf(allioli.photos)]).toEqual([null, null]);
	});

	it('a generated photo (keys, no credit) also sends credit: null', async () => {
		const input = creditedBundle();
		const dish = input.dishes.find((d) => d.key === 'croquetas')!;
		dish.variations[0].photos = { thumb: 'dishes/croquetas/gal/thumb-0001' };
		const got = await (await mockSource(input)).getDish('en', 'croquetas');
		expect(got.variations[0].photos).toEqual({
			thumb: 'dishes/croquetas/gal/thumb-0001',
			card: null,
			hero: null,
			credit: null
		});
	});
});

describe('mock photos: a credited photo carries its credit (CNT-6)', () => {
	for (const lang of LANGS) {
		it(`${lang}: the recipe of each credited variation, credit unchanged in every locale`, async () => {
			const source = await mockSource(creditedBundle());
			for (const ref of CREDITED_VARIATIONS) {
				const recipe = await recipeOf(source, lang, ref);
				expect(creditOf(recipe.photos), `${ref.dishKey}/${ref.regionKey}`).toEqual(
					apiCredit(ref.credit)
				);
			}
		});
	}

	it('a missing authorUrl and title are sent as null', async () => {
		const source = await mockSource(creditedBundle());
		const recipe = await recipeOf(source, 'en', CREDITED_RECIPE);
		const credit = creditOf(recipe.photos);
		expect(CREDITED_RECIPE.credit.authorUrl, 'fixture: want no authorUrl').toBeUndefined();
		expect(credit?.authorUrl).toBeNull();
		expect(credit?.title).toBe(CREDITED_RECIPE.credit.title);
	});

	it('the dish list and the dish carry the variation credit', async () => {
		const source = await mockSource(creditedBundle());
		const listed = (await source.listDishes('es')).find((d) => d.key === 'tortilla');
		const single = await source.getDish('es', 'tortilla');
		for (const dish of [listed, single]) {
			const gal = dish?.variations.find((v) => v.regionKey === 'gal');
			expect(gal && creditOf(gal.photos)).toEqual(apiCredit(CREDITED_RECIPE.credit));
		}
	});

	it('the region detail carries the variation credit', async () => {
		const source = await mockSource(creditedBundle());
		const gal = await source.getRegion('ru', 'gal');
		const tortilla = gal.variations.find((v) => v.dishKey === 'tortilla');
		expect(tortilla && creditOf(tortilla.photos)).toEqual(apiCredit(CREDITED_RECIPE.credit));
	});

	it('a dish-level credit is on the dish photos', async () => {
		const source = await mockSource(creditedBundle());
		const dish = await source.getDish('en', CREDITED_DISH.dishKey);
		expect(creditOf(dish.photos)).toEqual(apiCredit(CREDITED_DISH.credit));
	});
});

describe('mock listPhotoCredits (CNT-6)', () => {
	for (const lang of LANGS) {
		it(`${lang}: the vendored bundle has no credited photo: []`, async () => {
			expect(await photoCredits(await mockSource(), lang)).toEqual([]);
		});

		it(`${lang}: every credited variation, localised, in dish then variation order`, async () => {
			const got = await photoCredits(await mockSource(creditedBundle()), lang);
			expect(got).toEqual(expectedCreditedPhotos(lang));
		});
	}

	it('leaves out dish-level credits', async () => {
		const got = await photoCredits(await mockSource(creditedBundle()), 'en');
		const dishKeys = got.map((item) => item.dishKey);
		expect(dishKeys, 'got the dish-level credit listed').not.toContain(CREDITED_DISH.dishKey);
	});

	it('orders by the served dish order, not bundle order, and by region order within a dish', async () => {
		const input = creditedBundle();
		input.dishes.find((d) => d.key === 'paella')!.variations.reverse();
		input.dishes.reverse();
		const source = await mockSource(input);
		const dishOrder = (await source.listDishes('en')).map((d) => d.key);
		const got = (await photoCredits(source, 'en')).map((item) => item.dishKey);
		const want = [...got].sort((a, b) => dishOrder.indexOf(a) - dishOrder.indexOf(b));
		expect(got, `got dishes ${got}, want them in the served order ${dishOrder}`).toEqual(want);
		const paella = (await photoCredits(source, 'en')).filter((item) => item.dishKey === 'paella');
		expect(paella.map((item) => item.regionKey)).toEqual(['cat', 'val']);
	});

	it('a Spanish variation: regionName null, its slug; a regional one: its region, no slug', async () => {
		const got = await photoCredits(await mockSource(creditedBundle()), 'ru');
		const spanish = got.find((item) => item.regionKey === 'esp');
		const regional = got.find((item) => item.regionKey === 'gal');
		expect([spanish?.regionName, spanish?.variationSlug]).toEqual([null, 'allioli-de-morter']);
		expect([regional?.regionName, regional?.variationSlug]).toEqual(['Галисия', null]);
	});
});
