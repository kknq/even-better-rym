import { expect, test, vi } from "vitest";
import { getCanonicalSearchArtist } from "../search-artist";
import {
	getAlbumSearchQuery,
	getArtistMatchKey,
	getSearchTitleVariants,
	getTitlesWithoutTranslation,
	getUnbracketedArtist,
	isAlternateSearchTitle,
	isEditionSuffix,
	isEditionTitle,
	isEpTitle,
	isExpandedTitle,
	isReissueTitle,
	isSoundtrackTitle,
	matchesArtistCollaboration,
	normalizeSearchArtist,
	normalizeSearchText,
	normalizeSearchTitle,
	withArtistAlias,
	withSearchTitleVariants,
	withTitleAlias,
} from "./search-matching";
import type { SearchFunction } from "./types";

test("normalizes slash spacing without dropping the separator", () => {
	expect(normalizeSearchTitle("Re / Invent")).toBe(
		normalizeSearchTitle("Re/Invent"),
	);
	expect(normalizeSearchTitle("Reinvent")).not.toBe(
		normalizeSearchTitle("Re/Invent"),
	);
});

test.each([
	["NAD", "ناض"],
	["Dom", "Дом"],
	["Tokyo", "東京"],
	["Hana", "はな"],
	["Hanguk", "한국"],
	["Athina", "Αθήνα"],
	["Shalom", "שלום"],
	["Namaste", "नमस्ते"],
	["Sakura", "さくら 2"],
	["Cafe", "cafe\u0301"],
])("compares complete title alternatives across scripts: %s / %s", (latin, alternate) => {
	const differentScript = latin !== "Cafe";
	expect(isAlternateSearchTitle(alternate, `${latin} (${alternate})`)).toBe(
		differentScript,
	);
	expect(isAlternateSearchTitle(latin, `${alternate} (${latin})`)).toBe(
		differentScript,
	);
});

test.each([
	["Album", "Album (Deluxe)"],
	["123", "Album (123)"],
	["Album", "Album (東京 Remix)"],
	["東京", "Album (東京 Remix)"],
	["Album", "Album 東京 (東京)"],
	["東京 Remix", "Album (東京)"],
	["Album", "Album (東京) Live"],
])("rejects incomplete or mixed-script title alternatives: %s / %s", (candidate, title) => {
	expect(isAlternateSearchTitle(candidate, title)).toBe(false);
});

test.each([
	["土着 (Dotyaku)", "土着:Dotyaku (Native)"],
	["土着: Dotyaku", "土着 (Dotyaku) (Native)"],
])("ignores a translation after a title in two scripts: %s / %s", (candidate, title) => {
	expect(isAlternateSearchTitle(candidate, title)).toBe(true);
});

test.each([
	["土着 (Dotyaku)", "土着:Dotyaku (Live)"],
	["土着 (Dotyaku)", "土着:Dotyaku (Gorge Remixes)"],
	["土着 (Dotyaku)", "土着:Dotyaku (Deluxe Edition)"],
	["土着 (Dotyaku)", "土着:Dotyaku (Vol. 2)"],
	["土着 (Dotyaku)", "土着:Dotyaku (2016)"],
	["土着 (Dotyaku)", "土着:Dotyaku (II)"],
	["土着 (Dotyaku)", "土着:Dotyaku (Chapter 2)"],
	["土着 (Dotyaku)", "土着:Sai (Native)"],
	["Dotyaku", "Dotyaku (Native)"],
	["Dotyaku Sai", "Dotyaku: Sai (Native)"],
])("keeps a different release apart from a title in two scripts: %s / %s", (candidate, title) => {
	expect(isAlternateSearchTitle(candidate, title)).toBe(false);
});

test.each([
	["土着:Dotyaku (Native)", ["土着:Dotyaku"]],
	["Горгород (Gorgorod)", ["Горгород", "Gorgorod"]],
	["Gorgorod (Горгород)", ["Gorgorod", "Горгород"]],
	["土着:Dotyaku (Live)", []],
	["土着:Dotyaku (II)", []],
	["Album (Deluxe Edition)", []],
	["Album (123)", []],
	["Album", []],
])("lists the titles a store may use without the translation: %s", (title, expected) => {
	expect(getTitlesWithoutTranslation(title)).toEqual(expected);
});

test("retries the other title only after every artist name misses", async () => {
	const search = vi.fn<SearchFunction>(({ title }) =>
		Promise.resolve(title === "Sokrovishe" ? "found" : undefined),
	);
	await expect(
		withTitleAlias(withArtistAlias(search))({
			artist: "АукцЫон",
			artistAlias: "Auction",
			title: "Сокровище",
			titleAlias: "Sokrovishe",
		}),
	).resolves.toBe("found");
	expect(
		search.mock.calls.map(([{ artist, title }]) => [artist, title]),
	).toEqual([
		["АукцЫон", "Сокровище"],
		["Auction", "Сокровище"],
		["АукцЫон", "Sokrovishe"],
	]);
});

test("doesn't search again when there is no different other title", async () => {
	const search = vi.fn<SearchFunction>().mockResolvedValue(undefined);
	const metadata = { artist: "Artist", title: "Album" };
	await withTitleAlias(search)(metadata);
	await withTitleAlias(search)({ ...metadata, titleAlias: "album " });
	expect(search).toHaveBeenCalledTimes(2);
});

test("recognizes only the complete animated-series soundtrack label", () => {
	const title = "Avatar: The Last Airbender - Book 1: Water";
	expect(
		isSoundtrackTitle(`${title} (Music From The Animated Series)`, title),
	).toBe(true);
	expect(
		isSoundtrackTitle(
			`${title} (Music From The Animated Series) Deluxe`,
			title,
		),
	).toBe(false);
	expect(
		isSoundtrackTitle(`${title} (Music From Another Animated Series)`, title),
	).toBe(false);
	expect(
		isSoundtrackTitle(
			"Avatar: The Last Airbender - Book 2: Earth (Music From The Animated Series)",
			title,
		),
	).toBe(false);
});

test("handles long whitespace runs in volume titles and collaboration credits", () => {
	const spaces = " ".repeat(200_000);
	expect(normalizeSearchTitle(`Album${spaces}: Volume 1 - Music`)).toBe(
		"album vol. 1 music",
	);
	expect(getSearchTitleVariants(`Album${spaces}: Volume 1 - Music`)).toContain(
		"Album, Vol. 1: Music",
	);
	expect(getSearchTitleVariants(`Album${spaces}, Vol. 1: Music`)).toContain(
		"Album: Volume 1 - Music",
	);
	expect(
		matchesArtistCollaboration(
			`First${spaces}&${spaces}Second`,
			"Second & First",
		),
	).toBe(true);
	expect(
		matchesArtistCollaboration(`First${spaces}Second`, "First & Second"),
	).toBe(false);
});

vi.mock("../search-artist", () => ({ getCanonicalSearchArtist: vi.fn() }));

test("resolves canonical artists only after existing searches fail", async () => {
	vi.mocked(getCanonicalSearchArtist).mockResolvedValueOnce("32bitwhore");
	const search = vi
		.fn<SearchFunction>()
		.mockResolvedValueOnce(undefined)
		.mockResolvedValueOnce("found");
	const urls = ["https://rateyourmusic.com/artist/32bitwhore"];
	await expect(
		withArtistAlias(search)({
			artist: "Thirtytwobitwhore.",
			title: "Album",
			artistUrls: urls,
		}),
	).resolves.toBe("found");
	expect(getCanonicalSearchArtist).toHaveBeenCalledWith(urls);
	expect(search.mock.calls[1][0]).toMatchObject({
		artist: "32bitwhore",
		artistAlias: "Thirtytwobitwhore.",
		title: "Album",
	});
});

test("does not resolve a canonical name when the credited name matches", async () => {
	vi.mocked(getCanonicalSearchArtist).mockClear();
	const search = vi.fn<SearchFunction>().mockResolvedValue("found");
	await expect(
		withArtistAlias(search)({
			artist: "Artist",
			title: "Album",
			artistUrls: ["https://rateyourmusic.com/artist/artist"],
		}),
	).resolves.toBe("found");
	expect(getCanonicalSearchArtist).not.toHaveBeenCalled();
});

test("does not resolve a canonical name for Various Artists", async () => {
	vi.mocked(getCanonicalSearchArtist).mockClear();
	const search = vi.fn<SearchFunction>().mockResolvedValue(undefined);
	await expect(
		withArtistAlias(search)({
			artist: "Various Artists",
			title: "Compilation",
			artistUrls: ["https://rateyourmusic.com/artist/various-artists"],
		}),
	).resolves.toBeUndefined();
	expect(getCanonicalSearchArtist).not.toHaveBeenCalled();
});

test("surfaces canonical artist lookup failures", async () => {
	vi.mocked(getCanonicalSearchArtist).mockRejectedValueOnce(
		new Error("Request failed"),
	);
	await expect(
		withArtistAlias(vi.fn<SearchFunction>().mockResolvedValue(undefined))({
			artist: "Artist",
			title: "Album",
			artistUrls: ["https://rateyourmusic.com/artist/artist"],
		}),
	).rejects.toThrow("Request failed");
});

test.each([
	"(Special Edition)",
	"[World Tour Edition]",
	"- Special Edition",
])("recognizes constrained edition labels: %s", (suffix) => {
	expect(isEditionTitle(`Album ${suffix}`, "Album")).toBe(true);
	expect(isEditionTitle(`Other Album ${suffix}`, "Album")).toBe(false);
	expect(isEditionTitle(`Album ${suffix} Live`, "Album")).toBe(false);
});

test.each([
	"Original Soundtrack",
	"Official Soundtrack",
	"Original Motion Picture Soundtrack",
	"Music from the Original Motion Picture Soundtrack",
	"Original Game Soundtrack",
	"Original Video Game Soundtrack",
])("recognizes dash-separated soundtrack labels: %s", (label) => {
	expect(isSoundtrackTitle(`Album - ${label}`, "Album")).toBe(true);
	expect(isSoundtrackTitle(`Album – ${label}`, "Album")).toBe(true);
	expect(isSoundtrackTitle(`Album - ${label} Remixes`, "Album")).toBe(false);
	expect(isSoundtrackTitle(`Album - Unofficial ${label}`, "Album")).toBe(false);
});

test.each([
	"Pass Down EP",
	"Pass Down - EP",
	"Pass Down",
])("matches EP labels only for EP releases (%s)", (candidate) => {
	expect(isEpTitle(candidate, "Pass Down EP", "ep")).toBe(true);
	expect(isEpTitle(candidate, "Pass Down EP", "album")).toBe(false);
	expect(isEpTitle(candidate, "Pass Down 2 EP", "ep")).toBe(false);
	expect(isEpTitle(candidate, "EP", "ep")).toBe(false);
});

test("retries EP formatting only on EP releases", () => {
	expect(getSearchTitleVariants("Pass Down EP", "ep")).toEqual([
		"Pass Down EP",
		"Pass Down - EP",
	]);
	expect(getSearchTitleVariants("Pass Down - EP", "ep")).toEqual([
		"Pass Down - EP",
		"Pass Down EP",
	]);
	expect(getSearchTitleVariants("Pass Down EP", "album")).toEqual([
		"Pass Down EP",
	]);
});

test("only unwraps a complete nonempty bracketed artist", () => {
	expect(getUnbracketedArtist("[KRTM]")).toBe("KRTM");
	for (const name of ["[]", "[ ]", "[KRTM] Extra", "A [KRTM]", "[[KRTM]]"])
		expect(getUnbracketedArtist(name)).toBeUndefined();
});

test("retries an unbracketed artist after exact queries without discarding metadata", async () => {
	const search = vi
		.fn<SearchFunction>()
		.mockResolvedValueOnce(undefined)
		.mockResolvedValueOnce("found");
	await expect(
		withArtistAlias(search)({
			artist: "[KRTM]",
			title: "Pass Down EP",
			releaseType: "ep",
		}),
	).resolves.toBe("found");
	expect(search.mock.calls.map(([data]) => data.artist)).toEqual([
		"[KRTM]",
		"KRTM",
	]);
	expect(search.mock.calls[1][0]).toEqual({
		artist: "KRTM",
		artistAlias: "[KRTM]",
		title: "Pass Down EP",
		releaseType: "ep",
	});
});

test("keeps an exact bracketed artist result ahead of fallbacks", async () => {
	const search = vi.fn<SearchFunction>().mockResolvedValue("exact");
	await expect(
		withArtistAlias(search)({ artist: "[KRTM]", title: "Pass Down EP" }),
	).resolves.toBe("exact");
	expect(search).toHaveBeenCalledTimes(1);
});

test.each([
	"?",
	".",
	"!",
	"?!...",
	"",
])("ignores terminal title punctuation: %s", (punctuation) => {
	expect(normalizeSearchTitle(`So Where Are You${punctuation}`)).toBe(
		normalizeSearchTitle("So Where Are You"),
	);
	expect(
		isExpandedTitle(`Album${punctuation} (Expanded Edition)`, "Album!"),
	).toBe(true);
	expect(isEditionTitle(`Album${punctuation} (Deluxe Edition)`, "Album?")).toBe(
		true,
	);
	expect(
		isSoundtrackTitle(`Album${punctuation} (Original Soundtrack)`, "Album."),
	).toBe(true);
	expect(isReissueTitle(`Album${punctuation} (Reissue)`, "Album?")).toBe(true);
});

test("preserves internal punctuation and artist punctuation", () => {
	expect(normalizeSearchTitle("?!...")).not.toBe("");
	expect(normalizeSearchTitle("What? Now")).not.toBe(
		normalizeSearchTitle("What Now"),
	);
	expect(normalizeSearchArtist("Artist!")).not.toBe(
		normalizeSearchArtist("Artist"),
	);
});

test("adds punctuation-free queries without changing the original query", () => {
	expect(getSearchTitleVariants("So Where Are You?")).toEqual([
		"So Where Are You?",
		"So Where Are You",
	]);
	expect(getSearchTitleVariants("Album: Volume 1 - Music!")).toContain(
		"Album, Vol. 1: Music",
	);
});

test.each([
	" (deluxe edition)",
	" [deluxe version]",
	" - remastered 2020",
	" (2020 remaster)",
	" (deluxe edition) [remastered version]",
	" \t(deluxe\nedition)",
])("recognizes edition suffixes: %s", (suffix) => {
	expect(isEditionSuffix(suffix)).toBe(true);
	expect(isEditionTitle(`Album${suffix}`, "Album")).toBe(true);
});

test.each([
	"",
	" (live)",
	" (deluxe edition) live",
	" (remastered 20201)",
	" deluxe edition",
])("rejects non-edition suffixes: %s", (suffix) => {
	expect(isEditionSuffix(suffix)).toBe(false);
	expect(isEditionTitle(`Album${suffix}`, "Album")).toBe(false);
});

test("rejects long malformed suffixes without backtracking across editions", () => {
	expect(isEditionSuffix(`${" (deluxe edition)".repeat(20_000)}!`)).toBe(false);
	expect(isEditionSuffix(`${" ".repeat(200_000)}!`)).toBe(false);
});

test.each([
	"Soundtrack",
	"Original Soundtrack",
	"Official Soundtrack",
	"Original Motion Picture Soundtrack",
	"Original Video Game Soundtrack",
	"Original Score",
])("recognizes shared soundtrack titles: %s", (label) => {
	expect(isSoundtrackTitle(`Album (${label})`, "Album")).toBe(true);
});

test("matches soundtrack titles with punctuation differences without changing their words", () => {
	const title = "Star Wars Battlefront II";
	expect(
		isSoundtrackTitle(
			"Star Wars: Battlefront II (Original Video Game Soundtrack)",
			title,
		),
	).toBe(true);
	expect(
		isSoundtrackTitle(
			"Star Wars: Battlefront II - Original Video Game Soundtrack",
			title,
		),
	).toBe(true);
	expect(
		isSoundtrackTitle(
			"Star Wars: Battlefront III (Original Video Game Soundtrack)",
			title,
		),
	).toBe(false);
	expect(
		isSoundtrackTitle(
			"Star Wars: Battlefront II (Unofficial Video Game Soundtrack)",
			title,
		),
	).toBe(false);
	expect(
		isSoundtrackTitle(
			"Star Wars: Battlefront II (Original Video Game Soundtrack) [Remix]",
			title,
		),
	).toBe(false);
});

test.each([
	"Album Live (Official Soundtrack)",
	"Album (Unofficial Soundtrack)",
	"Album (Original Soundtrack) [Deluxe Edition]",
])("rejects unrelated soundtrack titles: %s", (candidate) => {
	expect(isSoundtrackTitle(candidate, "Album")).toBe(false);
});

test("shared suffix matching preserves base titles and rejects empty titles", () => {
	expect(isEditionTitle("Another Album (Deluxe Edition)", "Album")).toBe(false);
	expect(isEditionTitle("(Deluxe Edition)", "")).toBe(false);
	expect(isSoundtrackTitle("(Original Soundtrack)", "")).toBe(false);
	expect(
		isEditionTitle("Album Vol. 1 (Deluxe Edition)", "Album Volume 1"),
	).toBe(true);
});

test.each([
	" (Expanded Edition)",
	" [Expanded]",
	" - Expanded Edition",
])("accepts a complete expanded suffix: %s", (suffix) =>
	expect(isExpandedTitle(`Saturday Night${suffix}`, "Saturday Night")).toBe(
		true,
	));

test.each([
	"Get Down Saturday Night (Expanded Edition)",
	"Saturday Night Live (Expanded Edition)",
	"Saturday Night (Expanded Edition) Vol. 2",
])("rejects unrelated expanded titles: %s", (candidate) =>
	expect(isExpandedTitle(candidate, "Saturday Night")).toBe(false));

test.each([
	["Album: Volume 1 - Music", "Album, Vol. 1: Music"],
	["Album Vol. 2", "Album Volume 2"],
	["Album vol 3", "Album Volume 3"],
])("matches numbered volume title variants: %s / %s", (left, right) => {
	expect(normalizeSearchTitle(left)).toBe(normalizeSearchTitle(right));
});

test.each([
	["Album Volume 1", "Album Vol. 2"],
	["Album Volume 1 - Music", "Album Vol. 1 - Score"],
	["Volume Control", "Vol. Control"],
	["Album: Music", "Album, Music"],
])("preserves distinct titles: %s / %s", (left, right) => {
	expect(normalizeSearchTitle(left)).not.toBe(normalizeSearchTitle(right));
});

test("generates service and RYM volume spellings in both directions", () => {
	const rym = "The Music of Grand Theft Auto V: Volume 1 - Original Music";
	const service = "The Music of Grand Theft Auto V, Vol. 1: Original Music";
	expect(getSearchTitleVariants(rym)).toContain(service);
	expect(getSearchTitleVariants(service)).toContain(rym);
	expect(getSearchTitleVariants("Volume Control")).toEqual(["Volume Control"]);
});

test("title retries stop at the first match and preserve metadata", async () => {
	const search = vi
		.fn<SearchFunction>()
		.mockResolvedValueOnce(undefined)
		.mockResolvedValueOnce("found");
	const metadata = {
		artist: "Artist",
		title: "Album Volume 1",
		serviceRegions: { tidal: "PL" },
	};
	await expect(withSearchTitleVariants(search)(metadata)).resolves.toBe(
		"found",
	);
	expect(search.mock.calls.map(([input]) => input.title)).toEqual([
		"Album Volume 1",
		"Album Vol. 1",
	]);
	expect(search.mock.calls[1][0]).toEqual({
		...metadata,
		title: "Album Vol. 1",
	});
});

test("title retries propagate errors", async () => {
	const search = vi
		.fn<SearchFunction>()
		.mockRejectedValue(new Error("HTTP 429"));
	await expect(
		withSearchTitleVariants(search)({
			artist: "Artist",
			title: "Album Volume 1",
		}),
	).rejects.toThrow("HTTP 429");
	expect(search).toHaveBeenCalledOnce();
});

test.each([
	"Various Artists",
	"VARIOUS ARTISTS",
	" various  artists ",
])("searches by title alone for %s", (artist) => {
	expect(getAlbumSearchQuery(artist, "Heart of Gold")).toBe("Heart of Gold");
});

test("retains the artist for named artists and similarly named groups", () => {
	expect(getAlbumSearchQuery("Neil Young", "Harvest")).toBe(
		"Neil Young Harvest",
	);
	expect(getAlbumSearchQuery("Various Artists Tribute", "Album")).toBe(
		"Various Artists Tribute Album",
	);
});

test.each([
	["Svartidauði", "Svartidaudi"],
	["Björk", "Bjork"],
	["Bjo\u0308rk", "Bjork"],
	["Misþyrming", "Misthyrming"],
	["MØ", "MO"],
	["Æther", "Aether"],
	["Straße", "Strasse"],
	["Łódź", "Lodz"],
	["Œuvre", "Oeuvre"],
	["Đorđe", "Dorde"],
])("normalizes artist spelling in either direction: %s / %s", (original, simplified) => {
	expect(normalizeSearchArtist(original)).toBe(
		normalizeSearchArtist(simplified),
	);
});

test.each([
	["7Б", "7B"],
	["AC/DC", "ACDC"],
	["Artist", "Artist Tribute"],
])("preserves distinct names: %s / %s", (left, right) => {
	expect(normalizeSearchArtist(left)).not.toBe(normalizeSearchArtist(right));
});

test("does not change strict title normalization", () => {
	expect(normalizeSearchText("Söngvar")).not.toBe(
		normalizeSearchText("Songvar"),
	);
});

test("tries original spelling, explicit alias, then simplified spellings once each", async () => {
	const search = vi.fn<SearchFunction>().mockResolvedValue(undefined);
	const metadata = {
		artist: "Björk",
		artistAlias: "MØ",
		title: "Album",
		serviceRegions: { tidal: "PL" },
	};
	await expect(withArtistAlias(search)(metadata)).resolves.toBeUndefined();
	expect(search.mock.calls.map(([input]) => input.artist)).toEqual([
		"Björk",
		"MØ",
		"bjork",
		"mo",
	]);
	expect(
		search.mock.calls
			.slice(1)
			.every(
				([input]) =>
					input.artistAlias === "Björk" &&
					input.title === metadata.title &&
					input.serviceRegions === metadata.serviceRegions,
			),
	).toBe(true);
});

test("does not repeat equivalent alias or simplified-name searches", async () => {
	const search = vi.fn<SearchFunction>().mockResolvedValue(undefined);
	await withArtistAlias(search)({
		artist: "Svartidauði",
		artistAlias: "SVARTIDAUDI",
		title: "Album",
	});
	expect(search.mock.calls.map(([input]) => input.artist)).toEqual([
		"Svartidauði",
		"SVARTIDAUDI",
	]);
});

test("returns immediately when the original spelling matches", async () => {
	const search = vi
		.fn<SearchFunction>()
		.mockResolvedValue("https://example.com/album");
	await expect(
		withArtistAlias(search)({ artist: "Svartidauði", title: "Album" }),
	).resolves.toBe("https://example.com/album");
	expect(search).toHaveBeenCalledOnce();
});

test("does not retry or hide errors", async () => {
	const search = vi
		.fn<SearchFunction>()
		.mockRejectedValue(new Error("HTTP 429"));
	await expect(
		withArtistAlias(search)({ artist: "Svartidauði", title: "Album" }),
	).rejects.toThrow("HTTP 429");
	expect(search).toHaveBeenCalledOnce();
});

test("ignores only a leading article when matching artists", () => {
	expect(getArtistMatchKey("The Cleaners From Venus")).toBe(
		getArtistMatchKey("Cleaners From Venus"),
	);
	expect(getArtistMatchKey("The")).toBe("the");
	expect(getArtistMatchKey("Theory")).not.toBe(getArtistMatchKey("ory"));
	expect(getArtistMatchKey("Band of the Night")).toBe("band of the night");
});
