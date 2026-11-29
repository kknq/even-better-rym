import * as storage from "~/shared/utils/storage";

export const spotifyFailuresKey = "spotifySearchFailures";

const isArray = (value: unknown): value is unknown[] => Array.isArray(value);

export const getSpotifyFailures = async (): Promise<unknown[]> => {
	const failures = await storage.get<unknown>(spotifyFailuresKey);
	if (failures === undefined) return [];
	if (!isArray(failures))
		throw new Error("Invalid Spotify diagnostics in storage");
	return failures;
};

export const clearSpotifyFailures = (): Promise<void> =>
	storage.remove(spotifyFailuresKey);
