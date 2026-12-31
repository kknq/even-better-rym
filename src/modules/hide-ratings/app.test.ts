// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	defaultRatingSettings,
	type RatingSettings,
} from "~/shared/visibility/settings";
import { main } from "./app";

const mocks = vi.hoisted(() => ({
	getRatingSettings: vi.fn(),
	getReleaseControlLayout: vi.fn(),
	getSessionVisibility: vi.fn(),
	setReleaseReviewListVisibility: vi.fn(),
	isOwnProfile: vi.fn(),
	isOwnUserPage: vi.fn(),
}));

vi.mock("~/shared/visibility/settings", async (importOriginal) => ({
	...(await importOriginal<typeof import("~/shared/visibility/settings")>()),
	getRatingSettings: mocks.getRatingSettings,
	getReleaseControlLayout: mocks.getReleaseControlLayout,
}));

vi.mock("~/shared/visibility/session-state", () => ({
	getSessionVisibility: mocks.getSessionVisibility,
	setReleaseReviewListVisibility: mocks.setReleaseReviewListVisibility,
	setSessionVisibility: vi.fn(),
}));

vi.mock("~/shared/utils/user", () => ({
	isOwnProfile: mocks.isOwnProfile,
	isOwnUserPage: mocks.isOwnUserPage,
}));

vi.mock("~/shared/utils/dom", () => ({
	waitForDocumentReady: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("~/shared/utils/storage", () => ({
	get: vi.fn(),
	getAll: vi.fn(),
	set: vi.fn(),
	remove: vi.fn(),
}));

const getSettings = (
	overrides: Partial<RatingSettings> = {},
): RatingSettings => ({
	...defaultRatingSettings(),
	...overrides,
});

const setPathname = (pathname: string): void => {
	window.history.replaceState({}, "", pathname);
};

const flushMutationObserver = (): Promise<void> =>
	new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
	document.documentElement.innerHTML = "<head></head><body></body>";
	setPathname("/");
	mocks.getRatingSettings.mockResolvedValue(getSettings());
	mocks.getReleaseControlLayout.mockResolvedValue("inline");
	mocks.getSessionVisibility.mockReturnValue(null);
	mocks.isOwnProfile.mockReturnValue(false);
	mocks.isOwnUserPage.mockReturnValue(false);
});

afterEach(() => {
	vi.clearAllMocks();
});

describe("Hide Ratings feature", () => {
	it("uses the saved inline layout with ratings enabled on their own", async () => {
		setPathname("/release/album/example/");
		document.body.innerHTML = `
			<div class="release_my_catalog">
				<div class="my_catalog_rate_tracks"><div id="track_rating_btn">Track ratings</div></div>
			</div>
		`;
		mocks.getReleaseControlLayout.mockResolvedValue("inline");

		await main();
		await main();

		expect(document.querySelector(".ebr-release-visibility")).toBeNull();
		expect(
			document.querySelector(".release_my_catalog #ebr-show-rating-btn"),
		).not.toBeNull();
		expect(
			document.querySelectorAll("#ebr-show-rating-btn-release-wrapper"),
		).toHaveLength(1);
		document.getElementById("ebr-show-rating-btn")?.click();
		expect(document.body.classList).not.toContain("ebr-hide-ratings");
		expect(
			mocks.setReleaseReviewListVisibility,
		).toHaveBeenCalledExactlyOnceWith(
			"ratings",
			"/release/album/example/",
			true,
		);
	});

	it.each([
		true,
		false,
	])("gates compact release spacing on page enablement (%s), not button visibility", async (enabled) => {
		setPathname("/release/album/example/");
		document.body.innerHTML = '<div class="release_my_catalog"></div>';
		mocks.getRatingSettings.mockResolvedValue(
			getSettings({
				buttons: false,
				pages: { ...defaultRatingSettings().pages, release: enabled },
			}),
		);

		await main();

		expect(
			document.body.classList.contains("ebr-release-visibility-enabled"),
		).toBe(enabled);
		expect(document.querySelector(".ebr-release-visibility")).toBeNull();
	});

	it.each([
		"/latest",
		"/release/album/example/reviews/",
	])("does not compact catalog headings on %s", async (pathname) => {
		setPathname(pathname);

		await main();

		expect(document.body.classList).not.toContain(
			"ebr-release-visibility-enabled",
		);
	});

	it("creates a separate section with ratings enabled on their own", async () => {
		setPathname("/release/album/example/");
		document.body.innerHTML = '<div class="release_my_catalog"></div>';
		mocks.getRatingSettings.mockResolvedValue(getSettings({ buttons: true }));
		mocks.getReleaseControlLayout.mockResolvedValue("section");

		await main();
		await main();

		const controls = document.getElementById("ebr-release-visibility-controls");
		expect(controls?.children).toHaveLength(1);
		expect(controls?.querySelector("#ebr-show-rating-btn")).not.toBeNull();
		expect(document.getElementById("ebr-show-review-btn-release")).toBeNull();

		document.getElementById("ebr-show-rating-btn")?.click();
		expect(document.body.classList).not.toContain("ebr-hide-ratings");
	});

	it.each([
		"buy",
		"buy/",
		"coverart",
		"coverart/",
	])("skips controls and releases bootstrap visibility on release %s pages", async (subpage) => {
		setPathname(
			`/release/album/%E5%8A%A3/%E5%9E%83%E5%9C%BE%E5%9C%BA/${subpage}`,
		);
		document.body.innerHTML = '<div id="content"></div>';
		mocks.getRatingSettings.mockResolvedValue(
			getSettings({ buttons: true, globalButton: true }),
		);

		await main();
		vi.resetModules();
		await import("./main");

		expect(document.body.innerHTML).toBe('<div id="content"></div>');
		expect(document.body.classList).not.toContain("ebr-hide-ratings");
		expect(document.getElementById("ebr-hide-ratings-styles")).toBeNull();
		expect(document.documentElement.classList).toContain("ebr-ratings-ready");
		expect(document.documentElement.classList).not.toContain(
			"ebr-ratings-pending",
		);
	});

	it("uses the floating ratings control instead of release controls on list pages", async () => {
		const pathname = "/release/album/artist/title/lists/2/";
		setPathname(pathname);
		document.body.innerHTML = `
			<div class="release_my_catalog"></div>
			<div class="track_rating">4.0</div>
		`;
		mocks.getRatingSettings.mockResolvedValue(getSettings({ buttons: true }));

		await main();

		expect(
			document.getElementById("ebr-release-visibility-controls"),
		).toBeNull();
		expect(document.body.classList).toContain("ebr-hide-ratings");
		expect(mocks.getSessionVisibility).toHaveBeenCalledWith(
			"ratings",
			pathname,
		);
		const button = document.querySelector<HTMLElement>(
			'#ebr-floating-controls [data-column="page"] > #ebr-show-rating-btn-generic',
		);
		button?.click();
		expect(document.body.classList).not.toContain("ebr-hide-ratings");
	});

	it("hides ratings on an unrated release by default", async () => {
		setPathname("/release/album/example");
		document.body.innerHTML = '<div class="avg_rating">4.2</div>';

		await main();

		expect(document.body.classList).toContain("ebr-hide-ratings");
	});

	it("shows ratings on a rated release with the default unrated-only policy", async () => {
		setPathname("/release/album/example");
		document.body.innerHTML = `
			<div class="catalog_line my_rating"></div>
			<div class="avg_rating">4.2</div>
		`;

		await main();

		expect(document.body.classList).not.toContain("ebr-hide-ratings");
		expect(document.body.classList).toContain("ebr-release-rated");
	});

	it("reveals ratings only after the release rating is saved", async () => {
		setPathname("/release/album/example");
		document.body.innerHTML = `
			<div class="release_my_catalog">
				<div class="my_catalog_rating">
					<div class="rating_stars star-0m"></div>
				</div>
			</div>
			<div class="avg_rating">4.2</div>
		`;

		await main();

		const ratingControl = document.querySelector<HTMLElement>(
			".release_my_catalog .my_catalog_rating",
		);
		const stars = ratingControl?.querySelector<HTMLElement>(".rating_stars");
		expect(document.body.classList).toContain("ebr-hide-ratings");

		if (!ratingControl || !stars) throw new Error("Missing release rating UI");
		stars.className = "rating_stars star-8m";
		await flushMutationObserver();
		expect(document.body.classList).toContain("ebr-hide-ratings");

		ratingControl.classList.add("loading");
		await flushMutationObserver();
		stars.className = "rating_stars star-8m";
		ratingControl.classList.remove("loading");
		await flushMutationObserver();

		expect(document.body.classList).not.toContain("ebr-hide-ratings");
		expect(document.body.classList).toContain("ebr-release-rated");
	});

	it("hides ratings on rated releases when the always-hide policy is selected", async () => {
		setPathname("/release/album/example");
		document.body.innerHTML = '<div class="catalog_line my_rating"></div>';
		mocks.getRatingSettings.mockResolvedValue(
			getSettings({ ratings: "always" }),
		);

		await main();

		expect(document.body.classList).toContain("ebr-hide-ratings");
		expect(document.body.classList).toContain("ebr-hide-all-ratings");
	});

	it.each([
		["always", true],
		["after-release-rated", true],
		["never", false],
	] as const)("applies the %s friend-rating policy on rated releases", async (friends, shouldShow) => {
		setPathname("/release/album/example");
		document.body.innerHTML = '<div class="catalog_line my_rating"></div>';
		mocks.getRatingSettings.mockResolvedValue(getSettings({ friends }));

		await main();

		expect(document.body.classList.contains("ebr-show-friends")).toBe(
			shouldShow,
		);
	});

	it("applies rating visibility to song pages as a generic page", async () => {
		setPathname("/song/the-beatles/here-comes-the-sun/");
		document.body.innerHTML =
			'<div class="page_section_main_info_music_rating_value_rating">4.6</div>';

		await main();

		expect(document.body.classList).toContain("ebr-hide-ratings");
		expect(document.getElementById("ebr-hide-ratings-styles")).not.toBeNull();
	});

	it("applies the hide-counts setting independently from score visibility", async () => {
		setPathname("/charts/top/album/2026");
		mocks.getRatingSettings.mockResolvedValue(
			getSettings({ counts: "scores-and-counts" }),
		);

		await main();

		expect(document.body.classList).toContain("ebr-hide-rating-counts");
		expect(document.body.classList).toContain("ebr-hide-ratings");
	});

	describe.each([
		["label", "/label/cash-money-records/"],
		["classifier", "/classifiers/Tha+Carter/"],
	] as const)("%s pages", (page, pathname) => {
		it("hides ratings and supports revealing and re-hiding them", async () => {
			setPathname(pathname);

			await main();

			const button = document.getElementById("ebr-show-rating-btn-generic");
			if (!button) throw new Error("Missing floating rating control");
			expect(document.body.classList).toContain("ebr-hide-ratings");
			button.click();
			expect(document.body.classList).not.toContain("ebr-hide-ratings");
			button.click();
			expect(document.body.classList).toContain("ebr-hide-ratings");
		});

		it("respects the independent page setting", async () => {
			setPathname(pathname);
			mocks.getRatingSettings.mockResolvedValue(
				getSettings({
					pages: { ...defaultRatingSettings().pages, [page]: false },
				}),
			);

			await main();

			expect(document.body.classList).not.toContain("ebr-hide-ratings");
			expect(document.getElementById("ebr-show-rating-btn-generic")).toBeNull();
		});

		it("respects the hide-counts and disabled-button settings", async () => {
			setPathname(pathname);
			mocks.getRatingSettings.mockResolvedValue(
				getSettings({ counts: "scores-and-counts", buttons: false }),
			);

			await main();

			expect(document.body.classList).toContain("ebr-hide-rating-counts");
			expect(document.body.classList).toContain("ebr-hide-ratings");
			expect(document.getElementById("ebr-show-rating-btn-generic")).toBeNull();
		});
	});

	it.each([
		"/classifiers/",
		"/classifiers",
	])("does not show rating controls on the classifier index at %s", async (pathname) => {
		setPathname(pathname);
		mocks.getRatingSettings.mockResolvedValue(
			getSettings({ buttons: true, globalButton: true }),
		);

		await main();

		expect(document.body.classList).not.toContain("ebr-hide-ratings");
		expect(document.querySelector(".ebr-rating-toggle")).toBeNull();
	});

	it("shows own-rated profile releases while hiding other profile ratings", async () => {
		setPathname("/artist/example");
		document.body.innerHTML = `
			<div class="disco_release">
				<span class="disco_cat_inner">8.0</span>
				<span class="disco_avg_rating">4.2</span>
			</div>
			<div class="disco_release">
				<span class="disco_cat_inner">Not rated</span>
				<span class="disco_avg_rating">3.8</span>
			</div>
		`;

		await main();

		const [ownRelease, otherRelease] =
			document.querySelectorAll(".disco_release");
		expect(ownRelease.querySelector(".disco_avg_rating")?.classList).toContain(
			"ebr-rating-visible",
		);
		expect(
			otherRelease.querySelector(".disco_avg_rating")?.classList,
		).not.toContain("ebr-rating-visible");
	});

	it("recognizes rated issues on artist pages in unrated-only mode", async () => {
		setPathname("/artist/example");
		document.body.innerHTML = `
			<div class="section_artist_discography">
				<div class="disco_release"><span class="disco_cat_inner">2 cataloged</span>
					<span class="disco_avg_rating">4.2</span></div>
			</div>`;
		await main();
		const row = document.querySelector<HTMLElement>(".disco_release")!;
		const average = row.querySelector(".disco_avg_rating");
		expect(average?.classList).not.toContain("ebr-rating-visible");
		row.dataset.ebrIssueRated = "true";
		row.append(document.createElement("span"));
		await flushMutationObserver();
		expect(average?.classList).toContain("ebr-rating-visible");
		delete row.dataset.ebrIssueRated;
		row.lastElementChild?.remove();
		await flushMutationObserver();
		expect(average?.classList).not.toContain("ebr-rating-visible");
	});

	it("lets the generic control show and re-hide page ratings", async () => {
		setPathname("/song/the-beatles/here-comes-the-sun/");
		mocks.getRatingSettings.mockResolvedValue(getSettings({ buttons: true }));

		await main();

		const button = document.getElementById(
			"ebr-show-rating-btn-generic",
		) as HTMLButtonElement;
		expect(document.body.classList).toContain("ebr-hide-ratings");
		button.click();
		expect(document.body.classList).not.toContain("ebr-hide-ratings");
		button.click();
		expect(document.body.classList).toContain("ebr-hide-ratings");
	});

	it("leaves feature-disabled pages unchanged", async () => {
		setPathname("/song/the-beatles/here-comes-the-sun/");
		mocks.getRatingSettings.mockResolvedValue(
			getSettings({ pages: { ...defaultRatingSettings().pages, song: false } }),
		);

		await main();

		expect(document.body.classList).not.toContain("ebr-hide-ratings");
		expect(document.getElementById("ebr-hide-ratings-styles")).toBeNull();
	});
});
