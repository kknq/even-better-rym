// @vitest-environment jsdom

import { afterEach, expect, test } from "vitest";

import { addCatalogDiscographyShortcuts } from "./app";

const row = (profile: string) => `
	<div class="catalog_line">
		<div class="catalog_header friend">
			<span class="catalog_user"><a class="user" href="${profile}">Listener</a></span>
			<span class="catalog_ownership">Vinyl</span><span class="catalog_rating">5.0</span>
		</div>
	</div>`;

const setRelease = (credits: string, rows: string) => {
	document.body.innerHTML = `
		<table class="album_info">
			<tr><th>Artist</th><td>${credits}</td></tr>
		</table>
		<div id="catalog_list">${rows}</div>`;
};

const links = () =>
	Array.from(
		document.querySelectorAll<HTMLAnchorElement>(
			".catalog_header a:not(.user)",
		),
	);

afterEach(() => {
	document.body.replaceChildren();
});

test("links BCNR ratings to the artist ID in each listener's collection", () => {
	setRelease(
		'<span itemprop="byArtist"><a class="artist" title="[Artist1373043]">Black Country, New Road</a></span>',
		row("/~listener") + row("/~other-listener/"),
	);

	addCatalogDiscographyShortcuts();

	expect(links().map((link) => link.pathname)).toEqual([
		"/collection/listener/strm_a,ss.rd/%5BArtist1373043%5D",
		"/collection/other-listener/strm_a,ss.rd/%5BArtist1373043%5D",
	]);
	expect(links()[0]?.getAttribute("aria-label")).toBe(
		"Find Black Country, New Road in Listener's collection",
	);
});

test("handles multiple artists, falling back to a quoted name for short IDs", () => {
	setRelease(
		'<a class="artist" title="[Artist1]">AC/DC</a> &amp; <a class="artist" title="[Artist10]">Other Artist</a>',
		row("/~listener") + row("/account/"),
	);

	addCatalogDiscographyShortcuts();

	expect(links().map((link) => link.pathname)).toEqual([
		"/collection/listener/strm_a,ss.rd/%22AC%2FDC%22",
		"/collection/listener/strm_a,ss.rd/%5BArtist10%5D",
	]);
});

test("keeps shortcuts unique when the ratings list updates or changes page", async () => {
	setRelease('<a class="artist" title="[Artist42]">Artist</a>', row("/~first"));
	addCatalogDiscographyShortcuts();

	const list = document.querySelector("#catalog_list");
	if (!list) throw new Error("Missing test catalog");
	list.insertAdjacentHTML("beforeend", row("/~second"));
	await Promise.resolve();
	expect(links().map((link) => link.pathname.split("/")[2])).toEqual([
		"first",
		"second",
	]);

	list.innerHTML = row("/~third");
	await Promise.resolve();
	expect(links().map((link) => link.pathname)).toEqual([
		"/collection/third/strm_a,ss.rd/%5BArtist42%5D",
	]);
});
