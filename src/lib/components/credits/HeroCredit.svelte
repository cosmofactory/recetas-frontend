<script lang="ts">
	import { typeset } from '#lib/i18n/typeset.ts';
	import { creditsHref } from '#lib/i18n/localized-href.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';

	// CNT-6 (D-CNT6-5, owner change 2026-12-09): "Photo: {author}", the author
	// linking to the photo's row on the Credits page, which carries the
	// licence, "cropped" and the source. The link is inline in its line of
	// text (WCAG 2.5.8 inline exception), so it has no 44px extension.
	type Props = { author: string; recipeKey: string };

	let { author, recipeKey }: Props = $props();
</script>

<p class="hero-credit" data-testid="photo-credit">
	{typeset(m.credits_photo())}
	<a href={creditsHref(getLocale(), recipeKey)}>{author}</a>
</p>

<style>
	.hero-credit {
		margin: var(--credit-hero-gap) 0 0;
		color: var(--ink-3);
		font-size: var(--credit-font-size);
	}

	a {
		color: inherit;
		text-decoration-color: var(--credit-underline);
	}
</style>
