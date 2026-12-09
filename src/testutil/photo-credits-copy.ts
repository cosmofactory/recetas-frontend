// CNT-6 fixtures shared by the unit, SSR, component and Playwright specs:
// plain constants only (no #lib, node: or Playwright imports), so every
// runner can load them. Sources: specs/stages/content/CNT-6-free-photos.md
// D-CNT6-3 and D-CNT6-5 (the approved mockup), and recetas-backend's
// api/openapi.yaml (PhotoCredit, CreditedPhoto, GET /v1/photo-credits).
//
// The UI copy is new (extra-strings.json; the design strings.json has none).
// English is the mockup's; Spanish and Russian are this spec's proposal.

export const CREDIT_LOCALES = ['en', 'es', 'ru'] as const;
export type CreditLocale = (typeof CREDIT_LOCALES)[number];

export type CreditCopy = {
	// The recipe credit line's lead-in, before the author.
	photo: string;
	cropped: string;
	// A Credits page row's last part, a link to the photo's source page.
	source: string;
	// The Credits page <h1> and the home page's link to it.
	title: string;
	intro: string;
	// The Credits page with no credited photo.
	empty: string;
};

export const CREDIT_COPY: Record<CreditLocale, CreditCopy> = {
	en: {
		photo: 'Photo:',
		cropped: 'cropped',
		source: 'source',
		title: 'Photo credits',
		intro:
			'Photos of real dishes come from Wikimedia Commons and Openverse and are used under their licences. The other photos are illustrations made for Asadorov.',
		empty: 'No photos of real dishes are used yet.'
	},
	es: {
		photo: 'Foto:',
		cropped: 'recortada',
		source: 'fuente',
		title: 'Créditos de las fotos',
		intro:
			'Las fotos de platos reales proceden de Wikimedia Commons y Openverse y se usan según sus licencias. Las demás fotos son ilustraciones hechas para Asadorov.',
		empty: 'Todavía no hay fotos de platos reales.'
	},
	ru: {
		photo: 'Фото:',
		cropped: 'кадрировано',
		source: 'источник',
		title: 'Авторы фотографий',
		intro:
			'Фотографии настоящих блюд взяты из Wikimedia Commons и Openverse и используются по их лицензиям. Остальные фотографии — иллюстрации, сделанные для Asadorov.',
		empty: 'Фотографий настоящих блюд пока нет.'
	}
};

// Licence names are never translated (D-CNT6-5): the API's SPDX-style code
// and the label the site shows for it, in every locale.
export const LICENSE_LABELS: readonly { code: string; label: string }[] = [
	{ code: 'CC0-1.0', label: 'CC0 1.0' },
	{ code: 'PDM-1.0', label: 'Public Domain Mark 1.0' },
	{ code: 'CC-BY-2.0', label: 'CC BY 2.0' },
	{ code: 'CC-BY-2.5', label: 'CC BY 2.5' },
	{ code: 'CC-BY-3.0', label: 'CC BY 3.0' },
	{ code: 'CC-BY-4.0', label: 'CC BY 4.0' },
	{ code: 'CC-BY-SA-2.0', label: 'CC BY-SA 2.0' },
	{ code: 'CC-BY-SA-2.5', label: 'CC BY-SA 2.5' },
	{ code: 'CC-BY-SA-3.0', label: 'CC BY-SA 3.0' },
	{ code: 'CC-BY-SA-4.0', label: 'CC BY-SA 4.0' }
];

// The parts of the CNT-6 contract the tests find elements by.
export const CREDIT_TEST_IDS = {
	// The credit line: "Photo: {author}" under the recipe hero, and the full
	// credit inside each Credits page row.
	line: 'photo-credit',
	// One row per credited photo on the Credits page.
	row: 'photo-credit-row',
	// A row's 56px thumbnail box (the <picture>, or the placeholder).
	thumb: 'photo-credit-thumb'
} as const;

export const CREDITS_PATH = '/credits';
export const creditsHref = (lang: string) => `/${lang}${CREDITS_PATH}`;

// A photo's row on the Credits page: its id is the variation's recipeKey
// (owner, 2026-12-09), the recipe credit line's one link.
export const creditAnchorHref = (lang: string, recipeKey: string) =>
	`${creditsHref(lang)}#${recipeKey}`;

// The parts of the credit line sit between " · " separators (the mockup).
export const CREDIT_SEPARATOR = ' · ';

// The thumbnail is 56px square (D-CNT6-5).
export const CREDIT_THUMB_PX = 56;

// Every external credit link is a plain anchor that sends no Referer and
// gives the opened page no handle on this one.
export const EXTERNAL_REL_TOKENS = ['noopener', 'noreferrer'] as const;

// Reads a credit line the way a reader does: the server and typeset may bind
// short words with no-break spaces.
export const normaliseSpaces = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ').trim();
