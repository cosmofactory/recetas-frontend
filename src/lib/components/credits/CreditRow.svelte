<script lang="ts">
	import type { components } from '#lib/api/schema.d.ts';
	import Photo from '#lib/components/Photo.svelte';
	import { variationPlace } from '#lib/content/variation-place.ts';
	import { DOT_SEPARATOR } from '#lib/i18n/format.ts';
	import type { Locale } from '#lib/i18n/locales.ts';
	import { typeset } from '#lib/i18n/typeset.ts';
	import CreditLine from './CreditLine.svelte';

	// CNT-6 (D-CNT6-5): one credited photo: its thumbnail, the dish name,
	// "{place} · {variation}" and the full credit. The row's id is the
	// recipeKey, the anchor the recipe page's credit line links to.
	type Props = {
		item: components['schemas']['CreditedPhoto'];
		photos: components['schemas']['Photos'] | null;
		mediaBaseUrl: string | undefined;
		lang: Locale;
	};

	let { item, photos, mediaBaseUrl, lang }: Props = $props();

	const THUMB_SIZES = '56px';
</script>

<li class="row" id={item.recipeKey} data-testid="photo-credit-row">
	<span class="thumb" data-testid="photo-credit-thumb">
		<Photo {photos} role="thumb" sizes={THUMB_SIZES} alt="" baseUrl={mediaBaseUrl} />
	</span>
	<div class="text">
		<h2 class="dish">{typeset(item.dishName)}</h2>
		<p class="place">
			{typeset(variationPlace(item, lang))}{DOT_SEPARATOR}{typeset(item.name)}
		</p>
		<CreditLine credit={item.credit} />
	</div>
</li>

<style>
	/*
	 * The mockup's row (D-CNT6-5); spacing, the serif name and the place line
	 * follow the region list's row (RegionDishRow, Mobile README -> Region
	 * sheet), whose thumb radius and hairline it shares.
	 */
	.row {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 11px 0;
		border-bottom: 1px solid var(--border-hairline);
	}

	/* A #recipeKey deep link lands below the mobile sticky top bar. */
	@media not all and (min-width: 860px) {
		.row {
			scroll-margin-top: var(--sticky-top-bar-height);
		}
	}

	.thumb {
		flex: none;
		width: var(--credit-thumb-size);
		height: var(--credit-thumb-size);
		overflow: hidden;
		border-radius: var(--radius-thumb);
	}

	.text {
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 3px;
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.dish {
		margin: 0;
		font: 400 19px / 1.15 var(--font-display);
	}

	.place {
		margin: 0;
		color: var(--ink-2);
		font-size: 11.5px;
		line-height: 1.35;
	}
</style>
