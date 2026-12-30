import { withCache } from "~/shared/utils/cache";

import { callApi, getAppId } from "./api";
import { QOBUZ_ALBUM_REGEX } from "./regex";

const DAY = 86_400_000;

// Cached separately so several lookups on one page share one bootstrap.
const getCachedAppId = withCache("qobuz-app-id", () => getAppId(), DAY);

const albumId = (url: string): string | undefined => {
	const match = QOBUZ_ALBUM_REGEX.exec(url);
	return match?.[1] ?? match?.[2];
};

type Availability = "available" | "missing" | "unknown";

// Qobuz's metadata API answers from the catalog of the caller's location, so
// an album ID from another country's catalog returns 404.
const checkAvailability = async (url: string): Promise<Availability> => {
	const id = albumId(url);
	if (!id) return "unknown";
	try {
		await callApi(await getCachedAppId(), "album/get", {
			album_id: id,
			limit: "1",
		});
		return "available";
	} catch (error) {
		return error instanceof Error && /^HTTP 404\b/.test(error.message)
			? "missing"
			: "unknown";
	}
};

// Availability depends on where the user is, so it is only remembered for the
// current page instead of being stored where another location could reuse it.
const availability = new Map<string, Promise<Availability>>();

const getAvailability = (url: string): Promise<Availability> => {
	let result = availability.get(url);
	if (!result) {
		result = checkAvailability(url);
		availability.set(url, result);
		void result.then((value) => {
			if (value === "unknown") availability.delete(url);
		});
	}
	return result;
};

// Only a confirmed missing album counts as unavailable; failed checks keep the link.
export const isAvailable = async (url: string): Promise<boolean> =>
	(await getAvailability(url)) !== "missing";

export type CatalogAlbum = {
	id: string;
	title: string;
	artists: string[];
	trackCount?: number;
};

type ApiAlbum = {
	id?: unknown;
	title?: unknown;
	version?: unknown;
	tracks_count?: unknown;
	artist?: { name?: unknown };
	artists?: { name?: unknown; roles?: unknown }[];
};

const readAlbum = (album: ApiAlbum): CatalogAlbum[] => {
	if (typeof album.id !== "string" || typeof album.title !== "string")
		return [];
	const version =
		typeof album.version === "string" && album.version.trim()
			? ` (${album.version.trim()})`
			: "";
	const names = [
		album.artist?.name,
		...(album.artists ?? [])
			.filter(
				(artist) =>
					Array.isArray(artist.roles) && artist.roles.includes("main-artist"),
			)
			.map((artist) => artist.name),
	].filter((name): name is string => typeof name === "string");
	return [
		{
			id: album.id,
			title: `${album.title}${version}`,
			artists: [...new Set(names)],
			...(typeof album.tracks_count === "number"
				? { trackCount: album.tracks_count }
				: {}),
		},
	];
};

// Searches the catalog of the user's location.
export const searchCatalog = async (query: string): Promise<CatalogAlbum[]> => {
	const data = (await callApi(await getCachedAppId(), "album/search", {
		query,
		limit: "25",
	})) as { albums?: { items?: ApiAlbum[] } };
	return (data.albums?.items ?? []).flatMap(readAlbum);
};
