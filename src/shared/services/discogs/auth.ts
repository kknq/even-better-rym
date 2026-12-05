export const getDiscogsAuthHeaders = (): { Authorization: string } => {
	const key: unknown = import.meta.env.VITE_DISCOGS_KEY;
	const secret: unknown = import.meta.env.VITE_DISCOGS_SECRET;
	if (
		typeof key !== "string" ||
		!key.trim() ||
		typeof secret !== "string" ||
		!secret.trim()
	) {
		throw new Error(
			"Discogs application credentials are missing. Set VITE_DISCOGS_KEY and VITE_DISCOGS_SECRET and rebuild the extension.",
		);
	}

	return {
		Authorization: `Discogs key=${key.trim()}, secret=${secret.trim()}`,
	};
};
