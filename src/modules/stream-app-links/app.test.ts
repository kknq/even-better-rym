// @vitest-environment jsdom

import { afterEach, describe, expect, test, vi } from "vitest";

import { observeMediaLinks, rewriteMediaLinks } from "./app";

const spotifyUrl = "https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy";

const mediaLink = (service: string, href: string) => {
	const link = document.createElement("a");
	link.className = `ui_media_link_btn ui_media_link_btn_${service}`;
	link.href = href;
	link.target = "_blank";
	return link;
};

afterEach(() => {
	document.body.innerHTML = "";
});

describe("rewriteMediaLinks", () => {
	test("rewrites enabled services and leaves others untouched", () => {
		const spotify = mediaLink("spotify", spotifyUrl);
		const tidal = mediaLink("tidal", "https://tidal.com/album/77646");
		const other = document.createElement("a");
		other.href = spotifyUrl;
		document.body.append(spotify, tidal, other);

		rewriteMediaLinks(document, new Set(["spotify"]));

		expect(spotify.getAttribute("href")).toBe(
			"spotify:album:4aawyAB9vmqN3uQ7FjRGTy",
		);
		expect(spotify.hasAttribute("target")).toBe(false);
		expect(tidal.href).toBe("https://tidal.com/album/77646");
		expect(tidal.target).toBe("_blank");
		expect(other.href).toBe(spotifyUrl);
	});
});

describe("observeMediaLinks", () => {
	test("rewrites links that RYM adds or updates later", async () => {
		observeMediaLinks(new Set(["spotify", "deezer"]));
		const container = document.createElement("div");
		container.append(mediaLink("spotify", spotifyUrl));
		document.body.append(container);
		const deezer = mediaLink("deezer", "https://www.deezer.com/album/1");
		document.body.append(deezer);

		await Promise.resolve();
		expect(container.firstElementChild?.getAttribute("href")).toBe(
			"spotify:album:4aawyAB9vmqN3uQ7FjRGTy",
		);
		expect(deezer.getAttribute("href")).toBe("deezer://www.deezer.com/album/1");

		const scan = vi.spyOn(deezer, "querySelectorAll");
		try {
			deezer.href = "https://www.deezer.com/album/2";
			await Promise.resolve();
			expect(deezer.getAttribute("href")).toBe(
				"deezer://www.deezer.com/album/2",
			);
			expect(scan).not.toHaveBeenCalled();
		} finally {
			scan.mockRestore();
		}
	});
});
