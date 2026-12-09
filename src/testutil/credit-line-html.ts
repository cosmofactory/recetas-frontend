import { expect } from 'vitest';
import { decodeAmp, elementsWith, visibleText } from './html';
import { CREDIT_TEST_IDS, EXTERNAL_REL_TOKENS, normaliseSpaces } from './photo-credits-copy';

// Readers for a CNT-6 credit line in server-rendered HTML, shared by the
// Recipe and Credits page SSR specs.

export type Anchor = { href: string; rel: string[]; target: string | null; text: string };

const ANCHOR = /<a\b([^>]*)>([\s\S]*?)<\/a>/g;

const attr = (attrs: string, name: string) =>
	new RegExp(`\\s${name}="([^"]*)"`).exec(attrs)?.[1] ?? null;

// Every <a> in `html`, in document order.
export function anchors(html: string): Anchor[] {
	return [...html.matchAll(ANCHOR)].map(([, attrs, inner]) => ({
		href: decodeAmp(attr(attrs, 'href') ?? ''),
		rel: (attr(attrs, 'rel') ?? '').split(/\s+/).filter(Boolean),
		target: attr(attrs, 'target'),
		text: normaliseSpaces(decodeAmp(visibleText(inner)))
	}));
}

export const readText = (html: string) => normaliseSpaces(decodeAmp(visibleText(html)));

export const creditLines = (html: string) =>
	elementsWith(html, `data-testid="${CREDIT_TEST_IDS.line}"`);

export const creditRows = (html: string) =>
	elementsWith(html, `data-testid="${CREDIT_TEST_IDS.row}"`);

// The one anchor whose text is `text`.
export function anchorNamed(html: string, text: string): Anchor {
	const found = anchors(html).filter((a) => a.text === text);
	const all = anchors(html).map((a) => a.text);
	expect(found.length, `got links ${JSON.stringify(all)}, want one "${text}"`).toBe(1);
	return found[0];
}

// An external credit link: plain, no Referer, no opener.
export function expectExternalRel(anchor: Anchor) {
	for (const token of EXTERNAL_REL_TOKENS) {
		expect(anchor.rel, `got rel="${anchor.rel.join(' ')}" on "${anchor.text}"`).toContain(token);
	}
}
