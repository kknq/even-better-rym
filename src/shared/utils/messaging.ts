import { nanoid } from "nanoid";
import browser from "webextension-polyfill";
import type { SearchDiagnostic } from "~/modules/spotify-search/messages";
import type { ReleaseIssue } from "~/shared/release-data";
import type { ReleaseTitleData } from "~/shared/release-title";
import type {
	TidalCreditsInput,
	TidalCreditsResult,
} from "~/shared/services/tidal/credits-page";

export type FetchRequest = {
	id: string;
	type: "fetch";
	data: {
		url: string;
		method?: "GET" | "HEAD" | "POST";
		urlParameters?: Record<string, string | null | undefined>;
		body?: string;
		headers?: Record<string, string>;
		credentials?: RequestCredentials;
		cache?: RequestCache;
		// Starts requests to the same host at least this far apart, across every tab.
		minIntervalMs?: number;
		timeoutMs?: number;
	};
};

export type FetchResponse = {
	id: string;
	type: "fetch";
	data: {
		body: string;
		status: number;
		statusText: string;
		error?: string;
	};
};

export type DownloadRequest = {
	id: string;
	type: "download";
	data: {
		url: string;
		filename: string;
	}[];
};

export type DownloadResponse = {
	id: string;
	type: "download";
	data: { id: number; error?: undefined } | { id?: undefined; error: string };
};

export type ScriptRequest = {
	id: string;
	type: "script";
	data: {
		script: string;
	};
};

export type ScriptResponse = {
	id: string;
	type: "script";
};

export type SpotifySearchRequest = {
	id: string;
	type: "spotifySearch";
	data: {
		artist: string;
		artistAlias?: string;
		title: string;
		releaseType?: "single" | "ep" | "music video";
	};
};

export type SpotifySearchResponse = {
	id: string;
	type: "spotifySearch";
	data: { url?: string; error?: string; diagnostics?: SearchDiagnostic[] };
};

export type WikipediaSearchRequest = {
	id: string;
	type: "wikipediaSearch";
	data: {
		artistName: string;
		albumTitle: string;
		nativeAlbumTitle?: string;
		nativeArtistName?: string;
	};
};

export type WikipediaSearchResponse = {
	id: string;
	type: "wikipediaSearch";
	data: { url?: string; error?: string };
};

export type DiscogsSearchRequest = {
	id: string;
	type: "discogsSearch";
	data: { release: ReleaseTitleData; issue?: ReleaseIssue };
};

export type DiscogsSearchResponse = {
	id: string;
	type: "discogsSearch";
	data: { url?: string; error?: string };
};

export type FilmConnectionOpenRequest = {
	id: string;
	type: "filmConnectionOpen";
	data: { url: string };
};
export type FilmConnectionOpenResponse = {
	id: string;
	type: "filmConnectionOpen";
	data: { error?: string };
};

export type TidalCreditsRequest = {
	id: string;
	type: "tidalCredits";
	data: TidalCreditsInput;
};

export type TidalCreditsResponse = {
	id: string;
	type: "tidalCredits";
	data: TidalCreditsResult;
};

// One-way messages (not a request/response pair, no `id`) for broadcasting a
// chart-shortcut rebind to any already-open chart page, so it takes effect
// without a refresh. Popup -> background -> matching tabs.
export type KeybindingsChangedMessage = {
	type: "keybindingsChanged";
	data: {
		value: string;
	};
};

export type KeybindingsUpdatedMessage = {
	type: "keybindingsUpdated";
	data: {
		value: string;
	};
};

export const isKeybindingsChangedMessage = (
	o: unknown,
): o is KeybindingsChangedMessage =>
	typeof o === "object" &&
	o !== null &&
	"type" in o &&
	o.type === "keybindingsChanged";

export const isKeybindingsUpdatedMessage = (
	o: unknown,
): o is KeybindingsUpdatedMessage =>
	typeof o === "object" &&
	o !== null &&
	"type" in o &&
	o.type === "keybindingsUpdated";

export type BackgroundRequest =
	| FetchRequest
	| DownloadRequest
	| ScriptRequest
	| SpotifySearchRequest
	| TidalCreditsRequest
	| WikipediaSearchRequest
	| DiscogsSearchRequest
	| FilmConnectionOpenRequest;
export type BackgroundResponse =
	| FetchResponse
	| DownloadResponse
	| ScriptResponse
	| SpotifySearchResponse
	| TidalCreditsResponse
	| WikipediaSearchResponse
	| DiscogsSearchResponse
	| FilmConnectionOpenResponse;

export const isBackgroundRequest = (o: unknown): o is BackgroundRequest =>
	typeof o === "object" && o !== null && "id" in o && "type" in o;
export const isBackgroundResponse = (o: unknown): o is BackgroundResponse =>
	typeof o === "object" && o !== null && "id" in o && "type" in o;

export const sendBackgroundMessage = <
	Request extends BackgroundRequest,
	Response extends BackgroundResponse,
>(
	request: Omit<Request, "id">,
): Promise<Response> =>
	new Promise((resolve) => {
		const requestId = nanoid();

		const onResponse = (response: unknown): undefined => {
			if (isBackgroundResponse(response) && response.id === requestId) {
				resolve(response as Response);
				browser.runtime.onMessage.removeListener(onResponse);
			}
		};

		browser.runtime.onMessage.addListener(onResponse);
		void browser.runtime.sendMessage({ id: requestId, ...request });
	});
