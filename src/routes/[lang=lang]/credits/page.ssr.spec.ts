import { afterEach, describe, expect, it } from 'vitest';
import { buildView } from '#lib/server/mock/bundle-mapping.ts';
import { headingTexts, metaContents, startTags } from '../../../testutil/html';
import { renderKitPage, unmockKit } from '../../../testutil/ssr-page';
import { pageTitle } from '../../../testutil/variations-copy';
import { SPAIN_WIDE_LABEL } from '../../../testutil/spain-wide';
import {
	CREDITED_VARIATIONS,
	creditedBundle,
	creditedPhotoPrefix,
	expectedCreditedPhotos,
	type CreditedPhotoItem
} from '../../../testutil/credited-bundle';
import {
	anchorNamed,
	anchors,
	creditLines,
	creditRows,
	expectExternalRel,
	readText
} from '../../../testutil/credit-line-html';
import {
	CREDIT_COPY,
	CREDIT_LOCALES,
	CREDIT_SEPARATOR,
	CREDIT_TEST_IDS,
	creditsHref,
	LICENSE_LABELS,
	type CreditLocale
} from '../../../testutil/photo-credits-copy';

// CNT-6 (D-CNT6-5, approved mockup), the Credits page /:lang/credits,
// rendered on the server (every URL is shareable and indexable, so the whole
// list is in the HTML). Decisions pinned here:
// - src/routes/[lang=lang]/credits/+page.svelte gets the [lang=lang] layout's
//   data (`origin`, `mediaBaseUrl`, `regions`, `dishes`) plus its loader's
//   `credits` (GET /v1/photo-credits, page.server.spec.ts).
// - The display-serif title "Photo credits" is the page's one <h1>, then the
//   intro paragraph (where the photos come from; the others are
//   illustrations).
// - One row per credit, data-testid="photo-credit-row", in the API's order:
//   the thumbnail (data-testid="photo-credit-thumb", the variation's `thumb`
//   photo found in the layout's `dishes` by recipeKey: the API's
//   CreditedPhoto has no photo keys), the dish name, the variation place
//   "{place} · {variation name}" (the place is the region name, or the
//   Spanish term for an esp variation, as variationPlace does everywhere;
//   the mockup's "Spanish · con pasas y garbanzos"), then the credit line
//   (data-testid="photo-credit"): "{author} · {licence} · cropped · source".
//   The author and "source" both link to `sourceUrl` (D-CNT6-3), the licence
//   to `licenseUrl`; every one rel="noopener noreferrer". A row has no
//   "Photo:" lead-in and no link to the Credits page itself.
// - Owner change (2026-12-09): each row's `id` is its recipeKey, the anchor
//   the recipe credit line links to (/:lang/credits#{recipeKey}); ids are
//   unique on the page.
// - No credits: an empty-state sentence and no rows.
// - Head: <title> "Asadorov · Photo credits", description = the intro.
//   Assumption: like every other page's "Asadorov · {name}".

type PageData = {
	origin: string;
	mediaBaseUrl: string | undefined;
	regions: unknown[];
	dishes: unknown[];
	credits: CreditedPhotoItem[];
};

const PAGE = 'src/routes/[lang=lang]/credits/+page.svelte';
const ROUTE_ID = '/[lang=lang]/credits';
const ORIGIN = 'http://localhost';
const MEDIA_BASE_URL = 'https://media.example.test';
// The first compile of the page and its components can pass Vitest's 5s
// default under a full parallel run.
const COLD_COMPILE_TIMEOUT_MS = 30_000;

type RenderSpec = { lang: CreditLocale; credits?: CreditedPhotoItem[] };

function pageData({ lang, credits }: RenderSpec): PageData {
	const view = buildView(creditedBundle(), lang);
	return {
		origin: ORIGIN,
		mediaBaseUrl: MEDIA_BASE_URL,
		regions: view.regions,
		dishes: view.dishes,
		credits: credits ?? expectedCreditedPhotos(lang)
	};
}

function renderCredits(spec: RenderSpec) {
	return renderKitPage({
		pageFile: PAGE,
		routeId: ROUTE_ID,
		lang: spec.lang,
		url: creditsHref(spec.lang),
		params: { lang: spec.lang },
		data: pageData(spec)
	});
}

afterEach(unmockKit);

const labelOf = (code: string) => LICENSE_LABELS.find((l) => l.code === code)?.label ?? code;

const placeOf = (item: CreditedPhotoItem, lang: CreditLocale) =>
	item.regionKey === 'esp' ? SPAIN_WIDE_LABEL[lang] : item.regionName;

function rowCreditText(item: CreditedPhotoItem, lang: CreditLocale): string {
	const { credit } = item;
	const cropped = credit.cropped ? [CREDIT_COPY[lang].cropped] : [];
	const parts = [credit.author, labelOf(credit.license), ...cropped, CREDIT_COPY[lang].source];
	return parts.join(CREDIT_SEPARATOR);
}

function onlyCreditLine(rowHtml: string): string {
	const lines = creditLines(rowHtml);
	expect(lines.length, `got ${lines.length} credit lines in a row, want 1`).toBe(1);
	return lines[0];
}

async function rowsOf(lang: CreditLocale) {
	const { body } = await renderCredits({ lang });
	const items = expectedCreditedPhotos(lang);
	const rows = creditRows(body);
	expect(rows.length, `got ${rows.length} rows, want ${items.length}`).toBe(items.length);
	return items.map((item, i) => ({ item, row: rows[i] }));
}

describe('Credits page: title and intro', { timeout: COLD_COMPILE_TIMEOUT_MS }, () => {
	for (const lang of CREDIT_LOCALES) {
		const copy = CREDIT_COPY[lang];

		it(`${lang}: the one <h1> is "${copy.title}"`, async () => {
			const { body } = await renderCredits({ lang });
			expect(headingTexts(body, 1).map(readText)).toEqual([copy.title]);
		});

		it(`${lang}: the intro paragraph follows the title`, async () => {
			const { body } = await renderCredits({ lang });
			const text = readText(body);
			expect(text, `got no intro "${copy.intro}"`).toContain(copy.intro);
			expect(text.indexOf(copy.title)).toBeLessThan(text.indexOf(copy.intro));
		});
	}
});

describe('Credits page: one row per credited photo', { timeout: COLD_COMPILE_TIMEOUT_MS }, () => {
	for (const lang of CREDIT_LOCALES) {
		it(`${lang}: the rows name each dish, in the API's order`, async () => {
			for (const { item, row } of await rowsOf(lang)) {
				expect(readText(row), `want the row of ${item.recipeKey}`).toContain(item.dishName);
			}
		});

		it(`${lang}: each row shows "{place} · {variation}" after the dish name`, async () => {
			for (const { item, row } of await rowsOf(lang)) {
				const place = `${placeOf(item, lang)}${CREDIT_SEPARATOR}${item.name}`;
				const text = readText(row);
				expect(text, `got row "${text}", want "${place}"`).toContain(place);
				expect(text.indexOf(item.dishName), 'want the dish name first').toBeLessThan(
					text.indexOf(place)
				);
			}
		});

		it(`${lang}: each row's credit line reads "{author} · {licence} · [${CREDIT_COPY[lang].cropped} · ]${CREDIT_COPY[lang].source}"`, async () => {
			for (const { item, row } of await rowsOf(lang)) {
				expect(readText(onlyCreditLine(row))).toBe(rowCreditText(item, lang));
			}
		});
	}

	it('the Spanish variation shows the Spanish term as its place', async () => {
		const rows = await rowsOf('en');
		const allioli = rows.find(({ item }) => item.regionKey === 'esp');
		expect(readText(allioli!.row)).toContain(`Spanish${CREDIT_SEPARATOR}Allioli de morter`);
	});

	it('ru: licence names stay untranslated', async () => {
		const rows = await rowsOf('ru');
		const labels = rows.map(({ row }) => readText(onlyCreditLine(row)));
		expect(labels[0]).toContain('CC BY-SA 4.0');
		expect(labels[2]).toContain('Public Domain Mark 1.0');
	});
});

describe('Credits page: row anchors', { timeout: COLD_COMPILE_TIMEOUT_MS }, () => {
	it("each row's id is its recipeKey, so /:lang/credits#{recipeKey} lands on it", async () => {
		for (const { item, row } of await rowsOf('en')) {
			expect(startTags(row)[0].attrs.id, `the row of ${item.recipeKey}`).toBe(item.recipeKey);
		}
	});

	it('the ids are unique on the page', async () => {
		const { body } = await renderCredits({ lang: 'es' });
		const ids = startTags(body)
			.map((t) => t.attrs.id)
			.filter(Boolean);
		expect(ids.length, `got duplicate ids: ${ids}`).toBe(new Set(ids).size);
	});
});

describe('Credits page: row links', { timeout: COLD_COMPILE_TIMEOUT_MS }, () => {
	it('the author links to the source page, the licence to its deed, "source" to the source page', async () => {
		for (const { item, row } of await rowsOf('en')) {
			const line = onlyCreditLine(row);
			const { credit } = item;
			expect(anchorNamed(line, credit.author).href, 'author').toBe(credit.sourceUrl);
			expect(anchorNamed(line, labelOf(credit.license)).href, 'licence').toBe(credit.licenseUrl);
			expect(anchorNamed(line, CREDIT_COPY.en.source).href, 'source').toBe(credit.sourceUrl);
		}
	});

	it('every credit link is rel="noopener noreferrer"', async () => {
		for (const { row } of await rowsOf('es')) {
			const links = anchors(onlyCreditLine(row));
			expect(links.length, 'want author, licence and source links').toBe(3);
			links.forEach(expectExternalRel);
		}
	});

	it('a row has no "Photo:" lead-in and no link to the Credits page', async () => {
		for (const { row } of await rowsOf('en')) {
			expect(readText(row)).not.toContain(CREDIT_COPY.en.photo);
			const hrefs = anchors(row).map((a) => a.href);
			expect(hrefs, 'got a link to the Credits page in a row').not.toContain(creditsHref('en'));
		}
	});

	it('an author with an ampersand is escaped in the HTML and read as written', async () => {
		const rows = await rowsOf('en');
		const allioli = rows.find(({ item }) => item.dishKey === 'allioli')!;
		expect(allioli.row).toContain('Pep &amp; Maria Ferrer');
		expect(anchorNamed(allioli.row, 'Pep & Maria Ferrer').href).toBe(allioli.item.credit.sourceUrl);
	});
});

describe('Credits page: thumbnails', { timeout: COLD_COMPILE_TIMEOUT_MS }, () => {
	it("each row's thumbnail is its variation's thumb photo, before the dish name", async () => {
		const rows = await rowsOf('en');
		for (const [i, { item, row }] of rows.entries()) {
			const ref = CREDITED_VARIATIONS[i];
			const prefix = creditedPhotoPrefix(ref.dishKey, ref, 'thumb');
			const thumbAt = row.indexOf(`data-testid="${CREDIT_TEST_IDS.thumb}"`);
			expect(thumbAt, `got no thumbnail in the row of ${item.recipeKey}`).toBeGreaterThan(-1);
			const imgs = startTags(row).filter((t) => t.name === 'img');
			expect(imgs.length, `want one <img> in the row of ${item.recipeKey}`).toBe(1);
			expect(imgs[0].attrs.src ?? '', `want the thumb ${prefix}`).toContain(`${prefix}-`);
			expect(imgs[0].attrs.loading, 'a list thumbnail loads lazily').toBe('lazy');
			expect(thumbAt).toBeLessThan(row.indexOf(item.dishName));
		}
	});
});

describe('Credits page: no credited photo', { timeout: COLD_COMPILE_TIMEOUT_MS }, () => {
	for (const lang of CREDIT_LOCALES) {
		const copy = CREDIT_COPY[lang];

		it(`${lang}: the title, the intro and "${copy.empty}", no rows`, async () => {
			const { body } = await renderCredits({ lang, credits: [] });
			expect(headingTexts(body, 1).map(readText)).toEqual([copy.title]);
			expect(readText(body)).toContain(copy.intro);
			expect(readText(body)).toContain(copy.empty);
			expect(creditRows(body)).toEqual([]);
		});
	}

	it('with credits, no empty-state sentence', async () => {
		const { body } = await renderCredits({ lang: 'en' });
		expect(readText(body)).not.toContain(CREDIT_COPY.en.empty);
	});
});

describe('Credits page: head', { timeout: COLD_COMPILE_TIMEOUT_MS }, () => {
	for (const lang of CREDIT_LOCALES) {
		const copy = CREDIT_COPY[lang];
		const title = pageTitle(copy.title);

		it(`${lang}: <title>${title}</title>, description the intro`, async () => {
			const { head } = await renderCredits({ lang });
			expect(head).toContain(`<title>${title}</title>`);
			expect(metaContents(head, 'description').map(readText)).toEqual([copy.intro]);
		});
	}
});
