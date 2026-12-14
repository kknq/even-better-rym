// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from "vitest";

import { get as getCached, set as setCached } from "~/shared/utils/cache";
import { fetch } from "~/shared/utils/fetch";
import { searchMusicBrainz } from "./musicbrainz";
import { search } from "./search";

vi.mock("~/shared/utils/fetch", () => ({ fetch: vi.fn() }));
vi.mock("~/shared/utils/cache", () => ({ get: vi.fn(), set: vi.fn() }));
vi.mock("./musicbrainz", () => ({ searchMusicBrainz: vi.fn() }));

beforeEach(() => {
	vi.mocked(fetch).mockReset();
	vi.mocked(searchMusicBrainz).mockReset();
	vi.mocked(getCached).mockReset().mockResolvedValue(undefined);
	vi.mocked(setCached).mockReset().mockResolvedValue();
});

const challengePage =
	"<!DOCTYPE html><html><head><title>Client Challenge</title></head><body></body></html>";

const resultsPage = `<html><head><title>Search: zirp | Bandcamp</title></head><body>
<li class="searchresult"><div class="result-info">
<div class="itemurl"><a href="https://diiv.bandcamp.com/album/zirp?from=search">https://diiv.bandcamp.com/album/zirp</a></div>
</div></li></body></html>`;

test("returns Bandcamp's own top result without asking MusicBrainz", async () => {
	vi.mocked(fetch).mockResolvedValueOnce(resultsPage);
	await expect(search({ artist: "DIIV", title: "ZIRP!" })).resolves.toBe(
		"https://diiv.bandcamp.com/album/zirp",
	);
	expect(searchMusicBrainz).not.toHaveBeenCalled();
});

test("asks MusicBrainz after one request when Bandcamp shows its bot check", async () => {
	vi.mocked(fetch).mockResolvedValue(challengePage);
	vi.mocked(searchMusicBrainz).mockResolvedValueOnce(
		"https://diiv.bandcamp.com/album/zirp",
	);
	// "ZIRP!" has a second title variant, which a bot check shouldn't trigger.
	await expect(search({ artist: "DIIV", title: "ZIRP!" })).resolves.toBe(
		"https://diiv.bandcamp.com/album/zirp",
	);
	expect(fetch).toHaveBeenCalledTimes(1);
	expect(searchMusicBrainz).toHaveBeenCalledWith({
		artist: "DIIV",
		title: "ZIRP!",
	});
});

test("reports not found when Bandcamp is blocked and MusicBrainz has no link", async () => {
	vi.mocked(fetch).mockResolvedValue(challengePage);
	vi.mocked(searchMusicBrainz).mockResolvedValueOnce(undefined);
	await expect(
		search({ artist: "Vertigoaway", title: "Wavelength of My Energy" }),
	).resolves.toBeUndefined();
});

test("doesn't ask MusicBrainz when Bandcamp's search itself fails", async () => {
	vi.mocked(fetch).mockRejectedValueOnce(new Error("HTTP 500"));
	await expect(search({ artist: "DIIV", title: "ZIRP!" })).rejects.toThrow(
		"HTTP 500",
	);
	expect(searchMusicBrainz).not.toHaveBeenCalled();
});

test.each([
	[
		"a differently cased title",
		"<html><head><title>CLIENT CHALLENGE</title></head></html>",
	],
	[
		"the bot check's scripts",
		'<html><head><title>Bandcamp</title><script src="/_fs-ch-1T1wmsGaOgGaSxcX/script.js"></script></head></html>',
	],
])("recognizes the bot check by %s", async (_name, page) => {
	vi.mocked(fetch).mockResolvedValue(page);
	vi.mocked(searchMusicBrainz).mockResolvedValueOnce(undefined);
	await search({ artist: "DIIV", title: "ZIRP!" });
	expect(searchMusicBrainz).toHaveBeenCalledOnce();
});

test.each([
	"HTTP 403: Forbidden",
	"HTTP 429",
])("asks MusicBrainz when Bandcamp refuses the search (%s)", async (message) => {
	vi.mocked(fetch).mockRejectedValue(new Error(message));
	vi.mocked(searchMusicBrainz).mockResolvedValueOnce(
		"https://diiv.bandcamp.com/album/zirp",
	);
	await expect(search({ artist: "DIIV", title: "ZIRP!" })).resolves.toBe(
		"https://diiv.bandcamp.com/album/zirp",
	);
	expect(fetch).toHaveBeenCalledOnce();
});

test("remembers the block for ten minutes and skips Bandcamp's search meanwhile", async () => {
	vi.mocked(fetch).mockResolvedValue(challengePage);
	await search({ artist: "DIIV", title: "ZIRP!" });
	expect(setCached).toHaveBeenCalledWith(
		"bandcamp-search-blocked",
		true,
		10 * 60_000,
	);

	vi.mocked(fetch).mockClear();
	vi.mocked(getCached).mockResolvedValueOnce(true);
	vi.mocked(searchMusicBrainz).mockResolvedValueOnce(
		"https://diiv.bandcamp.com/album/zirp",
	);
	await expect(search({ artist: "DIIV", title: "ZIRP!" })).resolves.toBe(
		"https://diiv.bandcamp.com/album/zirp",
	);
	expect(fetch).not.toHaveBeenCalled();
});
