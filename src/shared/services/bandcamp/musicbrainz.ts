import { get as getCached, set as setCached } from "~/shared/utils/cache";
import { fetch } from "~/shared/utils/fetch";

import {
	getLooseTitle,
	getSearchArtists,
	getSearchTitleVariants,
	getTitlesWithoutTranslation,
	getUnbracketedArtist,
	isAlternateSearchTitle,
	isEpTitle,
	isExpandedTitle,
	isSoundtrackTitle,
	normalizeSearchArtist,
	normalizeSearchText,
	normalizeSearchTitle,
	stripPunctuation,
} from "../search-matching";
import type { ReleaseType, SearchFunction } from "../types";

type SearchMetadata = Parameters<SearchFunction>[0];

const API_ROOT = "https://musicbrainz.org/ws/2";
const CONTACT_URL = "https://github.com/kknq/even-better-rym/issues";
// MusicBrainz declines (HTTP 503) clients averaging over one request a second.
// The background script spaces requests this far apart across every open tab.
const REQUEST_INTERVAL_MS = 1100;
const REQUEST_TIMEOUT_MS = 20_000;
const PAGE_CHECK_TIMEOUT_MS = 15_000;
// Declines come in bursts, and each retry waits only for the next request slot.
const MAX_DECLINES = 10;
// Gateway errors and dropped connections are usually brief, so they get a couple more tries.
const MAX_FAILURES = 3;
const SEARCH_LIMIT = 25;
// MusicBrainz's largest page for a browse request.
const BROWSE_LIMIT = 100;
const CACHE_KEY = "bandcamp-musicbrainz-v1";
const FOUND_TTL_MS = 7 * 24 * 3_600_000;
const NOT_FOUND_TTL_MS = 24 * 3_600_000;
// Stored for a lookup that found no link, since the cache can't hold undefined.
const NOT_FOUND = "";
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
type Lookup = {
	releaseType?: ReleaseType;
	titles: Set<string>;
	names: Set<string>;
	result: Promise<string | undefined>;
};

const lookups: Lookup[] = [];

// Quotes text as a Lucene phrase, escaping the characters a phrase can't hold.
const quotePhrase = (text: string): string =>
	`"${text.replace(/["\\]/g, "\\$&")}"`;

const isVariousArtists = (artist: string): boolean =>
	normalizeSearchText(artist) === "various artists";

// Keeps the first of each group of values that share a key, dropping empty keys.
const uniqueBy = (values: string[], getKey: (value: string) => string) => {
	const seen = new Set<string>();
	return values.filter((value) => {
		const key = getKey(value);
		if (!key || seen.has(key)) return false;
		seen.add(key);
		return true;
	});
};

// Lists the artist's names to look for: as given, its alias, and either without enclosing brackets.
export const getArtistNames = (
	artist: string,
	artistAlias?: string,
): string[] =>
	uniqueBy(
		getSearchArtists(artist, artistAlias).flatMap((name) => [
			name,
			getUnbracketedArtist(name) ?? "",
		]),
		normalizeSearchArtist,
	);

// Lists the release's titles: as given, and its other title.
const getTitles = ({ title, titleAlias }: SearchMetadata): string[] =>
	titleAlias ? [title, titleAlias] : [title];

// Lists the titles' spellings to search for, leaving out ones that differ only in punctuation.
const getQueryTitles = (metadata: SearchMetadata): string[] => {
	const { releaseType } = metadata;
	const variants = getTitles(metadata)
		.flatMap((title) => [title, ...getTitlesWithoutTranslation(title)])
		.flatMap((title) => getSearchTitleVariants(title, releaseType));
	// MusicBrainz usually leaves the EP label out, and a phrase without it still finds titles with it.
	const titles =
		releaseType === "ep"
			? variants.map((variant) => variant.replace(/(?:\s+-)?\s+EP$/i, ""))
			: variants;
	return uniqueBy(
		titles,
		(variant) =>
			stripPunctuation(normalizeSearchText(variant)) ||
			normalizeSearchText(variant),
	);
};

const anyOf = (field: string, values: string[]): string => {
	const terms = values.map((value) => `${field}:${quotePhrase(value)}`);
	return terms.length > 1 ? `(${terms.join(" OR ")})` : terms[0];
};

// Builds one release search covering the title's spellings and the artist's names.
export const getReleaseQuery = (metadata: SearchMetadata): string => {
	const titles = anyOf("release", getQueryTitles(metadata));
	return isVariousArtists(metadata.artist)
		? titles
		: `${titles} AND ${anyOf("artist", getArtistNames(metadata.artist, metadata.artistAlias))}`;
};

// Lists the normalized names a release credits, both as credited and as the artist's own name.
const getCreditedNames = (release: MusicBrainzRelease): Set<string> =>
	new Set(
		(release["artist-credit"] ?? []).flatMap((credit) =>
			[credit.name, credit.artist?.name ?? ""]
				.filter(Boolean)
				.map(normalizeSearchArtist),
		),
	);

// Checks whether a release credits one of the artist's names, as one name or as each " & " part.
const hasMatchingArtists = (
	release: MusicBrainzRelease,
	names: string[],
): boolean => {
	const credited = getCreditedNames(release);
	return names.some(
		(name) =>
			credited.has(normalizeSearchArtist(name)) ||
			normalizeSearchText(name)
				.split(" & ")
				.map(normalizeSearchArtist)
				.every((part) => credited.has(part)),
	);
};

// Returns the releases by the RYM artist with the same title, then ones differing only in punctuation,
// then its EP, expanded and soundtrack forms, then the title without its translation.
export const findMatchingReleases = (
	releases: MusicBrainzRelease[],
	metadata: SearchMetadata,
): MusicBrainzRelease[] => {
	const { artist, artistAlias, releaseType } = metadata;
	const titles = getTitles(metadata);
	const names = getArtistNames(artist, artistAlias);
	const byArtist = releases.filter((release) =>
		hasMatchingArtists(release, names),
	);
	const titleMatchers = [
		(candidate: string, title: string) =>
			normalizeSearchTitle(candidate) === normalizeSearchTitle(title),
		(candidate: string, title: string) =>
			getLooseTitle(candidate) === getLooseTitle(title),
		(candidate: string, title: string) =>
			isEpTitle(candidate, title, releaseType),
		isExpandedTitle,
		isSoundtrackTitle,
		isAlternateSearchTitle,
	];
	const matches = titleMatchers.flatMap((isMatch) =>
		byArtist.filter((release) =>
			titles.some((title) => isMatch(release.title, title)),
		),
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

// Reads the HTTP status from a failed request's error, if the server answered at all.
const getStatus = (error: unknown): number | undefined => {
	const status =
		error instanceof Error ? /^HTTP (\d{3})/.exec(error.message)?.[1] : "";
	return status ? Number(status) : undefined;
};

// Decides whether to repeat a failed MusicBrainz request.
const shouldRetry = (error: unknown, attempt: number): boolean => {
	const status = getStatus(error);
	if (status === 503) return attempt < MAX_DECLINES;
	const isBrief = status === undefined || status === 502 || status === 504;
	return isBrief && attempt < MAX_FAILURES;
};

// Asks for a page and reports whether it exists, is gone (404), or couldn't be told.
const checkPage = async (
	url: string,
	method: "HEAD" | "GET",
): Promise<PageCheck> => {
	try {
		await fetch({ url, method, timeoutMs: PAGE_CHECK_TIMEOUT_MS });
		return "exists";
	} catch (error) {
		return getStatus(error) === 404 ? "gone" : "unknown";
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

// Fetches one MusicBrainz response, retrying declines and brief failures at the next request slot.
const getJson = async <T>(
	path: string,
	parameters: Record<string, string>,
): Promise<T> => {
	const userAgent = await getUserAgent();
	for (let attempt = 1; ; attempt++) {
		let response: string;
		try {
			response = await fetch({
				url: `${API_ROOT}${path}`,
				method: "GET",
				urlParameters: { ...parameters, fmt: "json" },
				headers: { "User-Agent": userAgent },
				minIntervalMs: REQUEST_INTERVAL_MS,
				timeoutMs: REQUEST_TIMEOUT_MS,
			});
		} catch (error) {
			if (shouldRetry(error, attempt)) continue;
			throw error;
		}
		return JSON.parse(response) as T;
	}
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

// Loads matched releases' links, browsing each release group the first time one of the group is needed.
const createLinksLoader = (matches: MusicBrainzRelease[]) => {
	const linksById = new Map<string, ReleaseLookupResponse>();
	const browsedGroups = new Set<string>();
	const matchedIds = new Set(matches.map((match) => match.id));
	return {
		load: async (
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
		},
		// The browsed groups' other editions, which the search didn't return or match.
		otherEditions: (): ReleaseLookupResponse[] =>
			[...linksById]
				.filter(([id]) => !matchedIds.has(id))
				.map(([, links]) => links),
	};
};

// Finds a release's Bandcamp album page through the links MusicBrainz lists for it.
const findBandcampUrl = async (
	metadata: SearchMetadata,
): Promise<string | undefined> => {
	const results = await getJson<ReleaseSearchResponse>("/release", {
		query: getReleaseQuery(metadata),
		limit: String(SEARCH_LIMIT),
	});
	const matches = findMatchingReleases(results.releases ?? [], metadata);
	const links = createLinksLoader(matches);
	const checked = new Set<string>();
	const findLiveUrl = async (lookup: ReleaseLookupResponse) => {
		for (const url of findBandcampAlbumUrls(lookup)) {
			if (checked.has(url)) continue;
			checked.add(url);
			if (await isLiveBandcampPage(url)) return url;
		}
		return undefined;
	};

	for (const release of matches) {
		const url = await findLiveUrl(await links.load(release));
		if (url) return url;
	}
	// The link is often on another edition of the album, such as its digital release.
	for (const edition of links.otherEditions()) {
		const url = await findLiveUrl(edition);
		if (url) return url;
	}
	return undefined;
};

const findCachedBandcampUrl = async (
	metadata: SearchMetadata,
	key: string,
): Promise<string | undefined> => {
	const cached = await getCached<string>(key);
	if (cached !== undefined) return cached || undefined;

	const url = await findBandcampUrl(metadata);
	void setCached(key, url ?? NOT_FOUND, url ? FOUND_TTL_MS : NOT_FOUND_TTL_MS);
	return url;
};

// Looks a release up on MusicBrainz, unless an earlier lookup already covered its titles and the artist's
// names, since the search is retried under each of the other names and titles.
export const searchMusicBrainz: SearchFunction = (metadata) => {
	const { releaseType } = metadata;
	const titles = new Set(getTitles(metadata).map(normalizeSearchTitle));
	const names = new Set(
		getArtistNames(metadata.artist, metadata.artistAlias).map(
			normalizeSearchArtist,
		),
	);
	const covering = lookups.find(
		(lookup) =>
			lookup.releaseType === releaseType &&
			[...titles].every((title) => lookup.titles.has(title)) &&
			[...names].every((name) => lookup.names.has(name)),
	);
	if (covering) return covering.result;

	const titleKey = JSON.stringify([...[...titles].sort(), releaseType ?? null]);
	const key = JSON.stringify([CACHE_KEY, titleKey, [...names].sort()]);
	const lookup: Lookup = {
		releaseType,
		titles,
		names,
		result: findCachedBandcampUrl(metadata, key),
	};
	lookups.push(lookup);
	// A failed lookup isn't kept, so asking again tries again.
	lookup.result.catch(() => {
		const index = lookups.indexOf(lookup);
		if (index !== -1) lookups.splice(index, 1);
	});
	return lookup.result;
};
