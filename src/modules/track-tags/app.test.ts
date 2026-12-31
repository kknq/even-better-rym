// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
	values: new Map<string, unknown>(),
	fetch:
		vi.fn<
			(request: {
				url?: string;
				method?: string;
				body?: string;
			}) => Promise<string>
		>(),
	get: vi.fn(),
	set: vi.fn(),
	onDemand: vi.fn(),
	content: vi.fn(),
	displayScenes: vi.fn(),
}));
vi.mock("~/shared/utils/cache", () => ({ get: mocks.get, set: mocks.set }));
vi.mock("~/shared/utils/fetch", () => ({ fetchInPage: mocks.fetch }));
vi.mock("~/shared/utils/dom", () => ({
	waitForDocumentReady: () => Promise.resolve(),
}));
vi.mock("./settings", () => ({
	getLoadOnDemand: mocks.onDemand,
	getTrackTagContent: mocks.content,
	getDisplayScenesAndMovements: mocks.displayScenes,
}));

import { main } from "./app";

const assignment = (id: string, html: string) =>
	`document.getElementById('${id}').innerHTML = '${html}';`;
const page = `<script>var login_token = 'example';</script>
	<ul class="trackselector"><li class="trackselect_btn" id="trackselect_btn_1"><span class="tracknum">1</span> First</li></ul>`;
const genres =
	assignment(
		"genreListlg123",
		'<div class="genrea"><a class="genre" href="/genre/rock/">Rock</a></div>',
	) + assignment("genreListls123", "");
const descriptors = assignment(
	"descriptorListl123",
	'<div class="descriptora"><table><tr><td><div>energetic</div></td></tr></table></div>',
);
const track = `<li class="track"><div class="tracklist_title"><a class="song" href="/song/artist/first/">First</a></div></li>`;
const release = `<a href="/rgenre/set?album_id=123">Genres</a>
	<div class="section_tracklisting"><div class="release_page_header"><h2>Track listing</h2><div class="track_credit_show_link">Show track credits</div></div><ul id="tracks">${track}</ul></div>
	<div class="section_tracklisting"><div class="release_page_header"><h2>Track listing</h2><div class="track_credit_show_link">Show track credits</div></div><ul id="tracks_mobile">${track}</ul></div>`;
const issueTrack = `<li class="track"><div class="tracklist_line"><span class="tracklist_title"><span><span itemprop="name"><span class="rendered_text">First</span></span><span class="tracklist_duration">3:57</span></span></span></div></li>`;
const issueRelease = release.replaceAll(
	track,
	`${issueTrack}<li class="track"><span class="tracklist_total">Total length: 3:57</span></li>`,
);
const splitSongs = [
	{ artistId: "21095", artist: "Color Filter", title: "Painter From New York" },
	{ artistId: "14287", artist: "Sweet Trip", title: "Aah! Sealife" },
	{ artistId: "53440", artist: "Junior Varsity KM", title: "Flotation Nation" },
	{ artistId: "37486", artist: "Technicolor", title: "Paper or Plastic?" },
];
const splitTrack = (
	{ artistId, artist, title }: (typeof splitSongs)[number],
	index: number,
) =>
	`<li class="track"><div class="tracklist_title"><span><span class="rendered_text"><a class="artist" title="[Artist${artistId}]">${artist}</a></span><a class="song" href="/song/artist/track-${index}"> - ${title}</a></span></div></li>`;
const splitRelease = `<a href="/rgenre/set?album_id=123">Genres</a>
	<div class="section_tracklisting"><div class="release_page_header"><h2>Track listing</h2></div><ul id="tracks">${splitSongs.map(splitTrack).join("")}</ul></div>
	<div class="section_tracklisting"><div class="release_page_header"><h2>Track listing</h2></div><ul id="tracks_mobile">${splitSongs.map(splitTrack).join("")}</ul></div>`;
const splitVotingPage = `${page.slice(0, page.indexOf("<ul"))}
	<ul class="trackselector">${splitSongs.map(({ artistId, title }, index) => `<li class="trackselect_btn" id="trackselect_btn_${index + 1}"><span class="tracknum">${index + 1}</span> [Artist${artistId}] - ${title}</li>`).join("")}</ul>`;
const song = `<section id="page_song_temp_section_header"><div class="page_song_header_art"></div><div class="page_song_header_main_info"><div class="page_song_header_info"><h2 class="page_song_header_info_artist">Artist</h2>
	<div class="page_song_header_info_genre"><div class="page_song_header_info_genre_item_primary"><a href="/genre/old/">Old genre</a></div></div>
	<div class="page_song_header_info_rest">Song details</div></div></div><div class="page_song_temp_section_media_links"></div></section>
	<div id="my_track_ratings"><div class="track_rating_release_title"><a title="[Album123]"></a></div>
	<ul id="track_ratings">${track.replace('class="track"', 'class="track selected"')}</ul></div>`;

const releaseMetadata = `<table>
	<tr class="release_genres"><th>Genres</th><td><span class="release_pri_genres"><a class="genre" href="/genre/digicore/">Digicore</a>, <a class="genre" href="/genre/j-pop/">J-Pop</a></span></td></tr>
	<tr class="release_genres"><th>Scenes</th><td><span class="release_pri_genres"><a class="genre" href="/genre/japanese-hip-hop/">Japanese Hip Hop</a></span></td></tr>
	<tr class="release_genres"><th>Movements</th><td><span class="release_pri_genres"><a class="genre" href="/genre/alternative-idol/">Alternative Idol</a></span></td></tr>
	</table>`;
const idolGenres =
	assignment(
		"genreListlg123",
		'<div class="genrea"><div><a class="genre" href="/genre/alternative-idol/">Alternative Idol</a></div><p> ⤷ Japanese Idol</p></div>',
	) + assignment("genreListls123", "");

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(new Date("2026-01-01"));
	mocks.values.clear();
	mocks.values.set("track-tags.release-scenes.v1.123", []);
	mocks.fetch.mockReset();
	mocks.onDemand.mockReset().mockResolvedValue(false);
	mocks.content.mockReset().mockResolvedValue("both");
	mocks.displayScenes.mockReset().mockResolvedValue(false);
	mocks.get
		.mockReset()
		.mockImplementation((key: string) =>
			Promise.resolve(mocks.values.get(key)),
		);
	mocks.set.mockReset().mockImplementation((key: string, value: unknown) => {
		mocks.values.set(key, value);
		return Promise.resolve();
	});
	window.history.replaceState({}, "", "/release/album/artist/example/");
	document.body.innerHTML = release;
});

afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe("track tags", () => {
	test.each([
		false,
		true,
	])("uses release movement sections without hierarchy requests (%s)", async (enabled) => {
		mocks.displayScenes.mockResolvedValue(enabled);
		mocks.content.mockResolvedValue("genres");
		document.body.innerHTML = releaseMetadata + release;
		mocks.fetch.mockImplementation(({ method }) =>
			Promise.resolve(method ? idolGenres : page),
		);
		const loading = main();
		await vi.advanceTimersByTimeAsync(3000);
		await loading;
		expect(document.querySelectorAll(".ebr-track-tags")).toHaveLength(
			enabled ? 2 : 0,
		);
		expect(mocks.fetch).toHaveBeenCalledTimes(2);
		expect(mocks.values.get("track-tags.release-scenes.v1.123")).toEqual([
			"/genre/japanese-hip-hop/",
			"/genre/alternative-idol/",
		]);
	});

	test("keeps an item visible when release details list it as both a genre and a movement", async () => {
		mocks.content.mockResolvedValue("genres");
		document.body.innerHTML =
			releaseMetadata.replace(
				">Digicore</a>",
				'>Digicore</a>, <a class="genre" href="/genre/alternative-idol/">Alternative Idol</a>',
			) + release;
		mocks.fetch.mockImplementation(({ method }) =>
			Promise.resolve(method ? idolGenres : page),
		);
		const loading = main();
		await vi.advanceTimersByTimeAsync(3000);
		await loading;
		expect(document.querySelector(".ebr-track-tags")?.textContent).toBe(
			"Alternative Idol",
		);
		expect(mocks.fetch).toHaveBeenCalledTimes(2);
	});

	test("reuses release-page classifications on song pages without additional requests", async () => {
		mocks.content.mockResolvedValue("genres");
		document.body.innerHTML = releaseMetadata + release;
		mocks.fetch.mockImplementation(({ method }) =>
			Promise.resolve(method ? idolGenres : page),
		);
		const loading = main();
		await vi.advanceTimersByTimeAsync(3000);
		await loading;
		window.history.replaceState({}, "", "/song/artist/first/");
		document.body.innerHTML = song;
		await main();
		expect(mocks.fetch).toHaveBeenCalledTimes(2);
		expect(document.querySelector(".ebr-track-tags")?.textContent).toBe(
			"No accepted genres for this track.",
		);
	});

	test("loads a song's release once and caches its scene classifications", async () => {
		mocks.content.mockResolvedValue("genres");
		mocks.values.delete("track-tags.release-scenes.v1.123");
		window.history.replaceState({}, "", "/song/artist/first/");
		const songWithRelease = song.replace(
			'title="[Album123]"',
			'title="[Album123]" href="/release/album/artist/example/"',
		);
		document.body.innerHTML = songWithRelease;
		mocks.fetch.mockImplementation(({ url, method }) => {
			if (url?.includes("/release/"))
				return Promise.resolve(releaseMetadata + release);
			return Promise.resolve(method ? idolGenres : page);
		});
		const first = main();
		await vi.advanceTimersByTimeAsync(4000);
		await first;
		expect(mocks.fetch).toHaveBeenCalledTimes(3);
		expect(document.querySelector(".ebr-track-tags")?.textContent).toBe(
			"No accepted genres for this track.",
		);
		document.body.innerHTML = songWithRelease;
		await main();
		expect(mocks.fetch).toHaveBeenCalledTimes(3);
		expect(document.querySelector(".ebr-track-tags")?.textContent).toBe(
			"No accepted genres for this track.",
		);
	});

	test("reports a blocked release page without caching scene classifications", async () => {
		mocks.content.mockResolvedValue("genres");
		mocks.values.delete("track-tags.release-scenes.v1.123");
		window.history.replaceState({}, "", "/song/artist/first/");
		document.body.innerHTML = song.replace(
			'title="[Album123]"',
			'title="[Album123]" href="/release/album/artist/example/"',
		);
		vi.spyOn(console, "error").mockImplementation(() => undefined);
		mocks.fetch.mockImplementation(({ url, method }) => {
			if (url?.includes("/release/"))
				return Promise.resolve("<h1>Just a moment...</h1>");
			return Promise.resolve(method ? idolGenres : page);
		});
		const loading = main();
		await vi.advanceTimersByTimeAsync(4000);
		await loading;
		expect(mocks.values.has("track-tags.release-scenes.v1.123")).toBe(false);
		expect(
			document.querySelector(".ebr-track-tags-status")?.textContent,
		).toContain("release page");
		expect(
			document.querySelector(".ebr-track-tags-status button")?.textContent,
		).toBe("Retry");
	});

	test.each([
		"/release/album/artist/example/lists/",
		"/release/album/artist/example/reviews/2/",
	])("loads tags from the return banner's release on %s", async (path) => {
		mocks.content.mockResolvedValue("genres");
		mocks.values.delete("track-tags.release-scenes.v1.123");
		window.history.replaceState({}, "", path);
		document.body.innerHTML = `<div class="return_banner"><a href="/release/album/artist/example/">Return to full details for </a><a title="[Album123]" href="/release/album/artist/example/" class="album">Example</a></div>
			<div class="review_body"><a title="[Album999]" href="/release/album/other/">Other</a></div>
			${release.replace('<a href="/rgenre/set?album_id=123">Genres</a>', "")}`;
		mocks.fetch.mockImplementation(({ url, method }) => {
			if (url?.includes("/release/"))
				return Promise.resolve(releaseMetadata + release);
			return Promise.resolve(method ? genres : page);
		});
		const loading = main();
		await vi.advanceTimersByTimeAsync(4000);
		await loading;
		expect(
			mocks.fetch.mock.calls.map(([request]) => request.url ?? request.method),
		).toEqual([
			`${location.origin}/rgenre/set?album_id=123`,
			`${location.origin}/go/process`,
			`${location.origin}/release/album/artist/example/`,
		]);
		expect(mocks.values.get("track-tags.release-scenes.v1.123")).toEqual([
			"/genre/japanese-hip-hop/",
			"/genre/alternative-idol/",
		]);
		const tags = document.querySelectorAll(".ebr-track-tags");
		expect(tags).toHaveLength(2);
		for (const tag of tags) expect(tag.textContent).toBe("Rock");
	});

	test.each([
		["release", false],
		["release", true],
		["song", false],
		["song", true],
	] as const)("applies the scenes preference on %s pages (%s)", async (pageType, enabled) => {
		mocks.displayScenes.mockResolvedValue(enabled);
		mocks.values.set("track-tags.v1.index.123", [{ id: "1", title: "First" }]);
		mocks.values.set("track-tags.v3.123.1.genres", {
			primary: [
				{ name: "Scene", path: "/genre/scene/", isScene: true },
				{ name: "Dariacore", path: "/genre/dariacore/", isScene: false },
			],
			secondary: [
				{ name: "Movement", path: "/genre/movement/", isScene: true },
				{ name: "J-Pop", path: "/genre/j-pop/", isScene: false },
			],
		});
		mocks.values.set("track-tags.v3.123.1.descriptors", {
			descriptors: ["warm"],
		});
		if (pageType === "song") {
			window.history.replaceState({}, "", "/song/artist/first/");
			document.body.innerHTML = song;
		}
		await main();
		for (const container of document.querySelectorAll(".ebr-track-tags")) {
			expect(
				container.querySelector(".ebr-track-tags-primary")?.textContent,
			).toBe(enabled ? "Scene, Dariacore" : "Dariacore");
			expect(
				container.querySelector(".ebr-track-tags-secondary")?.textContent,
			).toBe(enabled ? "Movement, J-Pop" : "J-Pop");
			expect(
				container.querySelector(".ebr-track-tags-descriptors")?.textContent,
			).toBe("warm");
		}
		expect(document.querySelectorAll(".ebr-track-tags")).toHaveLength(
			pageType === "song" ? 1 : 2,
		);
		expect(mocks.fetch).not.toHaveBeenCalled();
	});

	test.each([
		["both", "genres and descriptors"],
		["genres", "genres"],
		["descriptors", "descriptors"],
	] as const)("toggles %s visibility in both release layouts", async (content, label) => {
		mocks.content.mockResolvedValue(content);
		mocks.values.set("track-tags.v1.index.123", [{ id: "1", title: "First" }]);
		mocks.values.set("track-tags.v3.123.1", {
			primary: [{ name: "Rock", path: "/genre/rock/", isScene: false }],
			secondary: [{ name: "Folk", path: "/genre/folk/", isScene: false }],
			descriptors: ["warm"],
		});
		await main();
		const style = document.createElement("style");
		style.textContent = readFileSync(
			"src/modules/track-tags/track-tags.css",
			"utf8",
		);
		document.head.append(style);
		const buttons = [
			...document.querySelectorAll<HTMLButtonElement>(
				".ebr-track-tags-visibility",
			),
		];
		expect(buttons).toHaveLength(2);
		expect(
			buttons.map((button) => button.getAttribute("aria-controls")),
		).toEqual(["tracks", "tracks_mobile"]);
		expect(buttons[0].nextElementSibling?.className).toBe(
			"track_credit_show_link",
		);
		expect(buttons[0].textContent).toBe(`Hide ${label}`);
		buttons[0].click();
		for (const section of document.querySelectorAll(".section_tracklisting")) {
			expect(section.classList.contains("ebr-track-tags-hidden")).toBe(true);
		}
		for (const tags of document.querySelectorAll(".track > .ebr-track-tags")) {
			expect(getComputedStyle(tags).display).toBe("none");
		}
		for (const button of buttons) {
			expect(button.textContent).toBe(`Show ${label}`);
			expect(button.getAttribute("aria-expanded")).toBe("false");
		}
		buttons[1].click();
		expect(document.querySelector(".ebr-track-tags-hidden")).toBeNull();
		for (const tags of document.querySelectorAll(".track > .ebr-track-tags")) {
			expect(getComputedStyle(tags).display).not.toBe("none");
		}
		expect(buttons[0].getAttribute("aria-expanded")).toBe("true");
		expect(mocks.fetch).not.toHaveBeenCalled();
		style.remove();
	});

	test("aligns visibility controls to the right without track credits", async () => {
		document.body.innerHTML = splitRelease.replaceAll(
			"<h2>Track listing</h2>",
			'<h2>Track listing</h2><i class="fa fa-star sponsor-star"></i>',
		);
		mocks.onDemand.mockResolvedValue(true);
		await main();
		const style = document.createElement("style");
		style.textContent = readFileSync(
			"src/modules/track-tags/track-tags.css",
			"utf8",
		);
		document.head.append(style);
		for (const button of document.querySelectorAll(
			".ebr-track-tags-visibility",
		)) {
			expect(button.previousElementSibling?.className).toBe(
				"fa fa-star sponsor-star",
			);
			expect(button.nextElementSibling).toBeNull();
			expect(getComputedStyle(button).marginLeft).toBe("auto");
		}
		style.remove();
	});

	test("keeps tracks hidden when loading finishes after the visibility toggle", async () => {
		mocks.fetch.mockImplementation(
			(request: { method?: string; body?: string }) =>
				Promise.resolve(
					!request.method
						? page
						: new URLSearchParams(request.body)
									.get("action")
									?.startsWith("RefreshGenre2|")
							? genres
							: descriptors,
				),
		);
		const loading = main();
		await vi.advanceTimersByTimeAsync(0);
		document
			.querySelector<HTMLButtonElement>(".ebr-track-tags-visibility")
			?.click();
		await vi.advanceTimersByTimeAsync(3000);
		await loading;
		expect(
			document.querySelectorAll(
				".ebr-track-tags-hidden .track > .ebr-track-tags",
			),
		).toHaveLength(2);
		expect(
			document.querySelector(".ebr-track-tags-visibility")?.textContent,
		).toBe("Show genres and descriptors");
	});

	test("keeps secondary genres normal-weight and descriptors in the text color", async () => {
		mocks.values.set("track-tags.v1.index.123", [{ id: "1", title: "First" }]);
		mocks.values.set("track-tags.v3.123.1", {
			primary: [{ name: "Rock", path: "/genre/rock/", isScene: false }],
			secondary: [{ name: "Folk", path: "/genre/folk/", isScene: false }],
			descriptors: ["warm"],
		});
		await main();
		const style = document.createElement("style");
		style.textContent = readFileSync(
			"src/modules/track-tags/track-tags.css",
			"utf8",
		);
		document.head.append(style);
		const secondary = document.querySelector(".ebr-track-tags-secondary a");
		const primary = document.querySelector(".ebr-track-tags-primary a");
		const descriptor = document.querySelector(".ebr-track-tags-descriptors a");
		const descriptorLine = descriptor?.parentElement;
		if (!secondary || !primary || !descriptor || !descriptorLine)
			throw new Error("Missing track tag links");
		expect(getComputedStyle(secondary).fontWeight).not.toBe("600");
		expect(getComputedStyle(secondary).fontWeight).not.toBe("bold");
		expect(getComputedStyle(primary).fontWeight).toBe("bold");
		expect(getComputedStyle(descriptor).color).toBe(
			getComputedStyle(descriptorLine).color,
		);
		expect(descriptor.getAttribute("href")).toContain("/charts/");
		style.remove();
	});

	test("matches split-release tracks when RYM prefixes artist IDs", async () => {
		window.history.replaceState({}, "", "/release/ep/artist/drum-and-bliss/");
		document.body.innerHTML = splitRelease;
		mocks.fetch.mockImplementation(
			(request: { method?: string; body?: string }) => {
				if (!request.method) return Promise.resolve(splitVotingPage);
				const action = new URLSearchParams(request.body).get("action");
				return Promise.resolve(
					action?.startsWith("RefreshGenre2|") ? genres : descriptors,
				);
			},
		);

		const loading = main();
		await vi.advanceTimersByTimeAsync(12_000);
		await loading;

		expect(mocks.fetch).toHaveBeenCalledTimes(9);
		expect(mocks.values.get("track-tags.v1.index.123")).toEqual(
			splitSongs.map(({ artistId, title }, index) => ({
				id: String(index + 1),
				title: `[Artist${artistId}] - ${title}`,
			})),
		);
		expect(
			document.querySelectorAll("#tracks > .track > .ebr-track-tags"),
		).toHaveLength(4);
		expect(
			document.querySelectorAll("#tracks_mobile > .track > .ebr-track-tags"),
		).toHaveLength(4);
		for (const tags of document.querySelectorAll(".track > .ebr-track-tags")) {
			expect(tags.textContent).toBe("Rockenergetic");
		}
		const actions = mocks.fetch.mock.calls
			.slice(1)
			.map(([request]) => new URLSearchParams(request.body).get("action"));
		expect(actions).toEqual(
			splitSongs.flatMap((_, index) => [
				`RefreshGenre2|example|123|l|g|${index + 1}`,
				`RefreshDescriptor2|example|123|l|${index + 1}`,
			]),
		);
	});

	test("loads the primary release's tags for an issue with unlinked track titles", async () => {
		window.history.replaceState({}, "", "/release/album/artist/example-2/");
		document.body.innerHTML = issueRelease;
		mocks.fetch
			.mockResolvedValueOnce(page)
			.mockResolvedValueOnce(genres)
			.mockResolvedValueOnce(descriptors);

		const loading = main();
		await vi.advanceTimersByTimeAsync(3000);
		await loading;

		expect(mocks.fetch).toHaveBeenNthCalledWith(
			1,
			expect.objectContaining({
				url: `${location.origin}/rgenre/set?album_id=123`,
			}),
		);
		for (const id of ["tracks", "tracks_mobile"]) {
			expect(
				document.querySelector(`#${id} > .track > .ebr-track-tags`)
					?.textContent,
			).toBe("Rockenergetic");
		}
		expect(document.querySelectorAll(".ebr-track-tags")).toHaveLength(2);
	});

	test("skips section headings and matches numbered work references", async () => {
		const heading = (title: string) =>
			`<li class="track"><span class="tracklist_num"></span><span class="tracklist_title"><span class="rendered_text"><b>${title}</b></span></span></li>`;
		const work = `<li class="track"><span class="tracklist_num">2</span><span class="tracklist_title"><span class="rendered_text"><b>Secret Piece</b></span><a class="tracks_work_link work" href="/work/secret-piece/">work</a></span></li>`;
		document.body.innerHTML = release.replaceAll(
			track,
			`${heading("Act I")}${track}${heading("Act II")}${work}`,
		);
		const votingPage = page.replace(
			"</ul>",
			'<li class="trackselect_btn" id="trackselect_btn_2"><span class="tracknum">2</span> [Work259027] <span class="duration">(3:41)</span></li></ul>',
		);
		mocks.fetch.mockImplementation(({ method, body }) =>
			Promise.resolve(
				!method
					? votingPage
					: new URLSearchParams(body)
								.get("action")
								?.startsWith("RefreshGenre2|")
						? genres
						: descriptors,
			),
		);

		const loading = main();
		await vi.advanceTimersByTimeAsync(5000);
		await loading;

		for (const id of ["tracks", "tracks_mobile"]) {
			const rows = document.querySelectorAll(`#${id} > .track`);
			expect(
				Array.from(
					rows,
					(row) => row.querySelector(".ebr-track-tags")?.textContent,
				),
			).toEqual([undefined, "Rockenergetic", undefined, "Rockenergetic"]);
		}
		expect(document.querySelector(".ebr-track-tags-status")?.textContent).toBe(
			"",
		);
		expect(mocks.fetch).toHaveBeenCalledTimes(5);
	});

	test("does not match a work reference to a different numbered track", async () => {
		document.body.innerHTML = release.replaceAll(
			track,
			`<li class="track"><span class="tracklist_num">2</span><span class="tracklist_title"><span class="rendered_text">Secret Piece</span><a class="work" href="/work/secret-piece/">work</a></span></li>`,
		);
		const votingPage = page.replace(" First", " [Work259027]");
		mocks.fetch.mockResolvedValue(votingPage);
		vi.spyOn(console, "error").mockImplementation(() => undefined);

		await main();

		expect(mocks.fetch).toHaveBeenCalledTimes(1);
		expect(
			document.querySelector(".ebr-track-tags-status")?.textContent,
		).toContain("does not match");
	});

	test("loads tags for the original tracks of an issue with a bonus disc", async () => {
		window.history.replaceState({}, "", "/release/album/artist/example-2/");
		const numberedTrack = (number: string, title: string) =>
			issueTrack
				.replace(
					'<span class="tracklist_title">',
					`<span class="tracklist_num">${number}</span><span class="tracklist_title">`,
				)
				.replace(">First<", `>${title}<`);
		document.body.innerHTML = issueRelease.replaceAll(
			issueTrack,
			numberedTrack("1.1", "First") +
				numberedTrack("1.2", "Second") +
				numberedTrack("", "<b>Bonus CD</b>") +
				numberedTrack("2.1", "Bonus track"),
		);
		const votingPage = page.replace(
			"</ul>",
			'<li class="trackselect_btn" id="trackselect_btn_7"><span class="tracknum">2</span> Second</li></ul>',
		);
		mocks.fetch
			.mockResolvedValueOnce(votingPage)
			.mockResolvedValueOnce(genres)
			.mockResolvedValueOnce(descriptors)
			.mockResolvedValueOnce(
				genres.replace("/rock/", "/pop/").replace(">Rock<", ">Pop<"),
			)
			.mockResolvedValueOnce(descriptors.replace("energetic", "warm"));

		const loading = main();
		await vi.advanceTimersByTimeAsync(5000);
		await loading;

		const actions = mocks.fetch.mock.calls
			.slice(1)
			.map(([request]) => new URLSearchParams(request.body).get("action"));
		expect(actions).toEqual([
			"RefreshGenre2|example|123|l|g|1",
			"RefreshDescriptor2|example|123|l|1",
			"RefreshGenre2|example|123|l|g|7",
			"RefreshDescriptor2|example|123|l|7",
		]);
		for (const id of ["tracks", "tracks_mobile"]) {
			const rows = document.querySelectorAll(`#${id} > .track`);
			expect(
				Array.from(
					rows,
					(row) => row.querySelector(".ebr-track-tags")?.textContent,
				),
			).toEqual(["Rockenergetic", "Popwarm", undefined, undefined, undefined]);
		}
		expect(document.querySelector(".ebr-track-tags-status")?.textContent).toBe(
			"Only tracks listed on RYM's voting page are tagged.",
		);
	});

	test.each([
		"genres",
		"descriptors",
	] as const)("requests only %s, then reuses that cache when both are selected", async (content) => {
		mocks.content.mockResolvedValue(content);
		mocks.fetch.mockImplementation(
			(request: { method?: string; body?: string }) =>
				Promise.resolve(
					!request.method
						? page
						: new URLSearchParams(request.body)
									.get("action")
									?.startsWith("RefreshGenre2|")
							? genres
							: descriptors,
				),
		);
		const first = main();
		await vi.advanceTimersByTimeAsync(3000);
		await first;
		expect(mocks.fetch).toHaveBeenCalledTimes(2);
		const action = new URLSearchParams(mocks.fetch.mock.calls[1][0].body).get(
			"action",
		);
		expect(action).toContain(
			content === "genres" ? "RefreshGenre2|" : "RefreshDescriptor2|",
		);
		expect(
			document.querySelector(".track > .ebr-track-tags")?.textContent,
		).toBe(content === "genres" ? "Rock" : "energetic");

		window.history.replaceState({}, "", "/song/artist/first/");
		document.body.innerHTML = song;
		mocks.content.mockResolvedValue("both");
		const second = main();
		await vi.advanceTimersByTimeAsync(3000);
		await second;
		expect(mocks.fetch).toHaveBeenCalledTimes(4);
		expect(
			new URLSearchParams(mocks.fetch.mock.calls[3][0].body).get("action"),
		).toContain(
			content === "genres" ? "RefreshDescriptor2|" : "RefreshGenre2|",
		);
		expect(
			document.querySelector(".page_song_header_info > .ebr-track-tags")
				?.textContent,
		).toBe("Rockenergetic");
	});

	test("keeps the original song genre when loading only descriptors", async () => {
		mocks.content.mockResolvedValue("descriptors");
		mocks.values.set("track-tags.v1.index.123", [{ id: "1", title: "First" }]);
		mocks.values.set("track-tags.v3.123.1", {
			primary: [{ name: "Rock", path: "/genre/rock/", isScene: false }],
			secondary: [],
			descriptors: ["warm"],
		});
		window.history.replaceState({}, "", "/song/artist/first/");
		document.body.innerHTML = song;
		await main();
		const original = document.querySelector(".page_song_header_info_genre");
		expect(original?.textContent).toBe("Old genre");
		expect(original?.nextElementSibling?.textContent).toBe("warm");
		expect(mocks.fetch).not.toHaveBeenCalled();
	});

	test("keeps successfully fetched genres cached if descriptors fail", async () => {
		mocks.fetch.mockImplementation(
			(request: { method?: string; body?: string }) => {
				if (!request.method) return Promise.resolve(page);
				if (
					new URLSearchParams(request.body)
						.get("action")
						?.startsWith("RefreshGenre2|")
				) {
					return Promise.resolve(genres);
				}
				return Promise.reject(new Error("HTTP 429"));
			},
		);
		vi.spyOn(console, "error").mockImplementation(() => undefined);
		const loading = main();
		await vi.advanceTimersByTimeAsync(3000);
		await loading;
		expect(mocks.values.has("track-tags.v3.123.1.genres")).toBe(true);
		expect(mocks.values.has("track-tags.v3.123.1.descriptors")).toBe(false);
		expect(
			document.querySelector(".ebr-track-tags-status")?.textContent,
		).toContain("HTTP 429");
	});

	test.each([
		"genres",
		"descriptors",
	] as const)("uses the selected content in the on-demand button", async (content) => {
		mocks.content.mockResolvedValue(content);
		mocks.onDemand.mockResolvedValue(true);
		await main();
		expect(document.querySelector(".ebr-track-tags-load")?.textContent).toBe(
			`Load track ${content}`,
		);
		expect(mocks.fetch).not.toHaveBeenCalled();
	});

	test("loads requests sequentially, renders both layouts, and reuses the week-long cache", async () => {
		const times: number[] = [];
		mocks.fetch.mockImplementation(
			(request: { method?: string; body?: string }) => {
				times.push(Date.now());
				if (!request.method) {
					return new Promise((resolve) => setTimeout(() => resolve(page), 300));
				}
				const action = new URLSearchParams(request.body).get("action");
				return Promise.resolve(
					action?.startsWith("RefreshGenre2|") ? genres : descriptors,
				);
			},
		);
		const loading = main();
		await vi.advanceTimersByTimeAsync(0);
		expect(document.querySelector(".ebr-track-tags-spinner")).not.toBeNull();
		await vi.advanceTimersByTimeAsync(3000);
		await loading;
		expect(mocks.fetch).toHaveBeenCalledTimes(3);
		expect(times[1] - times[0]).toBeGreaterThanOrEqual(1050);
		expect(times[2] - times[1]).toBeGreaterThanOrEqual(750);
		expect(mocks.set).toHaveBeenCalledWith(
			"track-tags.v3.123.1.descriptors",
			expect.objectContaining({ descriptors: ["energetic"] }),
			604800000,
		);
		expect(
			[...document.querySelectorAll(".track > .ebr-track-tags")].map(
				(el) => el.textContent,
			),
		).toEqual(["Rockenergetic", "Rockenergetic"]);
		expect(document.querySelector(".ebr-track-tags-spinner")).toBeNull();
		document.body.innerHTML = release;
		await main();
		expect(mocks.fetch).toHaveBeenCalledTimes(3);
	});

	test("uses cached track results on a song page without requesting ratings", async () => {
		mocks.values.set("track-tags.v1.index.123", [{ id: "1", title: "First" }]);
		mocks.values.set("track-tags.v3.123.1", {
			primary: [
				{ name: "Scene", path: "/genre/scene/", isScene: true },
				{ name: "Rock", path: "/genre/rock/", isScene: false },
			],
			secondary: [{ name: "Folk", path: "/genre/folk/", isScene: false }],
			descriptors: ["energetic", "warm"],
		});
		window.history.replaceState({}, "", "/song/artist/first/");
		document.body.innerHTML = song;
		await main();
		const container = document.querySelector(
			".page_song_header_info > .ebr-track-tags",
		);
		expect(
			[...(container?.children ?? [])].map((line) => line.textContent),
		).toEqual(["Rock", "Folk", "energetic, warm"]);
		expect(container?.previousElementSibling?.className).toBe(
			"page_song_header_info_artist",
		);
		expect(container?.nextElementSibling?.className).toBe(
			"ebr-track-tags-status",
		);
		expect(container?.nextElementSibling?.nextElementSibling?.className).toBe(
			"page_song_header_info_rest",
		);
		expect(
			container?.querySelector(".ebr-track-tags-primary")?.textContent,
		).toBe("Rock");
		expect(
			container?.querySelector(".ebr-track-tags-secondary")?.textContent,
		).toBe("Folk");
		expect(document.querySelector(".ebr-track-tags-visibility")).toBeNull();
		expect(document.querySelector(".page_song_header_info_genre")).toBeNull();
		expect(
			document
				.querySelector("#page_song_temp_section_header")
				?.classList.contains("ebr-track-tags-song-header"),
		).toBe(true);
		expect(
			document.querySelector(".page_song_header_info .ebr-track-tags[title]"),
		).toBeNull();
		expect(
			document.querySelector<HTMLAnchorElement>(
				".page_song_header_info .ebr-track-tags-descriptors a",
			)?.href,
		).toBe("https://rateyourmusic.com/charts/top/album/all-time/d:energetic");
		expect(mocks.fetch).not.toHaveBeenCalled();
	});

	test("renders all non-scene primary and secondary genres and descriptors on release layouts", async () => {
		mocks.values.set("track-tags.v1.index.123", [{ id: "1", title: "First" }]);
		mocks.values.set("track-tags.v3.123.1", {
			primary: [
				{ name: "Scene", path: "/genre/scene/", isScene: true },
				{ name: "Rock", path: "/genre/rock/", isScene: false },
				{ name: "Pop", path: "/genre/pop/", isScene: false },
			],
			secondary: [
				{ name: "Movement", path: "/genre/movement/", isScene: true },
				{ name: "Folk", path: "/genre/folk/", isScene: false },
				{ name: "Jazz", path: "/genre/jazz/", isScene: false },
			],
			descriptors: ["energetic", "warm"],
		});
		await main();
		for (const container of document.querySelectorAll(
			".track > .ebr-track-tags",
		)) {
			expect(container.hasAttribute("title")).toBe(false);
			expect([...container.children].map((line) => line.textContent)).toEqual([
				"Rock, Pop",
				"Folk, Jazz",
				"energetic, warm",
			]);
			expect(
				container.querySelector(".ebr-track-tags-primary")?.textContent,
			).toBe("Rock, Pop");
			expect(
				container.querySelectorAll(".ebr-track-tags-primary a"),
			).toHaveLength(2);
			expect(container.querySelectorAll("a")).toHaveLength(6);
			expect(
				[
					...container.querySelectorAll<HTMLAnchorElement>(
						".ebr-track-tags-descriptors a",
					),
				].map((link) => link.href),
			).toEqual([
				"https://rateyourmusic.com/charts/top/album/all-time/d:energetic",
				"https://rateyourmusic.com/charts/top/album/all-time/d:warm",
			]);
		}
		expect(document.querySelectorAll(".track > .ebr-track-tags")).toHaveLength(
			2,
		);
		expect(mocks.fetch).not.toHaveBeenCalled();
	});

	test.each([
		"release",
		"song",
	])("shares cached track results when navigating from the %s page", async (firstPage) => {
		mocks.fetch.mockImplementation(
			(request: { method?: string; body?: string }) =>
				Promise.resolve(
					!request.method
						? page
						: new URLSearchParams(request.body)
									.get("action")
									?.startsWith("RefreshGenre2|")
							? genres
							: descriptors,
				),
		);
		if (firstPage === "song") {
			window.history.replaceState({}, "", "/song/artist/first/");
			document.body.innerHTML = song;
		}
		const loading = main();
		await vi.advanceTimersByTimeAsync(3000);
		await loading;
		expect(mocks.fetch).toHaveBeenCalledTimes(3);
		expect(mocks.values.has("track-tags.v3.123.1.genres")).toBe(true);
		expect(mocks.values.has("track-tags.v3.123.1.descriptors")).toBe(true);

		if (firstPage === "song") {
			window.history.replaceState({}, "", "/release/album/artist/example/");
			document.body.innerHTML = release;
		} else {
			window.history.replaceState({}, "", "/song/artist/first/");
			document.body.innerHTML = song;
		}
		await main();
		expect(mocks.fetch).toHaveBeenCalledTimes(3);
		expect(document.querySelector(".ebr-track-tags")?.textContent).toBe(
			"Rockenergetic",
		);
	});

	test("keeps the original song genre when a request fails", async () => {
		window.history.replaceState({}, "", "/song/artist/first/");
		document.body.innerHTML = song;
		mocks.fetch.mockRejectedValue(new Error("HTTP 429"));
		vi.spyOn(console, "error").mockImplementation(() => undefined);
		await main();
		expect(
			document.querySelector(".page_song_header_info_genre a")?.textContent,
		).toBe("Old genre");
		expect(
			document
				.querySelector("#page_song_temp_section_header")
				?.classList.contains("ebr-track-tags-song-header"),
		).toBe(false);
		expect(
			document.querySelector(".ebr-track-tags-status")?.textContent,
		).toContain("HTTP 429");
	});

	test("loads only uncached tracks after visiting a song page", async () => {
		const secondTrack = track
			.replaceAll("/first/", "/second/")
			.replaceAll("First", "Second");
		const twoTrackSong = song.replace(
			track.replace('class="track"', 'class="track selected"'),
			`${track.replace('class="track"', 'class="track selected"')}${secondTrack}`,
		);
		const twoTrackRelease = release.replaceAll(track, `${track}${secondTrack}`);
		const twoTrackPage = page.replace(
			"</ul>",
			'<li class="trackselect_btn" id="trackselect_btn_2"><span class="tracknum">2</span> Second</li></ul>',
		);
		mocks.fetch.mockImplementation(
			(request: { method?: string; body?: string }) =>
				Promise.resolve(
					!request.method
						? twoTrackPage
						: new URLSearchParams(request.body)
									.get("action")
									?.startsWith("RefreshGenre2|")
							? genres
							: descriptors,
				),
		);
		window.history.replaceState({}, "", "/song/artist/first/");
		document.body.innerHTML = twoTrackSong;
		const first = main();
		await vi.advanceTimersByTimeAsync(3000);
		await first;
		expect(mocks.fetch).toHaveBeenCalledTimes(3);

		window.history.replaceState({}, "", "/release/album/artist/example/");
		document.body.innerHTML = twoTrackRelease;
		const second = main();
		await vi.advanceTimersByTimeAsync(3000);
		await second;
		expect(mocks.fetch).toHaveBeenCalledTimes(6);
		const actions = mocks.fetch.mock.calls
			.slice(3)
			.map(([request]) => new URLSearchParams(request.body).get("action"))
			.filter((action): action is string => !!action);
		expect(actions).toHaveLength(2);
		expect(actions.every((action) => action.endsWith("|2"))).toBe(true);
		expect(document.querySelectorAll(".track > .ebr-track-tags")).toHaveLength(
			4,
		);
	});

	test("stops processing later tracks when a request fails", async () => {
		const secondTrack = track
			.replaceAll("/first/", "/second/")
			.replaceAll("First", "Second");
		document.body.innerHTML = release.replaceAll(
			track,
			`${track}${secondTrack}`,
		);
		mocks.values.set("track-tags.v1.index.123", [
			{ id: "1", title: "First" },
			{ id: "2", title: "Second" },
		]);
		mocks.fetch.mockRejectedValue(new Error("HTTP 429"));
		vi.spyOn(console, "error").mockImplementation(() => undefined);

		await main();

		expect(mocks.fetch).toHaveBeenCalledTimes(1);
		expect(mocks.get).not.toHaveBeenCalledWith("track-tags.v3.123.2");
		expect(
			document.querySelector(".ebr-track-tags-status")?.textContent,
		).toContain("HTTP 429");
	});

	test("matches song URLs with repeated trailing slashes", async () => {
		window.history.replaceState({}, "", "/song/artist/first////");
		document.body.innerHTML = song;
		mocks.values.set("track-tags.v1.index.123", [{ id: "1", title: "First" }]);
		mocks.values.set("track-tags.v3.123.1", {
			primary: [],
			secondary: [],
			descriptors: ["warm"],
		});

		await main();

		expect(document.querySelector(".ebr-track-tags")?.textContent).toBe("warm");
		expect(mocks.fetch).not.toHaveBeenCalled();
	});

	test("inserts song tags after the artist when RYM has no genre element", async () => {
		mocks.values.set("track-tags.v1.index.123", [{ id: "1", title: "First" }]);
		mocks.values.set("track-tags.v3.123.1", {
			primary: [],
			secondary: [],
			descriptors: ["warm"],
		});
		window.history.replaceState({}, "", "/song/artist/first/");
		document.body.innerHTML = song;
		document.querySelector(".page_song_header_info_genre")?.remove();
		await main();
		const container = document.querySelector(
			".page_song_header_info > .ebr-track-tags",
		);
		expect(container?.previousElementSibling?.className).toBe(
			"page_song_header_info_artist",
		);
		expect(container?.textContent).toBe("warm");
	});

	test("places the song load control after the artist when no genre is present", async () => {
		mocks.onDemand.mockResolvedValue(true);
		window.history.replaceState({}, "", "/song/artist/first/");
		document.body.innerHTML = song;
		document.querySelector(".page_song_header_info_genre")?.remove();

		await main();

		expect(
			document.querySelector(".ebr-track-tags-load")?.parentElement
				?.previousElementSibling?.className,
		).toBe("page_song_header_info_artist");
		expect(mocks.get).not.toHaveBeenCalled();
	});

	test.each([
		"release",
		"song",
	])("on-demand mode waits for a click on %s pages even with cached data", async (pageType) => {
		mocks.onDemand.mockResolvedValue(true);
		mocks.values.set("track-tags.v1.index.123", [{ id: "1", title: "First" }]);
		mocks.values.set("track-tags.v3.123.1", {
			primary: [],
			secondary: [],
			descriptors: ["female vocalist"],
		});
		if (pageType === "song") {
			window.history.replaceState({}, "", "/song/artist/first/");
			document.body.innerHTML = song;
		}
		await main();
		expect(mocks.fetch).not.toHaveBeenCalled();
		expect(mocks.get).not.toHaveBeenCalled();
		expect(document.querySelector(".ebr-track-tags")).toBeNull();
		if (pageType === "song") {
			expect(
				document.querySelector(".page_song_header_info_genre a")?.textContent,
			).toBe("Old genre");
		}
		const buttons = document.querySelectorAll<HTMLButtonElement>(
			".ebr-track-tags-load",
		);
		expect(buttons).toHaveLength(pageType === "song" ? 1 : 2);
		for (const button of buttons) {
			expect(button.className).toBe(
				"btn blue_btn btn_small ebr-track-tags-load",
			);
			if (pageType === "song") {
				expect(button.parentElement?.previousElementSibling?.className).toBe(
					"page_song_header_info_genre",
				);
			} else {
				expect(button.previousElementSibling?.tagName).toBe("H2");
				expect(button.nextElementSibling?.className).toBe(
					"ebr-track-tags-visibility",
				);
			}
		}
		buttons[0].click();
		await vi.advanceTimersByTimeAsync(0);
		expect(
			document.querySelector<HTMLAnchorElement>(".ebr-track-tags-descriptors a")
				?.href,
		).toBe(
			"https://rateyourmusic.com/charts/top/album/all-time/d:female-vocalist",
		);
		expect(document.querySelector(".ebr-track-tags-load")).toBeNull();
		expect(
			document.querySelectorAll(".ebr-track-tags-visibility"),
		).toHaveLength(pageType === "song" ? 0 : 2);
		expect(mocks.fetch).not.toHaveBeenCalled();
	});

	test("on-demand requests start only once and can be retried after failure", async () => {
		mocks.onDemand.mockResolvedValue(true);
		mocks.fetch.mockRejectedValue(new Error("HTTP 429"));
		vi.spyOn(console, "error").mockImplementation(() => undefined);
		await main();
		const buttons = document.querySelectorAll<HTMLButtonElement>(
			".ebr-track-tags-load",
		);
		buttons[0].click();
		buttons[1].click();
		await vi.advanceTimersByTimeAsync(0);
		expect(mocks.fetch).toHaveBeenCalledTimes(1);
		expect(
			document.querySelector(".ebr-track-tags-status")?.textContent,
		).toContain("HTTP 429");
		document
			.querySelector<HTMLButtonElement>(".ebr-track-tags-status button")
			?.click();
		await vi.advanceTimersByTimeAsync(0);
		expect(mocks.fetch).toHaveBeenCalledTimes(2);
	});

	test("on-demand click starts the normal spaced request sequence", async () => {
		mocks.onDemand.mockResolvedValue(true);
		const times: number[] = [];
		mocks.fetch.mockImplementation(
			(request: { method?: string; body?: string }) => {
				times.push(Date.now());
				if (!request.method) return Promise.resolve(page);
				return Promise.resolve(
					new URLSearchParams(request.body)
						.get("action")
						?.startsWith("RefreshGenre2|")
						? genres
						: descriptors,
				);
			},
		);
		await main();
		expect(mocks.fetch).not.toHaveBeenCalled();
		document.querySelector<HTMLButtonElement>(".ebr-track-tags-load")?.click();
		await vi.advanceTimersByTimeAsync(0);
		expect(document.querySelector(".ebr-track-tags-spinner")).not.toBeNull();
		await vi.advanceTimersByTimeAsync(3000);
		expect(mocks.fetch).toHaveBeenCalledTimes(3);
		expect(times[1] - times[0]).toBeGreaterThanOrEqual(750);
		expect(times[2] - times[1]).toBeGreaterThanOrEqual(750);
		expect(
			document.querySelector(".ebr-track-tags-descriptors")?.textContent,
		).toBe("energetic");
	});

	test("surfaces settings failures and allows retry", async () => {
		mocks.onDemand
			.mockRejectedValueOnce(new Error("storage failed"))
			.mockResolvedValue(true);
		vi.spyOn(console, "error").mockImplementation(() => undefined);
		await main();
		expect(
			document.querySelector(".ebr-track-tags-status")?.textContent,
		).toContain("Could not load track tag settings");
		expect(mocks.fetch).not.toHaveBeenCalled();
		document
			.querySelector<HTMLButtonElement>(".ebr-track-tags-status button")
			?.click();
		await vi.advanceTimersByTimeAsync(0);
		expect(document.querySelector(".ebr-track-tags-load")?.textContent).toBe(
			"Load track genres and descriptors",
		);
	});

	test("refreshes old cached results with outdated scene classifications", async () => {
		mocks.values.set("track-tags.v1.index.123", [{ id: "1", title: "First" }]);
		mocks.values.set("track-tags.v2.123.1.genres", {
			primary: [
				{ name: "Dariacore", path: "/genre/dariacore/", isScene: true },
			],
			secondary: [],
		});
		mocks.fetch.mockImplementation(
			(request: { method?: string; body?: string }) =>
				Promise.resolve(
					!request.method
						? page
						: new URLSearchParams(request.body)
									.get("action")
									?.startsWith("RefreshGenre2|")
							? genres
							: descriptors,
				),
		);
		const loading = main();
		await vi.advanceTimersByTimeAsync(3000);
		await loading;
		expect(mocks.fetch).toHaveBeenCalledTimes(3);
		expect(mocks.set).toHaveBeenCalledWith(
			"track-tags.v3.123.1.genres",
			expect.objectContaining({
				primary: [{ name: "Rock", path: "/genre/rock/", isScene: false }],
			}),
			604800000,
		);
	});

	test("surfaces request failures and does not cache them", async () => {
		mocks.fetch.mockRejectedValue(new Error("HTTP 429"));
		const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
		await main();
		expect(
			document.querySelector(".ebr-track-tags-status")?.textContent,
		).toContain("HTTP 429");
		expect(
			document.querySelector(".ebr-track-tags-status button")?.textContent,
		).toBe("Retry");
		expect(
			document.querySelector(".ebr-track-tags-status button")?.className,
		).toBe("btn flat_btn btn_small");
		expect(mocks.set).not.toHaveBeenCalled();
		expect(log).toHaveBeenCalledOnce();
	});

	test.each([
		["release", release.replaceAll(">First</a>", ">Different</a>")],
		[
			"issue",
			issueRelease.replaceAll(
				issueTrack,
				issueTrack.replace(">First<", ">Bonus<") + issueTrack,
			),
		],
	])("refuses to assign votes to a mismatched %s tracklist", async (_, html) => {
		document.body.innerHTML = html;
		mocks.fetch.mockResolvedValue(page);
		vi.spyOn(console, "error").mockImplementation(() => undefined);
		await main();
		expect(
			document.querySelector(".ebr-track-tags-status")?.textContent,
		).toContain("does not match");
		expect(mocks.fetch).toHaveBeenCalledTimes(1);
		expect(mocks.set).not.toHaveBeenCalled();
		expect(document.querySelector(".track > .ebr-track-tags")).toBeNull();
	});
});
