import type { CreditedPhoto, Dish } from '../catalog-source.ts';

// GET /v1/photo-credits from the mapped dishes (already in display order,
// their variations in region order): every variation with a credited photo.
// Dish-level credits are left out; the list is per variation (CNT-6).
export function creditedPhotos(dishes: Dish[]): CreditedPhoto[] {
	return dishes.flatMap((dish) => dish.variations.flatMap((v) => creditedItem(dish, v)));
}

function creditedItem(dish: Dish, variation: Dish['variations'][number]): CreditedPhoto[] {
	const { credit } = variation.photos;
	if (!credit) return [];
	return [
		{
			dishKey: dish.key,
			dishName: dish.name,
			dishNameEs: dish.nameEs,
			regionKey: variation.regionKey,
			regionName: variation.regionName,
			variationSlug: variation.variationSlug,
			recipeKey: variation.recipeKey,
			name: variation.name,
			nameEs: variation.nameEs,
			credit
		}
	];
}
