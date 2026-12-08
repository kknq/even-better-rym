// @vitest-environment jsdom
import { beforeEach, expect, test, vi } from "vitest";

import { fetch } from "~/shared/utils/fetch";
import { searchMusicBrainz } from "./musicbrainz";
import { search } from "./search";

vi.mock("~/shared/utils/fetch", () => ({ fetch: vi.fn() }));
vi.mock("./musicbrainz", () => ({ searchMusicBrainz: vi.fn() }));

beforeEach(() => {
	vi.mocked(fetch).mockReset();
	vi.mocked(searchMusicBrainz).mockReset();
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
