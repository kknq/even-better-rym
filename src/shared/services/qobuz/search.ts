import { fetch } from "~/shared/utils/fetch";

import {
	getSearchArtists,
	isAlternateSearchTitle,
	isEpTitle,
	normalizeSearchArtist,
	normalizeSearchTitle,
	withSearchTitleVariants,
} from "../search-matching";
import type { SearchFunction } from "../types";

type SearchMetadata = Parameters<SearchFunction>[0];
type TitleMatch = "exact" | "alternate";

// Returns how a Qobuz result's title matches the searched one, or undefined if it doesn't.
const matchTitle = (
	candidate: string,
	{ title, releaseType }: SearchMetadata,
): TitleMatch | undefined => {
	if (
		normalizeSearchTitle(candidate) === normalizeSearchTitle(title) ||
		isEpTitle(candidate, title, releaseType)
	) {
		return "exact";
	}
	if (isAlternateSearchTitle(candidate, title)) {
		return "alternate";
	}
	return undefined;
};

const searchTitle: SearchFunction = async (metadata) => {
	const { artist, artistAlias, title, releaseType } = metadata;
	const query = `${artist} ${title}`.replace(/\//g, " ");
	const normalized = query
		.normalize("NFKD")
		.replace(/\p{M}/gu, "")
		.replace(/ø/gi, "o")
		.replace(/\p{P}/gu, " ")
		.replace(/\s+/g, " ")
		.trim();
	const queries =
		normalized && normalized !== query ? [query, normalized] : [query];
	let alternateUrl: string | undefined;
	for (const candidate of queries) {
		const response = await fetch({
			url: `https://www.qobuz.com/us-en/search/albums/${encodeURIComponent(candidate)}`,
			method: "GET",
		});

		const html = new DOMParser().parseFromString(response, "text/html");
		const links = html.querySelectorAll<HTMLAnchorElement>(
			'#release-card-list a[href*="/us-en/album/"], [id^="release-card-list-"] a[href*="/us-en/album/"]',
		);
		const artistNames = new Set(
			getSearchArtists(artist, artistAlias).map(normalizeSearchArtist),
		);
		let unknownTrackCount: string | undefined;
		for (const link of links) {
			const titleMatch = matchTitle(link.textContent?.trim() ?? "", metadata);
			if (!titleMatch) continue;
			const card =
				link.closest<HTMLElement>('[id^="release-card-release-card-list-"]') ??
				link;
			const candidateArtist = card.querySelector<HTMLAnchorElement>(
				'a[href*="/interpreter/"]',
			)?.textContent;
			const hasMatchingArtist = candidateArtist
				? artistNames.has(normalizeSearchArtist(candidateArtist))
				: false;
			if (candidateArtist && !hasMatchingArtist) continue;
			// A title missing its translation is only trusted with the artist shown.
			if (titleMatch === "alternate" && !hasMatchingArtist) continue;
			const trackCount = [...card.querySelectorAll("span")]
				.map((element) =>
					/^(\d+)\s+tracks?$/i.exec(element.textContent?.trim() ?? ""),
				)
				.find((match) => match !== null);
			if (
				(releaseType === "album" || releaseType === "ep") &&
				trackCount?.[1] === "1"
			)
				continue;
			const href = link.getAttribute("href") ?? "";
			const album_id = href.substring(href.lastIndexOf("/"));
			const url = `https://open.qobuz.com/album${album_id}`;
			if (titleMatch === "alternate") {
				alternateUrl ??= url;
				continue;
			}
			if (trackCount || !releaseType || releaseType === "single") return url;
			unknownTrackCount ??= url;
		}
		if (unknownTrackCount) return unknownTrackCount;
	}
	return alternateUrl;
};

export const search = withSearchTitleVariants(searchTitle);
