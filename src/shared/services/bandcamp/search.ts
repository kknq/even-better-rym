import { get as getCached, set as setCached } from "~/shared/utils/cache";
import { fetch } from "~/shared/utils/fetch";

import { withSearchTitleVariants } from "../search-matching";
import type { SearchFunction } from "../types";
import { searchMusicBrainz } from "./musicbrainz";

// Bandcamp's bot check answers with this page instead of search results.
const CHALLENGE_TITLE = "client challenge";
// The bot check loads its scripts from paths starting with this.
const CHALLENGE_ASSET = "/_fs-ch-";
// Statuses Bandcamp answers with when it refuses automated searches outright.
const BLOCKED_STATUSES = new Set([403, 429]);
const BLOCKED_KEY = "bandcamp-search-blocked";
// How long to skip Bandcamp's search after it blocks one, so each page and alias retry doesn't hit the bot check again.
const BLOCKED_TTL_MS = 10 * 60_000;

export class BandcampChallengeError extends Error {
	constructor() {
		super("Bandcamp answered the search with its bot check");
		this.name = "BandcampChallengeError";
	}
}

// Returns the top result's URL from a Bandcamp search page.
export const parseSearchPage = (page: string): string | undefined => {
	const html = new DOMParser().parseFromString(page, "text/html");
	if (
		html.title.trim().toLowerCase() === CHALLENGE_TITLE ||
		page.includes(CHALLENGE_ASSET)
	) {
		throw new BandcampChallengeError();
	}

	const topResult = html.querySelector(".result-info");
	if (!topResult) {
		return undefined;
	}

	const url = topResult.querySelector(".result-info .itemurl a")?.textContent;
	return url ?? undefined;
};

const isBlockedStatus = (error: unknown): boolean => {
	const status =
		error instanceof Error ? /^HTTP (\d{3})/.exec(error.message)?.[1] : "";
	return BLOCKED_STATUSES.has(Number(status));
};

const searchTitle: SearchFunction = async ({ artist, title }) => {
	let response: string;
	try {
		response = await fetch({
			url: "https://bandcamp.com/search",
			method: "GET",
			urlParameters: {
				q: `${artist} ${title}`,
				item_type: "a",
			},
		});
	} catch (error) {
		if (isBlockedStatus(error)) throw new BandcampChallengeError();
		throw error;
	}
	return parseSearchPage(response);
};

const searchBandcamp = withSearchTitleVariants(searchTitle);

// Searches Bandcamp, and MusicBrainz's Bandcamp links when Bandcamp's bot check blocks it.
export const search: SearchFunction = async (metadata) => {
	if (await getCached<boolean>(BLOCKED_KEY)) {
		return searchMusicBrainz(metadata);
	}
	try {
		return await searchBandcamp(metadata);
	} catch (error) {
		if (!(error instanceof BandcampChallengeError)) throw error;
		await setCached(BLOCKED_KEY, true, BLOCKED_TTL_MS);
		return searchMusicBrainz(metadata);
	}
};
