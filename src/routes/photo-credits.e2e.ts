import { expect, test, type Locator, type Page } from '../testutil/e2e-test';
import { startAppWithBackend, type AppWithBackend } from '../testutil/app-server-e2e';
import { expectNoViolations } from '../testutil/axe-e2e';
import { describeUndersized, undersizedTargets } from '../testutil/hit-area-e2e';
import { catalogBackend } from '../testutil/catalog-backend-e2e';
import { creditedBundle, expectedCreditedPhotos } from '../testutil/credited-bundle';
import { LOCALES } from '../testutil/e2e';
import { MOCK_DATA_TAG, skipAgainstDeployment } from '../testutil/e2e-target';
import { gotoHydrated, isDesktopPage } from '../testutil/home-e2e';
import {
	CREDIT_COPY,
	CREDIT_TEST_IDS,
	CREDIT_THUMB_PX,
	creditsHref
} from '../testutil/photo-credits-copy';

// CNT-6 (D-CNT6-3, D-CNT6-5; stage Acceptance: "every free photo shows the
// credit line on its recipe page and appears on the Credits page. A
// generated photo shows no credit"), in the browser on both core layouts:
// - Home: a "Photo credits" link under the about block opens /:lang/credits,
//   on mobile only (owner, 2026-12-09); desktop has none.
// - The Credits page: its title and intro whatever the content; the mock
//   bundle has no free photo, so it shows the empty state there (@mock-data).
// - With credited photos (a second node build reading a fake Go API that
//   serves credited-bundle.ts, so nothing in the vendored bundle has to
//   change): the recipe's credit line "Photo: {author}" sits under the
//   hero, its author link opening the Credits page at that photo's row
//   (#recipeKey, owner change 2026-12-09), whose rows show a 56px
//   thumbnail and the credit links;
//   both pages pass axe; no request leaves the app origin (no new
//   third-party origin; the credit links are plain anchors, never loaded).
// - A recipe with no credit shows no credit line.

const CREDITED_RECIPE_PATH = '/dishes/tortilla/gal';
const UNCREDITED_RECIPE_PATH = '/dishes/paella/ara';
// Sub-pixel layout can round a box by up to a pixel.
const EDGE_TOLERANCE_PX = 1;
// The mockup's gap between the photo and its credit is 6px.
const CREDIT_GAP_MAX_PX = 12;

const creditLine = (scope: Page | Locator) =>
	scope.locator(`[data-testid="${CREDIT_TEST_IDS.line}"]`).filter({ visible: true });
const creditRows = (page: Page) => page.locator(`[data-testid="${CREDIT_TEST_IDS.row}"]`);
const h1 = (page: Page) => page.getByRole('heading', { level: 1 });

async function boxOf(locator: Locator) {
	const box = await locator.boundingBox();
	expect(box, 'got no box').not.toBeNull();
	return box!;
}

// The hero photo's box: the page's first, eager photo (picture or placeholder).
const heroPhoto = (page: Page) =>
	page.locator('header picture, header .placeholder').filter({ visible: true }).first();

test.describe('Photo credits: the home link', () => {
	for (const lang of LOCALES) {
		const title = CREDIT_COPY[lang].title;

		test(
			`/${lang}/: "${title}" under the about block opens the Credits page (mobile)`,
			{
				tag: ['@layout']
			},
			async ({ page }) => {
				test.skip(isDesktopPage(page), 'the home link is mobile only (owner, 2026-12-09)');
				await gotoHydrated(page, `/${lang}/`);
				const link = page.getByRole('link', { name: title, exact: true }).filter({ visible: true });
				await expect(link).toHaveCount(1);
				await link.scrollIntoViewIfNeeded();
				const about = await boxOf(h1(page).filter({ visible: true }));
				expect((await boxOf(link)).y, 'want the link below the about title').toBeGreaterThan(
					about.y
				);
				await link.click();
				await page.waitForURL((url) => url.pathname === creditsHref(lang));
				await expect(h1(page)).toHaveText(title);
			}
		);
	}

	test('/en/ on desktop: no Photo credits link', { tag: ['@layout'] }, async ({ page }) => {
		test.skip(!isDesktopPage(page), 'the home link is mobile only (owner, 2026-12-09)');
		await gotoHydrated(page, '/en/');
		const link = page.getByRole('link', { name: CREDIT_COPY.en.title, exact: true });
		await expect(link.filter({ visible: true })).toHaveCount(0);
	});

	test('/en/?tab=popular: no Photo credits link', async ({ page }) => {
		await gotoHydrated(page, '/en/?tab=popular');
		const link = page.getByRole('link', { name: CREDIT_COPY.en.title, exact: true });
		await expect(link.filter({ visible: true })).toHaveCount(0);
	});
});

test.describe('Photo credits: the Credits page', () => {
	for (const lang of LOCALES) {
		const copy = CREDIT_COPY[lang];

		test(`/${lang}/credits: "${copy.title}" and the intro`, async ({ page }) => {
			await gotoHydrated(page, creditsHref(lang));
			await expect(h1(page)).toHaveText(copy.title);
			await expect(page.getByText(copy.intro)).toBeVisible();
		});

		test(
			`/${lang}/credits on the mock bundle: "${copy.empty}", no rows`,
			{ tag: [MOCK_DATA_TAG] },
			async ({ page }) => {
				await gotoHydrated(page, creditsHref(lang));
				await expect(page.getByText(copy.empty)).toBeVisible();
				await expect(creditRows(page)).toHaveCount(0);
			}
		);
	}

	test(
		'/en/dishes/tortilla/gal on the mock bundle: no credit line',
		{ tag: [MOCK_DATA_TAG] },
		async ({ page }) => {
			await gotoHydrated(page, `/en${CREDITED_RECIPE_PATH}`);
			await expect(h1(page)).toBeVisible();
			await expect(creditLine(page)).toHaveCount(0);
		}
	);
});

test.describe('Photo credits with credited photos (fake API)', () => {
	skipAgainstDeployment('starts its own node build against a fake API with credited photos');
	let started: AppWithBackend | undefined;

	test.beforeAll(async () => {
		started = await startAppWithBackend(catalogBackend({}, creditedBundle()));
	});
	test.afterAll(async () => {
		await started?.stop();
	});

	const url = (path: string) => `${started!.app.baseURL}${path}`;

	test('the recipe credit line sits directly under the hero', async ({ page }) => {
		await gotoHydrated(page, url(`/en${CREDITED_RECIPE_PATH}`));
		const line = creditLine(page);
		await expect(line).toHaveCount(1);
		const photo = await boxOf(heroPhoto(page));
		const box = await boxOf(line);
		const gap = box.y - (photo.y + photo.height);
		expect(gap, `got the credit ${gap}px below the photo`).toBeGreaterThanOrEqual(
			-EDGE_TOLERANCE_PX
		);
		expect(gap, `got the credit ${gap}px below the photo`).toBeLessThanOrEqual(CREDIT_GAP_MAX_PX);
		expect(box.x, 'want the credit in the photo column').toBeGreaterThanOrEqual(
			photo.x - EDGE_TOLERANCE_PX
		);
	});

	test("the author link opens the Credits page at this photo's row", async ({ page }) => {
		const { recipeKey, credit } = expectedCreditedPhotos('es')[0];
		await gotoHydrated(page, url(`/es${CREDITED_RECIPE_PATH}`));
		await expect(creditLine(page)).toHaveText(`${CREDIT_COPY.es.photo} ${credit.author}`);
		await creditLine(page).getByRole('link', { name: credit.author }).click();
		await page.waitForURL((u) => u.pathname === creditsHref('es') && u.hash === `#${recipeKey}`);
		await expect(h1(page)).toHaveText(CREDIT_COPY.es.title);
		const row = page.locator(`[id="${recipeKey}"]`);
		await expect(row).toHaveAttribute('data-testid', CREDIT_TEST_IDS.row);
		await expect(row).toBeInViewport();
	});

	test('a deep link to a row lands on it', async ({ page }) => {
		const last = expectedCreditedPhotos('en').at(-1)!;
		await gotoHydrated(page, url(`${creditsHref('en')}#${last.recipeKey}`));
		await expect(page.locator(`[id="${last.recipeKey}"]`)).toBeInViewport();
	});

	test('every row link on the Credits page goes to an https page', async ({ page }) => {
		await gotoHydrated(page, url(creditsHref('en')));
		const hrefs = await creditRows(page)
			.locator('a')
			.evaluateAll((links) => links.map((a) => a.getAttribute('href') ?? ''));
		expect(hrefs.length, 'want the credited rows to have links').toBeGreaterThan(0);
		for (const href of hrefs) expect(href, 'want an https credit link').toMatch(/^https:\/\//);
	});

	test(
		'a deep link on mobile lands below the sticky top bar',
		{ tag: ['@layout'] },
		async ({ page }) => {
			test.skip(isDesktopPage(page), 'the sticky top bar is mobile only');
			const last = expectedCreditedPhotos('en').at(-1)!;
			await gotoHydrated(page, url(`${creditsHref('en')}#${last.recipeKey}`));
			const bar = await boxOf(page.locator('.sticky-top-bar').filter({ visible: true }));
			const row = await boxOf(page.locator(`[id="${last.recipeKey}"]`));
			expect(row.y, 'want the row below the sticky bar').toBeGreaterThanOrEqual(
				bar.y + bar.height - EDGE_TOLERANCE_PX
			);
		}
	);

	// D-CNT6-5 (owner, 2026-12-09): the credit links are inline text links,
	// exempt from 44px (hit-area-e2e.ts); every other control keeps it.
	test('the credited recipe and the Credits page keep 44px hit areas', async ({ page }) => {
		for (const path of [`/en${CREDITED_RECIPE_PATH}`, creditsHref('en')]) {
			await gotoHydrated(page, url(path));
			await expect(creditLine(page).locator('a').first()).toBeVisible();
			const found = await undersizedTargets(page);
			expect(found, `got small hit areas on ${path}:\n${describeUndersized(found)}`).toEqual([]);
		}
	});

	test('a recipe with no credit shows no credit line', async ({ page }) => {
		await gotoHydrated(page, url(`/en${UNCREDITED_RECIPE_PATH}`));
		await expect(h1(page)).toBeVisible();
		await expect(creditLine(page)).toHaveCount(0);
	});

	test('the Credits page lists every credited photo in order, with a 56px thumbnail', async ({
		page
	}) => {
		const want = expectedCreditedPhotos('ru');
		await gotoHydrated(page, url(creditsHref('ru')));
		const rows = creditRows(page);
		await expect(rows).toHaveCount(want.length);
		for (const [i, item] of want.entries()) {
			const row = rows.nth(i);
			await expect(row).toContainText(item.dishName);
			const thumb = await boxOf(row.locator(`[data-testid="${CREDIT_TEST_IDS.thumb}"]`));
			for (const side of [thumb.width, thumb.height]) {
				expect(Math.abs(side - CREDIT_THUMB_PX), `got a ${side}px thumbnail`).toBeLessThanOrEqual(
					EDGE_TOLERANCE_PX
				);
			}
		}
		await expect(page.getByText(CREDIT_COPY.ru.empty)).toHaveCount(0);
	});

	test('the credited recipe and the Credits page pass axe', async ({ page }) => {
		for (const path of [`/en${CREDITED_RECIPE_PATH}`, creditsHref('en')]) {
			await gotoHydrated(page, url(path));
			await expectNoViolations(page, path);
		}
	});

	test('no request leaves the app origin on either page', async ({ page }) => {
		const app = started!.app.baseURL;
		const requests: string[] = [];
		page.on('request', (request) => requests.push(request.url()));
		for (const path of [`/en${CREDITED_RECIPE_PATH}`, creditsHref('en')]) {
			await gotoHydrated(page, url(path));
		}
		const elsewhere = requests.filter((r) => new URL(r).origin !== app);
		expect(elsewhere, `got requests off the app origin ${app}`).toEqual([]);
	});
});
