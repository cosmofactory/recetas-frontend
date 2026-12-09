import type { components } from '#lib/api/schema.d.ts';
import type { Lang } from '../catalog-source.ts';

// The backend's import bundle (recetas-backend/testdata/content.design.json,
// vendored as content.bundle.json): every human-readable field per locale.
// Typed loosely enough that the JSON import fits without a cast; enums are
// checked when the bundle is mapped (bundle-mapping.ts).

type Schemas = components['schemas'];
export type Localized = Record<Lang, string>;

// CNT-6: a free photo's credit (content-bundle.schema.json photoCredit);
// authorUrl and title may be missing.
export type BundleCredit = {
	author: string;
	authorUrl?: string | null;
	license: string;
	licenseUrl: string;
	sourceUrl: string;
	title?: string | null;
	cropped: boolean;
};

export type BundlePhotos = {
	thumb?: string | null;
	card?: string | null;
	hero?: string | null;
	credit?: BundleCredit | null;
} | null;

export type BundleRegion = {
	key: string;
	tileColor: string;
	name: Localized;
	mapLabel: Localized;
	description: Localized;
	regionalDishes: string[];
};

export type BundleVariation = {
	// A region key, or "esp" for a Spanish variation (BE-9 D-ESP-6).
	regionKey: string;
	// Required exactly when regionKey is "esp".
	variationSlug?: string;
	recipeKey: string;
	name: Localized;
	description: Localized;
	photos: BundlePhotos;
	// Hidden importance score (stack.md X15); missing means 0.
	score?: number;
};

export type BundleDish = {
	key: string;
	name: Localized;
	description: Localized;
	flags: Schemas['Flags'];
	course: string;
	season: string;
	photos: BundlePhotos;
	variations: BundleVariation[];
};

export type BundleRecipe = {
	recipeKey: string;
	timeMinutes: number;
	timeNote: Localized | null;
	baseServings: number;
	ingredients: { quantity: number; unit: string | null; name: Localized }[];
	steps: Localized[];
	// BE-8: optional in the bundle (max 3); missing means none.
	tips?: Localized[];
};

export type ContentBundle = {
	regions: BundleRegion[];
	dishes: BundleDish[];
	recipes: BundleRecipe[];
};
