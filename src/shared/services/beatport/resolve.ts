import { secondsToString, stringToDate } from "~/shared/utils/datetime";
import { fetch } from "~/shared/utils/fetch";
import { getReleaseType } from "~/shared/utils/music";
import { isDefined } from "~/shared/utils/types";

import type { ReleaseLabel, ResolveFunction, Track } from "../types";
import type {
	BeatportNextData,
	BeatportTrack,
	BeatportTrackPage,
} from "./codec";

const extractNextData = (document_: Document): BeatportNextData => {
	const scriptElement = document_.querySelector("#__NEXT_DATA__");
	if (!scriptElement?.textContent) {
		throw new Error("Could not find __NEXT_DATA__ script tag");
	}

	try {
		return JSON.parse(scriptElement.textContent) as BeatportNextData;
	} catch {
		throw new Error("Failed to parse __NEXT_DATA__ JSON");
	}
};

// Beatport can serve a cached page whose anonymous token has already expired,
// so a fresh load bypasses both the browser and CDN caches.
const loadPage = async (
	url: string,
	fresh = false,
): Promise<BeatportNextData> => {
	const response = await fetch(
		fresh
			? { url, urlParameters: { _: String(Date.now()) }, cache: "no-store" }
			: { url },
	);
	return extractNextData(
		new DOMParser().parseFromString(response, "text/html"),
	);
};

const hasExpiringSession = (nextData: BeatportNextData): boolean => {
	const expires = nextData?.props?.pageProps?.anonSession?.expirationTime;
	return typeof expires === "number" && expires <= Date.now() + 30_000;
};

const isUnauthorized = (error: unknown): boolean =>
	error instanceof Error && /^HTTP 401\b/.test(error.message);

const getTitle = (nextData: BeatportNextData) => {
	const release = nextData?.props?.pageProps?.release;
	const title = release?.release_name ?? release?.name;
	if (typeof title !== "string" || !title.trim()) {
		throw new Error("Could not find Beatport release details");
	}
	return title;
};

const getNames = (artists: { name?: unknown }[] = []): string[] => [
	...new Set(
		artists
			.map(({ name }) => (typeof name === "string" ? name.trim() : ""))
			.filter(Boolean),
	),
];

// Beatport's release artists combine every track artist and remixer, so
// prefer the artists credited on every track.
const getArtists = (nextData: BeatportNextData, tracks: Track[]): string[] => {
	const listed = getNames(nextData?.props?.pageProps?.release?.artists);
	const trackArtists = tracks.map((track) => track.artists ?? []);
	if (trackArtists.length === 0 || trackArtists.some((names) => !names.length))
		return listed;
	const shared = (trackArtists[0] ?? []).filter((name) =>
		trackArtists.every((names) => names.includes(name)),
	);
	if (shared.length) return shared;
	const performers = new Set(trackArtists.flat());
	const remixers = new Set(
		tracks.flatMap((track) => track.credits?.map(({ name }) => name) ?? []),
	);
	return listed.filter((name) => performers.has(name) || !remixers.has(name));
};

const getDate = (nextData: BeatportNextData) => {
	const release = nextData?.props?.pageProps?.release;
	const dateString =
		release?.release_date?.split("T")[0] ?? release?.publish_date;
	if (dateString && Number.isNaN(Date.parse(dateString))) {
		throw new Error("Could not parse Beatport release date");
	}
	return dateString ? stringToDate(dateString) : undefined;
};

const loadTracks = async (
	nextData: BeatportNextData,
): Promise<BeatportTrack[]> => {
	const props = nextData?.props?.pageProps;
	const releaseId = props?.release?.release_id;
	if (releaseId !== undefined) {
		if (!Number.isSafeInteger(releaseId) || releaseId <= 0) {
			throw new Error("Could not parse Beatport release ID");
		}
		const token = props?.anonSession?.access_token;
		if (typeof token !== "string" || !token) {
			throw new Error("Could not find Beatport anonymous session");
		}

		const tracks: BeatportTrack[] = [];
		const ids = new Set<number>();
		let expectedCount = props?.release?.track_count;
		let page = 1;
		let hasNext: boolean;
		do {
			const response = await fetch({
				url: `https://api.beatport.com/v4/catalog/releases/${releaseId}/tracks/`,
				urlParameters: { page: String(page), per_page: "100" },
				headers: { Authorization: `Bearer ${token}` },
			});
			const data = JSON.parse(response) as BeatportTrackPage;
			expectedCount ??= data?.count;
			if (
				!Array.isArray(data?.results) ||
				data.results.length === 0 ||
				!Number.isSafeInteger(data.count) ||
				data.count !== expectedCount ||
				tracks.length + data.results.length > data.count
			) {
				throw new Error("Beatport returned an incomplete tracklist");
			}
			for (const track of data.results) {
				if (
					!track ||
					typeof track.id !== "number" ||
					!Number.isSafeInteger(track.id) ||
					track.id <= 0 ||
					ids.has(track.id)
				) {
					throw new Error("Could not parse Beatport tracklist");
				}
				ids.add(track.id);
			}
			tracks.push(...data.results);
			// Construct subsequent URLs ourselves so the token stays on Beatport.
			hasNext = Boolean(data.next);
			if (hasNext && tracks.length === expectedCount) {
				throw new Error("Beatport returned invalid track pagination");
			}
			page++;
		} while (hasNext);

		if (tracks.length !== expectedCount) {
			throw new Error("Beatport returned an incomplete tracklist");
		}
		return tracks;
	}

	const queries = nextData?.props?.pageProps?.dehydratedState?.queries ?? [];
	const tracksQuery = queries.find(
		(query) => Array.isArray(query.queryKey) && query.queryKey[0] === "tracks",
	);
	const tracks = tracksQuery?.state?.data?.results;
	if (!Array.isArray(tracks) || tracks.length === 0) {
		throw new Error("Could not find Beatport tracklist");
	}
	return [...tracks].reverse();
};

const getTracks = (tracks: BeatportTrack[]): Track[] => {
	return tracks.map((track, index) => {
		if (
			typeof track?.name !== "string" ||
			!track.name.trim() ||
			(track.length_ms !== undefined &&
				(!Number.isFinite(track.length_ms) || track.length_ms < 0))
		) {
			throw new Error(`Could not parse Beatport track ${index + 1}`);
		}
		const position = (index + 1).toString();

		let title = track.name.replace(/\s*feat\..*$/i, "");

		if (track.mix_name && track.mix_name.toLowerCase() !== "original mix") {
			title += ` (${track.mix_name})`;
		}

		const remixerNames = getNames(track.remixers);
		if (remixerNames.length > 0 && !title.includes("(")) {
			title += ` (${remixerNames.join(", ")} Remix)`;
		}
		const credits = remixerNames.map((name) => ({ name, role: "remixer" }));
		const artists = getNames(track.artists);

		let duration: string | undefined;
		if (track.length_ms) {
			duration = secondsToString(track.length_ms / 1000);
		}

		return {
			position,
			title,
			duration,
			...(artists.length ? { artists } : {}),
			...(credits.length ? { credits } : {}),
		};
	});
};

const getCoverArt = (nextData: BeatportNextData) => {
	const release = nextData?.props?.pageProps?.release;
	const imageUrl = release?.image_url ?? release?.image?.uri;
	if (!imageUrl) return [];

	const originalUrl = imageUrl.replace("{w}x{h}", "1400x1400");
	const maxSizeUrl = originalUrl.replace(/\/\d+x\d+\//, "/0x0/");

	return [maxSizeUrl, originalUrl].filter(isDefined);
};

const getLabel = (nextData: BeatportNextData): ReleaseLabel => {
	const release = nextData?.props?.pageProps?.release;

	return {
		name: release?.label?.name,
		catno: release?.catalog_number,
	};
};

export const resolve: ResolveFunction = async (url) => {
	let nextData = await loadPage(url);
	if (hasExpiringSession(nextData)) nextData = await loadPage(url, true);
	const title = getTitle(nextData);
	const date = getDate(nextData);
	let beatportTracks: BeatportTrack[];
	try {
		beatportTracks = await loadTracks(nextData);
	} catch (error) {
		if (!isUnauthorized(error)) throw error;
		nextData = await loadPage(url, true);
		try {
			beatportTracks = await loadTracks(nextData);
		} catch (retryError) {
			if (!isUnauthorized(retryError)) throw retryError;
			throw new Error(
				"Beatport rejected its anonymous session. Try again in a few minutes.",
			);
		}
	}

	const tracks = getTracks(beatportTracks);
	const artists = getArtists(nextData, tracks);
	const type = getReleaseType(title, tracks.length);
	const coverArt = getCoverArt(nextData);
	const label = getLabel(nextData);

	return {
		url,
		title,
		artists,
		date,
		tracks,
		type,
		format: "lossless digital",
		attributes: ["downloadable", "streaming"],
		label,
		coverArt,
	};
};
