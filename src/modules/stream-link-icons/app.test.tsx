// @vitest-environment jsdom

import { afterEach, describe, expect, test } from "vitest";

import { observeMediaLinkIcons, replaceMediaLinkIcons } from "./app";

const mediaLink = (service: string) => {
	const link = document.createElement("a");
	link.className = `ui_media_link_btn ui_media_link_btn_${service}`;
	link.href = "https://example.com/";
	return link;
};

afterEach(() => {
	document.head.innerHTML = "";
	document.body.innerHTML = "";
});

describe("replaceMediaLinkIcons", () => {
	test("draws extension icons in RYM's buttons with configured colors", () => {
		const spotify = mediaLink("spotify");
		const youtube = mediaLink("youtube");
		const unknown = mediaLink("napster");
		document.body.append(spotify, youtube, unknown);

		replaceMediaLinkIcons(document, { spotify: "#1db954" });
		replaceMediaLinkIcons(document, { spotify: "#1db954" });

		expect(spotify.classList).toContain("ebr-media-link-icon");
		expect(spotify.querySelectorAll("svg")).toHaveLength(1);
		expect(spotify.style.color).toBe("rgb(29, 185, 84)");
		expect(youtube.querySelector("svg")).not.toBeNull();
		expect(youtube.style.color).toBe("");
		expect(unknown.classList).not.toContain("ebr-media-link-icon");
		expect(unknown.childElementCount).toBe(0);
	});

	test("orders replaced buttons like release pages and keeps other elements in place", () => {
		const row = document.createElement("div");
		row.className = "ui_media_links";
		const ad = document.createElement("span");
		row.append(
			mediaLink("tidal"),
			mediaLink("spotify"),
			ad,
			mediaLink("napster"),
			mediaLink("applemusic"),
		);
		document.body.append(row);

		replaceMediaLinkIcons(document);

		const order = () =>
			[...row.children].map((child) => child.className.split("_").at(-1));
		expect(order()).toEqual([
			"applemusic ebr-media-link-icon",
			"spotify ebr-media-link-icon",
			"",
			"napster",
			"tidal ebr-media-link-icon",
		]);
		expect(row.children[2]).toBe(ad);
		expect(row.childNodes).toHaveLength(5);
	});
});

describe("observeMediaLinkIcons", () => {
	test("sorts buttons RYM adds one by one without looping", async () => {
		observeMediaLinkIcons();
		const row = document.createElement("div");
		row.className = "ui_media_links";
		document.body.append(row);
		row.append(mediaLink("tidal"));
		await new Promise((resolve) => setTimeout(resolve));
		row.append(mediaLink("bandcamp"));
		await new Promise((resolve) => setTimeout(resolve));
		row.append(mediaLink("youtube"));
		await new Promise((resolve) => setTimeout(resolve));

		expect([...row.children].map((child) => child.classList[1])).toEqual([
			"ui_media_link_btn_bandcamp",
			"ui_media_link_btn_youtube",
			"ui_media_link_btn_tidal",
		]);
	});

	test("replaces icons in buttons RYM renders later", async () => {
		observeMediaLinkIcons();
		const container = document.createElement("div");
		container.className = "ui_media_links";
		container.append(mediaLink("qobuz"));
		document.body.append(container);

		await Promise.resolve();
		expect(container.querySelector(".ebr-media-link-icon svg")).not.toBeNull();
		expect(document.head.querySelector("style")?.textContent).toContain(
			"background: none !important",
		);
	});
});
