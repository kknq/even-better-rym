import { secondsToString, stringToDate } from "~/shared/utils/datetime";
import { fetch } from "~/shared/utils/fetch";
import { getReleaseType } from "~/shared/utils/music";
import { isDefined } from "~/shared/utils/types";

import type { ReleaseLabel, ResolveFunction } from "../types";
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

const getTitle = (nextData: BeatportNextData) => {
	const release = nextData?.props?.pageProps?.release;
	const title = release?.release_name ?? release?.name;
	if (typeof title !== "string" || !title.trim()) {
		throw new Error("Could not find Beatport release details");
	}
	return title;
};

const getArtists = (nextData: BeatportNextData) => {
	const artists = nextData?.props?.pageProps?.release?.artists ?? [];
	return artists.map((artist) => artist.name).filter(isDefined);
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

const getTracks = (tracks: BeatportTrack[], releaseArtists: string[]) => {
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

		const remixers = track.remixers ?? [];
		if (remixers.length > 0) {
			const remixerNames = remixers.map((remixer) => remixer.name).join(", ");
			if (!title.includes("(")) {
				title += ` (${remixerNames} Remix)`;
			}
		}

		const trackArtists = track.artists ?? [];
		if (
			trackArtists.length > 0 &&
			trackArtists.map((artist) => artist.name).join(", ") !==
				releaseArtists.join(", ")
		) {
			const artistNames = trackArtists.map((artist) => artist.name).join(", ");
			title = `${artistNames} - ${title}`;
		}

		let duration: string | undefined;
		if (track.length_ms) {
			duration = secondsToString(track.length_ms / 1000);
		}

		return { position, title, duration };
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
	const response = await fetch({ url });
	const document_ = new DOMParser().parseFromString(response, "text/html");

	// Extract and parse the Next.js data
	const nextData = extractNextData(document_);

	const title = getTitle(nextData);
	const artists = getArtists(nextData);
	const date = getDate(nextData);
	const tracks = getTracks(await loadTracks(nextData), artists);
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
