import { beforeEach, describe, expect, test, vi } from "vitest";

import { fetch } from "~/shared/utils/fetch";
import { withArtistAlias } from "../search-matching";
import type { ReleaseType } from "../types";
import type { SearchObject } from "./codec";

vi.mock("~/shared/utils/fetch", () => ({ fetch: vi.fn() }));

import { search, toRegionalAppleMusicUrl } from "./search";

describe("Apple Music search", () => {
	beforeEach(() => {
		vi.mocked(fetch).mockReset();
	});

	test("matches an artist credited with a leading article", async () => {
		const url = "https://music.apple.com/us/album/midnight-cleaners/1479309415";
		vi.mocked(fetch).mockResolvedValueOnce(
			JSON.stringify({
				results: [
					{
						artistName: "The Cleaners From Venus",
						collectionName: "Midnight Cleaners",
						collectionViewUrl: url,
					},
				],
			}),
		);
		await expect(
			search({ artist: "Cleaners From Venus", title: "Midnight Cleaners" }),
		).resolves.toBe(url);
	});

	test("finds Whiteweek's additional release when Apple labels it as an EP", async () => {
		const url = "https://music.apple.com/pl/album/whiteweek-ep/1872986739?uo=4";
		vi.mocked(fetch).mockResolvedValueOnce(
			JSON.stringify({
				results: [
					{
						artistName: "Another Artist",
						collectionName: "Whiteweek - EP",
						collectionViewUrl: "https://music.apple.com/pl/album/wrong/1",
					},
					{
						artistName: "Whiteweek",
						collectionName: "Whiteweek II - EP",
						collectionViewUrl: "https://music.apple.com/pl/album/wrong/2",
					},
					{
						artistName: "Whiteweek",
						collectionName: "Whiteweek - EP",
						collectionViewUrl: url,
					},
				],
			}),
		);
		await expect(
			search({
				artist: "Whiteweek",
				title: "Whiteweek",
				releaseType: "additional releases",
				serviceRegions: { applemusic: "pl" },
			}),
		).resolves.toBe(url);
	});

	test("finds Bliss's Asheville Demos '23 additional release", async () => {
		const url =
			"https://music.apple.com/pl/album/asheville-demos-23-ep/1884505041?uo=4";
		vi.mocked(fetch).mockResolvedValueOnce(
			JSON.stringify({
				results: [
					{
						artistName: "Bliss",
						collectionName: "ASHEVILLE DEMOS '23 - EP",
						collectionViewUrl: url,
					},
				],
			}),
		);
		await expect(
			search({
				artist: "Bliss",
				title: "Asheville Demos '23",
				releaseType: "additional releases",
				serviceRegions: { applemusic: "pl" },
			}),
		).resolves.toBe(url);
	});

	test("finds The Diminishing Shine instrumental EP rather than its vocal version", async () => {
		const url =
			"https://music.apple.com/pl/album/the-diminishing-shine-instrumental-ep/1874118873?uo=4";
		vi.mocked(fetch).mockResolvedValueOnce(
			JSON.stringify({
				results: [
					{
						artistName: "Whiteweek",
						collectionName: "The Diminishing Shine - EP",
						collectionViewUrl: "https://music.apple.com/pl/album/vocal/1",
					},
					{
						artistName: "Whiteweek",
						collectionName: "The Diminishing Shine (Instrumental) - EP",
						collectionViewUrl: url,
					},
				],
			}),
		);
		await expect(
			search({
				artist: "Whiteweek",
				title: "The Diminishing Shine (Instrumental)",
				releaseType: "additional releases",
				serviceRegions: { applemusic: "pl" },
			}),
		).resolves.toBe(url);
	});

	test("prefers an exact album title over an EP for an additional release", async () => {
		const albumUrl = "https://music.apple.com/pl/album/whiteweek/2";
		vi.mocked(fetch).mockResolvedValueOnce(
			JSON.stringify({
				results: [
					{
						artistName: "Whiteweek",
						collectionName: "Whiteweek - EP",
						collectionViewUrl:
							"https://music.apple.com/pl/album/whiteweek-ep/1",
					},
					{
						artistName: "Whiteweek",
						collectionName: "Whiteweek",
						collectionViewUrl: albumUrl,
					},
				],
			}),
		);
		await expect(
			search({
				artist: "Whiteweek",
				title: "Whiteweek",
				releaseType: "additional releases",
			}),
		).resolves.toBe(albumUrl);
	});

	test("finds Whiteweek's single with Apple's featured artist title", async () => {
		const url =
			"https://music.apple.com/pl/album/stuck-feat-jorj1357-single/1870221867?uo=4";
		vi.mocked(fetch).mockResolvedValueOnce(
			JSON.stringify({
				results: [
					{
						artistName: "Another Artist",
						collectionName: "stuck. (feat. jorj1357) - Single",
						collectionViewUrl: "https://music.apple.com/pl/album/wrong/1",
					},
					{
						artistName: "Whiteweek",
						collectionName: "stuck. (feat. jorj1357) - Single",
						collectionViewUrl: url,
					},
				],
			}),
		);
		await expect(
			search({
				artist: "Whiteweek",
				title: "Stuck.",
				releaseType: "single",
				serviceRegions: { applemusic: "pl" },
			}),
		).resolves.toBe(url);
	});

	test("prefers an exact single title to one with a featured artist", async () => {
		const url = "https://music.apple.com/pl/album/stuck/2";
		vi.mocked(fetch).mockResolvedValueOnce(
			JSON.stringify({
				results: [
					{
						artistName: "Whiteweek",
						collectionName: "Stuck. (feat. jorj1357) - Single",
						collectionViewUrl: "https://music.apple.com/pl/album/featured/1",
					},
					{
						artistName: "Whiteweek",
						collectionName: "Stuck. - Single",
						collectionViewUrl: url,
					},
				],
			}),
		);
		await expect(
			search({ artist: "Whiteweek", title: "Stuck.", releaseType: "single" }),
		).resolves.toBe(url);
	});

	test.each([
		{
			title: "Stuck. (feat. jorj1357) [Remix] - Single",
			artist: "Whiteweek",
			type: "single",
		},
		{
			title: "Stuck. (feat. jorj1357) - Single",
			artist: "Another Artist",
			type: "single",
		},
		{
			title: "Stuck Again (feat. jorj1357) - Single",
			artist: "Whiteweek",
			type: "single",
		},
		{ title: "Stuck. (feat. ) - Single", artist: "Whiteweek", type: "single" },
		{
			title: "Stuck. (feat. jorj1357) - Single",
			artist: "Whiteweek",
			type: "album",
		},
	] as const)("rejects an unrelated featured single: $title ($artist, $type)", async ({
		title,
		artist,
		type,
	}) => {
		vi.mocked(fetch).mockResolvedValue(
			JSON.stringify({
				results: [
					{
						artistName: artist,
						collectionName: title,
						collectionViewUrl: "https://music.apple.com/pl/album/wrong/1",
					},
				],
			}),
		);
		await expect(
			search({ artist: "Whiteweek", title: "Stuck.", releaseType: type }),
		).resolves.toBeUndefined();
	});

	test("finds whyhaze's EP from an RYM EP route", async () => {
		vi.mocked(fetch).mockResolvedValueOnce(
			JSON.stringify({
				results: [
					{
						artistName: "whyhaze",
						collectionName: "#FirstDayOfSchool - EP",
						collectionViewUrl:
							"https://music.apple.com/pl/album/firstdayofschool-ep/6831517531",
					},
				],
			}),
		);
		await expect(
			search({
				artist: "whyhaze",
				title: "#FirstDayOfSchool",
				releaseType: "ep",
			}),
		).resolves.toBe(
			"https://music.apple.com/pl/album/firstdayofschool-ep/6831517531",
		);
	});

	test("finds Дом Моделей's МИГ-25 with Apple's mixed-case EP title", async () => {
		vi.mocked(fetch).mockResolvedValueOnce(
			JSON.stringify({
				results: [
					{
						artistId: 1800408416,
						artistName: "Дом Моделей",
						collectionName: "МиГ-25 - EP",
						collectionViewUrl:
							"https://music.apple.com/pl/album/%D0%BC%D0%B8%D0%B3-25-ep/6805863385?uo=4",
					},
				],
			}),
		);
		await expect(
			search({
				artist: "Дом Моделей",
				artistAlias: "Dom Modeley",
				title: "МИГ-25",
				releaseType: "ep",
				serviceRegions: { applemusic: "pl" },
			}),
		).resolves.toBe(
			"https://music.apple.com/pl/album/%D0%BC%D0%B8%D0%B3-25-ep/6805863385?uo=4",
		);
	});

	test("finds Indus Bonze's 土着:Dotyaku (Native) without its translation", async () => {
		const url =
			"https://music.apple.com/us/album/%E5%9C%9F%E7%9D%80-dotyaku/1644027498?uo=4";
		vi.mocked(fetch).mockResolvedValueOnce(
			JSON.stringify({
				results: [
					{
						artistId: 783598955,
						artistName: "Indus Bonze",
						collectionName: "土着 (Dotyaku)",
						collectionViewUrl: url,
					},
				],
			}),
		);
		await expect(
			search({
				artist: "Indus Bonze",
				title: "土着:Dotyaku (Native)",
				releaseType: "album",
			}),
		).resolves.toBe(url);
	});

	test.each([
		"King Dude & Chelsea Wolfe",
		"Chelsea Wolfe & King Dude",
	])("finds Sing More Songs Together with joint credits (%s)", async (artistName) => {
		vi.mocked(fetch).mockResolvedValueOnce(
			JSON.stringify({
				results: [
					{
						artistId: 379843822,
						artistName,
						collectionName: "Sing More Songs Together... - Single",
						collectionViewUrl:
							"https://music.apple.com/pl/album/sing-more-songs-together-single/908848119?uo=4",
					},
				],
			}),
		);
		await expect(
			search({
				artist: "King Dude & Chelsea Wolfe",
				title: "Sing More Songs Together...",
				releaseType: "single",
				serviceRegions: { applemusic: "PL" },
			}),
		).resolves.toBe(
			"https://music.apple.com/PL/album/sing-more-songs-together-single/908848119?uo=4",
		);
	});

	test.each([
		["King Dude", "Sing More Songs Together... - Single"],
		["King Dude & Other Artist", "Sing More Songs Together... - Single"],
		[
			"King Dude & Chelsea Wolfe & Other Artist",
			"Sing More Songs Together... - Single",
		],
		["Chelsea Wolfe & King Dude", "Sing Songs Together... - Single"],
	])("rejects incomplete credits and different titles (%s, %s)", async (artistName, collectionName) => {
		vi.mocked(fetch).mockResolvedValue(
			JSON.stringify({
				results: [
					{
						artistId: 1,
						artistName,
						collectionName,
						collectionViewUrl: "https://music.apple.com/pl/album/wrong/1",
					},
				],
			}),
		);
		await expect(
			search({
				artist: "King Dude & Chelsea Wolfe",
				title: "Sing More Songs Together...",
				releaseType: "single",
			}),
		).resolves.toBeUndefined();
	});

	test.each([
		["Access to Arasaka, Dirk Geiger & Erode", true],
		["Access to Arasaka, Erode & Dirk Geiger", true],
		["Access to Arasaka & Erode", false],
		["Access to Arasaka, Dirk Geiger & Other Artist", false],
		["Access to Arasaka, Dirk Geiger, Erode & Other Artist", false],
	])("matches comma-separated credits only when every artist is there (%s)", async (artistName, matches) => {
		const url =
			"https://music.apple.com/us/album/reports-from-the-abyss/1293401442?uo=4";
		vi.mocked(fetch).mockResolvedValue(
			JSON.stringify({
				results: [
					{
						artistId: 1,
						artistName,
						collectionName: "Reports from the Abyss",
						collectionViewUrl: url,
					},
				],
			}),
		);
		await expect(
			search({
				artist: "Access to Arasaka & Erode & Dirk Geiger",
				title: "Reports From the Abyss",
				releaseType: "album",
			}),
		).resolves.toBe(matches ? url : undefined);
	});

	test("matches a reordered collaborator whose own name has a comma", async () => {
		const url = "https://music.apple.com/us/album/album/1";
		vi.mocked(fetch).mockResolvedValue(
			JSON.stringify({
				results: [
					{
						artistId: 1,
						artistName: "Second Artist & Tyler, The Creator",
						collectionName: "Album",
						collectionViewUrl: url,
					},
				],
			}),
		);
		await expect(
			search({ artist: "Tyler, The Creator & Second Artist", title: "Album" }),
		).resolves.toBe(url);
	});

	test("prefers exact joint credits to reordered collaborators", async () => {
		vi.mocked(fetch).mockResolvedValueOnce(
			JSON.stringify({
				results: [
					{
						artistId: 1,
						artistName: "Chelsea Wolfe & King Dude",
						collectionName: "Album",
						collectionViewUrl: "https://music.apple.com/pl/album/reordered/1",
					},
					{
						artistId: 2,
						artistName: "King Dude & Chelsea Wolfe",
						collectionName: "Album",
						collectionViewUrl: "https://music.apple.com/pl/album/exact/2",
					},
				],
			}),
		);
		await expect(
			search({ artist: "King Dude & Chelsea Wolfe", title: "Album" }),
		).resolves.toBe("https://music.apple.com/pl/album/exact/2");
	});

	test.each([
		"Pass Down EP",
		"Pass Down - EP",
	])("finds Pass Down despite bracketed artist credits (%s)", async (title) => {
		vi.mocked(fetch).mockResolvedValueOnce(
			JSON.stringify({
				results: [
					{
						artistId: 472642140,
						artistName: "Krtm",
						collectionName: "Pass Down - EP",
						collectionViewUrl:
							"https://music.apple.com/pl/album/pass-down-ep/6829797226",
					},
				],
			}),
		);
		await expect(
			search({ artist: "[KRTM]", title, releaseType: "ep" }),
		).resolves.toBe("https://music.apple.com/pl/album/pass-down-ep/6829797226");
	});

	test.each([
		["[KRTM]", "Pass Down EP", "Pass Down - EP", "ep", "Krtm extended"],
		["[KRTM]", "Pass Down EP", "Pass Down - EP", "album", "Krtm"],
		["[KRTM]", "Pass Down EP", "Pass Down 2 - EP", "ep", "Krtm"],
		["[KRTM] Extra", "Pass Down EP", "Pass Down - EP", "ep", "Krtm Extra"],
		["[KRTM]", "Pass Down EP", "Pass Down (Expanded Edition)", "ep", "Krtm"],
	] as const)("rejects unsafe EP or bracket matches (%s, %s, %s, %s, %s)", async (artist, title, collectionName, releaseType, artistName) => {
		vi.mocked(fetch).mockResolvedValue(
			JSON.stringify({
				results: [
					{
						artistId: 1,
						artistName,
						collectionName,
						collectionViewUrl: "https://music.apple.com/pl/album/wrong/1",
					},
				],
			}),
		);
		await expect(
			search({ artist, title, releaseType }),
		).resolves.toBeUndefined();
	});

	test("prefers exact credits and titles over bracket and EP fallbacks", async () => {
		vi.mocked(fetch).mockResolvedValueOnce(
			JSON.stringify({
				results: [
					{
						artistId: 1,
						artistName: "Krtm",
						collectionName: "Pass Down - EP",
						collectionViewUrl: "https://music.apple.com/pl/album/fallback/1",
					},
					{
						artistId: 2,
						artistName: "[KRTM]",
						collectionName: "Pass Down - EP",
						collectionViewUrl: "https://music.apple.com/pl/album/label/2",
					},
					{
						artistId: 3,
						artistName: "[KRTM]",
						collectionName: "Pass Down EP",
						collectionViewUrl: "https://music.apple.com/pl/album/exact/3",
					},
				],
			}),
		);
		await expect(
			search({ artist: "[KRTM]", title: "Pass Down EP", releaseType: "ep" }),
		).resolves.toBe("https://music.apple.com/pl/album/exact/3");
	});

	test("finds bracketed artist releases through the artist catalog fallback", async () => {
		vi.mocked(fetch)
			.mockResolvedValueOnce(JSON.stringify({ results: [] }))
			.mockResolvedValueOnce(
				JSON.stringify({
					results: [{ artistId: 472642140, artistName: "Krtm" }],
				}),
			)
			.mockResolvedValueOnce(
				JSON.stringify({
					results: [
						{
							artistId: 472642140,
							artistName: "Krtm",
							collectionName: "Pass Down - EP",
							collectionViewUrl:
								"https://music.apple.com/pl/album/pass-down-ep/6829797226",
						},
					],
				}),
			);
		await expect(
			search({ artist: "[KRTM]", title: "Pass Down EP", releaseType: "ep" }),
		).resolves.toBe("https://music.apple.com/pl/album/pass-down-ep/6829797226");
	});

	test("finds Loose Ends despite missing terminal punctuation", async () => {
		vi.mocked(fetch).mockResolvedValueOnce(
			JSON.stringify({
				results: [
					{
						artistId: 1,
						artistName: "Loose Ends",
						collectionName: "So Where Are You",
						collectionViewUrl:
							"https://music.apple.com/pl/album/so-where-are-you/724210053",
					},
				],
			}),
		);
		await expect(
			search({ artist: "Loose Ends", title: "So Where Are You?" }),
		).resolves.toBe(
			"https://music.apple.com/pl/album/so-where-are-you/724210053",
		);
	});

	test.each([
		false,
		true,
	])("selects Saturday Night's expanded edition only as a fallback (standard=%s)", async (standard) => {
		vi.mocked(fetch).mockResolvedValueOnce(
			JSON.stringify({
				results: [
					{
						artistId: 1,
						artistName: "Oliver Cheatham",
						collectionName: "Saturday Night (Expanded Edition)",
						collectionViewUrl:
							"https://music.apple.com/pl/album/saturday-night/1646553916",
					},
					...(standard
						? [
								{
									artistId: 1,
									artistName: "Oliver Cheatham",
									collectionName: "Saturday Night",
									collectionViewUrl:
										"https://music.apple.com/pl/album/saturday-night/1",
								},
							]
						: []),
				],
			}),
		);
		await expect(
			search({ artist: "Oliver Cheatham", title: "Saturday Night" }),
		).resolves.toBe(
			`https://music.apple.com/pl/album/saturday-night/${standard ? "1" : "1646553916"}`,
		);
	});

	test("matches volume abbreviations and separators while retaining the artist check", async () => {
		vi.mocked(fetch).mockResolvedValueOnce(
			JSON.stringify({
				results: [
					{
						artistId: 1,
						artistName: "Artist",
						collectionName: "Album, Vol. 1: Music",
						collectionViewUrl: "https://music.apple.com/us/album/music/1",
					},
				],
			}),
		);
		await expect(
			search({ artist: "Artist", title: "Album: Volume 1 - Music" }),
		).resolves.toBe("https://music.apple.com/us/album/music/1");
	});

	const metadata = {
		artist: "The Broken Family Band",
		title: "Balls",
		releaseType: "album" as const,
		serviceRegions: { applemusic: "pl" },
	};
	const album = {
		artistId: 120981511,
		artistName: metadata.artist,
		collectionName: metadata.title,
		collectionViewUrl: "https://music.apple.com/us/album/balls/771089028?uo=4",
	};
	const unrelated = {
		artistId: 137057909,
		artistName: "Miley Cyrus",
		collectionName: "Something Beautiful",
		collectionViewUrl:
			"https://music.apple.com/pl/album/something-beautiful/1804974240?uo=4",
	};
	const respond = (...responses: SearchObject[]) => {
		for (const response of responses) {
			vi.mocked(fetch).mockResolvedValueOnce(JSON.stringify(response));
		}
	};

	test.each([
		["Svartidauði", "Svartidaudi"],
		["Misthyrming", "Misþyrming"],
	])("matches Latin artist spelling variants: %s / %s", async (artist, candidate) => {
		respond({ results: [{ ...album, artistName: candidate }] });
		await expect(search({ ...metadata, artist })).resolves.toContain("/balls/");
	});

	test("finds 7Б using RYM's alias and Apple's reissue title", async () => {
		respond({
			results: [
				{
					artistId: 255593401,
					artistName: "7B",
					collectionName: "Рок жив! (Переиздание)",
					collectionViewUrl:
						"https://music.apple.com/pl/album/reissue/1463939392",
				},
			],
		});
		await expect(
			search({
				artist: "7Б",
				artistAlias: "7B",
				title: "Рок Жив!",
				serviceRegions: { applemusic: "PL" },
			}),
		).resolves.toContain("/1463939392");
	});

	test("retries the combined search with a supplied alias", async () => {
		respond(
			{ results: [] },
			{ results: [] },
			{
				results: [
					{
						...album,
						artistName: "7B",
					},
				],
			},
		);
		await expect(
			withArtistAlias(search)({
				...metadata,
				artist: "7Б",
				artistAlias: "7B",
			}),
		).resolves.toBeDefined();
		expect(vi.mocked(fetch).mock.calls[2][0].urlParameters?.term).toBe(
			"7B Balls",
		);
	});

	test("prefers an exact title over a reissue in the same results", async () => {
		respond({
			results: [
				{
					...album,
					collectionName: "Balls (Reissue)",
					collectionViewUrl: "https://music.apple.com/pl/album/reissue/1",
				},
				album,
			],
		});
		await expect(search(metadata)).resolves.toContain("/balls/");
	});

	test("rejects the reported false positive and finds Balls in the artist catalog", async () => {
		respond(
			{ results: [unrelated] },
			{ results: [{ artistId: album.artistId, artistName: album.artistName }] },
			{
				results: [
					{ artistId: album.artistId, artistName: album.artistName },
					album,
				],
			},
		);

		await expect(search(metadata)).resolves.toBe(
			"https://music.apple.com/pl/album/balls/771089028?uo=4",
		);
		expect(vi.mocked(fetch).mock.calls.map(([request]) => request)).toEqual([
			{
				url: "https://itunes.apple.com/search",
				method: "GET",
				urlParameters: {
					term: "The Broken Family Band Balls",
					media: "music",
					entity: "album",
					limit: "200",
					country: "pl",
				},
			},
			{
				url: "https://itunes.apple.com/search",
				method: "GET",
				urlParameters: {
					term: metadata.artist,
					media: "music",
					entity: "musicArtist",
					limit: "200",
					country: "pl",
				},
			},
			{
				url: "https://itunes.apple.com/lookup",
				method: "GET",
				urlParameters: {
					id: String(album.artistId),
					entity: "album",
					limit: "200",
					country: "pl",
				},
			},
		]);
	});

	test("scans past unrelated results to a matching album", async () => {
		respond({ results: [unrelated, album] });

		await expect(search(metadata)).resolves.toContain("/pl/album/balls/");
		expect(fetch).toHaveBeenCalledTimes(1);
	});

	test("normalizes case, whitespace, and Unicode compatibility forms", async () => {
		respond({
			results: [
				{
					...album,
					artistName: "  THE   BROKEN FAMILY BAND ",
					collectionName: " ＢＡＬＬＳ ",
				},
			],
		});

		await expect(search(metadata)).resolves.toContain("/pl/album/balls/");
	});

	test.each([
		{ ...album, artistName: "Another Artist" },
		{ ...album, collectionName: "Another Album" },
		{ ...album, artistName: "The Broken Family Band Tribute" },
		{ ...album, collectionName: "Balls Live" },
		{ ...album, collectionName: "Balls (Deluxe Edition)" },
		{ ...album, collectionName: undefined },
		{ ...album, collectionViewUrl: undefined },
	])("does not accept an unverified result: %j", async (candidate) => {
		respond({ results: [candidate] }, { results: [] });

		await expect(search(metadata)).resolves.toBeUndefined();
		expect(fetch).toHaveBeenCalledTimes(2);
	});

	test.each<{
		releaseType?: ReleaseType;
		collectionName: string;
		matches: boolean;
	}>([
		{ releaseType: "single", collectionName: "Balls - Single", matches: true },
		{ releaseType: "ep", collectionName: "Balls - EP", matches: true },
		{ releaseType: "album", collectionName: "Balls - Single", matches: false },
		{ releaseType: "ep", collectionName: "Balls - Single", matches: true },
		{ releaseType: "single", collectionName: "Balls - EP", matches: true },
		{
			releaseType: "additional releases",
			collectionName: "Balls - EP",
			matches: true,
		},
		{
			releaseType: "additional releases",
			collectionName: "Balls - Single",
			matches: false,
		},
		{ releaseType: "album", collectionName: "Balls - EP", matches: false },
		{ collectionName: "Balls - EP", matches: false },
	])("checks release-type suffixes: %j", async ({
		releaseType,
		collectionName,
		matches,
	}) => {
		respond({ results: [{ ...album, collectionName }] }, { results: [] });

		const result = await search({ ...metadata, releaseType });
		if (matches) expect(result).toContain("/pl/album/balls/");
		else expect(result).toBeUndefined();
	});

	test("finds the Vice City EP credited to performers and labelled Single by Apple", async () => {
		const title = "Grand Theft Auto: Vice City - Music from Radio Espantoso";
		const url =
			"https://music.apple.com/us/album/radio-espantoso/1710746514?uo=4";
		respond({
			results: [
				{
					artistId: 1,
					artistName: "Alpha Banditos, Tres Apenas como eso & Unaesta",
					collectionName: `${title} - Single`,
					collectionViewUrl: url,
				},
			],
		});
		await expect(
			search({
				artist: "Various Artists",
				title,
				releaseType: "ep",
				serviceRegions: { applemusic: "pl" },
			}),
		).resolves.toBe(url.replace("/us/", "/pl/"));
		expect(vi.mocked(fetch).mock.calls[0][0].urlParameters).toMatchObject({
			term: title,
			country: "pl",
		});
	});

	test("finds the Cruel Intentions soundtrack instead of an unrelated exact title", async () => {
		const url =
			"https://music.apple.com/pl/album/cruel-intentions-music-from-the-original-motion/712767152?uo=4";
		respond({
			results: [
				{
					...album,
					collectionName: "Cruel Intentions",
					artistName: "Simian Mobile Disco",
					collectionViewUrl: "https://music.apple.com/pl/album/other/943433790",
				},
				{
					...album,
					collectionName:
						"Cruel Intentions (Prime Video Original Series Soundtrack)",
					artistName: "Jeff Cardoni",
					collectionViewUrl:
						"https://music.apple.com/pl/album/series/1816017985",
				},
				{
					...album,
					collectionName:
						"Cruel Intentions (Music from the Original Motion Picture Soundtrack)",
					artistName: "Various Artists",
					collectionViewUrl: url,
				},
			],
		});
		await expect(
			search({
				artist: "Various Artists",
				title: "Cruel Intentions",
				serviceRegions: { applemusic: "pl" },
			}),
		).resolves.toBe(url);
	});

	test("matches Scream 3's soundtrack when Apple returns it, not the score", async () => {
		const url =
			"https://music.apple.com/pl/album/scream-3-original-motion-picture-soundtrack/1440640870?uo=4";
		respond({
			results: [
				{
					...album,
					artistName: "Marco Beltrami",
					collectionName: "Scream 3 (Music From the Dimension Motion Picture)",
				},
				{
					...album,
					artistName: "Various Artists",
					collectionName: "Scream 4 (Original Motion Picture Soundtrack)",
				},
				{
					...album,
					artistName: "Various Artists",
					collectionName: "Scream 3 (Original Motion Picture Soundtrack)",
					collectionViewUrl: url,
				},
			],
		});
		await expect(
			search({
				artist: "Various Artists",
				title: "Scream 3",
				releaseType: "compilation",
				serviceRegions: { applemusic: "pl" },
			}),
		).resolves.toBe(url);
	});

	test.each([
		undefined,
		"album",
	] as const)("does not suggest another artist's exact-title album for a compilation (releaseType=%s)", async (releaseType) => {
		respond(
			{
				results: [
					{
						...album,
						artistName: "Simian Mobile Disco",
						collectionName: "Cruel Intentions",
					},
				],
			},
			{ results: [] },
		);
		await expect(
			search({
				artist: "Various Artists",
				title: "Cruel Intentions",
				releaseType,
			}),
		).resolves.toBeUndefined();
	});

	test("prefers a Various Artists credit over a title-only performer match", async () => {
		respond({
			results: [
				{ ...album, collectionName: "Compilation", artistName: "Performer" },
				{
					...album,
					collectionName: "Compilation",
					artistName: "Various Artists",
					collectionViewUrl: "https://music.apple.com/pl/album/compilation/2",
				},
			],
		});
		await expect(
			search({
				artist: "Various Artists",
				title: "Compilation",
			}),
		).resolves.toBe("https://music.apple.com/pl/album/compilation/2");
	});

	test("matches a localized compilation credit and complete volume title", async () => {
		const collectionViewUrl = "https://music.apple.com/pl/album/compilation/2";
		respond({
			results: [
				{
					...album,
					collectionName: "Series: Volume 1 - 1950",
					artistName: "Performer",
				},
				{
					...album,
					collectionName: "Series, Vol. 2: 1950",
					artistName: "Varios artistas",
				},
				{
					...album,
					collectionName: "Series - Vol.1: 1950",
					artistName: "Varios artistas",
					collectionViewUrl,
				},
			],
		});
		await expect(
			search({ artist: "Various Artists", title: "Series: Volume 1 - 1950" }),
		).resolves.toBe(collectionViewUrl);
	});

	test.each([
		{ collectionName: "Compilation Live", artistName: "Performer" },
		{ collectionName: "Compilation Vol. 2", artistName: "Performer" },
		{ collectionName: "Compilation - Single Deluxe", artistName: "Performer" },
		{ collectionName: "Compilation", artistName: "" },
		{ collectionName: undefined, artistName: "Performer" },
	])("rejects unverified Various Artists titles: %j", async (candidate) => {
		respond({ results: [{ ...album, ...candidate }] }, { results: [] });
		await expect(
			search({
				artist: "Various Artists",
				title: "Compilation",
				releaseType: "ep",
			}),
		).resolves.toBeUndefined();
	});

	test("requires both matching artist ID and names in the catalog fallback", async () => {
		respond(
			{ results: [] },
			{ results: [{ artistId: album.artistId, artistName: album.artistName }] },
			{
				results: [
					{ ...album, artistId: 999 },
					{ ...album, artistName: "Another Artist" },
					{ ...album, collectionName: "Another Album" },
				],
			},
		);

		await expect(search(metadata)).resolves.toBeUndefined();
	});

	test("skips unrelated artists and continues through exact-name candidates", async () => {
		respond(
			{ results: [] },
			{
				results: [
					{ artistId: 999, artistName: "The Broken Family Band Tribute" },
					{ artistId: 123, artistName: album.artistName },
					{ artistId: album.artistId, artistName: album.artistName },
				],
			},
			{ results: [] },
			{ results: [album] },
		);

		await expect(search(metadata)).resolves.toContain("/pl/album/balls/");
		expect(fetch).toHaveBeenCalledTimes(4);
	});

	test("preserves Apple's URL when no storefront is selected", async () => {
		respond({ results: [album] });

		await expect(
			search({ artist: metadata.artist, title: metadata.title }),
		).resolves.toBe(album.collectionViewUrl);
		expect(
			vi.mocked(fetch).mock.calls[0]?.[0].urlParameters,
		).not.toHaveProperty("country");
	});

	test.each([
		"search",
		"artist search",
		"lookup",
	])("propagates API errors from %s", async (stage) => {
		const artistResult = {
			results: [{ artistId: album.artistId, artistName: album.artistName }],
		};
		if (stage !== "search") respond({ results: [] });
		if (stage === "lookup") respond(artistResult);
		respond({ results: [], errorMessage: "Service unavailable" });

		await expect(search(metadata)).rejects.toThrow(
			"Apple Music search failed: Service unavailable",
		);
	});

	test("propagates network errors", async () => {
		vi.mocked(fetch).mockRejectedValueOnce(new Error("HTTP 429"));

		await expect(search(metadata)).rejects.toThrow("HTTP 429");
	});
});

describe("toRegionalAppleMusicUrl", () => {
	test("uses the selected storefront while preserving the item URL", () => {
		expect(
			toRegionalAppleMusicUrl(
				"https://music.apple.com/us/album/album-name/123456789?i=987654321",
				"ca",
			),
		).toBe("https://music.apple.com/ca/album/album-name/123456789?i=987654321");
	});

	// Opening a geo.music.apple.com link from Safari leaves a blank tab behind.
	test("keeps the music.apple.com host", () => {
		const url = new URL(
			toRegionalAppleMusicUrl(
				"https://music.apple.com/us/album/album-name/123456789",
				"ca",
			),
		);

		expect(url.hostname).toBe("music.apple.com");
	});

	test("leaves non-Apple Music URLs unchanged", () => {
		expect(toRegionalAppleMusicUrl("https://example.com/album", "ca")).toBe(
			"https://example.com/album",
		);
	});
});
