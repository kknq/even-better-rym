import { fetch } from "~/shared/utils/fetch";
import {
	getAlbumSearchQuery,
	getArtistMatchKey,
	getSearchArtists,
	getSearchTitleSuffix,
	getUnbracketedArtist,
	isAlternateSearchTitle,
	isCompilationSearchTitle,
	isEpTitle,
	isExpandedTitle,
	isReissueTitle,
	isSoundtrackTitle,
	isVariousArtists,
	matchesArtistCollaboration,
	normalizeSearchText as normalize,
	normalizeSearchArtist,
	normalizeSearchTitle,
	withSearchTitleVariants,
} from "../search-matching";
import type { SearchFunction } from "../types";
import type { SearchObject } from "./codec";

export const toRegionalAppleMusicUrl = (
	collectionViewUrl: string,
	appleMusicRegion: string,
) => {
	const url = new URL(collectionViewUrl);
	if (url.hostname !== "music.apple.com") return collectionViewUrl;

	const path = url.pathname.split("/");
	if (path.length < 3) return collectionViewUrl;

	path[1] = appleMusicRegion;
	url.pathname = path.join("/");
	return url.toString();
};

const searchTitle: SearchFunction = async ({
	artist,
	artistAlias,
	title,
	releaseType,
	serviceRegions,
}) => {
	const appleMusicRegion = serviceRegions?.applemusic;
	const request = async (
		endpoint: "search" | "lookup",
		parameters: Record<string, string>,
	): Promise<SearchObject> => {
		const response = JSON.parse(
			await fetch({
				url: `https://itunes.apple.com/${endpoint}`,
				method: "GET",
				urlParameters: {
					...parameters,
					...(appleMusicRegion ? { country: appleMusicRegion } : {}),
				},
			}),
		) as SearchObject;
		if (response.errorMessage)
			throw new Error(`Apple Music search failed: ${response.errorMessage}`);
		return response;
	};
	const toUrl = (url: string) =>
		appleMusicRegion ? toRegionalAppleMusicUrl(url, appleMusicRegion) : url;
	const artists = getSearchArtists(artist, artistAlias);
	const artistNames = new Set(artists.map(getArtistMatchKey));
	const bracketArtistNames = new Set(
		artists
			.flatMap((name) => {
				const unbracketed = getUnbracketedArtist(name);
				return unbracketed ? [normalizeSearchArtist(unbracketed)] : [];
			})
			.filter(Boolean),
	);
	const albumTitle = normalizeSearchTitle(title);
	const variousArtists = isVariousArtists(artist);
	const hasMatchingArtist = (album: SearchObject["results"][number]) =>
		artistNames.has(getArtistMatchKey(album.artistName ?? "")) ||
		(variousArtists && isVariousArtists(album.artistName ?? ""));
	const hasBracketArtist = (album: SearchObject["results"][number]) =>
		bracketArtistNames.has(normalizeSearchArtist(album.artistName ?? ""));
	const hasMatchingCollaboration = (album: SearchObject["results"][number]) =>
		artists.some((name) =>
			matchesArtistCollaboration(album.artistName ?? "", name),
		);
	const isMatchingAlbum = (album: SearchObject["results"][number]) => {
		if (!album.collectionViewUrl || albumTitle.length === 0) return false;
		const collectionTitle = normalizeSearchTitle(album.collectionName ?? "");
		return (
			collectionTitle === albumTitle ||
			((releaseType === "single" || releaseType === "ep") &&
				collectionTitle.startsWith(albumTitle) &&
				[" - single", " - ep"].includes(
					getSearchTitleSuffix(collectionTitle, albumTitle),
				)) ||
			isEpTitle(
				collectionTitle,
				albumTitle,
				releaseType === "additional releases" ? "ep" : releaseType,
			)
		);
	};
	const hasFeaturedSingleTitle = (album: SearchObject["results"][number]) => {
		if (releaseType !== "single" || !albumTitle || !album.collectionViewUrl)
			return false;
		const collectionTitle = normalizeSearchTitle(album.collectionName ?? "");
		if (
			!collectionTitle.startsWith(albumTitle) ||
			!collectionTitle.endsWith(" - single")
		)
			return false;
		const suffix = getSearchTitleSuffix(
			collectionTitle.slice(0, -" - single".length),
			albumTitle,
		);
		return /^ \((?:feat\.|ft\.|featuring) [^()[\]\s][^()[\]]*\)$/.test(suffix);
	};

	const findAlbum = (results: SearchObject["results"]) =>
		results.find(
			(album) =>
				album.collectionViewUrl &&
				hasMatchingArtist(album) &&
				normalizeSearchTitle(album.collectionName ?? "") === albumTitle,
		) ??
		results.find(
			(album) => hasMatchingArtist(album) && isMatchingAlbum(album),
		) ??
		results.find(
			(album) => hasMatchingArtist(album) && hasFeaturedSingleTitle(album),
		) ??
		(variousArtists
			? results.find(
					(album) =>
						album.collectionViewUrl &&
						hasMatchingArtist(album) &&
						isCompilationSearchTitle(album.collectionName ?? "", title),
				)
			: undefined) ??
		results.find(
			(album) =>
				album.collectionViewUrl &&
				hasMatchingArtist(album) &&
				isReissueTitle(album.collectionName ?? "", title),
		) ??
		results.find(
			(album) =>
				album.collectionViewUrl &&
				hasMatchingArtist(album) &&
				isSoundtrackTitle(album.collectionName ?? "", title),
		) ??
		(variousArtists && (releaseType === "ep" || releaseType === "single")
			? results.find(
					(album) =>
						normalize(album.artistName ?? "").length > 0 &&
						isMatchingAlbum(album),
				)
			: undefined) ??
		results.find(
			(album) =>
				album.collectionViewUrl &&
				hasMatchingArtist(album) &&
				isExpandedTitle(album.collectionName ?? "", title),
		) ??
		results.find(
			(album) => hasBracketArtist(album) && isMatchingAlbum(album),
		) ??
		results.find(
			(album) => hasMatchingCollaboration(album) && isMatchingAlbum(album),
		) ??
		results.find(
			(album) =>
				album.collectionViewUrl &&
				hasMatchingArtist(album) &&
				isAlternateSearchTitle(album.collectionName ?? "", title),
		);
	const visitedArtists = new Set<number>();
	const response = await request("search", {
		term: getAlbumSearchQuery(artist, title),
		media: "music",
		entity: "album",
		limit: "200",
	});
	const match = findAlbum(response.results);
	if (match?.collectionViewUrl) return toUrl(match.collectionViewUrl);

	const candidates = await request("search", {
		term: artist,
		media: "music",
		entity: "musicArtist",
		limit: "200",
	});
	for (const candidate of candidates.results) {
		if (
			(!hasMatchingArtist(candidate) && !hasBracketArtist(candidate)) ||
			visitedArtists.has(candidate.artistId)
		)
			continue;
		visitedArtists.add(candidate.artistId);
		const albums = await request("lookup", {
			id: String(candidate.artistId),
			entity: "album",
			limit: "200",
		});
		const match = findAlbum(
			albums.results.filter((album) => album.artistId === candidate.artistId),
		);
		if (match?.collectionViewUrl) return toUrl(match.collectionViewUrl);
	}
	return undefined;
};

export const search = withSearchTitleVariants(searchTitle);
