export const getYouTubeKey = (): string => {
	const key: unknown = import.meta.env.VITE_YOUTUBE_KEY;
	if (typeof key !== "string" || !key.trim()) {
		throw new Error(
			"YouTube API key is missing. Set VITE_YOUTUBE_KEY and rebuild the extension.",
		);
	}

	return key.trim();
};
