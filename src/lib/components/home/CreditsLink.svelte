<script lang="ts">
	import TextButton from '#lib/components/ui/TextButton.svelte';
	import { creditsHref } from '#lib/i18n/localized-href.ts';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
</script>

<!--
	CNT-6 (D-CNT6-5): there is no footer, so the Credits page is linked under
	the about block. Mobile only (owner, 2026-12-09): the desktop home must
	fit the viewport, and desktop reaches it from the recipe credit lines.
-->
<div class="credits-link mobile-only">
	<TextButton label={m.credits_title()} href={creditsHref(getLocale())} size="small" />
</div>

<style>
	/* The about block's own 10px gap (space.4), and its 4px text inset. */
	.credits-link {
		margin-top: 10px;
		padding-inline: 4px;
	}
</style>
