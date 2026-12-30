// @vitest-environment jsdom

import { beforeEach, describe, expect, test, vi } from "vitest";
import { fetch } from "~/shared/utils/fetch";
import { isAvailable, searchCatalog } from "./catalog";
import { search, withLocalCatalog } from "./search";

vi.mock("~/shared/utils/fetch", () => ({ fetch: vi.fn() }));
vi.mock("./catalog", () => ({ isAvailable: vi.fn(), searchCatalog: vi.fn() }));

const noResults = '<div id="release-card-list"></div>';
const album = `<div id="release-card-list">
	<a href="/us-en/album/between-the-sword-and-the-neck-no-man/fgt2rrfuqeanj">
		Between the Sword and the Neck
	</a>
</div>`;
const currentAlbum = `<main id="search">
	<div id="release-card-list-209256535">
		<div id="release-card-release-card-list-209256535-grid-1-fgt2rrfuqeanj">
			<a href="https://www.qobuz.com/us-en/album/between-the-sword-and-the-neck-no-man/fgt2rrfuqeanj"
				title="More details on Between the Sword and the Neck by NØ MAN.">
				<img alt="" />
			</a>
			<a href="https://www.qobuz.com/us-en/album/between-the-sword-and-the-neck-no-man/fgt2rrfuqeanj">
				Between the Sword and the Neck
			</a>
			<span>NØ MAN</span>
		</div>
	</div>
</main>`;
const metadata = {
	artist: "Nø Man",
	title: "Between the Sword and the Neck",
};

beforeEach(() => {
	vi.mocked(fetch).mockReset();
	vi.mocked(isAvailable).mockReset().mockResolvedValue(true);
	vi.mocked(searchCatalog).mockReset().mockResolvedValue([]);
});

test("matches the full compilation title and the localized Qobuz credit", async () => {
	vi.mocked(fetch).mockResolvedValueOnce(`<div id="release-card-list-1">
		<div id="release-card-release-card-list-1-grid-1">
			<a href="/us-en/album/modern-vocal-groups/wrong">Modern Vocal Groups Vol. 2</a>
			<a href="/us-en/interpreter/various-artists/1">Various Artists</a>
		</div>
		<div id="release-card-release-card-list-1-grid-2">
			<a href="/us-en/album/modern-vocal-groups/right">Modern Vocal Groups, Vol. 1</a>
			<button data-eqho--modules--purchase-modal-launcher-subtitle-value="Album • Artistes divers"></button>
		</div>
	</div>`);
	await expect(
		search({
			artist: "Various Artists",
			title: "Modern Vocal Groups Volume 1",
		}),
	).resolves.toBe("https://open.qobuz.com/album/right");
	expect(fetch).toHaveBeenCalledWith({
		url: "https://www.qobuz.com/us-en/search/albums/Modern%20Vocal%20Groups%20Volume%201",
		method: "GET",
	});
});

const card = (id: string, title: string, artist: string, tracks: number) =>
	`<div id="release-card-release-card-list-1-grid-${id}">
		<span>${tracks} ${tracks === 1 ? "track" : "tracks"}</span>
		<a href="/us-en/album/sentinel/${id}">${title}</a>
		<a href="/us-en/interpreter/artist/1">${artist}</a>
	</div>`;

test("does not substitute The Diminishing Shine for the instrumental release", async () => {
	vi.mocked(fetch).mockResolvedValue(
		`<div id="release-card-list-1">
			${card("il5h8kt2x281k", "The Diminishing Shine", "Whiteweek", 6)}
			${card("wrong-artist", "The Diminishing Shine (Instrumental)", "Another Artist", 6)}
		</div>`,
	);
	await expect(
		search({
			artist: "Whiteweek",
			title: "The Diminishing Shine (Instrumental)",
			releaseType: "additional releases",
		}),
	).resolves.toBeUndefined();
});

test("does not mistake Whiteweek II for Whiteweek's self-titled release", async () => {
	vi.mocked(fetch).mockResolvedValue(
		`<div id="release-card-list-1">
			${card("xa8xktz9iczxa", "Whiteweek II: Goodnight Cybergrind", "Whiteweek", 14)}
			${card("wrong-artist", "Whiteweek", "Another Artist", 6)}
		</div>`,
	);
	await expect(
		search({
			artist: "Whiteweek",
			title: "Whiteweek",
			releaseType: "additional releases",
		}),
	).resolves.toBeUndefined();
});

test("keeps the first exact match for an additional release with unknown track count", async () => {
	vi.mocked(fetch).mockResolvedValueOnce(
		`<div id="release-card-list-1">
			<div id="release-card-release-card-list-1-grid-unknown">
				<a href="/us-en/album/whiteweek/unknown">Whiteweek</a>
				<a href="/us-en/interpreter/whiteweek/1">Whiteweek</a>
			</div>
			${card("later", "Whiteweek", "Whiteweek", 6)}
		</div>`,
	);
	await expect(
		search({
			artist: "Whiteweek",
			title: "Whiteweek",
			releaseType: "additional releases",
		}),
	).resolves.toBe("https://open.qobuz.com/album/unknown");
});

test("finds Fatboy Slim's album when Qobuz omits the title comma", async () => {
	vi.mocked(fetch).mockResolvedValue(
		`<div id="release-card-list-1">
			${card("wrong-artist", "You've Come A Long Way Baby", "Another Artist", 11)}
			${card("wrong-title", "You've Come A Long Way Baby Live", "Fatboy Slim", 11)}
			${card("single", "You've Come A Long Way Baby", "Fatboy Slim", 1)}
			${card("q8jj7l2yeolhc", "You've Come A Long Way Baby", "Fatboy Slim", 11)}
		</div>`,
	);
	await expect(
		search({
			artist: "Fatboy Slim",
			title: "You've Come a Long Way, Baby",
			releaseType: "album",
		}),
	).resolves.toBe("https://open.qobuz.com/album/q8jj7l2yeolhc");
});

test("requires a matching artist for punctuation-only title matches", async () => {
	vi.mocked(fetch).mockResolvedValue(
		`<div id="release-card-list-1">
			${card("wrong", "You've Come A Long Way Baby", "Another Artist", 11)}
			<div id="release-card-release-card-list-1-grid-unknown">
				<a href="/us-en/album/album/unknown">You've Come A Long Way Baby</a>
			</div>
		</div>`,
	);
	await expect(
		search({
			artist: "Fatboy Slim",
			title: "You've Come a Long Way, Baby",
			releaseType: "album",
		}),
	).resolves.toBeUndefined();
});

test("prefers an exact title over a punctuation-only match", async () => {
	vi.mocked(fetch).mockResolvedValueOnce(
		`<div id="release-card-list-1">
			${card("loose", "You've Come A Long Way Baby", "Fatboy Slim", 11)}
			${card("exact", "You've Come a Long Way, Baby", "Fatboy Slim", 11)}
		</div>`,
	);
	await expect(
		search({
			artist: "Fatboy Slim",
			title: "You've Come a Long Way, Baby",
			releaseType: "album",
		}),
	).resolves.toBe("https://open.qobuz.com/album/exact");
});

test("selects serpentwithfeet's seven-track Sentinel instead of its single", async () => {
	vi.mocked(fetch).mockResolvedValueOnce(
		`<div id="release-card-list-1">
			${card("tcblqld82yi7v", "sentinel", "serpentwithfeet", 1)}
			${card("wrong-artist", "sentinel", "another artist", 7)}
			${card("wrong-title", "sentinel live", "serpentwithfeet", 7)}
			${card("top69rg77bxu5", "sentinel", "serpentwithfeet", 7)}
		</div>`,
	);
	await expect(
		search({ artist: "serpentwithfeet", title: "Sentinel", releaseType: "ep" }),
	).resolves.toBe("https://open.qobuz.com/album/top69rg77bxu5");
});

test("does not suggest a one-track result as an EP", async () => {
	vi.mocked(fetch).mockResolvedValue(
		`<div id="release-card-list-1">${card("single", "sentinel", "serpentwithfeet", 1)}</div>`,
	);
	await expect(
		search({ artist: "serpentwithfeet", title: "Sentinel", releaseType: "ep" }),
	).resolves.toBeUndefined();
});

test("prefers an exact result with a track count over one without", async () => {
	vi.mocked(fetch).mockResolvedValueOnce(
		`<div id="release-card-list-1">
			<div id="release-card-release-card-list-1-grid-unknown">
				<a href="/us-en/album/sentinel/unknown">sentinel</a>
				<a href="/us-en/interpreter/artist/1">serpentwithfeet</a>
			</div>
			${card("known", "sentinel", "serpentwithfeet", 7)}
		</div>`,
	);
	await expect(
		search({ artist: "serpentwithfeet", title: "Sentinel", releaseType: "ep" }),
	).resolves.toBe("https://open.qobuz.com/album/known");
});

test("uses an exact result without a track count before an alternate title", async () => {
	vi.mocked(fetch).mockResolvedValueOnce(
		`<div id="release-card-list-1">
			${card("alternate", "土着 (Dotyaku)", "Indus Bonze", 8)}
			<div id="release-card-release-card-list-1-grid-unknown">
				<a href="/us-en/album/dotyaku/unknown">土着:Dotyaku (Native)</a>
				<a href="/us-en/interpreter/artist/1">Indus Bonze</a>
			</div>
		</div>`,
	);
	await expect(
		search({
			artist: "Indus Bonze",
			title: "土着:Dotyaku (Native)",
			releaseType: "album",
		}),
	).resolves.toBe("https://open.qobuz.com/album/unknown");
});

test("retries the saved RYM artist spelling as No Man when Qobuz has no original match", async () => {
	vi.mocked(fetch)
		.mockResolvedValueOnce(noResults)
		.mockResolvedValueOnce(currentAlbum);

	await expect(search(metadata)).resolves.toBe(
		"https://open.qobuz.com/album/fgt2rrfuqeanj",
	);
	expect(fetch).toHaveBeenNthCalledWith(1, {
		url: `https://www.qobuz.com/us-en/search/albums/${encodeURIComponent("Nø Man Between the Sword and the Neck")}`,
		method: "GET",
	});
	expect(fetch).toHaveBeenNthCalledWith(2, {
		url: `https://www.qobuz.com/us-en/search/albums/${encodeURIComponent("No Man Between the Sword and the Neck")}`,
		method: "GET",
	});
});

test("keeps the original spelling when it already finds an album", async () => {
	vi.mocked(fetch).mockResolvedValueOnce(album);

	await expect(search(metadata)).resolves.toBe(
		"https://open.qobuz.com/album/fgt2rrfuqeanj",
	);
	expect(fetch).toHaveBeenCalledOnce();
});

test("reads the current Qobuz result list with a generated ID and an absolute album URL", async () => {
	vi.mocked(fetch).mockResolvedValueOnce(currentAlbum);

	await expect(search(metadata)).resolves.toBe(
		"https://open.qobuz.com/album/fgt2rrfuqeanj",
	);
	expect(fetch).toHaveBeenCalledOnce();
});

test("ignores album links outside the search result list", async () => {
	vi.mocked(fetch).mockResolvedValue(
		`<header><a href="/us-en/album/unrelated/other">Other album</a></header>
		<main id="search"><div id="release-card-list-209256535"></div></main>`,
	);

	await expect(search(metadata)).resolves.toBeUndefined();
});

test("retries the saved DIIV release without title punctuation", async () => {
	vi.mocked(fetch)
		.mockResolvedValueOnce(noResults)
		.mockResolvedValueOnce(`<div id="release-card-list">
			<a href="/us-en/album/zirp-diiv/qxgr25uxnc3og">ZIRP!</a>
		</div>`);

	await expect(search({ artist: "DIIV", title: "ZIRP!" })).resolves.toBe(
		"https://open.qobuz.com/album/qxgr25uxnc3og",
	);
	expect(fetch).toHaveBeenNthCalledWith(1, {
		url: "https://www.qobuz.com/us-en/search/albums/DIIV%20ZIRP!",
		method: "GET",
	});
	expect(fetch).toHaveBeenNthCalledWith(2, {
		url: "https://www.qobuz.com/us-en/search/albums/DIIV%20ZIRP",
		method: "GET",
	});
});

test("normalizes combining accents and slashed O in the fallback query", async () => {
	vi.mocked(fetch)
		.mockResolvedValueOnce(noResults)
		.mockResolvedValueOnce(album);

	await search({ artist: "NØ Man", title: "Cafe\u0301 / Déjà Vu" });

	expect(fetch).toHaveBeenNthCalledWith(2, {
		url: `https://www.qobuz.com/us-en/search/albums/${encodeURIComponent("No Man Cafe Deja Vu")}`,
		method: "GET",
	});
});

test("does not repeat searches whose query needs no normalization", async () => {
	vi.mocked(fetch).mockResolvedValueOnce(noResults);

	await expect(
		search({ artist: "No Man", title: metadata.title }),
	).resolves.toBeUndefined();
	expect(fetch).toHaveBeenCalledOnce();
});

test("does not search an empty normalized query for punctuation-only names", async () => {
	vi.mocked(fetch).mockResolvedValueOnce(noResults);

	await expect(
		search({ artist: "!!!", title: "!!!" }),
	).resolves.toBeUndefined();
	expect(fetch).toHaveBeenCalledOnce();
});

const indusBonze = { artist: "Indus Bonze", title: "土着:Dotyaku (Native)" };

test("finds Indus Bonze's 土着:Dotyaku (Native) without its translation", async () => {
	vi.mocked(fetch).mockResolvedValue(
		`<div id="release-card-list-1">${card("dotyaku", "土着 (Dotyaku)", "Indus Bonze", 8)}</div>`,
	);

	await expect(search(indusBonze)).resolves.toBe(
		"https://open.qobuz.com/album/dotyaku",
	);
});

test("prefers the exact title to one without its translation", async () => {
	vi.mocked(fetch).mockResolvedValue(
		`<div id="release-card-list-1">
			${card("translationless", "土着 (Dotyaku)", "Indus Bonze", 8)}
			${card("exact", "土着:Dotyaku (Native)", "Indus Bonze", 8)}
		</div>`,
	);

	await expect(search(indusBonze)).resolves.toBe(
		"https://open.qobuz.com/album/exact",
	);
});

test("prefers an exact title from the punctuation-free search to one without its translation", async () => {
	vi.mocked(fetch)
		.mockResolvedValueOnce(
			`<div id="release-card-list-1">${card("translationless", "土着 (Dotyaku)", "Indus Bonze", 8)}</div>`,
		)
		.mockResolvedValueOnce(
			`<div id="release-card-list-1">${card("exact", "土着:Dotyaku (Native)", "Indus Bonze", 8)}</div>`,
		);

	await expect(search(indusBonze)).resolves.toBe(
		"https://open.qobuz.com/album/exact",
	);
});

test("does not match a title without its translation unless the artist is shown and matches", async () => {
	vi.mocked(fetch).mockResolvedValue(
		`<div id="release-card-list-1">
			${card("other", "土着 (Dotyaku)", "Someone Else", 8)}
			<div id="release-card-release-card-list-1-grid-unknown">
				<a href="/us-en/album/dotyaku/unknown">土着 (Dotyaku)</a>
			</div>
		</div>`,
	);

	await expect(search(indusBonze)).resolves.toBeUndefined();
});

test("returns no match when neither spelling finds an album", async () => {
	vi.mocked(fetch).mockResolvedValue(noResults);

	await expect(search(metadata)).resolves.toBeUndefined();
	expect(fetch).toHaveBeenCalledTimes(2);
});

test.each([
	1, 2,
])("propagates a failed request on attempt %i", async (attempt) => {
	if (attempt === 2) vi.mocked(fetch).mockResolvedValueOnce(noResults);
	vi.mocked(fetch).mockRejectedValueOnce(new Error("HTTP 403"));

	await expect(search(metadata)).rejects.toThrow("HTTP 403");
	expect(fetch).toHaveBeenCalledTimes(attempt);
});

describe("regional catalogs", () => {
	const fatboySlim = {
		artist: "Fatboy Slim",
		title: "Halfway Between the Gutter and the Stars",
		releaseType: "album" as const,
	};
	const usStoreResult = `<div id="release-card-list-1">
		${card("o4ta2z5ymstsb", "Halfway Between the Gutter and the Stars", "Fatboy Slim", 12)}
	</div>`;

	test("keeps the US store result when the local catalog has the same ID", async () => {
		vi.mocked(fetch).mockResolvedValue(usStoreResult);
		await expect(search(fatboySlim)).resolves.toBe(
			"https://open.qobuz.com/album/o4ta2z5ymstsb",
		);
		expect(searchCatalog).not.toHaveBeenCalled();
	});

	test("replaces a US-only ID with the local catalog's matching album", async () => {
		vi.mocked(fetch).mockResolvedValue(usStoreResult);
		vi.mocked(isAvailable).mockResolvedValue(false);
		vi.mocked(searchCatalog).mockResolvedValue([
			{
				id: "um6xi7ff7e3fw",
				title: "Halfway Between the Gutter and the Stars (15th Anniversary)",
				artists: ["Fatboy Slim"],
				trackCount: 26,
			},
			{
				id: "paias937ccx9c",
				title: "Halfway Between the Gutter and the Stars",
				artists: ["Fatboy Slim"],
				trackCount: 12,
			},
		]);
		await expect(search(fatboySlim)).resolves.toBe(
			"https://open.qobuz.com/album/paias937ccx9c",
		);
		expect(searchCatalog).toHaveBeenCalledWith(
			expect.stringContaining("Halfway Between the Gutter and the Stars"),
		);
	});

	test("reports no match when the album is missing from the local catalog", async () => {
		vi.mocked(fetch).mockResolvedValue(usStoreResult);
		vi.mocked(isAvailable).mockResolvedValue(false);
		vi.mocked(searchCatalog).mockResolvedValue([
			{ id: "other", title: "Another Album", artists: ["Fatboy Slim"] },
		]);
		await expect(search(fatboySlim)).resolves.toBeUndefined();
	});

	test("re-checks a cached US store result for the current location", async () => {
		const usUrl = "https://open.qobuz.com/album/o4ta2z5ymstsb";
		const cachedStoreSearch = vi.fn().mockResolvedValue(usUrl);
		const searchWithCatalog = withLocalCatalog(cachedStoreSearch);
		vi.mocked(searchCatalog).mockResolvedValue([
			{
				id: "paias937ccx9c",
				title: "Halfway Between the Gutter and the Stars",
				artists: ["Fatboy Slim"],
				trackCount: 12,
			},
		]);

		vi.mocked(isAvailable).mockResolvedValueOnce(false);
		await expect(searchWithCatalog(fatboySlim)).resolves.toBe(
			"https://open.qobuz.com/album/paias937ccx9c",
		);
		vi.mocked(isAvailable).mockResolvedValueOnce(true);
		await expect(searchWithCatalog(fatboySlim)).resolves.toBe(usUrl);
	});
});
