// @vitest-environment jsdom

import { beforeEach, describe, expect, test, vi } from "vitest";

import { getSuggestedCredits } from "~/modules/release-submission/utils/suggested-credits";
import { fetch } from "~/shared/utils/fetch";
import type { BeatportTrack } from "./codec";
import { resolve } from "./resolve";

vi.mock("~/shared/utils/fetch", () => ({ fetch: vi.fn() }));

const url = "https://www.beatport.com/release/ladelull/7731575";
const tracksUrl =
	"https://api.beatport.com/v4/catalog/releases/7731575/tracks/";
const artist = { name: "AFFKT" };
const release = {
	release_id: 7731575,
	release_name: "Ladelull",
	release_date: "2026-12-11T00:00:00",
	image_url: "https://geo-media.beatport.com/image_size/{w}x{h}/cover.jpg",
	artists: [artist],
	catalog_number: "SYNC141",
	label: { name: "Sincopat" },
	track_count: 4,
};
const tracks = [
	{
		id: 31371959,
		name: "Ending is Not",
		mix_name: "Extended mix",
		length_ms: 296933,
		artists: [artist],
		remixers: [],
	},
	{
		id: 31371960,
		name: "Damnatio",
		mix_name: "Extended mix",
		length_ms: 319583,
		artists: [artist],
		remixers: [],
	},
	{
		id: 31371961,
		name: "Ending is Not",
		mix_name: "Original mix",
		length_ms: 232867,
		artists: [artist],
		remixers: [],
	},
	{
		id: 31371962,
		name: "Damnatio",
		mix_name: "Original mix",
		length_ms: 220126,
		artists: [artist],
		remixers: [],
	},
];
const pageProps = {
	release,
	anonSession: { access_token: "anonymous-test-token" },
	dehydratedState: {
		queries: [
			{ queryKey: ["release-7731575"], state: { data: release } },
			{
				queryKey: ["release-7731575-recommendations"],
				state: { data: { results: [] } },
			},
		],
	},
};
const html = (props: unknown) =>
	`<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
		props: { pageProps: props },
	})}</script>`;
const trackPage = (
	results: BeatportTrack[] = tracks,
	next: string | null = null,
) => JSON.stringify({ results, count: 4, next });

describe("Beatport resolve", () => {
	beforeEach(() => {
		vi.mocked(fetch).mockReset();
	});

	test("imports the current AFFKT release format and fetches its tracks in release order", async () => {
		vi.mocked(fetch)
			.mockResolvedValueOnce(html(pageProps))
			.mockResolvedValueOnce(trackPage());

		expect(await resolve(url)).toEqual({
			url,
			title: "Ladelull",
			artists: ["AFFKT"],
			date: { year: 2026, month: 12, day: 11 },
			tracks: [
				{
					position: "1",
					title: "Ending is Not (Extended mix)",
					duration: "4:56",
					artists: ["AFFKT"],
				},
				{
					position: "2",
					title: "Damnatio (Extended mix)",
					duration: "5:19",
					artists: ["AFFKT"],
				},
				{
					position: "3",
					title: "Ending is Not",
					duration: "3:52",
					artists: ["AFFKT"],
				},
				{
					position: "4",
					title: "Damnatio",
					duration: "3:40",
					artists: ["AFFKT"],
				},
			],
			type: "ep",
			format: "lossless digital",
			attributes: ["downloadable", "streaming"],
			label: { name: "Sincopat", catno: "SYNC141" },
			coverArt: [
				"https://geo-media.beatport.com/image_size/0x0/cover.jpg",
				"https://geo-media.beatport.com/image_size/1400x1400/cover.jpg",
			],
		});
		expect(fetch).toHaveBeenNthCalledWith(1, { url });
		expect(fetch).toHaveBeenNthCalledWith(2, {
			url: tracksUrl,
			urlParameters: { page: "1", per_page: "100" },
			headers: { Authorization: "Bearer anonymous-test-token" },
		});
	});

	test("imports every track page without following response-supplied hosts", async () => {
		vi.mocked(fetch)
			.mockResolvedValueOnce(html(pageProps))
			.mockResolvedValueOnce(
				trackPage(
					tracks.slice(0, 2),
					"https://untrusted.example/tracks?page=2",
				),
			)
			.mockResolvedValueOnce(trackPage(tracks.slice(2)));

		const result = await resolve(url);
		expect(result.tracks?.map((track) => track.position)).toEqual([
			"1",
			"2",
			"3",
			"4",
		]);
		expect(fetch).toHaveBeenNthCalledWith(3, {
			url: tracksUrl,
			urlParameters: { page: "2", per_page: "100" },
			headers: { Authorization: "Bearer anonymous-test-token" },
		});
	});

	test("suggests only explicitly credited remixers for their track positions", async () => {
		const remixer = { name: "Remy Park" };
		vi.mocked(fetch)
			.mockResolvedValueOnce(html(pageProps))
			.mockResolvedValueOnce(
				trackPage([
					tracks[0],
					{
						...tracks[1],
						mix_name: "Alternate Mix",
						remixers: [remixer, { name: " Remy Park " }, artist, { name: " " }],
					},
					{ ...tracks[2], mix_name: "Someone Else Remix" },
					{ ...tracks[3], remixers: [remixer] },
				]),
			);

		const { tracks: imported = [] } = await resolve(url);
		expect(imported[1]).toMatchObject({
			title: "Damnatio (Alternate Mix)",
			credits: [
				{ name: "Remy Park", role: "remixer" },
				{ name: "AFFKT", role: "remixer" },
			],
		});
		expect(imported[2]?.title).toBe("Ending is Not (Someone Else Remix)");
		expect(getSuggestedCredits(imported)).toMatchObject([
			{ name: "Remy Park", role: "remixer", positions: ["2", "4"] },
			{ name: "AFFKT", role: "remixer", positions: ["2"] },
		]);
		expect(fetch).toHaveBeenCalledTimes(2);
	});

	test("preserves legacy metadata, reversed track order, and title formatting", async () => {
		vi.mocked(fetch).mockResolvedValueOnce(
			html({
				release: {
					name: "Legacy EP",
					artists: [artist],
					publish_date: "2025-08-01",
					image: {
						uri: "https://geo-media.beatport.com/image_size/500x500/cover.jpg",
					},
					label: { name: "Sincopat" },
					catalog_number: "OLD123",
				},
				dehydratedState: {
					queries: [
						{
							queryKey: ["tracks", { release_id: 123 }],
							state: {
								data: {
									results: [
										{
											name: "Last",
											artists: [{ name: "Guest" }],
											remixers: [{ name: "Remixer" }],
											length_ms: 120000,
										},
										{ ...tracks[0], name: "First feat. Guest" },
									],
								},
							},
						},
					],
				},
			}),
		);
		expect(await resolve(url)).toMatchObject({
			title: "Legacy EP",
			date: { year: 2025, month: 8, day: 1 },
			label: { name: "Sincopat", catno: "OLD123" },
			coverArt: [
				"https://geo-media.beatport.com/image_size/0x0/cover.jpg",
				"https://geo-media.beatport.com/image_size/500x500/cover.jpg",
			],
			artists: ["AFFKT"],
			tracks: [
				{
					position: "1",
					title: "First (Extended mix)",
					duration: "4:56",
					artists: ["AFFKT"],
				},
				{
					position: "2",
					title: "Last (Remixer Remix)",
					duration: "2:00",
					artists: ["Guest"],
					credits: [{ name: "Remixer", role: "remixer" }],
				},
			],
		});
		expect(fetch).toHaveBeenCalledTimes(1);
	});

	test("keeps track artists out of titles and remixers out of the release artists", async () => {
		const disco = { name: "Purple Disco Machine" };
		const compilation = {
			...release,
			track_count: 2,
			artists: [
				{ name: "Monte" },
				disco,
				{ name: "Sahara Beck" },
				{ name: "Lorenz Rhode" },
			],
		};
		vi.mocked(fetch)
			.mockResolvedValueOnce(html({ ...pageProps, release: compilation }))
			.mockResolvedValueOnce(
				JSON.stringify({
					count: 2,
					results: [
						{
							...tracks[0],
							name: "Can't Get Enough",
							mix_name: "Monte Remix",
							artists: [disco, { name: "Sahara Beck" }],
							remixers: [{ name: "Monte" }],
						},
						{
							...tracks[1],
							name: "At the Disko",
							artists: [{ name: "Lorenz Rhode" }, disco],
						},
					],
				}),
			);

		expect(await resolve(url)).toMatchObject({
			artists: ["Purple Disco Machine"],
			tracks: [
				{
					title: "Can't Get Enough (Monte Remix)",
					artists: ["Purple Disco Machine", "Sahara Beck"],
					credits: [{ name: "Monte", role: "remixer" }],
				},
				{
					title: "At the Disko (Extended mix)",
					artists: ["Lorenz Rhode", "Purple Disco Machine"],
				},
			],
		});
	});

	test("drops remixer-only names when no artist is on every track", async () => {
		vi.mocked(fetch)
			.mockResolvedValueOnce(
				html({
					...pageProps,
					release: {
						...release,
						track_count: 2,
						artists: [{ name: "Remy Park" }, artist, { name: "Sol Lane" }],
					},
				}),
			)
			.mockResolvedValueOnce(
				JSON.stringify({
					count: 2,
					results: [
						{ ...tracks[0], remixers: [{ name: "Remy Park" }] },
						{ ...tracks[1], artists: [{ name: "Sol Lane" }] },
					],
				}),
			);

		expect((await resolve(url)).artists).toEqual(["AFFKT", "Sol Lane"]);
	});

	const withSession = (token: string, expirationTime?: number) =>
		html({
			...pageProps,
			anonSession: { access_token: token, expirationTime },
		});
	const expectFreshPageRequest = (call: number) => {
		const request = vi.mocked(fetch).mock.calls[call - 1]?.[0];
		expect(request).toMatchObject({ url, cache: "no-store" });
		expect(request?.urlParameters?._).toMatch(/^\d+$/);
	};
	const expectTrackToken = (call: number, token: string) =>
		expect(vi.mocked(fetch).mock.calls[call - 1]?.[0].headers).toEqual({
			Authorization: `Bearer ${token}`,
		});

	test("reloads an uncached page when the embedded session has expired", async () => {
		vi.mocked(fetch)
			.mockResolvedValueOnce(withSession("expired-token", Date.now() - 1000))
			.mockResolvedValueOnce(withSession("fresh-token", Date.now() + 600_000))
			.mockResolvedValueOnce(trackPage());

		expect((await resolve(url)).tracks).toHaveLength(4);
		expectFreshPageRequest(2);
		expectTrackToken(3, "fresh-token");
		expect(fetch).toHaveBeenCalledTimes(3);
	});

	test("retries once with a fresh session after Beatport rejects the token", async () => {
		vi.mocked(fetch)
			.mockResolvedValueOnce(withSession("stale-token"))
			.mockRejectedValueOnce(new Error("HTTP 401: Unauthorized"))
			.mockResolvedValueOnce(withSession("fresh-token"))
			.mockResolvedValueOnce(trackPage());

		expect((await resolve(url)).tracks).toHaveLength(4);
		expectTrackToken(2, "stale-token");
		expectFreshPageRequest(3);
		expectTrackToken(4, "fresh-token");
	});

	test("explains a session Beatport keeps rejecting and does not retry other errors", async () => {
		vi.mocked(fetch)
			.mockResolvedValueOnce(withSession("stale-token"))
			.mockRejectedValueOnce(new Error("HTTP 401: Unauthorized"))
			.mockResolvedValueOnce(withSession("still-stale-token"))
			.mockRejectedValueOnce(new Error("HTTP 401: Unauthorized"));
		await expect(resolve(url)).rejects.toThrow(
			"Beatport rejected its anonymous session",
		);
		expect(fetch).toHaveBeenCalledTimes(4);

		vi.mocked(fetch).mockReset();
		vi.mocked(fetch)
			.mockResolvedValueOnce(withSession("token"))
			.mockRejectedValueOnce(new Error("HTTP 500: Server Error"));
		await expect(resolve(url)).rejects.toThrow("HTTP 500");
		expect(fetch).toHaveBeenCalledTimes(2);
	});

	test.each([
		{},
		{ ...pageProps, release: undefined },
		{ ...pageProps, release: { ...release, release_name: "" } },
	])("rejects missing release details instead of returning an empty import", async (props) => {
		vi.mocked(fetch).mockResolvedValueOnce(html(props));
		await expect(resolve(url)).rejects.toThrow("Beatport release details");
	});

	test("reports a missing anonymous session", async () => {
		vi.mocked(fetch).mockResolvedValueOnce(
			html({ ...pageProps, anonSession: undefined }),
		);
		await expect(resolve(url)).rejects.toThrow("Beatport anonymous session");
		expect(fetch).toHaveBeenCalledTimes(1);
	});

	test.each([
		0,
		-1,
		1.5,
		"7731575",
	])("rejects an invalid release ID: %s", async (releaseId) => {
		vi.mocked(fetch).mockResolvedValueOnce(
			html({
				...pageProps,
				release: { ...release, release_id: releaseId },
			}),
		);
		await expect(resolve(url)).rejects.toThrow("Beatport release ID");
		expect(fetch).toHaveBeenCalledTimes(1);
	});

	test("uses the API count when the release does not provide one", async () => {
		vi.mocked(fetch)
			.mockResolvedValueOnce(
				html({ ...pageProps, release: { ...release, track_count: undefined } }),
			)
			.mockResolvedValueOnce(trackPage());
		expect((await resolve(url)).tracks).toHaveLength(4);
	});

	test("does not add an empty artist prefix when a track has no artists", async () => {
		vi.mocked(fetch)
			.mockResolvedValueOnce(html(pageProps))
			.mockResolvedValueOnce(
				trackPage([{ ...tracks[0], artists: [] }, ...tracks.slice(1)]),
			);
		expect((await resolve(url)).tracks?.[0].title).toBe(
			"Ending is Not (Extended mix)",
		);
	});

	test("rejects an invalid release date", async () => {
		vi.mocked(fetch).mockResolvedValueOnce(
			html({
				...pageProps,
				release: { ...release, release_date: "invalid" },
			}),
		);
		await expect(resolve(url)).rejects.toThrow("Beatport release date");
	});

	test.each([
		{ count: 4, results: [] },
		{ count: 4 },
		{ count: 4, results: tracks.slice(0, 2) },
		{ count: 3, results: tracks },
		{ count: 4, results: [tracks[0], tracks[0], tracks[2], tracks[3]] },
		{
			count: 4,
			results: [{ ...tracks[0], name: undefined }, ...tracks.slice(1)],
		},
	])("rejects incomplete or malformed API tracklists: %j", async (page) => {
		vi.mocked(fetch)
			.mockResolvedValueOnce(html(pageProps))
			.mockResolvedValueOnce(JSON.stringify(page));
		await expect(resolve(url)).rejects.toThrow(/Beatport.*track/i);
	});

	test("rejects pagination that stops making progress", async () => {
		vi.mocked(fetch)
			.mockResolvedValueOnce(html(pageProps))
			.mockResolvedValueOnce(trackPage(tracks.slice(0, 2), "page=2"))
			.mockResolvedValueOnce(trackPage([], "page=3"));
		await expect(resolve(url)).rejects.toThrow(/Beatport.*track/i);
		expect(fetch).toHaveBeenCalledTimes(3);
	});

	test("rejects pagination continuing beyond the declared track count", async () => {
		vi.mocked(fetch)
			.mockResolvedValueOnce(html(pageProps))
			.mockResolvedValueOnce(trackPage(tracks, "page=2"));
		await expect(resolve(url)).rejects.toThrow(
			"Beatport returned invalid track pagination",
		);
		expect(fetch).toHaveBeenCalledTimes(2);
	});

	test("reports a missing legacy tracklist", async () => {
		vi.mocked(fetch).mockResolvedValueOnce(
			html({ release: { name: "Legacy EP", artists: [artist] } }),
		);
		await expect(resolve(url)).rejects.toThrow(/Beatport.*track/i);
	});

	test.each([
		["<title>Access denied</title>", "Could not find __NEXT_DATA__"],
		['<script id="__NEXT_DATA__">{invalid}</script>', "Failed to parse"],
	])("rejects invalid HTML data", async (body, message) => {
		vi.mocked(fetch).mockResolvedValueOnce(body);
		await expect(resolve(url)).rejects.toThrow(message);
	});

	test("propagates API errors rather than importing a partial release", async () => {
		vi.mocked(fetch)
			.mockResolvedValueOnce(html(pageProps))
			.mockRejectedValueOnce(new Error("HTTP 403"));
		await expect(resolve(url)).rejects.toThrow("HTTP 403");
	});
});
