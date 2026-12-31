import { asArray } from "~/shared/utils/array";
import { stringToDate } from "~/shared/utils/datetime";
import { fetch } from "~/shared/utils/fetch";
import { getReleaseType } from "~/shared/utils/music";
import { isDefined } from "~/shared/utils/types";

import type { ResolveFunction, Track } from "../types";

const getTitle = (document_: Document) => {
	// .song_name is misleading, it actually contains the album title
	return document_
		.querySelector(".song_name")
		?.childNodes[2]?.nodeValue?.trim();
};

const getArtists = (document_: Document) => {
	return [...document_.querySelectorAll(".section_info .info .artist a")]
		.map((element) => element.textContent?.trim())
		.filter(isDefined);
};

const getDate = (document_: Document) => {
	const dateString =
		document_.querySelectorAll(".section_info .meta dd").item(0)?.textContent ??
		undefined;

	return dateString ? stringToDate(dateString) : undefined;
};

const getTracks = (document_: Document): Track[] =>
	[...document_.querySelectorAll(".d_song_list tbody > tr")].map((element) => {
		const position = element.querySelector(".rank")?.textContent?.trim();
		const title = element.querySelector(".ellipsis a")?.textContent?.trim();
		// Each artist link is repeated inside a hidden .checkEllipsis span.
		const artists = [
			...new Set(
				[...element.querySelectorAll(".ellipsis.rank02 > a")]
					.map((artist) => artist.textContent?.trim())
					.filter(isDefined),
			),
		];
		const songId = element.querySelector<HTMLInputElement>(
			'input[name="input_check"]',
		)?.value;

		return {
			position,
			title,
			...(artists.length ? { artists } : {}),
			...(songId && /^\d+$/.test(songId)
				? {
						creditsUrl: `https://www.melon.com/song/detail.htm?songId=${songId}`,
					}
				: {}),
		};
	});

const getType = (
	document_: Document,
	title: string | undefined,
	numberOfTracks: number,
) => {
	const type = document_
		.querySelector(".info .gubun")
		?.textContent?.trim()
		.slice(1, -1);

	switch (type) {
		case "싱글":
			return "single";
		case "EP":
			return "ep";
		case "정규":
			return "album";
		default:
			return getReleaseType(title, numberOfTracks);
	}
};

const getCoverArt = (document_: Document) => {
	const url =
		document_.querySelector<HTMLImageElement>(".image_typeAll img")?.src ??
		undefined;

	if (!url) return undefined;

	// resize the image to a higher res version
	return url
		.replace("_500.jpg", "_1000.jpg")
		.replace("/resize/282/quality/80/optimize", "/quality/80/optimize");
};

export const resolve: ResolveFunction = async (url) => {
	const response = await fetch({ url });
	const document_ = new DOMParser().parseFromString(response, "text/html");

	const title = getTitle(document_);
	const artists = getArtists(document_);
	const date = getDate(document_);
	const tracks = getTracks(document_);
	const type = getType(document_, title, tracks.length);
	const coverArt = asArray(getCoverArt(document_));

	return {
		url,
		title,
		artists,
		date,
		tracks,
		type,
		format: "digital file",
		attributes: ["downloadable", "streaming"],
		coverArt,
	};
};
