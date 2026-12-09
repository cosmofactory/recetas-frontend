import type { CreditedPhoto, Dish, PhotoCredit, Photos, RegionDetail } from './catalog-source.ts';
import { log } from './log.ts';

// A free photo's credit (CNT-6) puts its URLs in the page as link hrefs, so
// it is checked once here, where API and bundle data enter the app, like a
// region's tileColor: the source page and the licence deed must be https,
// the author's page http or https. A credit that fails is logged and becomes
// null, so the photo shows no credit line and no Credits row.

const HTTPS: readonly string[] = ['https:'];
const HTTP_OR_HTTPS: readonly string[] = ['http:', 'https:'];

function hasProtocol(url: string, allowed: readonly string[]): boolean {
	const parsed = URL.parse(url);
	return parsed !== null && allowed.includes(parsed.protocol);
}

function isValidCredit(credit: PhotoCredit): boolean {
	return (
		hasProtocol(credit.sourceUrl, HTTPS) &&
		hasProtocol(credit.licenseUrl, HTTPS) &&
		(credit.authorUrl === null || hasProtocol(credit.authorUrl, HTTP_OR_HTTPS))
	);
}

// `owner` names the photo in the log: a dish key or a recipeKey.
export function validCredit(credit: PhotoCredit | null, owner: string): PhotoCredit | null {
	if (credit === null || isValidCredit(credit)) return credit;
	log.error('invalid photo credit', {
		owner,
		source_url: credit.sourceUrl,
		license_url: credit.licenseUrl,
		author_url: credit.authorUrl
	});
	return null;
}

// A body without photos breaks the contract elsewhere; it passes through here.
export function withValidCredit<T extends { photos: Photos }>(item: T, owner: string): T {
	const current = item.photos?.credit ?? null;
	const credit = validCredit(current, owner);
	if (credit === current) return item;
	return { ...item, photos: { ...item.photos, credit } };
}

export function withValidDishCredits(dish: Dish): Dish {
	return {
		...withValidCredit(dish, dish.key),
		variations: dish.variations.map((v) => withValidCredit(v, v.recipeKey))
	};
}

export function withValidRegionCredits(region: RegionDetail): RegionDetail {
	return { ...region, variations: region.variations.map((v) => withValidCredit(v, v.recipeKey)) };
}

// GET /v1/photo-credits: an item whose credit fails has nothing to credit.
export function validCreditedPhotos(credits: CreditedPhoto[]): CreditedPhoto[] {
	return credits.filter((item) => validCredit(item.credit, item.recipeKey) !== null);
}
