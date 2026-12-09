import { afterEach, describe, expect, it } from 'vitest';
import type { CatalogSource } from '#lib/server/catalog-source.ts';
import {
	loadEvent,
	loadRoute,
	outcomeOf,
	showOutcome,
	unmockCatalog,
	type LoadOutcome
} from '../../../testutil/route-load';
import { expectedCreditedPhotos, type CreditedPhotoItem } from '../../../testutil/credited-bundle';

// CNT-6 (D-CNT6-5), the Credits page's loader:
// src/routes/[lang=lang]/credits/+page.server.ts loads `{ credits }` from
// catalog().listPhotoCredits(lang) (the API's `credits` array, in its
// order), wrapped in orHttpError like every loader: a backend that can't
// answer is a 503. The page's thumbnails come from the [lang=lang] layout's
// `dishes` (the API's CreditedPhoto has no photo keys), so this loader needs
// no other call.

const PAGE_SERVER = 'src/routes/[lang=lang]/credits/+page.server.ts';
const SERVICE_UNAVAILABLE = 503;
type Lang = 'en' | 'es' | 'ru';

afterEach(unmockCatalog);

type CreditsOverride = (lang: Lang) => Promise<CreditedPhotoItem[]>;

const withCredits =
	(listPhotoCredits: CreditsOverride) =>
	(source: CatalogSource): CatalogSource =>
		({ ...source, listPhotoCredits }) as CatalogSource;

async function loadCredits(lang: Lang, listPhotoCredits?: CreditsOverride) {
	const load = await loadRoute(
		PAGE_SERVER,
		listPhotoCredits ? withCredits(listPhotoCredits) : undefined
	);
	return outcomeOf(load, loadEvent(`/${lang}/credits`, { lang }));
}

function creditsIn(got: LoadOutcome): unknown {
	expect(got.kind, `got ${showOutcome(got)}, want data`).toBe('data');
	return (got as { data: { credits?: unknown } }).data.credits;
}

describe('Credits page load (CNT-6)', () => {
	for (const lang of ['en', 'es', 'ru'] as const) {
		it(`${lang}: loads the credited photos of that locale, in the API's order`, async () => {
			const asked: Lang[] = [];
			const got = await loadCredits(lang, async (l) => {
				asked.push(l);
				return expectedCreditedPhotos(l);
			});
			expect(creditsIn(got)).toEqual(expectedCreditedPhotos(lang));
			expect(asked, `got listPhotoCredits called with ${asked}`).toEqual([lang]);
		});
	}

	it('the vendored mock bundle (no credits) loads an empty list', async () => {
		expect(creditsIn(await loadCredits('en'))).toEqual([]);
	});

	it('a backend that cannot answer is a 503', async () => {
		const got = await loadCredits('es', async () => {
			const { UnavailableError } = await import('#lib/server/api-errors.ts');
			throw new UnavailableError('backend unreachable');
		});
		expect(got, `got ${showOutcome(got)}`).toEqual({ kind: 'error', status: SERVICE_UNAVAILABLE });
	});
});
