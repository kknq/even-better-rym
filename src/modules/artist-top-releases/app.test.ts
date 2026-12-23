// @vitest-environment jsdom

import { beforeAll, beforeEach, expect, it, vi } from "vitest";
import { setupBodyListeners } from "../hide-ratings/events";
import { setupProfilePage } from "../hide-ratings/profile-page";
import { main } from "./app";

vi.mock("~/shared/utils/dom", () => ({
	waitForDocumentReady: vi.fn().mockResolvedValue(undefined),
}));

const chartPath = "/charts/top/album,ep,mixtape,djmix/all-time/a:";
const artist = "damian%2Danton%2Dojeda";

beforeAll(setupBodyListeners);

beforeEach(() => {
	window.history.replaceState({}, "", "/artist/damian-anton-ojeda/");
	document.body.innerHTML = `
		<div class="artist_page">
			<div class="section_artist_name"><h1 class="artist_name_hdr">Artist</h1></div>
			<div class="artist_info_main"></div>
			<div class="section_artist_page_section_nav">
				<div class="artist_page_section_nav">
					<div class="artist_page_section">Discography / Credits</div>
				</div>
			</div>
		</div>`;
});

it.each([
	true,
	false,
])("places chart and ratings controls beside the tabs (ratings starts first: %s)", async (ratingsFirst) => {
	if (ratingsFirst) setupProfilePage("always", true);
	await main();
	if (!ratingsFirst) setupProfilePage("always", true);
	await main();

	const navigation = document.querySelector(
		".section_artist_page_section_nav",
	)!;
	expect(
		navigation.querySelector(".artist_page_section_nav")?.textContent.trim(),
	).toBe("Discography / Credits");
	expect(
		navigation.querySelectorAll(":scope > .ebr-profile-rating-control"),
	).toHaveLength(1);
	const controls = navigation.lastElementChild!;
	const ratings = controls.querySelector<HTMLElement>(
		"#ebr-show-rating-btn-profile",
	)!;
	expect(ratings.textContent).toBe("Show Ratings");
	ratings.click();
	expect(ratings.textContent).toBe("Hide Ratings");
	expect(document.body.classList).not.toContain("ebr-hide-ratings");
	ratings.click();
	expect(document.body.classList).toContain("ebr-hide-ratings");
	expect(controls.querySelectorAll(".ebr-artist-top-releases")).toHaveLength(1);
	expect(controls.querySelector("input")).toBeNull();
});

it("adds only unique linked aliases and projects to the chart when checked", async () => {
	document.querySelector(".artist_info_main")!.innerHTML = `
		<div class="info_hdr">Member of</div>
		<div class="info_content"><a class="artist" href="/artist/barbelith">Barbelith</a></div>
		<div class="info_hdr">Also Known As</div>
		<div class="info_content">
			<a class="artist" href="/artist/sadness-2/">Sadness</a>
			<a class="artist" href="/artist/%E2%99%A1amazingland">Amazingland</a>
			<a class="artist" href="/artist/damian-anton-ojeda">Artist</a>
			Unlinked alias
		</div>
		<div class="info_hdr">Related Artists</div>
		<div class="info_content">
			<a class="artist" href="/artist/trha">Trha</a>
			<a class="artist" href="/artist/sadness-2">Sadness</a>
			<a class="artist" href="/artist/sadness-2/credits/">Credits</a>
			<a class="artist" href="https://example.org/artist/external">External</a>
		</div>
		<div class="info_hdr">Notes</div>
		<div class="info_content">Sibling of <a class="artist" href="/artist/amao">Amão</a></div>`;

	await main();

	const link = document.querySelector<HTMLAnchorElement>(
		".ebr-artist-top-releases",
	)!;
	const label = link.nextElementSibling!;
	const checkbox = label.querySelector<HTMLInputElement>(
		'input[type="checkbox"]',
	)!;
	expect(label.textContent).toBe(
		"Also include AKAs, bands and related artists",
	);
	expect(checkbox.checked).toBe(false);
	expect(link.target).toBe("_blank");
	expect(link.pathname).toBe(`${chartPath}${artist}/`);

	checkbox.click();
	expect(link.pathname).toBe(
		`${chartPath}${artist},barbelith,sadness%2D2,%E2%99%A1amazingland,trha/`,
	);

	checkbox.click();
	expect(link.pathname).toBe(`${chartPath}${artist}/`);
});

it("offers the expanded chart when the profile only lists Related Artists", async () => {
	window.history.replaceState({}, "", "/artist/abigor/");
	document.querySelector(".artist_info_main")!.innerHTML = `
		<div class="info_hdr">Related Artists</div>
		<div class="info_content">
			<span class="rendered_text">
				<a class="artist" href="/artist/amestigon">Amestigon</a>,
				<a class="artist" href="/artist/december-fog">December Fog</a>
			</span>
		</div>`;

	await main();

	const link = document.querySelector<HTMLAnchorElement>(
		".ebr-artist-top-releases",
	)!;
	link.nextElementSibling?.querySelector<HTMLInputElement>("input")?.click();
	expect(link.pathname).toBe(`${chartPath}abigor,amestigon,december%2Dfog/`);
});
