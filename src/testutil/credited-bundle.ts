import bundle from '../lib/server/mock/content.bundle.json' with { type: 'json' };
import type { ContentBundle } from '../lib/server/mock/bundle.ts';

// CNT-6 fixture: the vendored mock bundle with free photos and their credits
// added, as the content pipeline's build writes them (recetas-backend
// api/content-bundle.schema.json -> photoCredit: authorUrl and title may be
// missing). The vendored bundle has no photos and no credits, so every
// credited case starts here. Relative imports with extensions, so Playwright
// (the fake Go API) loads it as well as Vitest.

export type BundleCredit = {
	author: string;
	authorUrl?: string | null;
	license: string;
	licenseUrl: string;
	sourceUrl: string;
	title?: string | null;
	cropped: boolean;
};

// A credit as the API sends it: every optional field present, as null.
export type ApiCredit = {
	author: string;
	authorUrl: string | null;
	license: string;
	licenseUrl: string;
	sourceUrl: string;
	title: string | null;
	cropped: boolean;
};

// One item of GET /v1/photo-credits (openapi CreditedPhoto).
export type CreditedPhotoItem = {
	dishKey: string;
	dishName: string;
	dishNameEs: string;
	regionKey: string;
	regionName: string | null;
	variationSlug: string | null;
	recipeKey: string;
	name: string;
	nameEs: string;
	credit: ApiCredit;
};

type Lang = 'en' | 'es' | 'ru';

export type CreditedVariation = {
	dishKey: string;
	regionKey: string;
	// Set exactly for a Spanish (esp) variation.
	variationSlug?: string;
	credit: BundleCredit;
};

const SPANISH = 'es';
const PHOTO_SUFFIX = 'c6a1';
const PHOTO_ROLES = ['thumb', 'card', 'hero'] as const;
export type CreditRole = (typeof PHOTO_ROLES)[number];

// In the order GET /v1/photo-credits lists them: dish order (tortilla,
// paella, …, allioli), then the dish's variation order (region order, then
// its Spanish variations). Paella's two are cat (region 7) before val (11).
export const CREDITED_VARIATIONS: readonly CreditedVariation[] = [
	{
		dishKey: 'tortilla',
		regionKey: 'gal',
		credit: {
			author: 'Juan Emilio Prades Bel',
			license: 'CC-BY-SA-4.0',
			licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
			sourceUrl: 'https://commons.wikimedia.org/wiki/File:Tortilla_de_patatas_Betanzos.jpg',
			title: 'Tortilla de patatas Betanzos',
			cropped: true
		}
	},
	{
		dishKey: 'paella',
		regionKey: 'cat',
		credit: {
			author: 'Marta Puig',
			authorUrl: 'https://www.flickr.com/people/martapuig/',
			license: 'CC0-1.0',
			licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
			sourceUrl: 'https://www.flickr.com/photos/martapuig/5321/',
			cropped: false
		}
	},
	{
		dishKey: 'paella',
		regionKey: 'val',
		credit: {
			author: 'Anónimo',
			authorUrl: null,
			license: 'PDM-1.0',
			licenseUrl: 'https://creativecommons.org/publicdomain/mark/1.0/',
			sourceUrl: 'https://commons.wikimedia.org/wiki/File:Paella_valenciana_1950.jpg',
			title: null,
			cropped: true
		}
	},
	{
		dishKey: 'allioli',
		regionKey: 'esp',
		variationSlug: 'allioli-de-morter',
		credit: {
			author: 'Pep & Maria Ferrer',
			authorUrl: 'https://commons.wikimedia.org/wiki/User:PepFerrer',
			license: 'CC-BY-2.0',
			licenseUrl: 'https://creativecommons.org/licenses/by/2.0/',
			sourceUrl: 'https://commons.wikimedia.org/wiki/File:Allioli_de_morter.jpg',
			title: 'Allioli de morter',
			cropped: true
		}
	}
];

// A dish-level credit: on the dish's own photos, never in the Credits list
// (openapi: "dish-level credits are left out: the list is per variation").
export const CREDITED_DISH = {
	dishKey: 'gazpacho',
	credit: {
		author: 'Lucía Gómez',
		license: 'CC-BY-3.0',
		licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
		sourceUrl: 'https://commons.wikimedia.org/wiki/File:Gazpacho_andaluz.jpg',
		cropped: true
	} satisfies BundleCredit
} as const;

// The variation the Recipe-page specs render with a credit.
export const CREDITED_RECIPE = CREDITED_VARIATIONS[0];
// One credited without a crop.
export const UNCROPPED_RECIPE = CREDITED_VARIATIONS[1];

type JsonVariation = (typeof bundle)['dishes'][number]['variations'][number];
type JsonDish = (typeof bundle)['dishes'][number];

const placeSegment = (v: { regionKey: string; variationSlug?: string }) =>
	v.variationSlug ? `esp/${v.variationSlug}` : v.regionKey;

// The media key prefix the fixture gives a credited variation (or dish) for `role`.
export function creditedPhotoPrefix(
	dishKey: string,
	place: { regionKey: string; variationSlug?: string } | null,
	role: CreditRole
): string {
	const where = place ? `/${placeSegment(place)}` : '';
	return `dishes/${dishKey}${where}/${role}-${PHOTO_SUFFIX}`;
}

function creditedPhotos(
	dishKey: string,
	place: { regionKey: string; variationSlug?: string } | null,
	credit: BundleCredit
) {
	const roles = PHOTO_ROLES.map((role) => [role, creditedPhotoPrefix(dishKey, place, role)]);
	return { ...Object.fromEntries(roles), credit };
}

function sameVariation(v: JsonVariation, ref: CreditedVariation): boolean {
	const slug = (v as { variationSlug?: string }).variationSlug;
	return v.regionKey === ref.regionKey && slug === ref.variationSlug;
}

function findVariation(dish: JsonDish, ref: CreditedVariation): JsonVariation {
	const found = dish.variations.find((v) => sameVariation(v, ref));
	if (!found) throw new Error(`fixture: no variation ${ref.dishKey}/${placeSegment(ref)}`);
	return found;
}

function findDish(dishes: JsonDish[], dishKey: string): JsonDish {
	const found = dishes.find((d) => d.key === dishKey);
	if (!found) throw new Error(`fixture: no dish ${dishKey}`);
	return found;
}

// A fresh copy of the vendored bundle with the credited photos above added.
export function creditedBundle(): ContentBundle {
	const copy = structuredClone(bundle) as unknown as typeof bundle;
	for (const ref of CREDITED_VARIATIONS) {
		const variation = findVariation(findDish(copy.dishes, ref.dishKey), ref);
		Object.assign(variation, { photos: creditedPhotos(ref.dishKey, ref, ref.credit) });
	}
	const dish = findDish(copy.dishes, CREDITED_DISH.dishKey);
	Object.assign(dish, { photos: creditedPhotos(dish.key, null, CREDITED_DISH.credit) });
	return copy as unknown as ContentBundle;
}

export function apiCredit(credit: BundleCredit): ApiCredit {
	return { ...credit, authorUrl: credit.authorUrl ?? null, title: credit.title ?? null };
}

function regionName(regionKey: string, lang: Lang): string | null {
	if (regionKey === 'esp') return null;
	const region = bundle.regions.find((r) => r.key === regionKey);
	if (!region) throw new Error(`fixture: no region ${regionKey}`);
	return region.name[lang];
}

function creditedItem(ref: CreditedVariation, lang: Lang): CreditedPhotoItem {
	const dish = findDish(bundle.dishes, ref.dishKey);
	const variation = findVariation(dish, ref);
	return {
		dishKey: dish.key,
		dishName: dish.name[lang],
		dishNameEs: dish.name[SPANISH],
		regionKey: ref.regionKey,
		regionName: regionName(ref.regionKey, lang),
		variationSlug: ref.variationSlug ?? null,
		recipeKey: variation.recipeKey,
		name: variation.name[lang],
		nameEs: variation.name[SPANISH],
		credit: apiCredit(ref.credit)
	};
}

// GET /v1/photo-credits?lang= for the credited bundle, as the API answers
// it (the `credits` array).
export function expectedCreditedPhotos(lang: Lang): CreditedPhotoItem[] {
	return CREDITED_VARIATIONS.map((ref) => creditedItem(ref, lang));
}
