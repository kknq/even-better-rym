import { fetch } from "~/shared/utils/fetch";
import {
	getAlbumSearchQuery,
	getArtistMatchKey,
	getSearchArtists,
	isAlternateSearchTitle,
	isCompilationSearchTitle,
	isEditionTitle,
	isEpTitle,
	isExpandedTitle,
	isReissueTitle,
	isSoundtrackTitle,
	isVariousArtists,
	normalizeSearchArtist,
	normalizeSearchText,
	normalizeSearchTitle,
	withSearchTitleVariants,
} from "../search-matching";
import type { SearchFunction } from "../types";
import { requestToken } from "./auth";

type TidalAlbum = {
	id: string;
};

type TidalResource = {
	id: string;
	type: string;
	attributes?: { title?: string; name?: string };
	relationships?: { artists?: { data?: { id: string; type: string }[] } };
};

type TidalSearchResponse = {
	data?: {
		relationships?: {
			albums?: {
				data?: TidalAlbum[];
			};
		};
	}[];
	included?: TidalResource[];
	errors?: { detail?: string; title?: string }[];
};

const searchTitle: SearchFunction = async ({
	artist,
	artistAlias,
	title,
	releaseType,
	serviceRegions,
}) => {
	const token = await requestToken();
	const variousArtists = isVariousArtists(artist);
	const artists = getSearchArtists(artist, artistAlias);
	const artistNames = new Set(artists.map(normalizeSearchText));
	const foldedArtistNames = new Set(artists.map(getArtistMatchKey));
	const searchQuery = getAlbumSearchQuery(artist, title);
	const response = await fetch({
		url: "https://openapi.tidal.com/v2/searchResults",
		method: "GET",
		headers: {
			Authorization: `Bearer ${token.access_token}`,
			Accept: "application/vnd.api+json",
			"Content-Type": "application/vnd.api+json",
		},
		urlParameters: {
			"filter[query]": searchQuery,
			explicitFilter: "INCLUDE",
			countryCode: serviceRegions?.tidal ?? "US",
			include: "albums,albums.artists",
		},
	});

	if (!response || response === "") {
		return undefined;
	}

	const data = JSON.parse(response) as TidalSearchResponse;
	if (data.errors?.length) {
		throw new Error(
			`Tidal search failed: ${data.errors
				.map((error) => error.detail ?? error.title ?? "Unknown error")
				.join("; ")}`,
		);
	}
	const included = new Map(
		(data.included ?? []).map((resource) => [
			`${resource.type}:${resource.id}`,
			resource,
		]),
	);
	const getArtistNames = (album: TidalResource): string[] =>
		(album.relationships?.artists?.data ?? []).flatMap((artist) => {
			const name = included.get(`${artist.type}:${artist.id}`)?.attributes
				?.name;
			return name === undefined ? [] : [name];
		});
	const collaborations = artists
		.map((name) =>
			normalizeSearchText(name).split(" & ").map(normalizeSearchArtist),
		)
		.filter(
			(names) =>
				names.length > 1 &&
				names.every(Boolean) &&
				new Set(names).size === names.length,
		);
	const hasMatchingCollaboration = (album: TidalResource) => {
		const names = new Set(
			getArtistNames(album).map((name) => normalizeSearchArtist(name)),
		);
		return collaborations.some((collaborators) => {
			if (names.size !== collaborators.length) return false;
			const unmatched = new Set(names);
			const remaining = collaborators.filter((name) => !unmatched.delete(name));
			if (remaining.length === collaborators.length) return false;
			return remaining.every((name) => {
				const candidates = [...unmatched].filter((candidate) =>
					candidate.endsWith(` ${name}`),
				);
				if (candidates.length !== 1) return false;
				unmatched.delete(candidates[0]);
				return true;
			});
		});
	};
	const hasMatchingCollaborator = (album: TidalResource) => {
		const names = new Set(
			getArtistNames(album).map((name) => normalizeSearchArtist(name)),
		);
		return collaborations.some((collaborators) =>
			collaborators.some((name) => names.has(name)),
		);
	};
	const albums = (data.data ?? [])
		.flatMap((result) => result.relationships?.albums?.data ?? [])
		.map((album) => included.get(`albums:${album.id}`))
		.filter((album): album is TidalResource => album !== undefined);
	const matches = albums.filter((album) =>
		getArtistNames(album).some(
			(name) =>
				foldedArtistNames.has(getArtistMatchKey(name)) ||
				(variousArtists && isVariousArtists(name)),
		),
	);
	const exactArtists = matches.filter((album) =>
		getArtistNames(album).some((name) =>
			artistNames.has(normalizeSearchText(name)),
		),
	);
	const normalizedTitle = normalizeSearchTitle(title);
	const hasExactTitle = (album: TidalResource) =>
		normalizeSearchTitle(album.attributes?.title ?? "") === normalizedTitle;
	const hasReissueTitle = (album: TidalResource) =>
		isReissueTitle(album.attributes?.title ?? "", title);
	const hasSoundtrackTitle = (album: TidalResource) =>
		isSoundtrackTitle(album.attributes?.title ?? "", title);

	const album =
		exactArtists.find(hasExactTitle) ??
		matches.find(hasExactTitle) ??
		(variousArtists
			? matches.find((candidate) =>
					isCompilationSearchTitle(candidate.attributes?.title ?? "", title),
				)
			: undefined) ??
		exactArtists.find((candidate) =>
			isEpTitle(candidate.attributes?.title ?? "", title, releaseType),
		) ??
		matches.find((candidate) =>
			isEpTitle(candidate.attributes?.title ?? "", title, releaseType),
		) ??
		exactArtists.find(hasReissueTitle) ??
		matches.find(hasReissueTitle) ??
		exactArtists.find(hasSoundtrackTitle) ??
		matches.find(hasSoundtrackTitle) ??
		albums.find(
			(candidate) =>
				hasExactTitle(candidate) && hasMatchingCollaboration(candidate),
		) ??
		albums.find(
			(candidate) =>
				normalizedTitle.length > 0 &&
				hasExactTitle(candidate) &&
				hasMatchingCollaborator(candidate),
		) ??
		albums.find(
			(candidate) =>
				isAlternateSearchTitle(candidate.attributes?.title ?? "", title) &&
				(matches.includes(candidate) || hasMatchingCollaborator(candidate)),
		) ??
		exactArtists.find((candidate) =>
			isExpandedTitle(candidate.attributes?.title ?? "", title),
		) ??
		matches.find((candidate) =>
			isExpandedTitle(candidate.attributes?.title ?? "", title),
		) ??
		exactArtists.find((candidate) =>
			isEditionTitle(candidate.attributes?.title ?? "", title),
		) ??
		matches.find((candidate) =>
			isEditionTitle(candidate.attributes?.title ?? "", title),
		);
	if (album) {
		return `https://tidal.com/browse/album/${album.id}`;
	}
	return undefined;
};

export const search = withSearchTitleVariants(searchTitle);
