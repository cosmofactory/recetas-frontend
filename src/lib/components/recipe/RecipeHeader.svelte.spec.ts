import { createRawSnippet } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { getLocale, overwriteGetLocale } from '#lib/paraglide/runtime.js';
import { recipeIn, type Recipe } from '../../../testutil/recipe';
import { BETANZOS } from '../../../testutil/recipe-copy';
import { apiCredit, CREDITED_RECIPE } from '../../../testutil/credited-bundle';
import { CREDIT_COPY, CREDIT_TEST_IDS } from '../../../testutil/photo-credits-copy';
import { computed, loadRecipeComponent, stage, style, useViewport } from '../../../testutil/ui';

// CNT-6 (D-CNT6-5, approved mockup), where RecipeHeader puts the credit
// line: "directly under the recipe hero, 10.5px text in --ink-3, with links
// underlined faintly". Since the owner's change of 2026-12-09 the line is
// "Photo: {author}", the author its one link (to the Credits page row). One RecipeHeader serves both layouts (CSS switches at
// 860px; on desktop the hero is the grid's right column), so the same DOM
// is measured at a mobile and a desktop width. The text and links are pinned
// in the Recipe page's page.ssr.spec.ts; this pins the geometry and look.
//
// Assumptions: "directly under" = the line starts below the photo's bottom
// edge within GAP_MAX_PX (the mockup's margin is 6px) and inside the photo's
// left and right edges (it belongs to the photo's column on desktop, not
// the text column); "underlined faintly" is checked as underlined (the
// faintness is a colour, left to review against the mockup).

type HeaderProps = {
	recipe: Recipe;
	title: string;
	mediaBaseUrl: string | undefined;
	strip: ReturnType<typeof createRawSnippet>;
};

const CREDIT_FONT_SIZE = '10.5px';
const GAP_MAX_PX = 12;
// Sub-pixel layout can round edges by up to a pixel.
const EDGE_TOLERANCE_PX = 1;

const baseGetLocale = getLocale;
afterEach(() => overwriteGetLocale(baseGetLocale));

const strip = createRawSnippet(() => ({ render: () => '<div data-strip></div>' }));

function withCredit(recipe: Recipe, credited: boolean): Recipe {
	const credit = credited ? apiCredit(CREDITED_RECIPE.credit) : null;
	return { ...recipe, photos: { ...recipe.photos, credit } as Recipe['photos'] };
}

async function renderHeader(credited = true): Promise<HTMLElement> {
	overwriteGetLocale(() => 'en');
	const RecipeHeader = await loadRecipeComponent<HeaderProps>('RecipeHeader');
	const recipe = withCredit(recipeIn('en', 'tortilla', 'gal'), credited);
	const target = stage('padding: 0; background: var(--bg-page)');
	const props = { recipe, title: BETANZOS.en.title, mediaBaseUrl: undefined, strip };
	render(RecipeHeader, { target, props });
	return target;
}

// The hero photo's box: its <picture>, or the placeholder without media.
function hero(root: HTMLElement): HTMLElement {
	const found = root.querySelector<HTMLElement>('picture, .placeholder');
	expect(found, 'got no hero photo').not.toBeNull();
	return found!;
}

function creditLine(root: HTMLElement): HTMLElement {
	const found = root.querySelectorAll<HTMLElement>(`[data-testid="${CREDIT_TEST_IDS.line}"]`);
	expect(found.length, `got ${found.length} credit lines, want 1`).toBe(1);
	return found[0];
}

const box = (el: Element) => el.getBoundingClientRect();

function expectDirectlyUnderHero(root: HTMLElement) {
	const photo = box(hero(root));
	const line = box(creditLine(root));
	const gap = line.top - photo.bottom;
	expect(gap, `got the credit line ${gap}px below the photo`).toBeGreaterThanOrEqual(
		-EDGE_TOLERANCE_PX
	);
	expect(gap, `got the credit line ${gap}px below the photo`).toBeLessThanOrEqual(GAP_MAX_PX);
	expect(line.left, 'want the line inside the photo column').toBeGreaterThanOrEqual(
		photo.left - EDGE_TOLERANCE_PX
	);
	expect(line.left, 'want the line inside the photo column').toBeLessThan(photo.right);
}

function sharedLook() {
	it(`the line is ${CREDIT_FONT_SIZE} in --ink-3`, async () => {
		const line = creditLine(await renderHeader());
		expect(style(line, 'font-size')).toBe(CREDIT_FONT_SIZE);
		expect(style(line, 'color')).toBe(computed('color', 'var(--ink-3)'));
	});

	it('its one link, the author, is underlined and keeps the line colour', async () => {
		const line = creditLine(await renderHeader());
		const links = [...line.querySelectorAll('a')];
		expect(links.length, 'want only the author link').toBe(1);
		for (const link of links) {
			expect(style(link, 'text-decoration-line'), link.textContent ?? '').toContain('underline');
			expect(style(link, 'color'), link.textContent ?? '').toBe(style(line, 'color'));
		}
	});

	it('is visible and reads the credit', async () => {
		const line = creditLine(await renderHeader());
		expect(line.offsetHeight, 'got a zero-height credit line').toBeGreaterThan(0);
		const text = (line.textContent ?? '').replace(/\s+/g, ' ').trim();
		expect(text).toBe(`${CREDIT_COPY.en.photo} ${CREDITED_RECIPE.credit.author}`);
	});
}

describe('RecipeHeader photo credit on mobile (390px)', () => {
	useViewport(390, 844);

	it('sits directly under the hero photo', async () => {
		expectDirectlyUnderHero(await renderHeader());
	});

	sharedLook();
});

describe('RecipeHeader photo credit on desktop (1280px)', () => {
	useViewport(1280, 900);

	it('sits directly under the hero photo, in its column', async () => {
		expectDirectlyUnderHero(await renderHeader());
	});

	sharedLook();
});

describe('RecipeHeader without a credit', () => {
	it('renders no credit line', async () => {
		const root = await renderHeader(false);
		const lines = root.querySelectorAll(`[data-testid="${CREDIT_TEST_IDS.line}"]`);
		expect(lines.length).toBe(0);
	});
});
