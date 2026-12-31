// @vitest-environment jsdom

import { beforeEach, describe, expect, it } from "vitest";

import {
	getSessionVisibility,
	getVisibilitySessionKey,
	setReleaseReviewListVisibility,
} from "./session-state";

beforeEach(() => {
	sessionStorage.clear();
});

describe("getVisibilitySessionKey", () => {
	it("shares state between collection paths for the same user", () => {
		expect(
			getVisibilitySessionKey("ratings", "/collection/kostylb/recent/24"),
		).toBe(
			getVisibilitySessionKey("ratings", "/collection/kostylb/stag/ambient/"),
		);
	});

	it("shares music and film collection state for the same user", () => {
		expect(
			getVisibilitySessionKey("reviews", "/collection/kostylb/recent/24"),
		).toBe(
			getVisibilitySessionKey("reviews", "/film_collection/kostylb/recent/24"),
		);
	});

	it("keeps state separate for different users", () => {
		expect(getVisibilitySessionKey("ratings", "/collection/kostylb/")).not.toBe(
			getVisibilitySessionKey("ratings", "/collection/another-user/"),
		);
	});
});

describe("setReleaseReviewListVisibility", () => {
	it.each([
		["/release/album/artist/title/", "/release/album/artist/title/reviews/2/"],
		["/release/album/artist/title", "/release/album/artist/title/reviews/"],
		[
			"/release/album/artist/title/lists/",
			"/release/album/artist/title/reviews/3/",
		],
		["/film/title/", "/film/title/reviews/2/"],
	])("shares %s state with %s", (releasePath, reviewPath) => {
		setReleaseReviewListVisibility("ratings", releasePath, true);
		setReleaseReviewListVisibility("reviews", releasePath, false);

		expect(getSessionVisibility("ratings", reviewPath)).toBe(true);
		expect(getSessionVisibility("reviews", reviewPath)).toBe(false);
	});

	it("shares ratings but not reviews with paginated release lists", () => {
		setReleaseReviewListVisibility("ratings", "/release/album/a/b/", true);
		setReleaseReviewListVisibility("reviews", "/release/album/a/b/", true);

		expect(
			getSessionVisibility("ratings", "/release/album/a/b/lists/10/"),
		).toBe(true);
		expect(
			getSessionVisibility("reviews", "/release/album/a/b/lists/"),
		).toBeNull();
	});

	it("keeps review-list state separate for different releases", () => {
		setReleaseReviewListVisibility("ratings", "/release/album/a/one/", true);

		expect(
			getSessionVisibility("ratings", "/release/album/a/two/reviews/2/"),
		).toBeNull();
	});

	it("ignores paths that are not releases or films", () => {
		setReleaseReviewListVisibility("ratings", "/artist/example/", true);

		expect(sessionStorage).toHaveLength(0);
	});
});
