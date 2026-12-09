import { describe, expect, it } from 'vitest';
import { loadExport } from '../../testutil/load-export';
import { LICENSE_LABELS } from '../../testutil/photo-credits-copy';
import {
	apiCredit,
	CREDITED_VARIATIONS,
	UNCROPPED_RECIPE,
	type ApiCredit
} from '../../testutil/credited-bundle';

// CNT-6 (D-CNT6-3, D-CNT6-5): the pure logic behind every credit line, in
// one module, src/lib/credits/photo-credit.ts. Decisions pinned here:
// - `licenseLabel(code)`: the name the site shows for the API's SPDX-style
//   code (openapi PhotoCredit.license: CC0-1.0, PDM-1.0, CC-BY(-SA)-2.0..4.0),
//   the same in every locale (it takes no locale). Assumption: a code the
//   contract doesn't list (the mock source doesn't validate the bundle) is
//   shown as it is, never dropped.
// - `creditParts(credit)`: what a credit line shows, in order: the author
//   linked to the photo's source page (`sourceUrl`; D-CNT6-3 "the author
//   links to the source page", not `authorUrl`), the licence label linked to
//   its deed (`licenseUrl`), then "cropped" only when `cropped`. The
//   localised words ("Photo:", "cropped", "All photo credits", "source")
//   are the components' messages, not part of this logic.

type CreditPart =
	| { kind: 'author'; text: string; href: string }
	| { kind: 'license'; text: string; href: string }
	| { kind: 'cropped' };

const MODULE = 'src/lib/credits/photo-credit.ts';

const licenseLabel = () => loadExport<(code: string) => string>(MODULE, 'licenseLabel');
const creditParts = () => loadExport<(credit: ApiCredit) => CreditPart[]>(MODULE, 'creditParts');

describe('licenseLabel', () => {
	for (const { code, label } of LICENSE_LABELS) {
		it(`${code} -> "${label}"`, async () => {
			const got = (await licenseLabel())(code);
			expect(got, `got "${got}", want "${label}"`).toBe(label);
		});
	}

	it('shows a code the contract does not list as it is', async () => {
		expect((await licenseLabel())('CC-BY-NC-4.0')).toBe('CC-BY-NC-4.0');
	});
});

describe('creditParts', () => {
	const cropped = apiCredit(CREDITED_VARIATIONS[0].credit);

	it('a cropped photo: author -> sourceUrl, licence label -> licenseUrl, then cropped', async () => {
		const got = (await creditParts())(cropped);
		expect(got).toEqual<CreditPart[]>([
			{ kind: 'author', text: 'Juan Emilio Prades Bel', href: cropped.sourceUrl },
			{ kind: 'license', text: 'CC BY-SA 4.0', href: cropped.licenseUrl },
			{ kind: 'cropped' }
		]);
	});

	it('an uncropped photo has no cropped part', async () => {
		const credit = apiCredit(UNCROPPED_RECIPE.credit);
		const got = (await creditParts())(credit);
		expect(got.map((part) => part.kind)).toEqual(['author', 'license']);
	});

	it('the author links to the source page even when the author has a page', async () => {
		const credit = apiCredit(UNCROPPED_RECIPE.credit);
		expect(credit.authorUrl, 'fixture: want an authorUrl').not.toBeNull();
		const author = (await creditParts())(credit).find((part) => part.kind === 'author');
		expect(author).toEqual({ kind: 'author', text: credit.author, href: credit.sourceUrl });
	});

	it('keeps the author as written (accents, ampersands)', async () => {
		for (const { credit } of CREDITED_VARIATIONS) {
			const author = (await creditParts())(apiCredit(credit)).find((p) => p.kind === 'author');
			expect(author && 'text' in author ? author.text : undefined).toBe(credit.author);
		}
	});

	it('the public-domain mark keeps its full name', async () => {
		const pdm = apiCredit(CREDITED_VARIATIONS[2].credit);
		const license = (await creditParts())(pdm).find((part) => part.kind === 'license');
		expect(license).toEqual({
			kind: 'license',
			text: 'Public Domain Mark 1.0',
			href: pdm.licenseUrl
		});
	});
});
