// @vitest-environment jsdom

import { beforeEach, describe, expect, test, vi } from "vitest";

import { main, renderSongIdCopy } from "./app";

const songPage = (value = "[Song123456]") => `
	<section id="page_song_temp_section_header">
		<div class="page_song_header_info">
			<h2 class="page_song_header_info_artist">Artist</h2>
			<div class="page_song_header_info_rest">Song details</div>
		</div>
	</section>
	<div class="page_song_breadcrumb_share_breadcrumb_share"><div class="page_section_share"><div class="page_section_share_box_frame">
		<a class="btn shortcut_link_btn">Share</a><div class="share-dialog">
		<input readonly aria-label="RYM Shortcut"
			onclick="page.section.share.onClickCopyShortcut(this)"
			value="${value}">
	</div></div></div></div>`;

beforeEach(() => {
	document.body.innerHTML = "";
});

describe("song ID copy", () => {
	test("shows the native Song shortcut without moving the Share input", () => {
		document.body.innerHTML = songPage();
		const copyText = vi.fn().mockResolvedValue(undefined);

		expect(renderSongIdCopy(document, copyText)).toBe(true);

		const button =
			document.querySelector<HTMLButtonElement>(".ebr-song-id-copy");
		const shareFrame = document.querySelector(".page_section_share_box_frame");
		expect(button?.textContent?.trim()).toBe("[Song123456]");
		expect(button?.getAttribute("aria-label")).toBe(
			"Copy [Song123456] to clipboard",
		);
		expect(shareFrame?.nextElementSibling).toBe(button?.parentElement);
		expect(
			shareFrame?.parentElement?.classList.contains("ebr-song-id-share-layout"),
		).toBe(true);
		expect(button?.querySelector("i.far.fa-copy")).not.toBeNull();
		expect(document.querySelector(".shortcut_link_btn")?.textContent).toBe(
			"Share",
		);
		expect(document.querySelector(".share-dialog input")).not.toBeNull();
	});

	test("copies the complete Song shortcut and reports success", async () => {
		document.body.innerHTML = songPage("[Song987]");
		const copyText = vi.fn().mockResolvedValue(undefined);
		renderSongIdCopy(document, copyText);

		document.querySelector<HTMLButtonElement>(".ebr-song-id-copy")?.click();
		await vi.waitFor(() => expect(copyText).toHaveBeenCalledWith("[Song987]"));
		expect(document.querySelector("[role=status]")?.textContent).toBe(
			"ID copied!",
		);
	});

	test("ignores invalid shortcut values", () => {
		document.body.innerHTML = songPage("[Album123]");

		expect(renderSongIdCopy()).toBe(false);
		expect(document.querySelector(".ebr-song-id-copy")).toBeNull();
	});

	test("waits for song markup inserted after document start", async () => {
		const stop = main();
		document.body.innerHTML = songPage("[Song42]");

		await vi.waitFor(() =>
			expect(
				document.querySelector(".ebr-song-id-copy")?.textContent?.trim(),
			).toBe("[Song42]"),
		);
		stop();
	});

	test("does not add duplicate controls", () => {
		document.body.innerHTML = songPage();

		renderSongIdCopy();
		renderSongIdCopy();

		expect(document.querySelectorAll(".ebr-song-id-copy")).toHaveLength(1);
	});
});
