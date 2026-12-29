// @vitest-environment jsdom
// @vitest-environment-options {"url": "https://rateyourmusic.com/artist/abigor/"}

import { beforeEach, expect, it, vi } from "vitest";
import { fetchInPage } from "~/shared/utils/fetch";
import { main } from "./app";

vi.mock("~/shared/utils/fetch", () => ({ fetchInPage: vi.fn() }));

vi.mock("~/shared/utils/dom", () => ({
	waitForDocumentReady: vi.fn().mockResolvedValue(undefined),
}));

const saved = vi.hoisted(() => new Map<string, unknown>());
vi.mock("~/shared/utils/storage", () => ({
	get: vi.fn((key: string) => Promise.resolve(saved.get(key))),
	getAll: vi.fn(() => Promise.resolve(Object.fromEntries(saved))),
	set: vi.fn((key: string, value: unknown) => {
		saved.set(key, value);
		return Promise.resolve();
	}),
	remove: vi.fn((key: string) => {
		saved.delete(key);
		return Promise.resolve();
	}),
}));

const isListHidden = () =>
	document.getElementById("ebr-artist-top-songs-hide") !== null;

const profileSong = (
	slug: string,
	title: string,
	rating: string,
	count: string,
) => `
	<li class="page_artist_songs_song">
		<span class="page_artist_songs_song_info">
			<a class="song " href="https://rateyourmusic.com/song/abigor/${slug}/">
				<span class="ui_name_locale "><span class="ui_name_locale_original">${title}</span></span>
			</a>
		</span>
		<span class="has_tip page_artist_songs_song_stats">
			<span class="page_artist_tracks_track_stats_scores">
				<span class="page_artist_tracks_track_stats_score_star pipe_separated">
					<img alt="star" class="metadata-star">
					<div class="page_artist_tracks_track_stats_rating pipe_separated">${rating}</div>
				</span>
				<div class="page_artist_tracks_track_stats_count pipe_separated">${count}</div>
			</span>
		</span>
	</li>`;

const chartSong = (
	slug: string,
	title: string,
	rating: string,
	count: string,
) => `
	<div class="page_charts_section_charts_item object_song">
		<a class="page_charts_section_charts_item_image_link" href="https://rateyourmusic.com/song/abigor/${slug}/"></a>
		<div class="page_charts_section_charts_item_title">
			<a class="page_charts_section_charts_item_link song" href="https://rateyourmusic.com/song/abigor/${slug}/">
				<span class="ui_name_locale "><span class="ui_name_locale_original">${title}</span></span>
			</a>
		</div>
		<div class="page_charts_section_charts_item_credited_text">
			<a class="artist" href="https://rateyourmusic.com/artist/abigor">Abigor</a>
		</div>
		<div class="page_charts_section_charts_item_stats compact">
			<span class="page_charts_section_charts_item_stats_ratings">
				<span class="page_charts_section_charts_item_details_average_num">${rating}</span>
				<span class="page_charts_section_charts_item_details_ratings">
					/ <span class="abbr has_tip"> ${count} </span>
				</span>
			</span>
		</div>
	</div>`;

const respond = (html: string) =>
	vi.mocked(fetchInPage).mockResolvedValue(html);

const songs = () =>
	[...document.querySelectorAll(".page_artist_songs_song")].map((song) => ({
		title: song.querySelector("a.song")?.textContent.trim(),
		href: song.querySelector<HTMLAnchorElement>("a.song")?.href,
		rating: song
			.querySelector(".page_artist_tracks_track_stats_rating")
			?.textContent.trim(),
		count: song
			.querySelector(".page_artist_tracks_track_stats_count")
			?.textContent.trim(),
	}));

beforeEach(() => {
	saved.clear();
	vi.mocked(fetchInPage).mockReset();
	document.getElementById("ebr-artist-top-songs-hide")?.remove();
	vi.useRealTimers();
	window.history.replaceState({}, "", "/artist/abigor/");
	document.body.innerHTML = `
		<div class="page_artist_section_song_guide">
			<span class="highlighted"><i class="fa fa-caret-down"></i> Popularity</span> <span>|</span> <span class=""><a href="https://rateyourmusic.com/charts/top/song/all-time/a:abigor/">Top songs</a></span>
		</div>
		<div class="page_artist_section_songs">
			<ul class="page_artist_songs">
				${profileSong("unleashed-axe-age", "Unleashed Axe-Age", "4.2", "223")}
				${profileSong("scars-in-the-landscape-of-god", "Scars in the Landscape of God", "4.2", "219")}
			</ul>
		</div>`;
});

it("replaces popular songs with chart songs and swaps the header", async () => {
	respond(
		chartSong("the-dark-kiss", "The Dark Kiss", "4.23", "210") +
			chartSong("the-dark-kiss", "The Dark Kiss", "4.23", "210") +
			chartSong("dornen", "Dornen", "4.20", "200") +
			chartSong("extra", "Extra", "4.10", "90"),
	);

	await main();

	expect(fetchInPage).toHaveBeenCalledWith({
		url: "https://rateyourmusic.com/charts/top/song/all-time/a:abigor/",
		credentials: "include",
	});
	expect(songs()).toEqual([
		{
			title: "The Dark Kiss",
			href: "https://rateyourmusic.com/song/abigor/the-dark-kiss/",
			rating: "4.23",
			count: "210",
		},
		{
			title: "Dornen",
			href: "https://rateyourmusic.com/song/abigor/dornen/",
			rating: "4.20",
			count: "200",
		},
	]);

	const guide = document.querySelector(".page_artist_section_song_guide")!;
	const active = guide.querySelector(".highlighted")!;
	expect(active.textContent.trim()).toBe("Top songs");
	expect(active.querySelector("a")).toBeNull();
	expect(active.querySelector("i.fa-caret-down")).not.toBeNull();
	const popularity = [...guide.querySelectorAll("a")];
	expect(popularity).toHaveLength(1);
	expect(popularity[0].textContent).toBe("Popularity");
	expect(popularity[0].href).toBe(
		"https://rateyourmusic.com/charts/popular/song/all-time/a:abigor/",
	);
});

it("hides the popular list and shows a loader until the chart loads", async () => {
	let resolve!: (html: string) => void;
	vi.mocked(fetchInPage).mockReturnValue(
		new Promise<string>((done) => (resolve = done)),
	);

	const running = main();
	expect(isListHidden()).toBe(true);
	await vi.waitFor(() =>
		expect(
			document.querySelector(".ebr-artist-top-songs-loading"),
		).not.toBeNull(),
	);

	resolve(chartSong("dornen", "Dornen", "4.20", "200"));
	await running;
	expect(document.querySelector(".ebr-artist-top-songs-loading")).toBeNull();
	expect(isListHidden()).toBe(false);
	expect(songs().map(({ title }) => title)).toEqual(["Dornen"]);
});

it("reuses cached chart songs for a week", async () => {
	vi.useFakeTimers({ toFake: ["Date"] });
	respond(chartSong("dornen", "Dornen", "4.20", "200"));
	const html = document.body.innerHTML;
	await main();
	expect(fetchInPage).toHaveBeenCalledOnce();

	document.body.innerHTML = html;
	vi.setSystemTime(Date.now() + 6 * 24 * 60 * 60 * 1000);
	await main();
	expect(fetchInPage).toHaveBeenCalledOnce();
	expect(songs().map(({ title }) => title)).toEqual(["Dornen"]);

	document.body.innerHTML = html;
	vi.setSystemTime(Date.now() + 2 * 24 * 60 * 60 * 1000);
	await main();
	expect(fetchInPage).toHaveBeenCalledTimes(2);
});

it("keeps the popular list hidden and shows an error when loading fails", async () => {
	respond("<div>No results</div>");

	await expect(main()).rejects.toThrow("No songs found");
	expect(isListHidden()).toBe(true);
	expect(document.querySelector(".ebr-artist-top-songs-loading")).toBeNull();
	const error = document.querySelector(".ebr-artist-top-songs-error")!;
	expect(error.textContent).toContain("Could not load top songs.");
	expect(error.querySelector("a")?.href).toBe(
		"https://rateyourmusic.com/charts/top/song/all-time/a:abigor/",
	);
	expect(saved.size).toBe(0);
});
