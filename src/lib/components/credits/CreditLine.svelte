<script lang="ts">
	import { creditParts, type PhotoCredit } from '#lib/credits/photo-credit.ts';
	import { DOT_SEPARATOR } from '#lib/i18n/format.ts';
	import { typeset } from '#lib/i18n/typeset.ts';
	import { m } from '#lib/paraglide/messages.js';

	// CNT-6 (D-CNT6-3, D-CNT6-5): a Credits row's full credit, "{author} ·
	// {licence} · cropped · source". The author and "source" link to the
	// photo's page, the licence to its deed: plain external anchors that send
	// no Referer and give the page no opener. They are inline in a line of
	// text (WCAG 2.5.8 inline exception), so they have no 44px extension.
	type Props = { credit: PhotoCredit };

	let { credit }: Props = $props();

	const EXTERNAL_REL = 'noopener noreferrer';
	const parts = $derived(creditParts(credit));
</script>

<p class="credit-line" data-testid="photo-credit">
	{#each parts as part, i (part.kind)}
		{#if i > 0}{DOT_SEPARATOR}{/if}
		{#if part.kind === 'cropped'}
			{typeset(m.credits_cropped())}
		{:else}
			<a href={part.href} rel={EXTERNAL_REL}>{part.text}</a>
		{/if}
	{/each}
	{DOT_SEPARATOR}
	<a href={credit.sourceUrl} rel={EXTERNAL_REL}>{typeset(m.credits_source())}</a>
</p>

<style>
	.credit-line {
		margin: 0;
		color: var(--ink-3);
		font-size: var(--credit-font-size);
	}

	a {
		color: inherit;
		text-decoration-color: var(--credit-underline);
	}
</style>
