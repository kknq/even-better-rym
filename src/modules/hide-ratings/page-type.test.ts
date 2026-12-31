import { describe, expect, it } from "vitest";

import {
	getRatingsPageType,
	isReleaseListsPage,
	isReleaseReviewList,
	preservesListVisibility,
} from "./page-type";

describe("getRatingsPageType", () => {
	it.each([
		["/release/album/example", "release"],
		["/release/album/artist/title/", "release"],
		["/release/album/artist/buy/", "release"],
		["/release/album/artist/coverart/", "release"],
		["/release/album/artist/title/reviews/", "release"],
		["/release/album/artist/title/reviews/2/", "release"],
		["/release/album/artist/title/buy", null],
		["/release/album/artist/title/buy/", null],
		["/release/album/artist/title/coverart", null],
		["/release/album/artist/title/coverart/", null],
		["/release/album/%E5%8A%A3/%E5%9E%83%E5%9C%BE%E5%9C%BA/buy/", null],
		["/release/album/%E5%8A%A3/%E5%9E%83%E5%9C%BE%E5%9C%BA/coverart/", null],
		["/film/example", "film"],
		["/artist/example", "artist"],
		["/films/example", "artist"],
		["/charts/top/album/2026", "chart"],
		["/collection/example", "collection"],
		["/~example/reviews", "profile"],
		["/music-review/example/album/1", "review"],
		["/latest", "review"],
		["/song/example/example", "song"],
		["/new-music/", "newMusic"],
		["/genre/downtempo", "genre"],
		["/recommendations/kknq/release/", "recommendations"],
		["/label/cash-money-records/", "label"],
		["/label/cash-money-records", "label"],
		["/classifiers/Tha+Carter/", "classifier"],
		["/classifiers/Tha+Carter", "classifier"],
		["/classifiers/", null],
		["/classifiers", null],
		["/genres/", null],
		["/", "home"],
		["/account/login", null],
	])("classifies %s as %s", (pathname, expected) => {
		expect(getRatingsPageType(pathname)).toBe(expected);
	});
});

describe("isReleaseReviewList", () => {
	it.each([
		["/release/album/example/reviews/", true],
		["/release/album/example/reviews/2/", true],
		["/film/example/reviews/", true],
		["/release/album/example/", false],
		["/~example/reviews/", false],
	])("classifies %s as %s", (pathname, expected) => {
		expect(isReleaseReviewList(pathname)).toBe(expected);
	});
});

describe("isReleaseListsPage", () => {
	it.each([
		["/release/album/artist/title/lists/", true],
		["/release/album/artist/title/lists/10/", true],
		["/release/album/artist/title/lists", true],
		["/film/example/lists/2/", true],
		["/release/album/artist/title/", false],
		["/release/album/artist/title/reviews/2/", false],
		["/lists/", false],
	])("classifies %s as %s", (pathname, expected) => {
		expect(isReleaseListsPage(pathname)).toBe(expected);
	});
});

describe("preservesListVisibility", () => {
	it.each([
		["collection", "/collection/example", true],
		["review", "/latest", true],
		["release", "/release/album/example/reviews/2/", true],
		["release", "/release/album/artist/title/lists/2/", true],
		["release", "/release/album/example/", false],
		["home", "/", false],
	] as const)("classifies %s at %s as %s", (page, pathname, expected) => {
		expect(preservesListVisibility(page, pathname)).toBe(expected);
	});
});
