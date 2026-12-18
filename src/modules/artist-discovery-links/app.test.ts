// @vitest-environment jsdom

import { beforeEach, describe, expect, test, vi } from "vitest";

import {
	getAppleMusicArtistUrl,
	RYM_INFLUENCES_GUIDE_URL,
	renderArtistDiscoveryLinks,
} from "./app";

vi.mock("~/shared/reference-links/settings", () => ({
	getReferenceLinkSettings: vi.fn(),
}));
vi.mock("~/shared/utils/dom", () => ({
	waitForDocumentReady: vi.fn().mockResolvedValue(undefined),
}));

beforeEach(() => {
	document.body.innerHTML = `
		<div class="artist_page">
			<div class="section_artist_name">
				<h1 class="artist_name_hdr">Nine Inch Nails</h1>
			</div>
			<div class="section_artist_page_section_nav"></div>
		</div>`;
});

describe("artist discovery links", () => {
	test("uses a valid Apple Music artist link already supplied by RYM", () => {
		document.body.insertAdjacentHTML(
			"beforeend",
			'<a href="https://music.apple.com/us/artist/nine-inch-nails/107917">Apple Music</a>',
		);

		expect(getAppleMusicArtistUrl("Nine Inch Nails")).toBe(
			"https://music.apple.com/us/artist/nine-inch-nails/107917",
		);
	});

	test("falls back to focused Apple Music search results", () => {
		expect(getAppleMusicArtistUrl("Nine Inch Nails")).toBe(
			"https://music.apple.com/us/search?term=Nine+Inch+Nails",
		);
	});

	test("rejects lookalike Apple Music hostnames", () => {
		document.body.insertAdjacentHTML(
			"beforeend",
			'<a href="https://music.apple.com.example.com/us/artist/fake/1">Apple Music</a>',
		);

		expect(getAppleMusicArtistUrl("XTC")).toBe(
			"https://music.apple.com/us/search?term=XTC",
		);
	});

	test("adds one pair of safe links to the shared artist control row", () => {
		expect(renderArtistDiscoveryLinks(document, "#123456")).toBe(true);
		expect(renderArtistDiscoveryLinks(document, "#123456")).toBe(true);

		const links = document.querySelectorAll<HTMLAnchorElement>(
			".ebr-artist-discovery-link",
		);
		expect(links).toHaveLength(2);
		for (const link of links) {
			expect(link.classList).toContain("btn_small");
			expect(link.classList).toContain("ebr-reference-link");
		}
		expect(links[0]?.href).toBe(RYM_INFLUENCES_GUIDE_URL);
		expect(links[1]?.href).toBe(
			"https://music.apple.com/us/search?term=Nine+Inch+Nails",
		);
		for (const link of links) {
			expect(link.target).toBe("_blank");
			expect(link.rel).toBe("noopener noreferrer");
			expect(link.style.getPropertyValue("--ebr-reference-button-color")).toBe(
				"#123456",
			);
		}
		expect(
			document.querySelectorAll(".ebr-artist-discovery-links"),
		).toHaveLength(1);
	});

	test("does not render without an artist title or control anchor", () => {
		document.querySelector(".artist_name_hdr")?.remove();
		expect(renderArtistDiscoveryLinks()).toBe(false);
		expect(document.querySelector(".ebr-artist-discovery-links")).toBeNull();

		document.body.innerHTML =
			'<div class="artist_page"><h1 class="artist_name_hdr">XTC</h1></div>';
		expect(renderArtistDiscoveryLinks()).toBe(false);
	});
});
