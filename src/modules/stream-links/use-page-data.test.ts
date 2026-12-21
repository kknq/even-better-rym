// @vitest-environment jsdom

import { describe, expect, test, vi } from "vitest";
import { waitForElement } from "~/shared/utils/dom";

vi.mock("~/shared/services", () => ({ SEARCHABLES: [] }));
vi.mock("~/shared/utils/dom", () => ({
	runScript: vi.fn(),
	waitForDocumentReady: vi.fn(),
	waitForElement: vi.fn(),
}));
vi.mock("~/shared/utils/fetch", () => ({ fetchInPage: vi.fn() }));

import { getArtist, getFullLink, getTitleAlias } from "./use-page-data";

test("retains linked artist URLs for lazy canonical-name fallback", async () => {
	document.body.innerHTML =
		'<div class="album_artist_small"><a class="artist" href="/artist/32bitwhore">Thirtytwobitwhore.</a></div>';
	const element = document.querySelector<HTMLAnchorElement>("a.artist");
	if (!element) throw new Error("Missing test artist");
	vi.mocked(waitForElement).mockResolvedValueOnce(element);
	await expect(getArtist()).resolves.toEqual({
		artist: "Thirtytwobitwhore.",
		artistUrls: ["https://rateyourmusic.com/artist/32bitwhore"],
	});
	document.body.innerHTML = "";
});

describe("getTitleAlias", () => {
	const localizedTitle = `
		<div class="album_title">Сокровище <span style="margin-left:5px;font-size:0.7em;">Sokrovishe</span>
			<input class="album_shortcut" value="[Album16759951]">
			<div class="album_artist_small">By <a class="artist">АукцЫон</a></div>
		</div>`;

	test.each([
		["Сокровище", "Sokrovishe"],
		["Sokrovishe", "Сокровище"],
	])("finds the page's other title for %s", (title, titleAlias) => {
		document.body.innerHTML = localizedTitle;
		expect(getTitleAlias(title)).toBe(titleAlias);
	});

	test("finds none when the translation is part of the title", () => {
		document.body.innerHTML = `
			<div class="album_title">土着:Dotyaku (Native)
				<input class="album_shortcut" value="[Album10699933]">
				<div class="album_artist_small">By <a class="artist">Indus Bonze</a></div>
			</div>`;
		expect(getTitleAlias("土着:Dotyaku (Native)")).toBeUndefined();
	});

	test("finds none when a userscript replaced the title with a link", () => {
		document.body.innerHTML =
			'<div class="album_title"><a href="https://google.com/search">Сокровище</a></div>';
		expect(getTitleAlias("Сокровище")).toBeUndefined();
	});
});

const appleMusicLink = {
	album: "album-name",
	loc: "us",
	media_id: "123456789",
};

describe("getFullLink for Apple Music", () => {
	test("uses the user's preferred region", () => {
		expect(
			getFullLink("applemusic", appleMusicLink, {
				service_regions: { applemusic: "pl" },
			}),
		).toBe("https://music.apple.com/pl/album/album-name/123456789");
	});

	test("falls back to the link's own region when none is set", () => {
		expect(
			getFullLink("applemusic", appleMusicLink, { service_regions: {} }),
		).toBe("https://music.apple.com/us/album/album-name/123456789");
	});

	test("uses the music video route and lowercase region for videos", () => {
		expect(
			getFullLink(
				"applemusic",
				{
					video: "burn-the-witch",
					loc: "pl",
					media_id: "1441494361",
				},
				{ service_regions: { applemusic: "PL" } },
			),
		).toBe("https://music.apple.com/pl/music-video/burn-the-witch/1441494361");
	});
});
