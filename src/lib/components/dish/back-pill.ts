import { tabLabel } from '#lib/components/home/home-header.ts';
import { hasVariationsPage } from '#lib/content/dish-variations.ts';
import { variationsHref } from '#lib/i18n/localized-href.ts';
import { POPULAR, REGIONAL, tabHref } from '#lib/ui/home-tab.ts';
import type { BackOrigin } from '#lib/ui/back-origin.ts';

export type BackPillLink = { label: string; href: string };

type RecipeNames = { dishKey: string; dishName: string };

type Named = { key: string; name: string };
// The layout's dishes carry their variations, which tell a dish with no
// Variations page (FE-11).
type CatalogDish = Named & { variations?: readonly unknown[] };

// The [lang=lang] layout's lists, which name the page an origin URL is.
export type OriginCatalog = { dishes: readonly CatalogDish[]; regions: readonly Named[] };

// /:lang/dishes/:dishKey or /:lang/regions/:regionKey (and below).
const ORIGIN_PAGE = /^\/[^/]+\/(dishes|regions)\/([^/?#]+)/;

// Stage FE-6 -> Small decisions (desktop prototype dishBack): the home tab
// the page came from, or on a direct load "‹ Popular" to /:lang/?tab=popular.
export function variationsBackPill(origin: BackOrigin | null, lang: string): BackPillLink {
	if (!origin) return { label: tabLabel(POPULAR), href: tabHref(POPULAR, lang) };
	return { label: tabLabel(origin.tab), href: origin.href };
}

// Desktop prototype recipeBack: on a direct load the dish name, to its
// Variations page, or "‹ Popular" for a dish with one variation, which has
// none (FE-11). Else the label names the page the href goes to (stage
// FE-7 -> Small decisions: a search pick can open another dish's recipe):
// a Variations page by its dish, a region by its region, the home by its tab
// (the bare Regional home shows no region, D-FE9-8).
export function recipeBackPill(
	origin: BackOrigin | null,
	recipe: RecipeNames,
	lang: string,
	catalog: OriginCatalog
): BackPillLink {
	if (!origin) return recipeDirectBack(recipe, lang, catalog);
	return originBackPill(origin, catalog);
}

// CNT-6: the Credits page goes back to the page it was opened from (a
// recipe, named by its dish, or the home by its tab); on a direct load to
// the bare home, the mobile back link's target.
export function creditsBackPill(
	origin: BackOrigin | null,
	lang: string,
	catalog: OriginCatalog
): BackPillLink {
	if (!origin) return { label: tabLabel(REGIONAL), href: tabHref(REGIONAL, lang) };
	return originBackPill(origin, catalog);
}

function originBackPill(origin: BackOrigin, catalog: OriginCatalog): BackPillLink {
	return { label: originPageName(origin, catalog) ?? tabLabel(origin.tab), href: origin.href };
}

// Where a recipe's back link goes on a direct load (both layouts).
export function recipeDirectBack(
	recipe: RecipeNames,
	lang: string,
	catalog: OriginCatalog
): BackPillLink {
	const dish = catalog.dishes.find((entry) => entry.key === recipe.dishKey);
	if (dish?.variations && !hasVariationsPage({ variations: dish.variations })) {
		return variationsBackPill(null, lang);
	}
	return { label: recipe.dishName, href: variationsHref(recipe.dishKey, lang) };
}

function originPageName(origin: BackOrigin, catalog: OriginCatalog): string | undefined {
	const match = ORIGIN_PAGE.exec(origin.href);
	if (!match) return undefined;
	return named(match[1] === 'dishes' ? catalog.dishes : catalog.regions, match[2]);
}

function named(list: readonly Named[], key: string): string | undefined {
	return list.find((entry) => entry.key === key)?.name;
}
