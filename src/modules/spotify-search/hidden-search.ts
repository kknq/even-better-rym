import {
	getAlbumSearchQuery,
	getCompilationSeriesQuery,
	getSearchTitleVariants,
	isVariousArtists,
	normalizeSearchText,
} from "~/shared/services/search-matching";

import {
	type FrameRequest,
	isSearchResult,
	type SearchCategory,
	type SearchDiagnostic,
	type SearchInput,
	type SearchResult,
} from "./messages";

const searchFrame = (
	data: SearchInput,
	category: SearchCategory,
	searchQuery = getAlbumSearchQuery(data.artist, data.title),
): Promise<SearchResult> =>
	new Promise((resolve) => {
		const frame = document.createElement("iframe");
		const id = crypto.randomUUID();
		let readerReady = false;
		// Keep a normal layout viewport without allowing popups or top navigation.
		frame.setAttribute("sandbox", "allow-scripts allow-same-origin");
		frame.style.cssText = "width:1280px;height:900px;border:0";
		// Escape "%" twice for initial navigation, before Spotify rewrites the URL.
		const query = encodeURIComponent(searchQuery).replaceAll("%25", "%2525");
		frame.src = `https://open.spotify.com/search/${query}/${category}`;
		const finish = (result: SearchResult) => {
			clearTimeout(timeout);
			window.removeEventListener("message", onMessage);
			frame.remove();
			const diagnostics: SearchDiagnostic[] = [
				...(result.diagnostics ?? []),
				{
					stage: "frame-finished",
					details: JSON.stringify({
						id,
						category,
						readerReady,
						status: result.status,
						online: navigator.onLine,
					}),
				},
			];
			resolve({ ...result, diagnostics });
		};
		const onMessage = (event: MessageEvent<unknown>) => {
			if (
				event.source !== frame.contentWindow ||
				event.origin !== "https://open.spotify.com" ||
				typeof event.data !== "object" ||
				event.data === null ||
				!("type" in event.data)
			)
				return;
			if (event.data.type === "ebr-spotify-ready") {
				readerReady = true;
				frame.contentWindow?.postMessage(
					{
						type: "ebr-spotify-read",
						id,
						category,
						data,
					} satisfies FrameRequest,
					"https://open.spotify.com",
				);
			} else if (
				event.data.type === "ebr-spotify-result" &&
				"id" in event.data &&
				event.data.id === id
			) {
				finish(
					"result" in event.data && isSearchResult(event.data.result)
						? event.data.result
						: { status: "error", message: "Invalid Spotify search response" },
				);
			}
		};
		const timeout = setTimeout(
			() =>
				finish({
					status: "error",
					message: "Spotify background search did not respond",
				}),
			30_000,
		);
		frame.onerror = () =>
			finish({ status: "error", message: "Spotify search frame did not load" });
		window.addEventListener("message", onMessage);
		document.body.append(frame);
	});

const getSearchCategories = (data: SearchInput): SearchCategory[] => {
	if (data.releaseType === "music video") return ["tracks"];
	if (data.releaseType === "single") return ["albums", "tracks"];
	return ["albums"];
};

const getSearchQueries = (
	data: SearchInput,
	category: SearchCategory,
): string[] => {
	const series =
		category === "albums" && isVariousArtists(data.artist)
			? getCompilationSeriesQuery(data.title)
			: undefined;
	if (series)
		return [...new Set([...getSearchTitleVariants(data.title), series])];
	const query = getAlbumSearchQuery(data.artist, data.title);
	const artist = normalizeSearchText(data.artist);
	if (
		category === "albums" &&
		artist &&
		!isVariousArtists(data.artist) &&
		artist === normalizeSearchText(data.title)
	)
		return [query, data.title];
	return [query];
};

export const searchHiddenSpotify = async (
	data: SearchInput,
): Promise<SearchResult> => {
	const diagnostics: SearchDiagnostic[] = [];
	for (const category of getSearchCategories(data)) {
		for (const query of getSearchQueries(data, category)) {
			let result = await searchFrame(data, category, query);
			diagnostics.push(...(result.diagnostics ?? []));
			if (
				result.status === "error" &&
				result.message === "Spotify search page failed to render"
			) {
				result = await searchFrame(data, category, query);
				diagnostics.push(...(result.diagnostics ?? []));
			}
			if (result.status !== "not-found") return { ...result, diagnostics };
		}
	}
	return { status: "not-found", diagnostics };
};
