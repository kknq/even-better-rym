import { chunkArray } from "~/shared/utils/array";
import {
	ONE_MINUTE_MS,
	secondsToString,
	stringToDate,
} from "~/shared/utils/datetime";
import { fetch } from "~/shared/utils/fetch";
import { getReleaseType } from "~/shared/utils/music";
import {
	getProducerTags,
	parseArtistCredit,
	parseDescriptionCredits,
	stripProducerTags,
} from "../credit-text";
import type {
	ReleaseAttribute,
	ResolveFunction,
	Track,
	TrackCredit,
} from "../types";
import { requestToken } from "./auth";
import type { MusicObject, TrackObject } from "./codecs";

const splitWriters = (names: string): string[] =>
	names
		.split(/\s*[,;/]\s*|\s+&\s+|\s+and\s+/i)
		.map((name) => name.trim())
		.filter(Boolean);

const dedupeCredits = (credits: TrackCredit[]): TrackCredit[] => [
	...new Map(
		credits.map((credit) => [
			JSON.stringify([credit.name.toLowerCase(), credit.role]),
			credit,
		]),
	).values(),
];

const formatTrack = ({
	title = "",
	duration,
	license,
	description,
	publisher_metadata: metadata,
}: TrackObject): Track & { cc: boolean } => {
	const { artists, featured } = parseArtistCredit(metadata?.artist ?? "");
	const credits = dedupeCredits([
		...getProducerTags(title).map((name) => ({ name, role: "producer" })),
		...featured.map((name) => ({ name, role: "featured" })),
		...splitWriters(metadata?.writer_composer ?? "").flatMap((name) => [
			{ name, role: "writer" },
			{ name, role: "composer" },
		]),
		...parseDescriptionCredits(description ?? ""),
	]);
	return {
		title: stripProducerTags(title),
		duration: secondsToString(duration / 1000),
		cc: license.startsWith("cc-by"),
		...(artists.length ? { artists } : {}),
		...(credits.length ? { credits } : {}),
	};
};

// The uploader is often a label or label-run account or something entirely random,
// so prefer the artists in the tracks' release metadata that every track shares.
const getReleaseArtists = (tracks: Track[], uploader: string): string[] => {
	const trackArtists = tracks.map((track) => track.artists ?? []);
	const shared = (trackArtists[0] ?? []).filter((name) =>
		trackArtists.every((names) => names.includes(name)),
	);
	return shared.length ? shared : [uploader];
};

const getTracks = async (
	data: MusicObject,
	token: string,
): Promise<(Track & { cc: boolean })[]> => {
	if (data.kind === "track") return [formatTrack(data)];

	const fullTrackResults = await Promise.all(
		chunkArray(
			data.tracks.filter((track) => !track.title).map((track) => track.id),
			15,
		).map(
			async (ids) =>
				JSON.parse(
					await fetch({
						url: "https://api-v2.soundcloud.com/tracks",
						urlParameters: { ids: ids.join(","), client_id: token },
					}),
				) as TrackObject[],
		),
	);
	const fullTracks = fullTrackResults.flat();

	const tracks = await Promise.all(
		data.tracks
			.map(
				(track) =>
					[
						track.id,
						track.title ? track : fullTracks.find(({ id }) => id === track.id),
					] as const,
			)
			.map(
				async ([id, track]) =>
					track ??
					(JSON.parse(
						await fetch({
							url: `https://api-v2.soundcloud.com/tracks/${id}`,
							urlParameters: { client_id: token },
						}),
					) as TrackObject),
			),
	);

	return tracks.map(formatTrack);
};

const withExtension = (url: string, extension: string) => {
	const withoutExtension = url.slice(0, url.lastIndexOf("."));
	return `${withoutExtension}.${extension}`;
};

const getCoverArt = (data: MusicObject) => {
	const extensions = ["png", "jpg", "jpeg", "gif"];
	const withAllExtensions = (url: string) =>
		extensions.map((extension) => withExtension(url, extension));

	const urls: string[] = [];

	if (data.artwork_url) {
		urls.push(
			data.artwork_url.replace("-large", "-original"),
			data.artwork_url.replace("-large", "-t500x500"),
			data.artwork_url,
		);
	}

	if (data.kind === "playlist") {
		for (const track of data.tracks) {
			if (track.artwork_url) {
				urls.push(
					track.artwork_url.replace("-large", "-original"),
					track.artwork_url.replace("-large", "-t500x500"),
					track.artwork_url,
				);
			}
		}
	}

	return urls.flatMap((url) => withAllExtensions(url));
};

export const resolve: ResolveFunction = async (url) => {
	const token = await requestToken();
	if (!token) throw new Error("Could not find client id");

	const response = JSON.parse(
		await fetch({
			url: "https://api-v2.soundcloud.com/resolve",
			urlParameters: { url, client_id: token },
		}),
	) as MusicObject;

	const url_ = response.permalink_url;
	const title = stripProducerTags(response.title ?? "");
	const date = stringToDate(response.display_date);
	const tracks = await getTracks(response, token);
	const artists = getReleaseArtists(tracks, response.user.username);
	const releaseCredits =
		response.kind === "playlist"
			? parseDescriptionCredits(response.description ?? "")
			: [];
	let type = getReleaseType(title, tracks.length);
	const coverArt = getCoverArt(response);

	const isLongTrack =
		response.kind === "track" && response.duration >= 20 * ONE_MINUTE_MS;
	if (isLongTrack) {
		type = "dj mix";
	}

	const attributes: ReleaseAttribute[] = ["streaming"];

	const downloadable = response.kind === "track" && response.downloadable;
	if (downloadable) {
		attributes.push("downloadable");
	}

	if (tracks.every((track) => track.cc)) {
		attributes.push("creative commons");
	}

	return {
		url: url_,
		title,
		artists,
		date,
		type,
		format: "digital file",
		attributes,
		tracks,
		coverArt,
		...(releaseCredits.length ? { releaseCredits } : {}),
	};
};
