import { secondsToString, stringToDate } from "~/shared/utils/datetime";
import { fetch } from "~/shared/utils/fetch";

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
import type { LiveMixtapesNextData } from "./codec";

const attributes: ReleaseAttribute[] = ["downloadable", "streaming"];

const extractNextData = (document_: Document) => {
	const scriptElement = document_.querySelector("#__NEXT_DATA__");
	if (!scriptElement?.textContent) {
		throw new Error("Could not find __NEXT_DATA__ script tag");
	}

	try {
		return JSON.parse(scriptElement.textContent) as LiveMixtapesNextData;
	} catch {
		throw new Error("Failed to parse __NEXT_DATA__ JSON");
	}
};

const getArtists = (nextData: LiveMixtapesNextData) => {
	const mixtape = nextData?.props?.pageProps?.initialMixtape?.data;
	const djs = (mixtape?.djs ?? []).map(({ name }) => name.trim());
	const { artists } = parseArtistCredit(mixtape?.artist ?? "");
	return { artists: artists.length ? artists : djs, djs };
};

const getTracks = (nextData: LiveMixtapesNextData): Track[] => {
	const tracks =
		nextData?.props?.pageProps?.initialMixtape?.included?.tracks ?? [];

	return tracks.map((track, index) => {
		const position = (index + 1).toString();
		const { artists, featured } = parseArtistCredit(track.artist);
		const credits: TrackCredit[] = [
			...getProducerTags(track.title).map((name) => ({
				name,
				role: "producer",
			})),
			...featured.map((name) => ({ name, role: "featured" })),
		];

		// Featured tags stay so they can be suggested, the tracklist strips them.
		const title = stripProducerTags(track.title);

		const duration = track.duration
			? secondsToString(track.duration)
			: undefined;

		return {
			position,
			title,
			duration,
			...(artists.length ? { artists } : {}),
			...(credits.length ? { credits } : {}),
		};
	});
};

export const resolve: ResolveFunction = async (url) => {
	const response = await fetch({ url });
	const document_ = new DOMParser().parseFromString(response, "text/html");
	const nextData = extractNextData(document_);

	const title = nextData?.props?.pageProps?.initialMixtape?.data?.title;
	const { artists, djs } = getArtists(nextData);
	const compilation = !nextData?.props?.pageProps?.initialMixtape?.data?.artist;
	const date = nextData?.props?.pageProps?.initialMixtape?.data?.release_date
		? stringToDate(nextData.props.pageProps.initialMixtape.data.release_date)
		: undefined;
	const publishDate = nextData?.props?.pageProps?.initialMixtape?.data?.uploaded
		? stringToDate(nextData.props.pageProps.initialMixtape.data.uploaded)
		: undefined;
	const tracks = getTracks(nextData);
	const mixtape = nextData?.props?.pageProps?.initialMixtape?.data;
	// Artist mixtapes list LiveMixtapes distribution accounts as DJs.
	const hosts = compilation
		? djs.filter(Boolean).map((name) => ({ name, role: "host" }))
		: [];
	const releaseCredits = [
		...new Map(
			[
				...hosts,
				...parseDescriptionCredits(mixtape?.description ?? "", { html: true }),
			].map((credit) => [
				JSON.stringify([credit.name.toLowerCase(), credit.role]),
				credit,
			]),
		).values(),
	];
	const coverArt = nextData?.props?.pageProps?.initialMixtape?.data?.cover
		? [nextData.props.pageProps.initialMixtape.data.cover]
		: [];

	return {
		url,
		title,
		artists,
		date,
		publishDate,
		type: "mixtape",
		format: "digital file",
		attributes,
		tracks,
		coverArt,
		...(releaseCredits.length ? { releaseCredits } : {}),
	};
};
