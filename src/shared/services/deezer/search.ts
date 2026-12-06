import { fetch } from "~/shared/utils/fetch";

import {
	getSearchArtists,
	getSearchTitleVariants,
	isAlternateSearchTitle,
	isEpTitle,
	isExpandedTitle,
	isSoundtrackTitle,
	normalizeSearchArtist,
	normalizeSearchText,
	normalizeSearchTitle,
} from "../search-matching";
import type { SearchFunction } from "../types";
import { DEEZER_ALBUM_REGEX } from "./regex";

type DeezerSearchResponse = {
	data?: {
		link: string;
		title: string;
		artist: { name: string };
		record_type?: string;
	}[];
	total?: number;
	next?: string;
	error?: { message: string; code: number };
};

type DeezerAlbum = NonNullable<DeezerSearchResponse["data"]>[number];
type AlbumFinder = (results: DeezerSearchResponse) => DeezerAlbum | undefined;
type DeezerError = { error?: { message: string; code: number } };

const SEARCH_LIMIT = 100;

const parseResponse = <T extends DeezerError>(response: string): T => {
	const data = JSON.parse(response) as T;
	if (data.error)
		throw new Error(
			`Deezer search failed (${data.error.code}): ${data.error.message}`,
		);
	return data;
};

const searchAlbums = async (
	query: string,
	index = 0,
): Promise<DeezerSearchResponse> => {
	const response = await fetch({
		url: "https://api.deezer.com/search/album",
		method: "GET",
		urlParameters: {
			q: query,
			limit: String(SEARCH_LIMIT),
			index: String(index),
		},
	});
	return parseResponse<DeezerSearchResponse>(response);
};

const searchQueries = async (queries: string[], findAlbum: AlbumFinder) => {
	for (const query of queries) {
		const match = findAlbum(await searchAlbums(query));
		if (match) return match;
	}
	return undefined;
};

const searchArtistCatalog = async (
	artist: { id: number; name: string },
	findAlbum: AlbumFinder,
) => {
	for (let index = 0; ; index += SEARCH_LIMIT) {
		const response = await fetch({
			url: `https://api.deezer.com/artist/${artist.id}/albums`,
			method: "GET",
			urlParameters: { limit: String(SEARCH_LIMIT), index: String(index) },
		});
		const catalog = parseResponse<DeezerSearchResponse>(response);
		const match = findAlbum({
			...catalog,
			data: catalog.data?.map((album) => ({
				...album,
				artist: { name: artist.name },
			})),
		});
		if (match) return match;
		if (!catalog.next) return undefined;
	}
};

const searchArtistCatalogs = async (
	artist: string,
	artistNames: Set<string>,
	findAlbum: AlbumFinder,
) => {
	const response = await fetch({
		url: "https://api.deezer.com/search/artist",
		method: "GET",
		urlParameters: { q: artist, limit: String(SEARCH_LIMIT) },
	});
	const candidates = parseResponse<
		DeezerError & {
			data?: { id: number; name: string }[];
		}
	>(response);
	const visited = new Set<number>();
	for (const candidate of candidates.data ?? []) {
		if (
			!candidate.name ||
			!artistNames.has(normalizeSearchArtist(candidate.name)) ||
			visited.has(candidate.id)
		)
			continue;
		visited.add(candidate.id);
		const match = await searchArtistCatalog(candidate, findAlbum);
		if (match) return match;
	}
	return undefined;
};

const searchArtistAlbums = async (
	artist: string,
	isExact: (album: DeezerAlbum) => boolean,
	isEp: (album: DeezerAlbum) => boolean,
	isExpanded: (album: DeezerAlbum) => boolean,
) => {
	let ep: DeezerAlbum | undefined;
	let expanded: DeezerAlbum | undefined;
	for (let index = 0; ; index += SEARCH_LIMIT) {
		const results = await searchAlbums(`artist:"${artist}"`, index);
		const exact = results.data?.find(isExact);
		if (exact) return { exact, ep, expanded };
		ep ??= results.data?.find(isEp);
		expanded ??= results.data?.find(isExpanded);
		if (!results.next) return { exact: undefined, ep, expanded };
	}
};

export const search: SearchFunction = async ({
	artist,
	artistAlias,
	title,
	releaseType,
	serviceRegions,
}) => {
	const region = serviceRegions?.deezer;
	const toUrl = (link: string) => {
		if (!region) return link;
		const match = DEEZER_ALBUM_REGEX.exec(link);
		if (!match) throw new Error("Unsupported Deezer album URL");
		const url = new URL(link);
		url.pathname = `/${region.toLowerCase()}/album/${match[1]}`;
		return url.toString();
	};
	const albumTitle = normalizeSearchTitle(title);
	const artistNames = new Set(
		getSearchArtists(artist, artistAlias).map((name) =>
			normalizeSearchArtist(name),
		),
	);
	const isMatchingArtist = (
		candidate: NonNullable<DeezerSearchResponse["data"]>[number],
	) =>
		normalizeSearchText(artist) === "various artists" ||
		artistNames.has(normalizeSearchArtist(candidate.artist.name));
	const isMatchingType = (candidate: DeezerAlbum) =>
		!(releaseType === "album" || releaseType === "ep") ||
		candidate.record_type !== "single";
	const collaborators = new Set(
		getSearchArtists(artist, artistAlias).flatMap((name) =>
			normalizeSearchText(name).split(" & ").map(normalizeSearchArtist),
		),
	);
	const hasMatchingCollaborator = (candidate: DeezerAlbum) =>
		artist.includes(" & ") &&
		collaborators.has(normalizeSearchArtist(candidate.artist.name));
	const findAlbum = (results: DeezerSearchResponse) => {
		const albums =
			results.data?.filter(
				(candidate) => isMatchingType(candidate) && isMatchingArtist(candidate),
			) ?? [];
		return (
			albums.find(
				(candidate) => normalizeSearchTitle(candidate.title) === albumTitle,
			) ??
			albums.find((candidate) =>
				isEpTitle(candidate.title, title, releaseType),
			) ??
			albums.find((candidate) => isExpandedTitle(candidate.title, title)) ??
			albums.find((candidate) => isSoundtrackTitle(candidate.title, title)) ??
			results.data?.find(
				(candidate) =>
					isMatchingType(candidate) &&
					(isMatchingArtist(candidate) || hasMatchingCollaborator(candidate)) &&
					isAlternateSearchTitle(candidate.title, title),
			)
		);
	};
	const album = await searchQueries(
		[
			`artist:"${artist}" album:"${title}"`,
			...getSearchTitleVariants(title, releaseType)
				.slice(1)
				.map((variant) => `"${artist}" "${variant}"`),
		],
		findAlbum,
	);
	if (album) return toUrl(album.link);
	const artistAlbums = await searchArtistAlbums(
		artist,
		(candidate) =>
			isMatchingType(candidate) &&
			artistNames.has(normalizeSearchArtist(candidate.artist.name)) &&
			normalizeSearchTitle(candidate.title) === albumTitle,
		(candidate) =>
			isMatchingType(candidate) &&
			isMatchingArtist(candidate) &&
			isEpTitle(candidate.title, title, releaseType),
		(candidate) =>
			isMatchingType(candidate) &&
			isMatchingArtist(candidate) &&
			isExpandedTitle(candidate.title, title),
	);
	if (artistAlbums.exact) return toUrl(artistAlbums.exact.link);

	const localized = await searchAlbums(`"${artist}" "${title}"`);
	const localizedAlbum = findAlbum(localized);
	if (localizedAlbum) return toUrl(localizedAlbum.link);
	if (normalizeSearchText(artist) === "various artists") {
		const results = await searchAlbums(`"${title}"`);
		const match = findAlbum({
			...results,
			data: results.data?.filter(
				(candidate) =>
					normalizeSearchText(candidate.artist.name) === "various artists",
			),
		});
		if (match) return toUrl(match.link);
	} else {
		const match = await searchArtistCatalogs(artist, artistNames, findAlbum);
		if (match) return toUrl(match.link);
	}
	const fallback = artistAlbums.ep ?? artistAlbums.expanded;
	return fallback ? toUrl(fallback.link) : undefined;
};
