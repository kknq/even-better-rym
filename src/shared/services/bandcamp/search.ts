import { fetch } from "~/shared/utils/fetch";

import { withSearchTitleVariants } from "../search-matching";
import type { SearchFunction } from "../types";
import { searchMusicBrainz } from "./musicbrainz";

// Bandcamp's bot check answers with this page instead of search results.
const CHALLENGE_TITLE = "Client Challenge";

export class BandcampChallengeError extends Error {
	constructor() {
		super("Bandcamp answered the search with its bot check");
		this.name = "BandcampChallengeError";
	}
}

// Returns the top result's URL from a Bandcamp search page.
export const parseSearchPage = (page: string): string | undefined => {
	const html = new DOMParser().parseFromString(page, "text/html");
	if (html.title.trim() === CHALLENGE_TITLE) {
		throw new BandcampChallengeError();
	}

	const topResult = html.querySelector(".result-info");
	if (!topResult) {
		return undefined;
	}

	const url = topResult.querySelector(".result-info .itemurl a")?.textContent;
	return url ?? undefined;
};

const searchTitle: SearchFunction = async ({ artist, title }) => {
	const response = await fetch({
		url: "https://bandcamp.com/search",
		method: "GET",
		urlParameters: {
			q: `${artist} ${title}`,
			item_type: "a",
		},
	});
	return parseSearchPage(response);
};

const searchBandcamp = withSearchTitleVariants(searchTitle);

// Searches Bandcamp, and MusicBrainz's Bandcamp links when Bandcamp's bot check blocks it.
export const search: SearchFunction = async (metadata) => {
	try {
		return await searchBandcamp(metadata);
	} catch (error) {
		if (!(error instanceof BandcampChallengeError)) throw error;
		return searchMusicBrainz(metadata);
	}
};
