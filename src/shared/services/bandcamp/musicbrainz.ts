import { fetch } from "~/shared/utils/fetch";
import { createSerialQueue } from "~/shared/utils/serial-queue";
import { sleep } from "~/shared/utils/sleep";

import {
	getSearchArtists,
	isEpTitle,
	isExpandedTitle,
	isSoundtrackTitle,
	normalizeSearchArtist,
	normalizeSearchText,
	normalizeSearchTitle,
} from "../search-matching";
import type { SearchFunction } from "../types";

const API_ROOT = "https://musicbrainz.org/ws/2";
const CONTACT_URL = "https://github.com/kknq/even-better-rym/issues";
// MusicBrainz declines (HTTP 503) clients averaging over one request a second.
const REQUEST_INTERVAL_MS = 1100;
// Declines come in bursts, and each retry waits only for the next request slot.
const MAX_ATTEMPTS = 10;
const SEARCH_LIMIT = 25;
// MusicBrainz's largest page for a browse request.
const BROWSE_LIMIT = 100;
const BANDCAMP_ALBUM_REGEX = /^https?:\/\/[^/]+\.bandcamp\.com\/album\/[^/?#]+/;

export type MusicBrainzRelease = {
	id: string;
	title: string;
	"artist-credit"?: { name: string; artist?: { name: string } }[];
	"release-group"?: { id: string };
};

type ReleaseSearchResponse = { releases?: MusicBrainzRelease[] };
type ReleaseLookupResponse = { relations?: { url?: { resource: string } }[] };
type PageCheck = "exists" | "gone" | "unknown";
type ReleaseGroupBrowseResponse = {
	releases?: (MusicBrainzRelease & ReleaseLookupResponse)[];
	"release-count"?: number;
};

const queue = createSerialQueue();
let lastRequestAt = 0;

// Quotes text as a Lucene phrase, escaping the characters a phrase can't hold.
const quotePhrase = (text: string): string =>
	`"${text.replace(/["\\]/g, "\\$&")}"`;

const isVariousArtists = (artist: string): boolean =>
	normalizeSearchText(artist) === "various artists";

// Builds the release search query for an artist and title.
export const getReleaseQuery = (artist: string, title: string): string =>
	isVariousArtists(artist)
		? `release:${quotePhrase(title)}`
		: `release:${quotePhrase(title)} AND artist:${quotePhrase(artist)}`;

// Lists the normalized names a release credits, both as credited and as the artist's own name.
const getCreditedNames = (release: MusicBrainzRelease): Set<string> =>
	new Set(
		(release["artist-credit"] ?? []).flatMap((credit) =>
			[credit.name, credit.artist?.name ?? ""]
				.filter(Boolean)
				.map(normalizeSearchArtist),
		),
	);

// Checks whether a release credits the RYM artist or its alias, as one name or as each " & " part.
const hasMatchingArtists = (
	release: MusicBrainzRelease,
	artist: string,
	artistAlias?: string,
): boolean => {
	const credited = getCreditedNames(release);
	return getSearchArtists(artist, artistAlias).some(
		(name) =>
			credited.has(normalizeSearchArtist(name)) ||
			normalizeSearchText(name)
				.split(" & ")
				.map(normalizeSearchArtist)
				.every((part) => credited.has(part)),
	);
};

// Returns the releases by the RYM artist with the same title, then its EP, expanded and soundtrack forms.
export const findMatchingReleases = (
	releases: MusicBrainzRelease[],
	metadata: Parameters<SearchFunction>[0],
): MusicBrainzRelease[] => {
	const { artist, title, releaseType } = metadata;
	const normalizedTitle = normalizeSearchTitle(title);
	const byArtist = releases.filter((release) =>
		hasMatchingArtists(release, artist, metadata.artistAlias),
	);
	const titleMatchers = [
		(candidate: string) => normalizeSearchTitle(candidate) === normalizedTitle,
		(candidate: string) => isEpTitle(candidate, title, releaseType),
		(candidate: string) => isExpandedTitle(candidate, title),
		(candidate: string) => isSoundtrackTitle(candidate, title),
	];
	const matches = titleMatchers.flatMap((matches) =>
		byArtist.filter((release) => matches(release.title)),
	);
	return [...new Set(matches)];
};

// Returns the Bandcamp album pages among a release's links.
export const findBandcampAlbumUrls = (
	lookup: ReleaseLookupResponse,
): string[] =>
	(lookup.relations ?? [])
		.map((relation) => relation.url?.resource ?? "")
		.filter((url) => BANDCAMP_ALBUM_REGEX.test(url));

// Checks whether a failed request was answered with the given HTTP status.
const hasStatus = (error: unknown, status: number): boolean =>
	error instanceof Error && error.message.startsWith(`HTTP ${status}`);

// Asks for a page and reports whether it exists, is gone (404), or couldn't be told.
const checkPage = async (
	url: string,
	method: "HEAD" | "GET",
): Promise<PageCheck> => {
	try {
		await fetch({ url, method });
		return "exists";
	} catch (error) {
		return hasStatus(error, 404) ? "gone" : "unknown";
	}
};

// Checks that a Bandcamp page still exists; MusicBrainz keeps some links after Bandcamp removes the page.
const isLiveBandcampPage = async (url: string): Promise<boolean> => {
	// A HEAD request skips downloading the page; the full GET is the fallback when HEAD can't tell.
	const headCheck = await checkPage(url, "HEAD");
	const check =
		headCheck === "unknown" ? await checkPage(url, "GET") : headCheck;
	// Only a 404 proves the page is gone; any other failure keeps the link.
	return check !== "gone";
};

// Imported on first use, since loading the polyfill outside an extension throws.
const getUserAgent = async (): Promise<string> => {
	const { default: browser } = await import("webextension-polyfill");
	return `EvenBetterRYM/${browser.runtime.getManifest().version} ( ${CONTACT_URL} )`;
};

// Waits until a request now would keep to MusicBrainz's rate, then claims that slot.
const waitForRequestSlot = async (): Promise<void> => {
	await sleep(Math.max(0, lastRequestAt + REQUEST_INTERVAL_MS - Date.now()));
	lastRequestAt = Date.now();
};

// Fetches one MusicBrainz response, one request at a time, retrying at the next request slot when it declines.
const getJson = <T>(path: string, parameters: Record<string, string>) =>
	queue(async () => {
		for (let attempt = 1; ; attempt++) {
			await waitForRequestSlot();
			try {
				const response = await fetch({
					url: `${API_ROOT}${path}`,
					method: "GET",
					urlParameters: { ...parameters, fmt: "json" },
					headers: { "User-Agent": await getUserAgent() },
				});
				return JSON.parse(response) as T;
			} catch (error) {
				if (!hasStatus(error, 503) || attempt >= MAX_ATTEMPTS) throw error;
			}
		}
	});

// Returns the first of a release's Bandcamp album pages that still exists.
const findLiveBandcampAlbumUrl = async (
	lookup: ReleaseLookupResponse,
): Promise<string | undefined> => {
	for (const url of findBandcampAlbumUrls(lookup)) {
		if (await isLiveBandcampPage(url)) return url;
	}
	return undefined;
};

// Fetches a release group's releases with their links, a page at a time, until every wanted release is in.
const browseReleaseGroup = async (
	groupId: string,
	wantedIds: string[],
): Promise<Map<string, ReleaseLookupResponse>> => {
	const linksById = new Map<string, ReleaseLookupResponse>();
	for (let offset = 0; ; offset += BROWSE_LIMIT) {
		const page = await getJson<ReleaseGroupBrowseResponse>("/release", {
			"release-group": groupId,
			inc: "url-rels",
			limit: String(BROWSE_LIMIT),
			offset: String(offset),
		});
		const releases = page.releases ?? [];
		for (const release of releases) {
			linksById.set(release.id, release);
		}
		const isLastPage =
			releases.length === 0 ||
			offset + BROWSE_LIMIT >= (page["release-count"] ?? 0);
		if (isLastPage || wantedIds.every((id) => linksById.has(id))) {
			return linksById;
		}
	}
};

// Returns a matched release's links, browsing its whole release group the first time one of the group is needed.
const createLinksLoader = (matches: MusicBrainzRelease[]) => {
	const linksById = new Map<string, ReleaseLookupResponse>();
	const browsedGroups = new Set<string>();
	return async (
		release: MusicBrainzRelease,
	): Promise<ReleaseLookupResponse> => {
		const groupId = release["release-group"]?.id;
		if (groupId && !browsedGroups.has(groupId)) {
			browsedGroups.add(groupId);
			const wantedIds = matches
				.filter((match) => match["release-group"]?.id === groupId)
				.map((match) => match.id);
			const groupLinks = await browseReleaseGroup(groupId, wantedIds);
			for (const [id, links] of groupLinks) {
				linksById.set(id, links);
			}
		}
		// A release the browse didn't return is looked up on its own.
		return (
			linksById.get(release.id) ??
			getJson<ReleaseLookupResponse>(`/release/${release.id}`, {
				inc: "url-rels",
			})
		);
	};
};

// Finds a release's Bandcamp album page through the links MusicBrainz lists for it.
export const searchMusicBrainz: SearchFunction = async (metadata) => {
	const results = await getJson<ReleaseSearchResponse>("/release", {
		query: getReleaseQuery(metadata.artist, metadata.title),
		limit: String(SEARCH_LIMIT),
	});
	const releases = findMatchingReleases(results.releases ?? [], metadata);
	const loadLinks = createLinksLoader(releases);
	for (const release of releases) {
		const url = await findLiveBandcampAlbumUrl(await loadLinks(release));
		if (url) return url;
	}
	return undefined;
};
