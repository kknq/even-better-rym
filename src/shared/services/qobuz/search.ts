import { fetch } from "~/shared/utils/fetch";

import {
	getAlbumSearchQuery,
	getArtistMatchKey,
	getLooseTitle,
	getSearchArtists,
	isAlternateSearchTitle,
	isEpTitle,
	isVariousArtists,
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
	const looseTitle = getLooseTitle(title);
	if (
		isAlternateSearchTitle(candidate, title) ||
		(looseTitle.length > 0 && getLooseTitle(candidate) === looseTitle)
	) {
		return "alternate";
	}
	return undefined;
};

const matchCard = (
	link: HTMLAnchorElement,
	metadata: SearchMetadata,
	artistNames: Set<string>,
	variousArtists: boolean,
):
	| { titleMatch: TitleMatch; url: string; hasTrackCount: boolean }
	| undefined => {
	const titleMatch = matchTitle(link.textContent?.trim() ?? "", metadata);
	if (!titleMatch) return undefined;
	const card =
		link.closest<HTMLElement>('[id^="release-card-release-card-list-"]') ??
		link;
	const candidateArtist =
		card.querySelector<HTMLAnchorElement>('a[href*="/interpreter/"]')
			?.textContent ??
		(variousArtists
			? card
					.querySelector<HTMLElement>(
						"[data-eqho--modules--purchase-modal-launcher-subtitle-value]",
					)
					?.dataset["eqho-Modules-PurchaseModalLauncherSubtitleValue"]?.split(
						"•",
						2,
					)[1]
			: undefined);
	const hasMatchingArtist = candidateArtist
		? artistNames.has(getArtistMatchKey(candidateArtist)) ||
			(variousArtists && isVariousArtists(candidateArtist))
		: false;
	if (candidateArtist && !hasMatchingArtist) return undefined;
	// Looser title matches require a verified artist.
	if ((variousArtists || titleMatch === "alternate") && !hasMatchingArtist)
		return undefined;
	const trackCount = [...card.querySelectorAll("span")]
		.map((element) =>
			/^(\d+)\s+tracks?$/i.exec(element.textContent?.trim() ?? ""),
		)
		.find((match) => match !== null);
	if (
		(metadata.releaseType === "album" || metadata.releaseType === "ep") &&
		trackCount?.[1] === "1"
	)
		return undefined;
	const href = link.getAttribute("href") ?? "";
	const albumId = href.substring(href.lastIndexOf("/"));
	return {
		titleMatch,
		url: `https://open.qobuz.com/album${albumId}`,
		hasTrackCount: Boolean(trackCount),
	};
};

const findResults = (
	html: Document,
	metadata: SearchMetadata,
	artistNames: Set<string>,
	variousArtists: boolean,
): { exact?: string; alternate?: string } => {
	const links = html.querySelectorAll<HTMLAnchorElement>(
		'#release-card-list a[href*="/us-en/album/"], [id^="release-card-list-"] a[href*="/us-en/album/"]',
	);
	let unknownTrackCount: string | undefined;
	let alternate: string | undefined;
	for (const link of links) {
		const match = matchCard(link, metadata, artistNames, variousArtists);
		if (!match) continue;
		if (match.titleMatch === "alternate") {
			alternate ??= match.url;
			continue;
		}
		if (
			match.hasTrackCount ||
			!metadata.releaseType ||
			metadata.releaseType === "additional releases" ||
			metadata.releaseType === "single"
		)
			return { exact: match.url, alternate };
		unknownTrackCount ??= match.url;
	}
	return { exact: unknownTrackCount, alternate };
};

const searchTitle: SearchFunction = async (metadata) => {
	const { artist, artistAlias, title } = metadata;
	const variousArtists = isVariousArtists(artist);
	const query = getAlbumSearchQuery(artist, title).replaceAll("/", " ");
	const normalized = query
		.normalize("NFKD")
		.replace(/\p{M}/gu, "")
		.replace(/ø/gi, "o")
		.replace(/\p{P}/gu, " ")
		.replace(/\s+/g, " ")
		.trim();
	const queries =
		normalized && normalized !== query ? [query, normalized] : [query];
	const artistNames = new Set(
		getSearchArtists(artist, artistAlias).map(getArtistMatchKey),
	);
	let alternateUrl: string | undefined;
	for (const candidate of queries) {
		const response = await fetch({
			url: `https://www.qobuz.com/us-en/search/albums/${encodeURIComponent(candidate)}`,
			method: "GET",
		});

		const html = new DOMParser().parseFromString(response, "text/html");
		const results = findResults(html, metadata, artistNames, variousArtists);
		if (results.exact) return results.exact;
		alternateUrl ??= results.alternate;
	}
	return alternateUrl;
};

export const search = withSearchTitleVariants(searchTitle);
