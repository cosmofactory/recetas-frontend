import { catalog } from '#lib/server/catalog.ts';
import { orHttpError } from '#lib/server/load-errors.ts';
import type { PageServerLoad } from './$types';

// CNT-6 (D-CNT6-5): every credited photo; the thumbnails come from the
// [lang=lang] layout's dishes.
export const load: PageServerLoad = async (event) => {
	const credits = await orHttpError(catalog().listPhotoCredits(event.params.lang), event);
	return { credits };
};
