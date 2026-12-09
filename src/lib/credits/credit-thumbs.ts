import type { components } from '#lib/api/schema.d.ts';

type Dish = components['schemas']['Dish'];
type Photos = components['schemas']['Photos'];

// The Credits page's thumbnails: the API's CreditedPhoto has no photo keys,
// so each row's photos come from the layout's dishes, by recipeKey.
export function photosByRecipeKey(dishes: readonly Dish[]): Map<string, Photos> {
	return new Map(dishes.flatMap((dish) => dish.variations.map((v) => [v.recipeKey, v.photos])));
}
