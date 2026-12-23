import { isExtensiveLoggingEnabled } from "~/shared/debug-settings";
import type {
	SpotifySearchRequest,
	SpotifySearchResponse,
} from "~/shared/utils/messaging";
import { sendBackgroundMessage } from "~/shared/utils/messaging";

import {
	getCompilationSeriesQuery,
	isVariousArtists,
	withSearchTitleVariants,
} from "../search-matching";
import type { SearchFunction } from "../types";

const searchTitle: SearchFunction = async ({
	artist,
	artistAlias,
	title,
	releaseType,
}) => {
	const response = await sendBackgroundMessage<
		SpotifySearchRequest,
		SpotifySearchResponse
	>({
		type: "spotifySearch",
		data: {
			artist,
			...(artistAlias ? { artistAlias } : {}),
			title,
			...(releaseType === "single" ||
			releaseType === "ep" ||
			releaseType === "music video"
				? { releaseType }
				: {}),
		},
	});
	if (
		(response.data.error ||
			response.data.diagnostics?.some(
				(entry) =>
					entry.stage === "page-reader-failed" ||
					entry.stage === "page-runtime-errors",
			)) &&
		(await isExtensiveLoggingEnabled())
	) {
		const log = response.data.error ? console.warn : console.info;
		let status = response.data.url ? "found" : "not-found";
		if (response.data.error) status = "error";
		log("[EvenBetterRYM Spotify] search diagnostics", {
			requestId: response.id,
			status,
			...response.data,
		});
	}
	if (response.data.error) throw new Error(response.data.error);
	return response.data.url;
};

const searchVariants = withSearchTitleVariants(searchTitle);

export const search: SearchFunction = (metadata) =>
	metadata.releaseType !== "music video" &&
	isVariousArtists(metadata.artist) &&
	getCompilationSeriesQuery(metadata.title)
		? searchTitle(metadata)
		: searchVariants(metadata);
