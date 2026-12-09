<script lang="ts">
	import { page } from '$app/state';
	import PageHead from '#lib/components/PageHead.svelte';
	import CreditRow from '#lib/components/credits/CreditRow.svelte';
	import DishPagesTopBar from '#lib/components/dish/DishPagesTopBar.svelte';
	import { creditsBackPill } from '#lib/components/dish/back-pill.ts';
	import BackPill from '#lib/components/ui/BackPill.svelte';
	import StickyTopBar from '#lib/components/ui/StickyTopBar.svelte';
	import { photosByRecipeKey } from '#lib/credits/credit-thumbs.ts';
	import { localeFromPath } from '#lib/i18n/locales.ts';
	import { typeset } from '#lib/i18n/typeset.ts';
	import { pageTitle } from '#lib/page-title.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { ogImageUrl } from '#lib/seo/og-image.ts';
	import { originTab, type BackOrigin } from '#lib/ui/back-origin.ts';
	import { inAppBack } from '#lib/ui/in-app-back.ts';
	import type { PageProps } from './$types';

	// CNT-6 (D-CNT6-5): the display-serif title, the intro, then one row per
	// credited photo in the API's order. It is opened from a recipe's photo
	// credit (or the mobile home), one level above the recipe (ROUTE_DEPTH):
	// the back links go back to that page, or on a direct load to the home,
	// like the dish pages (mobile StickyTopBar, desktop BackPill).
	let { data }: PageProps = $props();

	// The bar's title appears once the page's own title has scrolled away.
	const BAR_THRESHOLD_PX = 80;

	const lang = $derived(localeFromPath(page.url.pathname));
	let origin = $state<BackOrigin | null>(null);
	const back = inAppBack('credits-back', (next) => (origin = next));
	const pill = $derived(creditsBackPill(origin, lang, data));
	const thumbs = $derived(photosByRecipeKey(data.dishes));
	const title = $derived(m.credits_title());
</script>

<PageHead
	title={pageTitle(title)}
	description={m.credits_intro()}
	image={ogImageUrl({ origin: data.origin })}
/>

<DishPagesTopBar {lang} tab={originTab(origin)} url={page.url} catalog={data} />
<main class="credits page-container">
	<div class="top-bar-slot mobile-only">
		<StickyTopBar
			backHref={pill.href}
			backLabel={m.a11y_back()}
			{title}
			threshold={BAR_THRESHOLD_PX}
			onBack={back}
		/>
	</div>
	<div class="desktop-only">
		<BackPill label={pill.label} href={pill.href} onclick={back} />
	</div>
	<div class="content">
		<h1 class="title">{typeset(title)}</h1>
		<p class="intro">{typeset(m.credits_intro())}</p>
		{#if data.credits.length === 0}
			<p class="empty">{typeset(m.credits_empty())}</p>
		{:else}
			<ul class="rows" role="list">
				{#each data.credits as item (item.recipeKey)}
					<CreditRow
						{item}
						photos={thumbs.get(item.recipeKey) ?? null}
						mediaBaseUrl={data.mediaBaseUrl}
						{lang}
					/>
				{/each}
			</ul>
		{/if}
	</div>
</main>

<style>
	/* The bar sticks to the window, so its slot makes no box of its own. */
	.top-bar-slot {
		display: contents;
	}

	/*
	 * No design beyond the mockup's parts (D-CNT6-5): the Recipe page's
	 * 20px side padding and serif title sizes, the recipe description's
	 * 13px ink-2 intro; a readable column on desktop.
	 */
	.content {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 4px 20px 32px;
	}

	.title {
		margin: 0;
		font: 400 34px / 1.02 var(--font-display);
	}

	.intro,
	.empty {
		margin: 0;
		color: var(--ink-2);
		font-size: 13px;
		line-height: 1.5;
		text-wrap: pretty;
	}

	.rows {
		margin: 8px 0 0;
		padding: 0;
		list-style: none;
	}

	/* The dish pages' desktop column: the pill, then the content (gap 30px). */
	@media (min-width: 860px) {
		.credits {
			display: flex;
			flex-direction: column;
			gap: 30px;
			padding-block: 28px 72px;
		}

		.content {
			gap: 14px;
			max-width: var(--recipe-text-max-width-desktop);
			padding: 0;
		}

		.title {
			font-size: 56px;
			line-height: 1;
		}

		.intro,
		.empty {
			font-size: 17px;
			line-height: 1.55;
		}
	}
</style>
