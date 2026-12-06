import { fetch } from "~/shared/utils/fetch";

import {
	getSearchArtists,
	isEpTitle,
	normalizeSearchArtist,
	normalizeSearchTitle,
	withSearchTitleVariants,
} from "../search-matching";
import type { SearchFunction } from "../types";

const searchTitle: SearchFunction = async ({
	artist,
	artistAlias,
	title,
	releaseType,
}) => {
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
			const candidateTitle = link.textContent?.trim();
			if (
				!candidateTitle ||
				(normalizeSearchTitle(candidateTitle) !== normalizeSearchTitle(title) &&
					!isEpTitle(candidateTitle, title, releaseType))
			)
				continue;
			const card =
				link.closest<HTMLElement>('[id^="release-card-release-card-list-"]') ??
				link;
			const candidateArtist = card.querySelector<HTMLAnchorElement>(
				'a[href*="/interpreter/"]',
			)?.textContent;
			if (
				candidateArtist &&
				!artistNames.has(normalizeSearchArtist(candidateArtist))
			)
				continue;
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
			if (trackCount || !releaseType || releaseType === "single") return url;
			unknownTrackCount ??= url;
		}
		if (unknownTrackCount) return unknownTrackCount;
	}
	return undefined;
};

export const search = withSearchTitleVariants(searchTitle);
