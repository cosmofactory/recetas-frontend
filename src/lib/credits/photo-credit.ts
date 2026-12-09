import type { components } from '#lib/api/schema.d.ts';

// CNT-6 (D-CNT6-3, D-CNT6-5): what a free photo's full credit shows on the
// Credits page. Licence names are never translated, so nothing here takes a
// locale; the localised words ("cropped", "source") are the page's messages.

export type PhotoCredit = components['schemas']['PhotoCredit'];

export type CreditPart =
	| { kind: 'author'; text: string; href: string }
	| { kind: 'license'; text: string; href: string }
	| { kind: 'cropped' };

// The API's SPDX-style codes (openapi PhotoCredit.license): CC0-1.0,
// PDM-1.0, CC-BY-2.0 … CC-BY-SA-4.0. SA comes first so CC-BY doesn't take it.
const LICENSE_CODE = /^(CC0|PDM|CC-BY-SA|CC-BY)-(\d+\.\d+)$/;

const LICENSE_NAMES: Record<string, string> = {
	CC0: 'CC0',
	PDM: 'Public Domain Mark',
	'CC-BY': 'CC BY',
	'CC-BY-SA': 'CC BY-SA'
};

// A code the contract doesn't list is shown as it is, never dropped.
export function licenseLabel(code: string): string {
	const match = LICENSE_CODE.exec(code);
	if (!match) return code;
	const [, family, version] = match;
	return `${LICENSE_NAMES[family]} ${version}`;
}

// The author links to the photo's source page (D-CNT6-3), not to authorUrl.
export function creditParts(credit: PhotoCredit): CreditPart[] {
	const parts: CreditPart[] = [
		{ kind: 'author', text: credit.author, href: credit.sourceUrl },
		{ kind: 'license', text: licenseLabel(credit.license), href: credit.licenseUrl }
	];
	if (credit.cropped) parts.push({ kind: 'cropped' });
	return parts;
}
