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
import { isAvailable, searchCatalog } from "./catalog";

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

type Candidate = {
	id: string;
	title: string;
	artists: string[];
	trackCount?: number;
};

type CandidateMatch = {
	titleMatch: TitleMatch;
	url: string;
	hasTrackCount: boolean;
};

const matchCandidate = (
	candidate: Candidate,
	metadata: SearchMetadata,
	artistNames: Set<string>,
	variousArtists: boolean,
): CandidateMatch | undefined => {
	const titleMatch = matchTitle(candidate.title, metadata);
	if (!titleMatch) return undefined;
	const hasMatchingArtist = candidate.artists.some(
		(artist) =>
			artistNames.has(getArtistMatchKey(artist)) ||
			(variousArtists && isVariousArtists(artist)),
	);
	if (candidate.artists.length > 0 && !hasMatchingArtist) return undefined;
	// Looser title matches require a verified artist.
	if ((variousArtists || titleMatch === "alternate") && !hasMatchingArtist)
		return undefined;
	if (
		(metadata.releaseType === "album" || metadata.releaseType === "ep") &&
		candidate.trackCount === 1
	)
		return undefined;
	return {
		titleMatch,
		url: `https://open.qobuz.com/album/${candidate.id}`,
		hasTrackCount: candidate.trackCount !== undefined,
	};
};

const readCard = (
	link: HTMLAnchorElement,
	variousArtists: boolean,
): Candidate => {
	const card =
		link.closest<HTMLElement>('[id^="release-card-release-card-list-"]') ??
		link;
	const artist =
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
	const trackCount = [...card.querySelectorAll("span")]
		.map((element) =>
			/^(\d+)\s+tracks?$/i.exec(element.textContent?.trim() ?? ""),
		)
		.find((match) => match !== null);
	const href = link.getAttribute("href") ?? "";
	return {
		id: href.substring(href.lastIndexOf("/") + 1),
		title: link.textContent?.trim() ?? "",
		artists: artist ? [artist] : [],
		...(trackCount ? { trackCount: Number(trackCount[1]) } : {}),
	};
};

const findResults = (
	candidates: Iterable<Candidate>,
	metadata: SearchMetadata,
	artistNames: Set<string>,
	variousArtists: boolean,
): { exact?: string; alternate?: string } => {
	let unknownTrackCount: string | undefined;
	let alternate: string | undefined;
	for (const candidate of candidates) {
		const match = matchCandidate(
			candidate,
			metadata,
			artistNames,
			variousArtists,
		);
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

const getSearchQueries = (artist: string, title: string): string[] => {
	const query = getAlbumSearchQuery(artist, title).replaceAll("/", " ");
	const normalized = query
		.normalize("NFKD")
		.replace(/\p{M}/gu, "")
		.replace(/ø/gi, "o")
		.replace(/\p{P}/gu, " ")
		.replace(/\s+/g, " ")
		.trim();
	return normalized && normalized !== query ? [query, normalized] : [query];
};

const searchWith =
	(
		loadCandidates: (
			query: string,
			variousArtists: boolean,
		) => Promise<Iterable<Candidate>>,
	): SearchFunction =>
	async (metadata) => {
		const { artist, artistAlias, title } = metadata;
		const variousArtists = isVariousArtists(artist);
		const artistNames = new Set(
			getSearchArtists(artist, artistAlias).map(getArtistMatchKey),
		);
		let alternateUrl: string | undefined;
		for (const query of getSearchQueries(artist, title)) {
			const results = findResults(
				await loadCandidates(query, variousArtists),
				metadata,
				artistNames,
				variousArtists,
			);
			if (results.exact) return results.exact;
			alternateUrl ??= results.alternate;
		}
		return alternateUrl;
	};

// Searches the US web store, whose result pages are the most complete.
const searchStore = searchWith(async (query, variousArtists) => {
	const response = await fetch({
		url: `https://www.qobuz.com/us-en/search/albums/${encodeURIComponent(query)}`,
		method: "GET",
	});
	const html = new DOMParser().parseFromString(response, "text/html");
	const links = html.querySelectorAll<HTMLAnchorElement>(
		'#release-card-list a[href*="/us-en/album/"], [id^="release-card-list-"] a[href*="/us-en/album/"]',
	);
	return [...links].map((link) => readCard(link, variousArtists));
});

// Searches the catalog of the user's location.
const searchLocalCatalog = searchWith((query) => searchCatalog(query));

// The US store result doesn't depend on the user's location, so it is the only
// part of a Qobuz search that may be cached across sessions.
export const searchUsStore = withSearchTitleVariants(searchStore);
const catalogSearch = withSearchTitleVariants(searchLocalCatalog);

// Album IDs differ between countries, so a US store result is replaced with a
// match from the user's catalog when Qobuz doesn't know the ID there.
export const withLocalCatalog =
	(storeSearch: SearchFunction): SearchFunction =>
	async (metadata) => {
		const url = await storeSearch(metadata);
		if (url !== undefined && (await isAvailable(url))) return url;
		return catalogSearch(metadata);
	};

export const search = withLocalCatalog(searchUsStore);
