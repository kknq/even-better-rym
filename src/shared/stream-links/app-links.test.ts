import { describe, expect, test } from "vitest";

import { APP_LINK_SERVICE_IDS, toAppUrl } from "./app-links";

const all = new Set(APP_LINK_SERVICE_IDS);

describe("toAppUrl", () => {
	test.each([
		[
			"https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy",
			"spotify:album:4aawyAB9vmqN3uQ7FjRGTy",
		],
		[
			"https://open.spotify.com/intl-de/track/4aawyAB9vmqN3uQ7FjRGTy?si=x",
			"spotify:track:4aawyAB9vmqN3uQ7FjRGTy",
		],
		[
			"https://music.apple.com/us/album/some-album/1440857781",
			"music://music.apple.com/us/album/some-album/1440857781",
		],
		[
			"https://www.deezer.com/us/album/302127",
			"deezer://www.deezer.com/album/302127",
		],
		["https://tidal.com/browse/album/77646", "tidal://album/77646"],
		["https://tidal.com/album/77646/credits", "tidal://album/77646"],
		["https://tidal.com/album/some-slug/77646", "tidal://album/77646"],
		[
			"https://open.qobuz.com/album/0060254728828",
			"qobuzapp://album/0060254728828",
		],
		[
			"https://www.qobuz.com/us-en/album/some-album/abc123xyz",
			"qobuzapp://album/abc123xyz",
		],
	])("converts %s", (url, expected) => {
		expect(toAppUrl(url, all)).toBe(expected);
	});

	test("ignores disabled services and services without apps", () => {
		const spotifyLink = "https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy";
		expect(toAppUrl(spotifyLink, new Set(["tidal"]))).toBeUndefined();
		expect(
			toAppUrl("https://www.youtube.com/watch?v=abc", all),
		).toBeUndefined();
		expect(
			toAppUrl("spotify:album:4aawyAB9vmqN3uQ7FjRGTy", all),
		).toBeUndefined();
	});
});
