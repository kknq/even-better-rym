export type LoadedImages<T> = {
	images: T[];
	sourceUrl: string;
};

export const createSecondaryImageLoader = <T>(
	load: () => Promise<LoadedImages<T> | undefined>,
): (() => Promise<LoadedImages<T> | undefined>) => {
	let cachedImages: LoadedImages<T> | undefined;
	let imageRequest: Promise<LoadedImages<T> | undefined> | undefined;

	return () => {
		if (cachedImages) return Promise.resolve(cachedImages);
		imageRequest ??= load()
			.then((result) => {
				if (result?.images.length) {
					cachedImages = result;
				} else {
					imageRequest = undefined;
				}
				return result;
			})
			.catch((error: unknown) => {
				imageRequest = undefined;
				throw error;
			});
		return imageRequest;
	};
};
