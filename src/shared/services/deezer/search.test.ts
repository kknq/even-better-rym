import { beforeEach, expect, test, vi } from "vitest";

import { fetch } from "~/shared/utils/fetch";
import { withArtistAlias } from "../search-matching";
import { search } from "./search";

vi.mock("~/shared/utils/fetch", () => ({ fetch: vi.fn() }));

beforeEach(() => {
	vi.mocked(fetch).mockReset();
});

const mindFunkAlbum = (
	artist: string,
	title = "Dropped",
	id = "269608612",
) => ({
	artist: { name: artist },
	title,
	record_type: "album",
	link: `https://www.deezer.com/album/${id}`,
});

test("finds Dropped when Deezer separates the artist name", async () => {
	vi.mocked(fetch).mockImplementation(({ urlParameters }) =>
		Promise.resolve(
			JSON.stringify({
				data:
					urlParameters?.q === '"MindFunk" "Dropped"'
						? [
								mindFunkAlbum("Mind Funk", "Dropped Again", "1"),
								mindFunkAlbum("Mind Funk"),
							]
						: [],
			}),
		),
	);
	await expect(
		search({
			artist: "MindFunk",
			title: "Dropped",
			releaseType: "album",
			serviceRegions: { deezer: "PL" },
		}),
	).resolves.toBe("https://www.deezer.com/pl/album/269608612");
});

test("prefers an exact artist over a whitespace variant on Deezer", async () => {
	vi.mocked(fetch).mockImplementation(({ urlParameters }) =>
		Promise.resolve(
			JSON.stringify({
				data:
					urlParameters?.q === '"MindFunk" "Dropped"'
						? [
								mindFunkAlbum("Mind Funk"),
								mindFunkAlbum("MindFunk", "Dropped", "2"),
							]
						: [],
			}),
		),
	);
	await expect(search({ artist: "MindFunk", title: "Dropped" })).resolves.toBe(
		"https://www.deezer.com/album/2",
	);
});

test.each([
	[
		mindFunkAlbum("Mind Funk", "Dropped", "1"),
		mindFunkAlbum("Mind Funk", "Dropped", "2"),
	],
	[mindFunkAlbum("Mind Funk", "Dropped Again")],
	[mindFunkAlbum("Mind Funky")],
	[{ ...mindFunkAlbum("Mind Funk"), record_type: "single" }],
])("rejects ambiguous or inexact Deezer whitespace matches", async (...albums) => {
	vi.mocked(fetch).mockImplementation(({ urlParameters }) =>
		Promise.resolve(
			JSON.stringify({
				data: urlParameters?.q === '"MindFunk" "Dropped"' ? albums : [],
			}),
		),
	);
	await expect(
		search({ artist: "MindFunk", title: "Dropped", releaseType: "album" }),
	).resolves.toBeUndefined();
});

test("finds The Witcher 3 soundtrack credited to one of the RYM collaborators", async () => {
	vi.mocked(fetch).mockResolvedValueOnce(
		JSON.stringify({
			data: [
				{
					title:
						"The Witcher 3: Wild Hunt - Blood and Wine (Official Soundtrack)",
					artist: { name: "Marcin Przybyłowicz" },
					record_type: "album",
					link: "https://www.deezer.com/album/13195254",
				},
				{
					title:
						"The Witcher 3: Wild Hunt (Original Game Soundtrack) (Live at Video Game Show 2016)",
					artist: { name: "Marcin Przybyłowicz" },
					record_type: "album",
					link: "https://www.deezer.com/album/51249662",
				},
				{
					title: "The Witcher 3: Wild Hunt (Original Game Soundtrack)",
					artist: { name: "Another Artist" },
					record_type: "album",
					link: "https://www.deezer.com/album/1",
				},
				{
					title: "The Witcher 3: Wild Hunt (Original Game Soundtrack)",
					artist: { name: "Marcin Przybyłowicz" },
					record_type: "album",
					link: "https://www.deezer.com/album/54723492",
				},
			],
		}),
	);
	await expect(
		search({
			artist: "Marcin Przybyłowicz & Mikolai Stroinski",
			title: "The Witcher 3: Wild Hunt",
			releaseType: "album",
			serviceRegions: { deezer: "PL" },
		}),
	).resolves.toBe("https://www.deezer.com/pl/album/54723492");
});

test("does not substitute a Witcher expansion or live soundtrack", async () => {
	vi.mocked(fetch).mockResolvedValue(
		JSON.stringify({
			data: [
				{
					title:
						"The Witcher 3: Wild Hunt - Hearts of Stone (Original Game Soundtrack)",
					artist: { name: "Marcin Przybyłowicz" },
					record_type: "album",
					link: "https://www.deezer.com/album/11368538",
				},
				{
					title:
						"The Witcher 3: Wild Hunt (Original Game Soundtrack) (Live at Video Game Show 2016)",
					artist: { name: "Marcin Przybyłowicz" },
					record_type: "album",
					link: "https://www.deezer.com/album/51249662",
				},
			],
		}),
	);
	await expect(
		search({
			artist: "Marcin Przybyłowicz & Mikolai Stroinski",
			title: "The Witcher 3: Wild Hunt",
			releaseType: "album",
		}),
	).resolves.toBeUndefined();
});

test("finds Star Wars Battlefront II with Deezer's colon and soundtrack label", async () => {
	vi.mocked(fetch).mockImplementation(({ urlParameters }) =>
		Promise.resolve(
			JSON.stringify({
				data:
					urlParameters?.q === '"Gordy Haab" "Star Wars Battlefront II"'
						? [
								{
									title:
										"Star Wars: Battlefront III (Original Video Game Soundtrack)",
									artist: { name: "Gordy Haab" },
									record_type: "album",
									link: "https://www.deezer.com/album/1",
								},
								{
									title:
										"Star Wars: Battlefront II (Original Video Game Soundtrack)",
									artist: { name: "Another Artist" },
									record_type: "album",
									link: "https://www.deezer.com/album/2",
								},
								{
									title:
										"Star Wars: Battlefront II (Original Video Game Soundtrack)",
									artist: { name: "Gordy Haab" },
									record_type: "album",
									link: "https://www.deezer.com/album/203590112",
								},
							]
						: [],
			}),
		),
	);
	await expect(
		search({
			artist: "Gordy Haab",
			title: "Star Wars Battlefront II",
			releaseType: "album",
			serviceRegions: { deezer: "PL" },
		}),
	).resolves.toBe("https://www.deezer.com/pl/album/203590112");
});

test("finds Whiteweek's Stuck through the free-text fallback", async () => {
	vi.mocked(fetch).mockImplementation(({ urlParameters }) =>
		Promise.resolve(
			JSON.stringify({
				data:
					urlParameters?.q === '"Whiteweek" "Stuck."'
						? [
								{
									title: "stuck.",
									artist: { name: "Whiteweek" },
									record_type: "single",
									link: "https://www.deezer.com/album/883683742",
								},
							]
						: [],
			}),
		),
	);
	await expect(
		search({
			artist: "Whiteweek",
			title: "Stuck.",
			releaseType: "single",
			serviceRegions: { deezer: "PL" },
		}),
	).resolves.toBe("https://www.deezer.com/pl/album/883683742");
});

test("finds Midnight Cleaners with Deezer's leading article in the artist credit", async () => {
	vi.mocked(fetch).mockResolvedValueOnce(
		JSON.stringify({
			data: [
				{
					title: "Midnight Cleaners",
					artist: { name: "The Cleaners From Venus" },
					link: "https://www.deezer.com/album/110381542",
				},
			],
		}),
	);
	await expect(
		search({ artist: "Cleaners From Venus", title: "Midnight Cleaners" }),
	).resolves.toBe("https://www.deezer.com/album/110381542");
});

test.each([
	[1, "1939-1949", 12906280],
	[2, "1950", 61129402],
])("finds Street Corner Symphonies volume %i from a broader query", async (volume, year, id) => {
	const series = "Street Corner Symphonies";
	const subtitle = "The Complete Story of Doo Wop";
	const title = `${series}: ${subtitle} - Volume ${volume}: ${year}`;
	const album = (
		volume: number,
		year: string,
		id: number,
		artistId = 5080,
	) => ({
		title: `${series} - ${subtitle}, Vol.${volume} - ${year}`,
		artist: { id: artistId, name: "Localized credit" },
		link: `https://www.deezer.com/album/${id}`,
	});
	vi.mocked(fetch).mockImplementation(({ urlParameters }) =>
		Promise.resolve(
			JSON.stringify({
				data:
					urlParameters?.q === `"${series}"`
						? [
								album(volume + 1, year, 1),
								album(volume, "1960", 2),
								album(volume, year, 3, 42),
								album(volume, year, id),
							]
						: [],
			}),
		),
	);
	await expect(
		search({
			artist: "Various Artists",
			title,
			serviceRegions: { deezer: "PL" },
		}),
	).resolves.toBe(`https://www.deezer.com/pl/album/${id}`);
});

test("selects Morphine's Cocoon album instead of its same-title single", async () => {
	vi.mocked(fetch).mockResolvedValueOnce(
		JSON.stringify({
			data: [
				{
					title: "Cocoon",
					artist: { name: "Morphine" },
					record_type: "single",
					link: "https://www.deezer.com/album/1053936042",
				},
				{
					title: "Cocoon",
					artist: { name: "Morphine" },
					record_type: "album",
					link: "https://www.deezer.com/album/1035966222",
				},
			],
		}),
	);
	await expect(
		search({ artist: "Morphine", title: "Cocoon", releaseType: "album" }),
	).resolves.toBe("https://www.deezer.com/album/1035966222");
});

test("finds Re/Invent despite spaces around the slash in RYM", async () => {
	vi.mocked(fetch)
		.mockResolvedValueOnce('{"data":[]}')
		.mockResolvedValueOnce('{"data":[]}')
		.mockResolvedValueOnce(
			JSON.stringify({
				data: [
					{
						title: "Re/Invent",
						artist: { name: "errorz0ne" },
						record_type: "single",
						link: "https://www.deezer.com/album/1024524761",
					},
				],
			}),
		);
	await expect(
		search({
			artist: "errorz0ne",
			title: "Re / Invent",
			releaseType: "single",
		}),
	).resolves.toBe("https://www.deezer.com/album/1024524761");
});

test("does not return a single for an album when no album is found", async () => {
	vi.mocked(fetch).mockResolvedValue(
		JSON.stringify({
			data: [
				{
					title: "Cocoon",
					artist: { name: "Morphine" },
					record_type: "single",
					link: "https://www.deezer.com/album/1053936042",
				},
			],
		}),
	);
	await expect(
		search({ artist: "Morphine", title: "Cocoon", releaseType: "album" }),
	).resolves.toBeUndefined();
});

test("keeps searching after an earlier query finds only the same-title single", async () => {
	vi.mocked(fetch)
		.mockResolvedValueOnce(
			JSON.stringify({
				data: [
					{
						title: "Cocoon",
						artist: { name: "Morphine" },
						record_type: "single",
						link: "https://www.deezer.com/album/1053936042",
					},
				],
			}),
		)
		.mockResolvedValueOnce(
			JSON.stringify({
				data: [
					{
						title: "Cocoon",
						artist: { name: "Morphine" },
						record_type: "album",
						link: "https://www.deezer.com/album/1035966222",
					},
				],
			}),
		);
	await expect(
		search({ artist: "Morphine", title: "Cocoon", releaseType: "album" }),
	).resolves.toBe("https://www.deezer.com/album/1035966222");
});

test("finds NAD by its Arabic title and one credited collaborator", async () => {
	vi.mocked(fetch)
		.mockResolvedValueOnce('{"data":[]}')
		.mockResolvedValueOnce('{"data":[]}')
		.mockResolvedValueOnce(
			JSON.stringify({
				data: [
					{
						title: "ناض",
						artist: { name: "Another Artist" },
						link: "https://www.deezer.com/album/1",
					},
					{
						title: "ناض Remix",
						artist: { name: "Temir Alcy" },
						link: "https://www.deezer.com/album/2",
					},
					{
						title: "ناض",
						artist: { name: "Temir Alcy" },
						link: "https://www.deezer.com/album/1052609642",
					},
				],
			}),
		);
	await expect(
		search({
			artist: "Basma & Temir Alcy",
			title: "NAD (ناض)",
			serviceRegions: { deezer: "PL" },
		}),
	).resolves.toBe("https://www.deezer.com/pl/album/1052609642");
});

test("finds Schlachtgott with its parenthetical subtitle after a dash", async () => {
	vi.mocked(fetch).mockResolvedValueOnce(
		JSON.stringify({
			data: [
				{
					title: "Schlachtgott - 310 P raedominium K yrii 824",
					artist: { name: "Abigor" },
					link: "https://www.deezer.com/album/1148852301",
				},
			],
		}),
	);
	await expect(
		search({
			artist: "Abigor",
			title: "Schlachtgott (310 P raedominium K yrii 824)",
			serviceRegions: { deezer: "PL" },
		}),
	).resolves.toBe("https://www.deezer.com/pl/album/1148852301");
});

test("prefers an exact collaborative credit and title over the NAD fallback", async () => {
	vi.mocked(fetch).mockResolvedValueOnce(
		JSON.stringify({
			data: [
				{
					title: "ناض",
					artist: { name: "Temir Alcy" },
					link: "https://www.deezer.com/album/1",
				},
				{
					title: "NAD (ناض)",
					artist: { name: "Basma & Temir Alcy" },
					link: "https://www.deezer.com/album/2",
				},
			],
		}),
	);
	await expect(
		search({ artist: "Basma & Temir Alcy", title: "NAD (ناض)" }),
	).resolves.toBe("https://www.deezer.com/album/2");
});

test("does not accept unrelated artists or altered bilingual titles", async () => {
	vi.mocked(fetch).mockResolvedValue(
		JSON.stringify({
			data: [
				{
					title: "ناض",
					artist: { name: "Another Artist" },
					link: "https://www.deezer.com/album/1",
				},
				{
					title: "ناض Remix",
					artist: { name: "Temir Alcy" },
					link: "https://www.deezer.com/album/2",
				},
			],
		}),
	);
	await expect(
		search({ artist: "Basma & Temir Alcy", title: "NAD (ناض)" }),
	).resolves.toBeUndefined();
});

test("finds Avatar's animated-series soundtrack without accepting another book", async () => {
	const title = "Avatar: The Last Airbender - Book 1: Water";
	vi.mocked(fetch).mockResolvedValueOnce(
		JSON.stringify({
			data: [
				{
					title:
						"Avatar: The Last Airbender - Book 3: Fire (Music From The Animated Series)",
					artist: { name: "Jeremy Zuckerman" },
					link: "https://www.deezer.com/album/1025582112",
				},
				{
					title: `${title} (Music From The Animated Series)`,
					artist: { name: "Jeremy Zuckerman" },
					link: "https://www.deezer.com/album/510989871",
				},
			],
		}),
	);
	await expect(
		search({
			artist: "Jeremy Zuckerman",
			title,
			serviceRegions: { deezer: "PL" },
		}),
	).resolves.toBe("https://www.deezer.com/pl/album/510989871");
});

test("finds the Various Artists soundtrack with a title-only query", async () => {
	vi.mocked(fetch).mockResolvedValueOnce(
		JSON.stringify({
			data: [
				{
					title: "Lost In Translation",
					artist: { name: "Palaye Royale" },
					link: "https://www.deezer.com/album/wrong",
				},
				{
					title: "Lost In Translation - Original Soundtrack",
					artist: { name: "Various Artists" },
					link: "https://www.deezer.com/album/671003",
				},
			],
		}),
	);
	await expect(
		search({ artist: "Various Artists", title: "Lost in Translation" }),
	).resolves.toBe("https://www.deezer.com/album/671003");
	expect(vi.mocked(fetch).mock.lastCall?.[0].urlParameters?.q).toBe(
		'"Lost in Translation"',
	);
});

test("finds Bleed through exact artist catalog lookup and pagination", async () => {
	vi.mocked(fetch)
		.mockResolvedValueOnce('{"data":[]}')
		.mockResolvedValueOnce('{"data":[]}')
		.mockResolvedValueOnce('{"data":[]}')
		.mockResolvedValueOnce(
			JSON.stringify({
				data: [
					{ id: 1, name: "Bleed From Within" },
					{ id: 128557, name: "Bleed" },
				],
			}),
		)
		.mockResolvedValueOnce('{"data":[],"next":"next"}')
		.mockResolvedValueOnce(
			JSON.stringify({
				data: [
					{ title: "Bleed", link: "https://www.deezer.com/album/724935181" },
				],
			}),
		);
	await expect(search({ artist: "Bleed", title: "Bleed" })).resolves.toBe(
		"https://www.deezer.com/album/724935181",
	);
	expect(vi.mocked(fetch).mock.lastCall?.[0]).toMatchObject({
		url: "https://api.deezer.com/artist/128557/albums",
		urlParameters: { index: "100" },
	});
});

test("finds Косметика under its co-credited RYM artist", async () => {
	const link = "https://www.deezer.com/album/624876011";
	vi.mocked(fetch)
		.mockResolvedValueOnce('{"data":[]}')
		.mockResolvedValueOnce('{"data":[]}')
		.mockResolvedValueOnce(
			JSON.stringify({
				data: [
					{
						title: "Косметика",
						artist: { name: "Максим Тощо" },
						link,
					},
				],
			}),
		)
		.mockResolvedValueOnce(
			JSON.stringify({ data: [{ id: 164771627, name: "Тощо" }] }),
		)
		.mockResolvedValueOnce(
			JSON.stringify({
				data: [{ title: "Косметика", link }],
			}),
		);
	await expect(
		search({
			artist: "Тощо",
			artistAlias: "Toshcho",
			title: "Косметика",
			serviceRegions: { deezer: "PL" },
		}),
	).resolves.toBe("https://www.deezer.com/pl/album/624876011");
});

test("finds bracketed artists and alternate EP labels through shared fallback", async () => {
	vi.mocked(fetch).mockResolvedValue(
		JSON.stringify({
			data: [
				{
					title: "Pass Down - EP",
					artist: { name: "Krtm" },
					link: "https://www.deezer.com/album/1136749421",
				},
			],
		}),
	);
	await expect(
		withArtistAlias(search)({
			artist: "[KRTM]",
			title: "Pass Down EP",
			releaseType: "ep",
		}),
	).resolves.toBe("https://www.deezer.com/album/1136749421");
});

test.each([
	false,
	true,
])("selects Saturday Night rather than its maxi single (standard=%s)", async (standard) => {
	vi.mocked(fetch).mockResolvedValueOnce(
		JSON.stringify({
			data: [
				{
					title: "Get Down Saturday Night - Maxi Single",
					artist: { name: "Oliver Cheatham" },
					link: "https://www.deezer.com/album/7316000",
				},
				{
					title: "Saturday Night (Expanded Edition)",
					artist: { name: "Oliver Cheatham" },
					link: "https://www.deezer.com/album/361793167",
				},
				...(standard
					? [
							{
								title: "Saturday Night",
								artist: { name: "Oliver Cheatham" },
								link: "https://www.deezer.com/album/1",
							},
						]
					: []),
			],
		}),
	);
	await expect(
		search({ artist: "Oliver Cheatham", title: "Saturday Night" }),
	).resolves.toBe(
		`https://www.deezer.com/album/${standard ? "1" : "361793167"}`,
	);
});

test("rejects wrong artist and title in every Deezer search path", async () => {
	vi.mocked(fetch).mockResolvedValue(
		JSON.stringify({
			data: [
				{
					title: "Saturday Night (Expanded Edition)",
					artist: { name: "Another Artist" },
					link: "https://www.deezer.com/album/1",
				},
				{
					title: "Get Down Saturday Night - Maxi Single",
					artist: { name: "Oliver Cheatham" },
					link: "https://www.deezer.com/album/2",
				},
			],
			total: 1,
		}),
	);
	await expect(
		search({ artist: "Oliver Cheatham", title: "Saturday Night" }),
	).resolves.toBeUndefined();
});

test("retries GTA V's volume spelling and accepts localized Various Artists credits", async () => {
	const title = "The Music of Grand Theft Auto V: Volume 1 - Original Music";
	vi.mocked(fetch)
		.mockResolvedValueOnce('{"data":[]}')
		.mockResolvedValueOnce('{"data":[]}')
		.mockResolvedValueOnce(
			JSON.stringify({
				data: [
					{
						title: "The Music of Grand Theft Auto V, Vol. 2: The Score",
						artist: { name: "Różni wykonawcy" },
						link: "https://www.deezer.com/album/2",
					},
					{
						title: "The Music of Grand Theft Auto V, Vol. 1: Original Music",
						artist: { name: "Różni wykonawcy" },
						link: "https://www.deezer.com/album/377010107",
					},
				],
			}),
		);
	await expect(
		search({
			artist: "Various Artists",
			title,
			serviceRegions: { deezer: "PL" },
		}),
	).resolves.toBe("https://www.deezer.com/pl/album/377010107");
	expect(vi.mocked(fetch).mock.calls[2][0].urlParameters?.q).toBe(
		'"The Music of Grand Theft Auto V, Vol. 1: Original Music"',
	);
});

test("keeps artist validation for named artists in volume retries", async () => {
	vi.mocked(fetch).mockResolvedValue(
		JSON.stringify({
			data: [
				{
					title: "Album Vol. 1",
					artist: { name: "Another Artist" },
					link: "https://www.deezer.com/album/1",
				},
			],
			total: 2,
		}),
	);
	vi.mocked(fetch).mockResolvedValueOnce('{"data":[]}');
	await expect(
		search({ artist: "Artist", title: "Album Volume 1" }),
	).resolves.toBeUndefined();
});

test.each(
	(["combined", "catalog", "localized"] as const).flatMap((path) =>
		[
			"https://www.deezer.com/album/1070047012",
			"https://www.deezer.com/ru/album/1070047012",
			"https://www.deezer.com/en-us/album/1070047012",
		].flatMap((link) => ["PL", "pl"].map((region) => ({ path, link, region }))),
	),
)("uses $region for the $path result $link", async ({ path, link, region }) => {
	if (path !== "combined") {
		vi.mocked(fetch).mockResolvedValueOnce('{"data":[]}');
	}
	if (path === "localized") {
		vi.mocked(fetch).mockResolvedValueOnce('{"data":[]}');
	}
	vi.mocked(fetch).mockResolvedValueOnce(
		JSON.stringify({
			data: [
				{
					link: `${link}?source=search#tracks`,
					title: "Separate Ways",
					artist: { name: "MJ Lenderman" },
				},
			],
			total: 1,
		}),
	);
	await expect(
		search({
			artist: "MJ Lenderman",
			title: "Separate Ways",
			serviceRegions: { deezer: region },
		}),
	).resolves.toBe(
		"https://www.deezer.com/pl/album/1070047012?source=search#tracks",
	);
});

test.each([
	"https://www.deezer.com/album/1070047012",
	"https://www.deezer.com/ru/album/1070047012",
])("preserves the API URL without a preferred region: %s", async (link) => {
	vi.mocked(fetch).mockResolvedValueOnce(
		JSON.stringify({
			data: [
				{
					link,
					title: "Separate Ways",
					artist: { name: "MJ Lenderman" },
				},
			],
		}),
	);
	await expect(
		search({
			artist: "MJ Lenderman",
			title: "Separate Ways",
			serviceRegions: {},
		}),
	).resolves.toBe(link);
});

test.each([
	["Svartidauði", "Svartidaudi", undefined],
	["Misthyrming", "Misþyrming", undefined],
	["7Б", "7B", "7B"],
])("matches artist spellings in the artist catalog: %s / %s", async (artist, candidate, artistAlias) => {
	const link = "https://www.deezer.com/album/1";
	vi.mocked(fetch)
		.mockResolvedValueOnce('{"data":[]}')
		.mockResolvedValueOnce(
			JSON.stringify({
				data: [{ link, title: "Album", artist: { name: candidate } }],
			}),
		);
	await expect(search({ artist, artistAlias, title: "Album" })).resolves.toBe(
		link,
	);
});

test("still rejects a different album title", async () => {
	vi.mocked(fetch)
		.mockResolvedValueOnce('{"data":[]}')
		.mockResolvedValueOnce(
			JSON.stringify({
				data: [
					{
						link: "https://www.deezer.com/album/1",
						title: "Album Live",
						artist: { name: "Svartidaudi" },
					},
				],
			}),
		)
		.mockResolvedValueOnce('{"data":[],"total":0}')
		.mockResolvedValueOnce('{"data":[],"total":0}');
	await expect(
		search({ artist: "Svartidauði", title: "Album" }),
	).resolves.toBeUndefined();
});
