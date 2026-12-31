// @vitest-environment jsdom

import { beforeEach, expect, test, vi } from "vitest";
import { addReleaseExpansion } from "./app";

function get<T extends HTMLElement>(selector: string): T {
	const element = document.querySelector<T>(selector);
	if (!element) throw new Error(`Missing fixture element: ${selector}`);
	return element;
}

const issues = `
	<div class="section_issues">
		<ul class="issues"><li>Issue</li></ul>
		<div id="expand_button" data-state="compact">Expand all 10 issues</div>
		<span id="issue_expand_text_compact" hidden>Compact issues</span>
		<span id="issue_expand_text_expand" hidden>Expand all 10 issues</span>
	</div>`;

const review = `
	<div class="review_body">
		<div class="review_supplement_expand">More</div>
		<div class="review_supplement supplement_hidden">Full text</div>
	</div>`;

const credits = (suffix: string) => `
	<ul><div id="minor_credits_${suffix}" style="display:none"></div>
	<li class="expand_button">
		<span id="track_minor_show_${suffix}">Expand credits</span>
		<span id="track_minor_hide_${suffix}" style="display:none">Compact credits</span>
	</li></ul>`;

const trackCredits = (id: string) => `
	<div id="track_credit_show_link_${id}">Show track credits</div>
	<span id="track_credit_show_msg_${id}" hidden>Show track credits</span>
	<span id="track_credit_hide_msg_${id}" hidden>Hide track credits</span>
	<ul id="${id}" class="tracks tracklisting ebr-track-tags-hidden"></ul>`;

beforeEach(() => {
	document.body.innerHTML = `
		<div class="release_page">
			${issues}
			<div id="expand_full_issues">
				<div id="expand_full_header_issues"><i>Issues</i></div>${issues}
			</div>
			${credits("")}
			<div id="expand_full_credits_small">
				<div id="expand_full_header_credits_small">Credits</div>
				${credits("credits_mobile")}
			</div>
			${trackCredits("tracks")}
			${trackCredits("tracks_mobile")}
			<div id="reviews_shell">${review}</div>
			<a class="navlinknum" href="./reviews/2/">Next review page</a>
		</div>`;
});

function expectDisclosures(expanded: boolean) {
	for (const issue of document.querySelectorAll(".issues")) {
		expect(issue.classList.contains("expanded")).toBe(expanded);
	}
	for (const control of document.querySelectorAll<HTMLElement>(
		"[id='expand_button']",
	)) {
		expect(control.textContent).toBe(
			expanded ? "Compact issues" : "Expand all 10 issues",
		);
		expect(control.dataset.state).toBe(expanded ? "expanded" : "compact");
	}
	for (const id of ["expand_full_issues", "expand_full_credits_small"]) {
		expect(get(`#${id}`).classList.contains("expanded")).toBe(expanded);
	}
	for (const suffix of ["", "credits_mobile"]) {
		expect(get(`#minor_credits_${suffix}`).style.display).toBe(
			expanded ? "" : "none",
		);
		expect(get(`#track_minor_show_${suffix}`).style.display).toBe(
			expanded ? "none" : "",
		);
		expect(get(`#track_minor_hide_${suffix}`).style.display).toBe(
			expanded ? "" : "none",
		);
	}
	for (const id of ["tracks", "tracks_mobile"]) {
		expect(get(`#${id}`).classList.contains("allcredits")).toBe(expanded);
		expect(get(`#${id}`).classList.contains("ebr-track-tags-hidden")).toBe(
			true,
		);
		expect(get(`#track_credit_show_link_${id}`).textContent).toBe(
			expanded ? "Hide track credits" : "Show track credits",
		);
	}
	expect(
		get(".review_supplement").classList.contains("supplement_hidden"),
	).toBe(!expanded);
	expect(get(".review_supplement_expand").style.display).toBe(
		expanded ? "none" : "",
	);
	expect(get(".navlinknum").getAttribute("href")).toBe("./reviews/2/");
}

test("keeps the native initial layout and toggles both responsive layouts together", () => {
	addReleaseExpansion(get(".release_page"), false);
	const button = get(".ebr-release-expansion");
	expect(button.textContent).toBe("Expand all");
	expectDisclosures(false);

	button.click();
	expect(button.textContent).toBe("Collapse all");
	expectDisclosures(true);

	button.click();
	expect(button.textContent).toBe("Expand all");
	expectDisclosures(false);
});

test("starts expanded and keeps individual controls usable after bulk changes", () => {
	const desktopTrackButton = get("#track_credit_show_link_tracks");
	const nativeTrackToggle = vi.fn();
	desktopTrackButton.addEventListener("click", nativeTrackToggle);
	addReleaseExpansion(get(".release_page"), true);
	expectDisclosures(true);

	desktopTrackButton.click();
	expect(nativeTrackToggle).not.toHaveBeenCalled();
	expect(get("#tracks").classList.contains("allcredits")).toBe(false);
	expect(get("#tracks_mobile").classList.contains("allcredits")).toBe(true);
	get("#expand_full_issues [id='expand_button']").click();
	expect(document.querySelectorAll(".issues.expanded")).toHaveLength(0);
	get("#expand_full_header_issues i").click();
	expect(get("#expand_full_issues").classList.contains("expanded")).toBe(false);

	const button = get(".ebr-release-expansion");
	expect(button.textContent).toBe("Expand all");
	button.click();
	expectDisclosures(true);
	button.click();
	get(".review_supplement_expand").click();
	expect(
		get(".review_supplement").classList.contains("supplement_hidden"),
	).toBe(false);
	expect(get(".review_supplement_expand").style.display).toBe("none");
});

test("keeps replacement reviews expanded without exposing other hidden review content", async () => {
	addReleaseExpansion(get(".release_page"), true);
	get("#reviews_shell").innerHTML = `
		${review}
		<div class="review_body" style="display:none">Hidden review body</div>`;
	await vi.waitFor(() =>
		expect(
			get(".review_supplement").classList.contains("supplement_hidden"),
		).toBe(false),
	);
	expect(get(".review_body[style]").style.display).toBe("none");
	get(".ebr-release-expansion").click();
	expectDisclosures(false);
});

test("does not show a button when there are no supported disclosures", () => {
	const release = get(".release_page");
	release.replaceChildren();
	addReleaseExpansion(release, true);
	expect(get(".ebr-release-expansion").hidden).toBe(true);
});

test("leaves a short issue list open when RYM has no compact control", () => {
	const release = get(".release_page");
	release.innerHTML = `
		<div class="section_issues"><ul class="issues expanded"><li>Issue</li></ul></div>
		${review}`;
	addReleaseExpansion(release, true);
	get(".ebr-release-expansion").click();
	expect(get(".issues").classList.contains("expanded")).toBe(true);
	expect(
		get(".review_supplement").classList.contains("supplement_hidden"),
	).toBe(true);
});
