// @vitest-environment jsdom

import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { searchHiddenSpotify } from "./hidden-search";
import { isFrameRequest, type SearchResult } from "./messages";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
	document.body.innerHTML = "";
});

function respond(result: SearchResult) {
	const frame = document.querySelector("iframe");
	const target = frame?.contentWindow;
	if (!target) throw new Error("Missing Spotify search frame");
	const post = vi
		.spyOn(target, "postMessage")
		.mockImplementation(() => undefined);
	const message = (data: unknown) =>
		window.dispatchEvent(
			new MessageEvent("message", {
				source: target,
				origin: "https://open.spotify.com",
				data,
			}),
		);
	message({ type: "ebr-spotify-ready" });
	const request: unknown = post.mock.calls[0]?.[0];
	if (!isFrameRequest(request))
		throw new Error("Missing Spotify frame request");
	message({ type: "ebr-spotify-result", id: request.id, result });
	expect(frame?.isConnected).toBe(false);
	return request;
}

test("passes the artist alias to the reader without duplicating shared search retries", async () => {
	const data = { artist: "7Б", artistAlias: "7B", title: "Рок Жив!" };
	const pending = searchHiddenSpotify(data);
	expect(respond({ status: "not-found" }).data).toEqual(data);
	await expect(pending).resolves.toMatchObject({ status: "not-found" });
	expect(document.querySelector("iframe")).toBeNull();
	expect(vi.getTimerCount()).toBe(0);
});

test("retries a self-titled album with the title alone without weakening validation", async () => {
	const data = { artist: "Wead", title: "Wead" };
	const pending = searchHiddenSpotify(data);
	expect(document.querySelector("iframe")?.src).toBe(
		"https://open.spotify.com/search/Wead%20Wead/albums",
	);
	expect(respond({ status: "not-found" }).data).toEqual(data);
	await Promise.resolve();
	expect(document.querySelector("iframe")?.src).toBe(
		"https://open.spotify.com/search/Wead/albums",
	);
	expect(
		respond({
			status: "found",
			url: "https://open.spotify.com/album/4feyM8oz9e6BWcR3Mo6qAA",
		}).data,
	).toEqual(data);
	await expect(pending).resolves.toMatchObject({
		status: "found",
		url: "https://open.spotify.com/album/4feyM8oz9e6BWcR3Mo6qAA",
	});
});

test("searches the tribute by title alone while retaining Various Artists for validation", async () => {
	const data = {
		artist: "Various Artists",
		title: "Heart of Gold: The Songs of Neil Young, Vol. 3 - Into the Black",
	};
	const pending = searchHiddenSpotify(data);
	expect(document.querySelector("iframe")?.src).toBe(
		`https://open.spotify.com/search/${encodeURIComponent(data.title)}/albums`,
	);
	expect(
		respond({
			status: "found",
			url: "https://open.spotify.com/album/3O2u3NEZGQYcN7MeZ9YWdk",
		}).data,
	).toEqual(data);
	await expect(pending).resolves.toMatchObject({ status: "found" });
});

test("retries Modern Vocal Groups with abbreviated and series queries while retaining the full title", async () => {
	const data = {
		artist: "Various Artists",
		title: "Modern Vocal Groups Volume 1",
	};
	const pending = searchHiddenSpotify(data);
	for (const query of [data.title, "Modern Vocal Groups Vol. 1"]) {
		expect(document.querySelector("iframe")?.src).toBe(
			`https://open.spotify.com/search/${encodeURIComponent(query)}/albums`,
		);
		expect(respond({ status: "not-found" }).data).toEqual(data);
		await Promise.resolve();
	}
	expect(document.querySelector("iframe")?.src).toBe(
		"https://open.spotify.com/search/Modern%20Vocal%20Groups/albums",
	);
	expect(
		respond({
			status: "found",
			url: "https://open.spotify.com/album/55dZo9ylIawSesKlbKCFce",
		}).data,
	).toEqual(data);
	await expect(pending).resolves.toMatchObject({ status: "found" });
});

test("searches tracks after an album search misses for a single", async () => {
	const data = {
		artist: "Artist",
		title: "Single",
		releaseType: "single" as const,
	};
	const pending = searchHiddenSpotify(data);
	expect(respond({ status: "not-found" }).category).toBe("albums");
	await Promise.resolve();
	expect(
		respond({
			status: "found",
			url: "https://open.spotify.com/track/3SRxE9NuyRHYLcmCTaCEL3",
		}).category,
	).toBe("tracks");
	await expect(pending).resolves.toMatchObject({
		status: "found",
		url: "https://open.spotify.com/track/3SRxE9NuyRHYLcmCTaCEL3",
	});
});

test.each([
	{
		artist: "72%",
		title: "How Is This Going to Make It Any Better",
		query: "72%2525%20How%20Is%20This%20Going%20to%20Make%20It%20Any%20Better",
	},
	{
		artist: "Artist",
		title: "100% & 50%",
		query: "Artist%20100%2525%20%26%2050%2525",
	},
	{
		artist: "Björk / Group",
		title: "A&B #1",
		query: "Bj%C3%B6rk%20%2F%20Group%20A%26B%20%231",
	},
	{
		artist: "%20",
		title: "%25",
		query: "%252520%20%252525",
	},
	{
		artist: "%2F",
		title: "%23",
		query: "%25252F%20%252523",
	},
])("uses an escaped initial URL without changing reader inputs: $artist / $title", async ({
	artist,
	title,
	query,
}) => {
	for (const [category, releaseType] of [
		["albums", undefined],
		["tracks", "music video"],
	] as const) {
		const data = {
			artist,
			title,
			...(releaseType ? { releaseType } : {}),
		};
		const pending = searchHiddenSpotify(data);
		expect(document.querySelector("iframe")?.src).toBe(
			`https://open.spotify.com/search/${query}/${category}`,
		);
		expect(() => decodeURIComponent(query)).not.toThrow();
		const request = respond({ status: "not-found" });
		expect(request.category).toBe(category);
		expect(request.data).toEqual(data);
		await expect(pending).resolves.toMatchObject({ status: "not-found" });
		expect(vi.getTimerCount()).toBe(0);
	}
});

test.each([
	"error",
	"found",
] as const)("preserves both attempts' diagnostics when the retry ends with %s", async (status) => {
	const pending = searchHiddenSpotify({ artist: "Artist", title: "Album" });
	const first = {
		stage: "page-reader-failed",
		details: '{"attempt":1,"hasSpotifyError":true}',
	};
	respond({
		status: "error",
		message: "Spotify search page failed to render",
		diagnostics: [first],
	});
	await Promise.resolve();
	const second = {
		stage: status === "error" ? "page-reader-failed" : "test-retry",
		details: '{"attempt":2}',
	};
	respond(
		status === "error"
			? {
					status,
					message: "Spotify search page failed to render",
					diagnostics: [second],
				}
			: {
					status,
					url: "https://open.spotify.com/album/3SRxE9NuyRHYLcmCTaCEL3",
					diagnostics: [second],
				},
	);
	await expect(pending).resolves.toMatchObject({
		status,
		diagnostics: [
			first,
			{ stage: "frame-finished" },
			second,
			{ stage: "frame-finished" },
		],
	});
	expect(document.querySelector("iframe")).toBeNull();
	expect(vi.getTimerCount()).toBe(0);
});
