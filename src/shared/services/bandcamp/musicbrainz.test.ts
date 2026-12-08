import { beforeEach, expect, test, vi } from "vitest";

import { fetch } from "~/shared/utils/fetch";
import { sleep } from "~/shared/utils/sleep";
import type { MusicBrainzRelease } from "./musicbrainz";
import {
	findBandcampAlbumUrls,
	findMatchingReleases,
	getReleaseQuery,
	searchMusicBrainz,
} from "./musicbrainz";

vi.mock("~/shared/utils/fetch", () => ({ fetch: vi.fn() }));
vi.mock("~/shared/utils/sleep", () => ({
	sleep: vi.fn(() => Promise.resolve()),
}));
vi.mock("webextension-polyfill", () => ({
	default: { runtime: { getManifest: () => ({ version: "3.4.2" }) } },
}));

beforeEach(() => vi.mocked(fetch).mockReset());

const release = (
	id: string,
	title: string,
	artists: string[],
): MusicBrainzRelease => ({
	id,
	title,
	"artist-credit": artists.map((name) => ({ name, artist: { name } })),
});

test("quotes the title and artist, and leaves out Various Artists", () => {
	expect(getReleaseQuery("DIIV", "ZIRP!")).toBe(
		'release:"ZIRP!" AND artist:"DIIV"',
	);
	expect(getReleaseQuery("Various Artists", 'The "Best" Of')).toBe(
		'release:"The \\"Best\\" Of"',
	);
});

test("keeps only releases with the same title, not later volumes", () => {
	const releases = [
		release("2", "The World of Monnom Black II", ["Various Artists"]),
		release("1", "The World of Monnom Black", ["Various Artists"]),
	];
	expect(
		findMatchingReleases(releases, {
			artist: "Various Artists",
			title: "The World of Monnom Black",
		}).map(({ id }) => id),
	).toEqual(["1"]);
});

test("accepts a soundtrack title, after any exact title", () => {
	const releases = [
		release("ost", "The Dog and the Fountain (Original Soundtrack)", [
			"Avith Ortega",
		]),
		release("exact", "The Dog and the Fountain", ["Avith Ortega"]),
	];
	expect(
		findMatchingReleases(releases, {
			artist: "Avith Ortega",
			title: "The Dog and the Fountain",
		}).map(({ id }) => id),
	).toEqual(["exact", "ost"]);
});

test("accepts an EP's title without the EP label", () => {
	const releases = [release("1", "Pass Down", ["[KRTM]"])];
	expect(
		findMatchingReleases(releases, {
			artist: "[KRTM]",
			title: "Pass Down EP",
			releaseType: "ep",
		}),
	).toHaveLength(1);
});

test("rejects a same-title release by another artist", () => {
	const releases = [release("1", "Separate Ways", ["Journey"])];
	expect(
		findMatchingReleases(releases, {
			artist: "MJ Lenderman",
			title: "Separate Ways",
		}),
	).toEqual([]);
});

test("matches a collaboration credited as separate artists", () => {
	const releases = [
		release("1", "Sing More Songs Together...", ["King Dude", "Chelsea Wolfe"]),
	];
	expect(
		findMatchingReleases(releases, {
			artist: "King Dude & Chelsea Wolfe",
			title: "Sing More Songs Together...",
		}),
	).toHaveLength(1);
});

test("matches a band whose own name contains an ampersand", () => {
	const releases = [release("1", "Sigh No More", ["Mumford & Sons"])];
	expect(
		findMatchingReleases(releases, {
			artist: "Mumford & Sons",
			title: "Sigh No More",
		}),
	).toHaveLength(1);
});

test("matches the artist's alias and ignores accents and Ø", () => {
	const releases = [release("1", "音楽図鑑", ["坂本龍一"])];
	expect(
		findMatchingReleases(releases, {
			artist: "Ryuichi Sakamoto",
			artistAlias: "坂本龍一",
			title: "音楽図鑑",
		}),
	).toHaveLength(1);
	expect(
		findMatchingReleases([release("2", "Balls", ["No Man"])], {
			artist: "NØ MAN",
			title: "Balls",
		}),
	).toHaveLength(1);
});

test("keeps only Bandcamp album links, not tracks or other sites", () => {
	expect(
		findBandcampAlbumUrls({
			relations: [
				{ url: { resource: "https://www.discogs.com/release/1" } },
				{ url: { resource: "https://someone.bandcamp.com/track/a-cover" } },
				{ url: { resource: "https://diiv.bandcamp.com/album/zirp" } },
			],
		}),
	).toEqual(["https://diiv.bandcamp.com/album/zirp"]);
	expect(
		findBandcampAlbumUrls({
			relations: [
				{ url: { resource: "https://someone.bandcamp.com/track/a-cover" } },
			],
		}),
	).toEqual([]);
});

const kingDudeLinks = JSON.stringify({
	relations: [
		{
			url: {
				resource:
					"https://notjustreligiousmusic.bandcamp.com/album/njrm-002-king-dude-chelsea-wolfe-sing-more-songs-together",
			},
		},
		{
			url: {
				resource:
					"https://kingdude.bandcamp.com/album/king-dude-chelsea-wolfe-sing-more-songs-together",
			},
		},
	],
});

const kingDudeSearch = JSON.stringify({
	releases: [
		release("1", "Sing More Songs Together...", ["King Dude", "Chelsea Wolfe"]),
	],
});

const kingDudeMetadata = {
	artist: "King Dude & Chelsea Wolfe",
	title: "Sing More Songs Together...",
};
const kingDudeArtistPage =
	"https://kingdude.bandcamp.com/album/king-dude-chelsea-wolfe-sing-more-songs-together";
const kingDudeLabelPage =
	"https://notjustreligiousmusic.bandcamp.com/album/njrm-002-king-dude-chelsea-wolfe-sing-more-songs-together";

// Returns the method of each request made to a Bandcamp page.
const bandcampPageMethods = () =>
	vi
		.mocked(fetch)
		.mock.calls.filter(([request]) => request.url.includes("bandcamp.com"))
		.map(([request]) => request.method);

test("skips a Bandcamp page that no longer exists, checking each with HEAD only", async () => {
	vi.mocked(fetch)
		.mockResolvedValueOnce(kingDudeSearch)
		.mockResolvedValueOnce(kingDudeLinks)
		.mockRejectedValueOnce(new Error("HTTP 404"))
		.mockResolvedValueOnce("");
	await expect(searchMusicBrainz(kingDudeMetadata)).resolves.toBe(
		kingDudeArtistPage,
	);
	expect(bandcampPageMethods()).toEqual(["HEAD", "HEAD"]);
});

test("falls back to a full download when a HEAD request can't tell", async () => {
	vi.mocked(fetch)
		.mockResolvedValueOnce(kingDudeSearch)
		.mockResolvedValueOnce(kingDudeLinks)
		.mockRejectedValueOnce(new Error("HTTP 405"))
		.mockRejectedValueOnce(new Error("HTTP 404"))
		.mockResolvedValueOnce("");
	await expect(searchMusicBrainz(kingDudeMetadata)).resolves.toBe(
		kingDudeArtistPage,
	);
	expect(bandcampPageMethods()).toEqual(["HEAD", "GET", "HEAD"]);
});

test("keeps a Bandcamp link when neither check can tell", async () => {
	vi.mocked(fetch)
		.mockResolvedValueOnce(kingDudeSearch)
		.mockResolvedValueOnce(kingDudeLinks)
		.mockRejectedValueOnce(new Error("Load failed"))
		.mockRejectedValueOnce(new Error("Load failed"));
	await expect(searchMusicBrainz(kingDudeMetadata)).resolves.toBe(
		kingDudeLabelPage,
	);
});

test("looks up the matching release's links with an identifying User-Agent", async () => {
	vi.mocked(fetch)
		.mockResolvedValueOnce(
			JSON.stringify({ releases: [release("abc", "ZIRP!", ["DIIV"])] }),
		)
		.mockResolvedValueOnce(
			JSON.stringify({
				relations: [
					{ url: { resource: "https://diiv.bandcamp.com/album/zirp" } },
				],
			}),
		)
		.mockResolvedValueOnce("<html>album page</html>");
	await expect(
		searchMusicBrainz({ artist: "DIIV", title: "ZIRP!" }),
	).resolves.toBe("https://diiv.bandcamp.com/album/zirp");
	expect(vi.mocked(fetch).mock.calls[1][0]).toMatchObject({
		url: "https://musicbrainz.org/ws/2/release/abc",
		urlParameters: { inc: "url-rels", fmt: "json" },
		headers: {
			"User-Agent":
				"EvenBetterRYM/3.4.2 ( https://github.com/kknq/even-better-rym/issues )",
		},
	});
});

const inGroup = (
	groupId: string,
	editions: MusicBrainzRelease[],
): MusicBrainzRelease[] =>
	editions.map((edition) => ({
		...edition,
		"release-group": { id: groupId },
	}));

const withLinks = (edition: MusicBrainzRelease, urls: string[]) => ({
	...edition,
	relations: urls.map((resource) => ({ url: { resource } })),
});

test("reads every matched edition's links from one release-group browse", async () => {
	const [cd, digital, deluxe] = inGroup("group", [
		release("cd", "ZIRP!", ["DIIV"]),
		release("digital", "ZIRP!", ["DIIV"]),
		release("deluxe", "ZIRP! (Deluxe Edition)", ["DIIV"]),
	]);
	vi.mocked(fetch)
		.mockResolvedValueOnce(JSON.stringify({ releases: [cd, digital, deluxe] }))
		.mockResolvedValueOnce(
			JSON.stringify({
				"release-count": 3,
				releases: [
					withLinks(deluxe, ["https://diiv.bandcamp.com/album/zirp-deluxe"]),
					withLinks(cd, []),
					withLinks(digital, ["https://diiv.bandcamp.com/album/zirp"]),
				],
			}),
		)
		.mockResolvedValueOnce("<html>album page</html>");
	await expect(
		searchMusicBrainz({ artist: "DIIV", title: "ZIRP!" }),
	).resolves.toBe("https://diiv.bandcamp.com/album/zirp");
	expect(fetch).toHaveBeenCalledTimes(3);
	expect(vi.mocked(fetch).mock.calls[1][0]).toMatchObject({
		url: "https://musicbrainz.org/ws/2/release",
		urlParameters: { "release-group": "group", inc: "url-rels", offset: "0" },
	});
});

test("pages through a large release group until the matched edition appears", async () => {
	const [wanted] = inGroup("group", [release("wanted", "ZIRP!", ["DIIV"])]);
	const others = Array.from({ length: 100 }, (_, index) =>
		withLinks(release(`other-${index}`, "ZIRP!", ["DIIV"]), []),
	);
	vi.mocked(fetch)
		.mockResolvedValueOnce(JSON.stringify({ releases: [wanted] }))
		.mockResolvedValueOnce(
			JSON.stringify({ "release-count": 101, releases: others }),
		)
		.mockResolvedValueOnce(
			JSON.stringify({
				"release-count": 101,
				releases: [withLinks(wanted, ["https://diiv.bandcamp.com/album/zirp"])],
			}),
		)
		.mockResolvedValueOnce("<html>album page</html>");
	await expect(
		searchMusicBrainz({ artist: "DIIV", title: "ZIRP!" }),
	).resolves.toBe("https://diiv.bandcamp.com/album/zirp");
	expect(vi.mocked(fetch).mock.calls[2][0]).toMatchObject({
		urlParameters: { offset: "100" },
	});
});

test("looks up a matched edition on its own when its group browse leaves it out", async () => {
	const [wanted] = inGroup("group", [release("wanted", "ZIRP!", ["DIIV"])]);
	vi.mocked(fetch)
		.mockResolvedValueOnce(JSON.stringify({ releases: [wanted] }))
		.mockResolvedValueOnce(JSON.stringify({ "release-count": 0, releases: [] }))
		.mockResolvedValueOnce(
			JSON.stringify(
				withLinks(wanted, ["https://diiv.bandcamp.com/album/zirp"]),
			),
		)
		.mockResolvedValueOnce("<html>album page</html>");
	await expect(
		searchMusicBrainz({ artist: "DIIV", title: "ZIRP!" }),
	).resolves.toBe("https://diiv.bandcamp.com/album/zirp");
	expect(vi.mocked(fetch).mock.calls[2][0]).toMatchObject({
		url: "https://musicbrainz.org/ws/2/release/wanted",
	});
});

test("skips the link lookup when no release matches", async () => {
	vi.mocked(fetch).mockResolvedValueOnce(
		JSON.stringify({ releases: [release("abc", "Other", ["DIIV"])] }),
	);
	await expect(
		searchMusicBrainz({ artist: "DIIV", title: "ZIRP!" }),
	).resolves.toBeUndefined();
	expect(fetch).toHaveBeenCalledTimes(1);
});

test("retries at the normal request spacing when MusicBrainz declines a request", async () => {
	vi.mocked(sleep).mockClear();
	vi.mocked(fetch)
		.mockRejectedValueOnce(new Error("HTTP 503: Service Unavailable"))
		.mockResolvedValueOnce(JSON.stringify({ releases: [] }));
	await expect(
		searchMusicBrainz({ artist: "DIIV", title: "ZIRP!" }),
	).resolves.toBeUndefined();
	expect(fetch).toHaveBeenCalledTimes(2);
	for (const [waitMs] of vi.mocked(sleep).mock.calls) {
		expect(waitMs).toBeLessThanOrEqual(1100);
	}
});

test("keeps retrying through a burst of nine declines", async () => {
	for (let declines = 0; declines < 9; declines++) {
		vi.mocked(fetch).mockRejectedValueOnce(new Error("HTTP 503"));
	}
	vi.mocked(fetch).mockResolvedValueOnce(JSON.stringify({ releases: [] }));
	await expect(
		searchMusicBrainz({ artist: "DIIV", title: "ZIRP!" }),
	).resolves.toBeUndefined();
	expect(fetch).toHaveBeenCalledTimes(10);
});

test("gives up after MusicBrainz declines ten times", async () => {
	for (let declines = 0; declines < 10; declines++) {
		vi.mocked(fetch).mockRejectedValueOnce(new Error("HTTP 503"));
	}
	await expect(
		searchMusicBrainz({ artist: "DIIV", title: "ZIRP!" }),
	).rejects.toThrow("HTTP 503");
	expect(fetch).toHaveBeenCalledTimes(10);
});

test("doesn't retry other errors", async () => {
	vi.mocked(fetch).mockRejectedValueOnce(new Error("HTTP 400"));
	await expect(
		searchMusicBrainz({ artist: "DIIV", title: "ZIRP!" }),
	).rejects.toThrow("HTTP 400");
	expect(fetch).toHaveBeenCalledTimes(1);
});
