import { beforeEach, describe, expect, test, vi } from "vitest";

import { fetch, fetchInPage } from "~/shared/utils/fetch";
import { withArtistAlias } from "../search-matching";
import { requestToken } from "./auth";
import { search } from "./search";

vi.mock("~/shared/utils/fetch", () => ({
	fetch: vi.fn(),
	fetchInPage: vi.fn(),
}));
vi.mock("./auth", () => ({ requestToken: vi.fn() }));

const result = (
	albums: { id: string; title: string; artist: string | string[] }[],
) =>
	JSON.stringify({
		data: [
			{
				relationships: {
					albums: { data: albums.map(({ id }) => ({ id, type: "albums" })) },
				},
			},
		],
		included: albums.flatMap(({ id, title, artist }) => {
			const artists = typeof artist === "string" ? [artist] : artist;
			return [
				{
					id,
					type: "albums",
					attributes: { title },
					relationships: {
						artists: {
							data: artists.map((_, index) => ({
								id: `artist-${id}-${index}`,
								type: "artists",
							})),
						},
					},
				},
				...artists.map((name, index) => ({
					id: `artist-${id}-${index}`,
					type: "artists",
					attributes: { name },
				})),
			];
		}),
	});

describe("Tidal search", () => {
	beforeEach(() => {
		vi.mocked(fetch).mockReset();
		vi.mocked(requestToken).mockReset().mockResolvedValue({
			access_token: "test-token",
			expires_in: 3600,
			token_type: "Bearer",
		});
	});

	test("finds Dropped when Tidal separates the artist name", async () => {
		vi.mocked(fetch).mockResolvedValueOnce(
			result([
				{ id: "wrong-title", title: "Dropped Again", artist: "Mind Funk" },
				{ id: "203231777", title: "Dropped", artist: "Mind Funk" },
			]),
		);
		await expect(
			search({
				artist: "MindFunk",
				title: "Dropped",
				releaseType: "album",
				serviceRegions: { tidal: "PL" },
			}),
		).resolves.toBe("https://tidal.com/browse/album/203231777");
	});

	test("prefers an exact artist over a whitespace variant on Tidal", async () => {
		vi.mocked(fetch).mockResolvedValueOnce(
			result([
				{ id: "loose", title: "Dropped", artist: "Mind Funk" },
				{ id: "exact", title: "Dropped", artist: "MindFunk" },
			]),
		);
		await expect(
			search({ artist: "MindFunk", title: "Dropped" }),
		).resolves.toBe("https://tidal.com/browse/album/exact");
	});

	test.each([
		[
			{ id: "1", title: "Dropped", artist: "Mind Funk" },
			{ id: "2", title: "Dropped", artist: "Mind Funk" },
		],
		[{ id: "1", title: "Dropped Again", artist: "Mind Funk" }],
		[{ id: "1", title: "Dropped", artist: "Mind Funky" }],
	])("rejects ambiguous or inexact Tidal whitespace matches", async (...albums) => {
		vi.mocked(fetch).mockResolvedValue(result(albums));
		await expect(
			search({ artist: "MindFunk", title: "Dropped", releaseType: "album" }),
		).resolves.toBeUndefined();
	});

	test("finds Minecraft Volume Beta despite Tidal's different separator", async () => {
		vi.mocked(fetch).mockResolvedValueOnce(
			result([
				{ id: "488529240", title: "Minecraft - Volume Alpha", artist: "C418" },
				{
					id: "wrong-artist",
					title: "Minecraft - Volume Beta",
					artist: "Another Artist",
				},
				{
					id: "488529268",
					title: "Minecraft - Volume Beta",
					artist: "C418",
				},
			]),
		);
		await expect(
			search({
				artist: "C418",
				title: "Minecraft: Volume Beta",
				releaseType: "album",
				serviceRegions: { tidal: "PL" },
			}),
		).resolves.toBe("https://tidal.com/browse/album/488529268");
		expect(vi.mocked(fetch).mock.calls[0][0].urlParameters).toMatchObject({
			"filter[query]": "C418 Minecraft: Volume Beta",
			countryCode: "PL",
		});
	});

	test("prefers an exact title over a punctuation-only match", async () => {
		vi.mocked(fetch).mockResolvedValueOnce(
			result([
				{ id: "loose", title: "Minecraft - Volume Beta", artist: "C418" },
				{ id: "exact", title: "Minecraft: Volume Beta", artist: "C418" },
			]),
		);
		await expect(
			search({ artist: "C418", title: "Minecraft: Volume Beta" }),
		).resolves.toBe("https://tidal.com/browse/album/exact");
	});

	test("does not confuse Minecraft volumes or accept a different artist", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([
				{ id: "alpha", title: "Minecraft - Volume Alpha", artist: "C418" },
				{
					id: "remix",
					title: "Minecraft - Volume Beta Remixed",
					artist: "C418",
				},
				{
					id: "wrong-artist",
					title: "Minecraft - Volume Beta",
					artist: "Another Artist",
				},
			]),
		);
		await expect(
			search({ artist: "C418", title: "Minecraft: Volume Beta" }),
		).resolves.toBeUndefined();
	});

	test("finds The Witcher 3 soundtrack with separately credited collaborators", async () => {
		const title = "The Witcher 3: Wild Hunt";
		vi.mocked(fetch).mockResolvedValueOnce(
			result([
				{
					id: "wrong-artist",
					title: `${title} (Original Game Soundtrack)`,
					artist: "Someone Else",
				},
				{
					id: "live",
					title: `${title} (Original Game Soundtrack) (Live at Video Game Show 2016)`,
					artist: ["Marcin Przybyłowicz", "Mikolai Stroinski"],
				},
				{
					id: "expansion",
					title: `${title} - Blood and Wine (Official Soundtrack)`,
					artist: ["Marcin Przybyłowicz", "Mikolai Stroinski"],
				},
				{
					id: "partial",
					title: `${title} (Original Game Soundtrack)`,
					artist: "Marcin Przybyłowicz",
				},
				{
					id: "83256996",
					title: `${title} (Original Game Soundtrack)`,
					artist: ["Marcin Przybyłowicz", "Mikolai\u00a0Stroinski"],
				},
			]),
		);
		await expect(
			search({
				artist: "Marcin Przybyłowicz & Mikolai Stroinski",
				title,
				releaseType: "album",
				serviceRegions: { tidal: "PL" },
			}),
		).resolves.toBe("https://tidal.com/browse/album/83256996");
	});

	test("prefers an exact collaborative title over a partial-artist soundtrack", async () => {
		const title = "The Witcher 3: Wild Hunt";
		vi.mocked(fetch).mockResolvedValueOnce(
			result([
				{
					id: "partial",
					title: `${title} (Original Game Soundtrack)`,
					artist: "Marcin Przybyłowicz",
				},
				{
					id: "exact",
					title,
					artist: ["Marcin Przybyłowicz", "Mikolai Stroinski"],
				},
			]),
		);
		await expect(
			search({ artist: "Marcin Przybyłowicz & Mikolai Stroinski", title }),
		).resolves.toBe("https://tidal.com/browse/album/exact");
	});

	test("finds Star Wars Battlefront II with Tidal's colon and soundtrack label", async () => {
		vi.mocked(fetch).mockResolvedValueOnce(
			result([
				{
					id: "wrong-game",
					title: "Star Wars: Battlefront III (Original Video Game Soundtrack)",
					artist: "Gordy Haab",
				},
				{
					id: "wrong-artist",
					title: "Star Wars: Battlefront II (Original Video Game Soundtrack)",
					artist: "Another Artist",
				},
				{
					id: "171984038",
					title: "Star Wars: Battlefront II (Original Video Game Soundtrack)",
					artist: "Gordy Haab",
				},
			]),
		);
		await expect(
			search({
				artist: "Gordy Haab",
				title: "Star Wars Battlefront II",
				releaseType: "album",
				serviceRegions: { tidal: "PL" },
			}),
		).resolves.toBe("https://tidal.com/browse/album/171984038");
	});

	test("retries a self-titled release without repeating the artist in the query", async () => {
		vi.mocked(fetch)
			.mockResolvedValueOnce(
				result([{ id: "other", title: "Other", artist: "Whiteweek" }]),
			)
			.mockResolvedValueOnce(
				result([
					{ id: "wrong-artist", title: "Whiteweek", artist: "Someone Else" },
					{
						id: "wrong-title",
						title: "Whiteweek II: Goodnight Cybergrind",
						artist: "Whiteweek",
					},
					{ id: "484224679", title: "Whiteweek", artist: "Whiteweek" },
				]),
			);
		await expect(
			search({
				artist: "Whiteweek",
				title: "Whiteweek",
				releaseType: "additional releases",
				serviceRegions: { tidal: "PL" },
			}),
		).resolves.toBe("https://tidal.com/browse/album/484224679");
		expect(
			vi
				.mocked(fetch)
				.mock.calls.map(
					([request]) => request.urlParameters?.["filter[query]"],
				),
		).toEqual(["Whiteweek Whiteweek", "Whiteweek"]);
		expect(requestToken).toHaveBeenCalledOnce();
	});

	test("keeps the first self-titled result without retrying", async () => {
		vi.mocked(fetch).mockResolvedValueOnce(
			result([{ id: "484224679", title: "Whiteweek", artist: "Whiteweek" }]),
		);
		await expect(
			search({ artist: "Whiteweek", title: "Whiteweek" }),
		).resolves.toBe("https://tidal.com/browse/album/484224679");
		expect(fetch).toHaveBeenCalledOnce();
	});

	test.each([
		[1, "1939-1949", "59625587"],
		[2, "1950", "59625396"],
	])("finds Street Corner Symphonies volume %i without substituting a different year", async (volume, year, id) => {
		const series = "Street Corner Symphonies";
		const subtitle = "The Complete Story of Doo Wop";
		const title = `${series}: ${subtitle} - Volume ${volume}: ${year}`;
		vi.mocked(fetch).mockResolvedValueOnce(
			result([
				{
					id: "other-year",
					title: `${series} - ${subtitle} Vol.${volume} - 1960`,
					artist: "Various Artists",
				},
				{ id: "other-artist", title, artist: "The Persuasions" },
				{
					id,
					title: `${series} - ${subtitle} Vol.${volume} - ${year}`,
					artist: "Various Artists",
				},
			]),
		);
		await expect(search({ artist: "Various Artists", title })).resolves.toBe(
			`https://tidal.com/browse/album/${id}`,
		);
	});

	test("finds Re/Invent without requiring spaces around the slash", async () => {
		vi.mocked(fetch).mockResolvedValueOnce(
			result([
				{ id: "wrong", title: "Re/Invent", artist: "Another Artist" },
				{ id: "541445330", title: "Re/Invent", artist: "errorz0ne" },
			]),
		);
		await expect(
			search({
				artist: "errorz0ne",
				title: "Re / Invent",
				releaseType: "single",
			}),
		).resolves.toBe("https://tidal.com/browse/album/541445330");
	});

	test("finds the named Calamity game soundtrack", async () => {
		vi.mocked(fetch).mockResolvedValueOnce(
			result([
				{
					id: "wrong",
					title:
						"The Tale of a Cruel World (Calamity Original Game Soundtrack)",
					artist: "Another Artist",
				},
				{
					id: "187456550",
					title:
						"The Tale of a Cruel World (Calamity Original Game Soundtrack)",
					artist: "DM Dokuro",
				},
			]),
		);
		await expect(
			search({ artist: "DM Dokuro", title: "The Tale of a Cruel World" }),
		).resolves.toBe("https://tidal.com/browse/album/187456550");
	});

	test("finds NAD by its Arabic title and collaborative artists", async () => {
		vi.mocked(fetch).mockResolvedValueOnce(
			result([
				{ id: "wrong", title: "ناض", artist: "Another Artist" },
				{ id: "wrong-title", title: "ناض Remix", artist: "Basma" },
				{
					id: "551793645",
					title: "ناض",
					artist: ["Temir Alcy", "Basma"],
				},
			]),
		);
		await expect(
			search({ artist: "Basma & Temir Alcy", title: "NAD (ناض)" }),
		).resolves.toBe("https://tidal.com/browse/album/551793645");
	});

	test("rejects unrelated artists and altered bilingual titles", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([
				{ id: "wrong-artist", title: "ناض", artist: "Another Artist" },
				{ id: "wrong-title", title: "ناض Remix", artist: "Basma" },
			]),
		);
		await expect(
			search({ artist: "Basma & Temir Alcy", title: "NAD (ناض)" }),
		).resolves.toBeUndefined();
	});

	test("finds The Dead Don't Die with Tidal's Original Score suffix", async () => {
		vi.mocked(fetch).mockResolvedValueOnce(
			result([
				{
					id: "wrong-artist",
					title: "The Dead Don't Die (Original Score)",
					artist: "Another Artist",
				},
				{
					id: "136402251",
					title: "The Dead Don't Die (Original Score)",
					artist: "SQÜRL",
				},
			]),
		);
		await expect(
			search({ artist: "SQÜRL", title: "The Dead Don't Die" }),
		).resolves.toBe("https://tidal.com/browse/album/136402251");
	});

	test.each([
		false,
		true,
	])("finds Avatar Book 1's animated-series soundtrack (standard=%s)", async (standard) => {
		const title = "Avatar: The Last Airbender - Book 1: Water";
		vi.mocked(fetch).mockResolvedValueOnce(
			result([
				{
					id: "wrong-book",
					title:
						"Avatar: The Last Airbender - Book 2: Earth (Music From The Animated Series)",
					artist: "Jeremy Zuckerman",
				},
				{
					id: "wrong-artist",
					title: `${title} (Music From The Animated Series)`,
					artist: "Another Artist",
				},
				{
					id: "328090390",
					title: `${title} (Music From The Animated Series)`,
					artist: "Jeremy Zuckerman",
				},
				...(standard
					? [{ id: "standard", title, artist: "Jeremy Zuckerman" }]
					: []),
			]),
		);
		await expect(
			search({
				artist: "Jeremy Zuckerman",
				title,
				serviceRegions: { tidal: "PL" },
			}),
		).resolves.toBe(
			`https://tidal.com/browse/album/${standard ? "standard" : "328090390"}`,
		);
	});

	test("finds Thirtytwobitwhore using the linked artist page's canonical name", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([
				{
					id: "327869628",
					title: "trust me, one day this will all make sense.",
					artist: "32bitwhore",
				},
			]),
		);
		vi.mocked(fetchInPage).mockResolvedValueOnce(
			'<meta itemprop="name" content="32bitwhore"><h1 class="artist_name_hdr">32bitwhore</h1>',
		);
		await expect(
			withArtistAlias(search)({
				artist: "Thirtytwobitwhore.",
				title: "Trust Me, One Day This Will All Make Sense.",
				artistUrls: ["https://rateyourmusic.com/artist/32bitwhore"],
				serviceRegions: { tidal: "PL" },
			}),
		).resolves.toBe("https://tidal.com/browse/album/327869628");
		expect(
			vi.mocked(fetch).mock.lastCall?.[0].urlParameters?.["filter[query]"],
		).toBe("32bitwhore Trust Me, One Day This Will All Make Sense.");
	});

	test.each([
		[
			"Korn",
			"Korn III: Remember Who You Are",
			"Korn III: Remember Who You Are (Special Edition)",
			"4138604",
		],
		[
			"Korn",
			"The Paradigm Shift",
			"The Paradigm Shift (World Tour Edition)",
			"496186890",
		],
		[
			"Korn",
			"The Path of Totality",
			"The Path of Totality (Special Edition)",
			"10695511",
		],
		[
			"Various Artists",
			"Lost in Translation",
			"Lost In Translation - Original Soundtrack",
			"327630",
		],
	])("finds the reported Tidal variant for %s / %s", async (artist, title, candidate, id) => {
		vi.mocked(fetch).mockResolvedValueOnce(
			result([
				{ id: "wrong", title: candidate, artist: "Unrelated Artist" },
				{ id, title: candidate, artist },
			]),
		);
		await expect(
			search({ artist, title, serviceRegions: { tidal: "PL" } }),
		).resolves.toBe(`https://tidal.com/browse/album/${id}`);
	});

	test.each([
		"(Special Edition)",
		"(World Tour Edition)",
		"(Deluxe Edition)",
		"(2024 Remaster)",
	])("prefers the standard album over %s", async (suffix) => {
		vi.mocked(fetch).mockResolvedValueOnce(
			result([
				{ id: "edition", title: `Album ${suffix}`, artist: "Artist" },
				{ id: "standard", title: "Album", artist: "Artist" },
			]),
		);
		await expect(search({ artist: "Artist", title: "Album" })).resolves.toBe(
			"https://tidal.com/browse/album/standard",
		);
	});

	test.each([
		"Album (World Tour Live)",
		"Album (Special Edition) Live",
		"Another Album (Special Edition)",
		"Album - Original Soundtrack Remix",
	])("rejects non-equivalent edition or soundtrack titles: %s", async (title) => {
		vi.mocked(fetch).mockResolvedValue(
			result([{ id: "1", title, artist: "Artist" }]),
		);
		await expect(
			search({ artist: "Artist", title: "Album" }),
		).resolves.toBeUndefined();
	});

	test("does not guess a renamed artist but accepts a supplied alias", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([
				{
					id: "327869628",
					title: "trust me, one day this will all make sense.",
					artist: "32bitwhore",
				},
			]),
		);
		const metadata = {
			artist: "Thirtytwobitwhore.",
			title: "Trust Me, One Day This Will All Make Sense.",
		};
		await expect(search(metadata)).resolves.toBeUndefined();
		await expect(
			search({ ...metadata, artistAlias: "32bitwhore" }),
		).resolves.toBe("https://tidal.com/browse/album/327869628");
	});

	test("matches EP label formatting but prefers an exact title", async () => {
		vi.mocked(fetch).mockResolvedValueOnce(
			result([
				{ id: "wrong", title: "Pass Down - EP", artist: "Other" },
				{ id: "fallback", title: "Pass Down - EP", artist: "Krtm" },
				{ id: "exact", title: "Pass Down EP", artist: "Krtm" },
			]),
		);
		await expect(
			search({ artist: "Krtm", title: "Pass Down EP", releaseType: "ep" }),
		).resolves.toBe("https://tidal.com/browse/album/exact");
	});

	test("finds bracketed artists with alternate EP formatting via shared retries", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([{ id: "575294346", title: "Pass Down - EP", artist: "Krtm" }]),
		);
		await expect(
			withArtistAlias(search)({
				artist: "[KRTM]",
				title: "Pass Down EP",
				releaseType: "ep",
			}),
		).resolves.toBe("https://tidal.com/browse/album/575294346");
	});

	test.each([
		false,
		true,
	])("selects Saturday Night's expanded edition only as a fallback (standard=%s)", async (standard) => {
		vi.mocked(fetch).mockResolvedValueOnce(
			result([
				{
					id: "wrong",
					title: "Saturday Night (Expanded Edition)",
					artist: "Another Artist",
				},
				{
					id: "251353160",
					title: "Saturday Night (Expanded Edition)",
					artist: "Oliver Cheatham",
				},
				...(standard
					? [{ id: "1", title: "Saturday Night", artist: "Oliver Cheatham" }]
					: []),
			]),
		);
		await expect(
			search({ artist: "Oliver Cheatham", title: "Saturday Night" }),
		).resolves.toBe(
			`https://tidal.com/browse/album/${standard ? "1" : "251353160"}`,
		);
	});

	test("retries GTA V's service title spelling without confusing its volumes", async () => {
		const title = "The Music of Grand Theft Auto V: Volume 1 - Original Music";
		vi.mocked(fetch)
			.mockResolvedValueOnce(result([]))
			.mockResolvedValueOnce(result([]))
			.mockResolvedValueOnce(
				result([
					{
						id: "261445586",
						title: "The Music of Grand Theft Auto V, Vol. 2: The Score",
						artist: "Various Artists",
					},
					{
						id: "261443234",
						title: "The Music of Grand Theft Auto V, Vol. 1: Original Music",
						artist: "Various Artists",
					},
				]),
			);
		await expect(
			search({
				artist: "Various Artists",
				title,
				serviceRegions: { tidal: "PL" },
			}),
		).resolves.toBe("https://tidal.com/browse/album/261443234");
		expect(vi.mocked(fetch).mock.calls[2][0].urlParameters).toMatchObject({
			"filter[query]":
				"The Music of Grand Theft Auto V, Vol. 1: Original Music",
			countryCode: "PL",
		});
	});

	test("does not substitute another volume after all query retries", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([{ id: "2", title: "Album Vol. 2", artist: "Artist" }]),
		);
		await expect(
			search({ artist: "Artist", title: "Album Volume 1" }),
		).resolves.toBeUndefined();
	});

	test.each([
		["Ghostface Killah", "MF Doom"],
		["MF DOOM", "Ghostface Killah"],
	])("matches Chinatown Wars' separate artist credits: %j", async (...artists) => {
		const title = "Grand Theft Auto: Chinatown Wars";
		vi.mocked(fetch).mockResolvedValue(
			result([{ id: "261447549", title, artist: artists }]),
		);
		await expect(
			search({
				artist: "Ghostface Killah & Doom",
				title,
				serviceRegions: { tidal: "PL" },
			}),
		).resolves.toBe("https://tidal.com/browse/album/261447549");
	});

	test("matches separate collaborators through an explicit RYM alias", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([
				{ id: "1", title: "Album", artist: ["Ghostface Killah", "MF Doom"] },
			]),
		);
		await expect(
			search({
				artist: "DOOMSTARKS",
				artistAlias: "Ghostface Killah & Doom",
				title: "Album",
			}),
		).resolves.toBe("https://tidal.com/browse/album/1");
	});

	test.each([
		["Alpha & Beta", ["Alpha", "DJ Beta"]],
		["Beta & Alpha", ["DJ Beta", "Alpha"]],
		["Alpha & Beta & Gamma", ["Alpha", "DJ Beta", "MC Gamma"]],
	])("matches prefixed collaborator names without artist-specific aliases: %s", async (artist, names) => {
		vi.mocked(fetch).mockResolvedValue(
			result([{ id: "1", title: "Album", artist: names }]),
		);
		await expect(search({ artist, title: "Album" })).resolves.toBe(
			"https://tidal.com/browse/album/1",
		);
	});

	test.each([
		["Alpha & Beta", ["DJ Alpha", "DJ Beta"]],
		["Alpha & Beta", ["Alphabetabeta", "Beta Tribute"]],
	])("rejects collaborations without an exact participant: %s / %j", async (artist, names) => {
		vi.mocked(fetch).mockResolvedValue(
			result([{ id: "1", title: "Album", artist: names }]),
		);
		await expect(search({ artist, title: "Album" })).resolves.toBeUndefined();
	});

	test.each([
		["Ghostface Killah"],
		["MF Doom"],
		["Ghostface Killah", "Another Artist"],
		["Ghostface Killah", "MF Doom Tribute"],
		["Ghostface Killah", "MF Doom", "Another Artist"],
	])("falls back to an exact participant despite different remaining credits: %j", async (...artists) => {
		vi.mocked(fetch).mockResolvedValue(
			result([{ id: "1", title: "Album", artist: artists }]),
		);
		await expect(
			search({
				artist: "Ghostface Killah & MF Doom",
				title: "Album",
			}),
		).resolves.toBe("https://tidal.com/browse/album/1");
	});

	test("finds Chinatown Wars when RYM uses a completely different collaborator alias", async () => {
		const title = "Grand Theft Auto: Chinatown Wars";
		vi.mocked(fetch).mockResolvedValue(
			result([
				{ id: "261447549", title, artist: ["Ghostface Killah", "MF Doom"] },
			]),
		);
		await expect(
			search({
				artist: "Ghostface Killah & King Geedorah",
				title,
			}),
		).resolves.toBe("https://tidal.com/browse/album/261447549");
	});

	test("prefers the complete collaboration over a one-participant match", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([
				{
					id: "1",
					title: "Album",
					artist: ["Ghostface Killah", "Another Artist"],
				},
				{ id: "2", title: "Album", artist: ["Ghostface Killah", "MF Doom"] },
			]),
		);
		await expect(
			search({
				artist: "Ghostface Killah & Doom",
				title: "Album",
			}),
		).resolves.toBe("https://tidal.com/browse/album/2");
	});

	test("requires an exact title for the one-participant fallback", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([
				{
					id: "1",
					title: "Album (Reissue)",
					artist: ["Ghostface Killah", "MF Doom"],
				},
			]),
		);
		await expect(
			search({
				artist: "Ghostface Killah & King Geedorah",
				title: "Album",
			}),
		).resolves.toBeUndefined();
	});

	test("requires an exact title for the separate-credit fallback", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([
				{
					id: "1",
					title: "Album Live",
					artist: ["Ghostface Killah", "MF Doom"],
				},
			]),
		);
		await expect(
			search({
				artist: "Ghostface Killah & Doom",
				title: "Album",
			}),
		).resolves.toBeUndefined();
	});

	test("prefers an intact artist credit to the collaboration fallback", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([
				{ id: "1", title: "Album", artist: ["Simon", "Garfunkel"] },
				{ id: "2", title: "Album", artist: "Simon & Garfunkel" },
			]),
		);
		await expect(
			search({
				artist: "Simon & Garfunkel",
				title: "Album",
			}),
		).resolves.toBe("https://tidal.com/browse/album/2");
	});

	test("does not accept a partial participant name", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([
				{
					id: "1",
					title: "Album",
					artist: ["Belle Tribute", "Another Artist"],
				},
			]),
		);
		await expect(
			search({
				artist: "Belle & Sebastian",
				title: "Album",
			}),
		).resolves.toBeUndefined();
	});

	test("finds the Various Artists tribute using its title alone in the preferred region", async () => {
		const title =
			"Heart of Gold: The Songs of Neil Young, Vol. 3 - Into the Black";
		vi.mocked(fetch).mockResolvedValue(
			result([
				{
					id: "562003441",
					title:
						"Heart of Gold: The Songs of Neil Young, Vol. 2 - Out of the Blue",
					artist: "Various Artists",
				},
				{ id: "wrong-artist", title, artist: "Neil Young" },
				{ id: "562003728", title, artist: "Various Artists" },
			]),
		);
		await expect(
			search({
				artist: "Various Artists",
				title,
				serviceRegions: { tidal: "PL" },
			}),
		).resolves.toBe("https://tidal.com/browse/album/562003728");
		expect(vi.mocked(fetch).mock.calls[0][0].urlParameters).toMatchObject({
			"filter[query]": title,
			countryCode: "PL",
		});
	});

	test("does not substitute another tribute volume for a Various Artists release", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([
				{
					id: "562003441",
					title:
						"Heart of Gold: The Songs of Neil Young, Vol. 2 - Out of the Blue",
					artist: "Various Artists",
				},
			]),
		);
		await expect(
			search({
				artist: "Various Artists",
				title:
					"Heart of Gold: The Songs of Neil Young, Vol. 3 - Into the Black",
			}),
		).resolves.toBeUndefined();
	});

	test("uses the query endpoint and reads albums from the result collection", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([
				{ id: "456", title: "Master of Puppets", artist: "Metallica" },
				{ id: "123", title: "A/B", artist: "Björk & friends" },
			]),
		);

		await expect(
			search({
				artist: "Björk & friends",
				title: "A/B",
				serviceRegions: { tidal: "GB" },
			}),
		).resolves.toBe("https://tidal.com/browse/album/123");
		expect(fetch).toHaveBeenCalledWith({
			url: "https://openapi.tidal.com/v2/searchResults",
			method: "GET",
			headers: {
				Authorization: "Bearer test-token",
				Accept: "application/vnd.api+json",
				"Content-Type": "application/vnd.api+json",
			},
			urlParameters: {
				"filter[query]": "Björk & friends A/B",
				explicitFilter: "INCLUDE",
				countryCode: "GB",
				include: "albums,albums.artists",
			},
		});
	});

	test("rejects the reported Metallica false positive for 7Б", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([{ id: "456", title: "Master of Puppets", artist: "Metallica" }]),
		);
		await expect(
			search({ artist: "7Б", artistAlias: "7B", title: "Рок Жив!" }),
		).resolves.toBeUndefined();
	});

	test("matches 7Б's Latin alias and reissue title", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([
				{ id: "109495987", title: "Рок жив! (Переиздание)", artist: "7B" },
			]),
		);
		await expect(
			search({ artist: "7Б", artistAlias: "7B", title: "Рок Жив!" }),
		).resolves.toBe("https://tidal.com/browse/album/109495987");
	});

	test("finds Flesh Cathedral when Tidal spells Svartidauði as Svartidaudi", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([
				{
					id: "103468510",
					title: "De Mysteriis Dom Sathanas",
					artist: "Mayhem",
				},
				{ id: "105391771", title: "Flesh Cathedral", artist: "Svartidaudi" },
			]),
		);
		await expect(
			search({
				artist: "Svartidauði",
				title: "Flesh Cathedral",
				serviceRegions: { tidal: "PL" },
			}),
		).resolves.toBe("https://tidal.com/browse/album/105391771");
		expect(
			vi.mocked(fetch).mock.calls[0][0].urlParameters?.["filter[query]"],
		).toBe("Svartidauði Flesh Cathedral");
		expect(fetch).toHaveBeenCalledOnce();
	});

	test.each([
		["SVARTIDAUÐI", "Svartidaudi"],
		["Björk", "Bjork"],
		["Bjo\u0308rk", "Bjork"],
		["Sólstafir", "Solstafir"],
		["Misþyrming", "Misthyrming"],
		["MØ", "MO"],
		["Łódź", "Lodz"],
		["Æther", "Aether"],
		["Œuvre", "Oeuvre"],
		["Straße", "Strasse"],
		["Đorđe", "Dorde"],
	])("matches a simplified Latin artist spelling: %s / %s", async (artist, tidalArtist) => {
		vi.mocked(fetch).mockResolvedValue(
			result([{ id: "1", title: "Album", artist: tidalArtist }]),
		);
		await expect(search({ artist, title: "Album" })).resolves.toBe(
			"https://tidal.com/browse/album/1",
		);
	});

	test("prefers an exact artist name over a folded spelling collision", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([
				{ id: "1", title: "Album", artist: "MO" },
				{ id: "2", title: "Album", artist: "MØ" },
			]),
		);
		await expect(search({ artist: "MØ", title: "Album" })).resolves.toBe(
			"https://tidal.com/browse/album/2",
		);
	});

	test("still prefers an exact title over a reissue when the artist spelling differs", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([
				{ id: "1", title: "Flesh Cathedral (Reissue)", artist: "Svartidauði" },
				{ id: "2", title: "Flesh Cathedral", artist: "Svartidaudi" },
			]),
		);
		await expect(
			search({ artist: "Svartidauði", title: "Flesh Cathedral" }),
		).resolves.toBe("https://tidal.com/browse/album/2");
	});

	test("recognizes a reissue with a simplified artist spelling", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([
				{ id: "1", title: "Flesh Cathedral (Reissue)", artist: "Svartidaudi" },
			]),
		);
		await expect(
			search({ artist: "Svartidauði", title: "Flesh Cathedral" }),
		).resolves.toBe("https://tidal.com/browse/album/1");
	});

	test.each([
		{ artist: "7Б", candidate: "7B" },
		{ artist: "AC/DC", candidate: "ACDC" },
	])("does not invent aliases or remove meaningful punctuation: %j", async ({
		artist,
		candidate,
	}) => {
		vi.mocked(fetch).mockResolvedValue(
			result([{ id: "1", title: "Album", artist: candidate }]),
		);
		await expect(search({ artist, title: "Album" })).resolves.toBeUndefined();
	});

	test.each([
		{ title: "Flesh Cathedral Live", artist: "Svartidaudi" },
		{ title: "Flesh Cathedral", artist: "Svartidaudi Tribute" },
		{ title: "Flesh Cathedral", artist: "Metallica" },
		{ title: "Flesh Cathedral", artist: "Svarti Daudi" },
	])("retains strict title and artist safeguards: %j", async (album) => {
		vi.mocked(fetch).mockResolvedValue(result([{ id: "1", ...album }]));
		await expect(
			search({ artist: "Svartidauði", title: "Flesh Cathedral" }),
		).resolves.toBeUndefined();
	});

	test.each([
		"Original Motion Picture Soundtrack",
		"Original Video Game Soundtrack",
		"Original Soundtrack",
		"Official Soundtrack",
		"Soundtrack",
	])("finds The Dog and the Fountain with the %s suffix", async (suffix) => {
		vi.mocked(fetch).mockResolvedValue(
			result([
				{
					id: "301961458",
					title: `The Dog and the Fountain (${suffix})`,
					artist: "Avith Ortega",
				},
			]),
		);
		await expect(
			search({
				artist: "Avith Ortega",
				title: "The Dog and the Fountain",
				serviceRegions: { tidal: "PL" },
			}),
		).resolves.toBe("https://tidal.com/browse/album/301961458");
	});

	test("finds Vice City's Various Artists video game soundtrack", async () => {
		const title = "Grand Theft Auto: Vice City - Music from Radio Espantoso";
		vi.mocked(fetch).mockResolvedValue(
			result([
				{
					id: "wrong",
					title: `${title} (Original Video Game Soundtrack)`,
					artist: ["Alpha Banditos", "Tres Apenas como eso", "Unaesta"],
				},
				{
					id: "22211851",
					title: `${title} (Original Video Game Soundtrack)`,
					artist: "Various Artists",
				},
			]),
		);
		await expect(
			search({
				artist: "Various Artists",
				title,
				serviceRegions: { tidal: "PL" },
			}),
		).resolves.toBe("https://tidal.com/browse/album/22211851");
		expect(vi.mocked(fetch).mock.calls[0][0].urlParameters).toMatchObject({
			"filter[query]": title,
			countryCode: "PL",
		});
	});

	test("finds HEALTH's Arena War official soundtrack in the preferred region", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([
				{
					id: "wrong",
					title: "Grand Theft Auto Online: Arena War (Official Soundtrack)",
					artist: "Another Artist",
				},
				{
					id: "104719576",
					title: "Grand Theft Auto Online: Arena War (Official Soundtrack)",
					artist: "HEALTH",
				},
			]),
		);
		await expect(
			search({
				artist: "HEALTH",
				title: "Grand Theft Auto Online: Arena War",
				serviceRegions: { tidal: "PL" },
			}),
		).resolves.toBe("https://tidal.com/browse/album/104719576");
		expect(vi.mocked(fetch).mock.calls[0][0].urlParameters?.countryCode).toBe(
			"PL",
		);
	});

	test("prefers the exact title over an official soundtrack", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([
				{ id: "1", title: "Album (Official Soundtrack)", artist: "Artist" },
				{ id: "2", title: "Album", artist: "Artist" },
			]),
		);
		await expect(search({ artist: "Artist", title: "Album" })).resolves.toBe(
			"https://tidal.com/browse/album/2",
		);
	});

	test("prefers an exact title even when the soundtrack has the exact artist spelling", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([
				{ id: "1", title: "Album (Original Soundtrack)", artist: "Björk" },
				{ id: "2", title: "Album", artist: "Bjork" },
			]),
		);
		await expect(search({ artist: "Björk", title: "Album" })).resolves.toBe(
			"https://tidal.com/browse/album/2",
		);
	});

	test.each([
		{ title: "Album (Original Soundtrack)", artist: "Another Artist" },
		{ title: "Album Live (Original Soundtrack)", artist: "Artist" },
		{ title: "Album (Original Soundtrack) Deluxe", artist: "Artist" },
		{ title: "Album (Original Soundtrack, Vol. 2)", artist: "Artist" },
		{ title: "Album (Unofficial Soundtrack)", artist: "Artist" },
		{ title: "Album (Official Soundtrack) Live", artist: "Artist" },
		{ title: "Album (Official Soundtrack)", artist: "Another Artist" },
	])("rejects unrelated soundtrack matches: %j", async (album) => {
		vi.mocked(fetch).mockResolvedValue(result([{ id: "1", ...album }]));
		await expect(
			search({ artist: "Artist", title: "Album" }),
		).resolves.toBeUndefined();
	});

	test("does not match a soundtrack when the requested title is empty", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([{ id: "1", title: " (Original Soundtrack)", artist: "Artist" }]),
		);
		await expect(
			search({ artist: "Artist", title: "" }),
		).resolves.toBeUndefined();
	});

	test("prefers an exact title over a reissue", async () => {
		vi.mocked(fetch).mockResolvedValue(
			result([
				{ id: "1", title: "Album (Reissue)", artist: "Artist" },
				{ id: "2", title: "Album", artist: "Artist" },
			]),
		);
		await expect(search({ artist: "Artist", title: "Album" })).resolves.toBe(
			"https://tidal.com/browse/album/2",
		);
	});

	test.each([
		{ title: "Another Album", artist: "Artist" },
		{ title: "Album", artist: "Another Artist" },
		{ title: "Album Live", artist: "Artist" },
	])("rejects mismatched metadata: %j", async (album) => {
		vi.mocked(fetch).mockResolvedValue(result([{ id: "1", ...album }]));
		await expect(
			search({ artist: "Artist", title: "Album" }),
		).resolves.toBeUndefined();
	});

	test("does not accept album IDs without artist and title metadata", async () => {
		vi.mocked(fetch).mockResolvedValue(
			JSON.stringify({
				data: [{ relationships: { albums: { data: [{ id: "1" }] } } }],
			}),
		);
		await expect(
			search({ artist: "Artist", title: "Album" }),
		).resolves.toBeUndefined();
	});

	test("retries with a supplied alias after unmatched results", async () => {
		vi.mocked(fetch)
			.mockResolvedValueOnce(
				result([{ id: "1", title: "Master of Puppets", artist: "Metallica" }]),
			)
			.mockResolvedValueOnce(result([]))
			.mockResolvedValueOnce(
				result([{ id: "2", title: "Рок жив!", artist: "7B" }]),
			);
		await expect(
			withArtistAlias(search)({
				artist: "7Б",
				artistAlias: "7B",
				title: "Рок Жив!",
			}),
		).resolves.toBe("https://tidal.com/browse/album/2");
		expect(
			vi.mocked(fetch).mock.calls[2][0].urlParameters?.["filter[query]"],
		).toBe("7B Рок Жив!");
	});

	test("surfaces API errors instead of treating them as empty results", async () => {
		vi.mocked(fetch).mockResolvedValue(
			JSON.stringify({ errors: [{ detail: "Unavailable" }] }),
		);
		await expect(search({ artist: "Artist", title: "Album" })).rejects.toThrow(
			"Tidal search failed: Unavailable",
		);
	});

	test("defaults to the US region", async () => {
		vi.mocked(fetch).mockResolvedValue('{"data":[]}');

		await search({ artist: "Artist", title: "Album" });

		expect(vi.mocked(fetch).mock.calls[0]?.[0].urlParameters?.countryCode).toBe(
			"US",
		);
	});

	test.each([
		"",
		"{}",
		'{"data":[]}',
		'{"data":[{}]}',
		'{"data":[{"relationships":{"albums":{"data":[]}}}]}',
	])("returns no match for an empty result: %s", async (response) => {
		vi.mocked(fetch).mockResolvedValue(response);

		await expect(
			search({ artist: "Artist", title: "Album" }),
		).resolves.toBeUndefined();
	});

	test("propagates HTTP errors rather than reporting no match", async () => {
		vi.mocked(fetch).mockRejectedValue(new Error("HTTP 429"));

		await expect(search({ artist: "Artist", title: "Album" })).rejects.toThrow(
			"HTTP 429",
		);
	});
});
// @vitest-environment jsdom
