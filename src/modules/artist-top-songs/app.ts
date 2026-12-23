import * as cache from "~/shared/utils/cache";
import { waitForDocumentReady } from "~/shared/utils/dom";

export type TopSong = {
	href: string;
	title: string;
	rating?: string;
	count?: string;
};

const text = (element: Element | null | undefined): string | undefined => {
	const value = element?.textContent.replace(/\s+/g, " ").trim();
	return value === "" ? undefined : value;
};

export const parseTopSongs = (chart: Document): TopSong[] => {
	const songs = new Map<string, TopSong>();
	for (const item of chart.querySelectorAll(
		".page_charts_section_charts_item.object_song",
	)) {
		const link = item.querySelector<HTMLAnchorElement>(
			".page_charts_section_charts_item_title a.song[href]",
		);
		const title = text(link);
		if (!link || !title) continue;
		const url = new URL(link.getAttribute("href") ?? "", location.origin);
		if (url.origin !== location.origin || !url.pathname.startsWith("/song/"))
			continue;

		const stats = item.querySelector(
			".page_charts_section_charts_item_stats_ratings",
		);
		songs.set(url.href, {
			href: url.href,
			title,
			rating: text(
				stats?.querySelector(
					".page_charts_section_charts_item_details_average_num",
				),
			),
			count: text(
				stats?.querySelector(
					".page_charts_section_charts_item_details_ratings .abbr",
				),
			),
		});
	}
	return [...songs.values()];
};

const createSongItem = (
	template: HTMLLIElement | undefined,
	song: TopSong,
): HTMLLIElement => {
	const item = template
		? (template.cloneNode(true) as HTMLLIElement)
		: document.createElement("li");
	item.className = "page_artist_songs_song";

	let link = item.querySelector<HTMLAnchorElement>(
		".page_artist_songs_song_info a.song",
	);
	if (!link) {
		item.replaceChildren();
		const info = document.createElement("span");
		info.className = "page_artist_songs_song_info";
		link = document.createElement("a");
		link.className = "song";
		info.append(link);
		item.append(info);
	}
	link.href = song.href;
	const name = link.querySelector(".ui_name_locale_original");
	if (name) {
		name.textContent = song.title;
		link.querySelector(".ui_name_locale")?.classList.remove("has_tip");
		for (const translated of link.querySelectorAll(".ui_name_locale_language"))
			translated.remove();
	} else {
		link.textContent = song.title;
	}

	const stats = item.querySelector(".page_artist_songs_song_stats");
	const rating = item.querySelector(".page_artist_tracks_track_stats_rating");
	const count = item.querySelector(".page_artist_tracks_track_stats_count");
	if (song.rating && song.count && rating && count) {
		rating.textContent = song.rating;
		count.textContent = song.count;
		for (const element of item.querySelectorAll(".bolded"))
			element.classList.remove("bolded");
	} else {
		stats?.remove();
	}
	return item;
};

const showTopSongs = (list: HTMLUListElement, songs: TopSong[]): void => {
	const original = [
		...list.querySelectorAll<HTMLLIElement>(":scope > .page_artist_songs_song"),
	];
	const limit = original.length || songs.length;
	list.replaceChildren(
		...songs.slice(0, limit).map((song) => createSongItem(original[0], song)),
	);
};

const showTopSongsHeader = (
	guide: HTMLElement,
	topLink: HTMLAnchorElement,
	popularUrl: string,
): void => {
	const active = document.createElement("span");
	active.className = "highlighted";
	const icon = document.createElement("i");
	icon.className = "fa fa-caret-down";
	active.append(icon, ` ${text(topLink) ?? "Top songs"}`);

	const separator = document.createElement("span");
	separator.textContent = "|";

	const popularity = document.createElement("span");
	const link = document.createElement("a");
	link.href = popularUrl;
	link.textContent = "Popularity";
	popularity.append(link);

	guide.replaceChildren(active, " ", separator, " ", popularity);
};

const CACHE_TTL = 7 * 24 * 60 * 60 * 1000;
const HIDE_STYLE_ID = "ebr-artist-top-songs-hide";

const hidePopularSongs = (): void => {
	if (document.getElementById(HIDE_STYLE_ID)) return;
	const style = document.createElement("style");
	style.id = HIDE_STYLE_ID;
	style.textContent =
		".page_artist_section_songs > .page_artist_songs, .page_artist_section_songs > .page_artist_songs_expand { display: none !important; }";
	document.documentElement.append(style);
};

const showSongsSection = (): void => {
	document.getElementById(HIDE_STYLE_ID)?.remove();
};

const createLoader = (): HTMLElement => {
	const loader = document.createElement("div");
	loader.className = "ebr-artist-top-songs-loading";
	loader.setAttribute("role", "status");
	const spinner = document.createElement("span");
	spinner.className = "ebr-artist-top-songs-spinner";
	spinner.setAttribute("aria-hidden", "true");
	loader.append(spinner, "Loading top songs…");
	return loader;
};

const createError = (topUrl: URL): HTMLElement => {
	const error = document.createElement("div");
	error.className = "ebr-artist-top-songs-error";
	error.setAttribute("role", "alert");
	const link = document.createElement("a");
	link.href = topUrl.href;
	link.textContent = "Open the Top songs chart";
	error.append("Could not load top songs. ", link);
	return error;
};

const loadTopSongs = async (topUrl: URL): Promise<TopSong[]> => {
	const key = `artist-top-songs.${topUrl.pathname}`;
	const cached = await cache.get<TopSong[]>(key);
	if (cached && cached.length > 0) return cached;

	const response = await fetch(topUrl.href, { credentials: "include" });
	if (!response.ok) {
		throw new Error(
			`Could not load the artist's Top Songs chart: ${response.status} ${response.statusText}`,
		);
	}
	const songs = parseTopSongs(
		new DOMParser().parseFromString(await response.text(), "text/html"),
	);
	if (songs.length === 0) {
		throw new Error(`No songs found in the Top Songs chart at ${topUrl.href}`);
	}
	await cache.set(key, songs, CACHE_TTL);
	return songs;
};

export async function main(): Promise<void> {
	// Hide before the profile renders so the popularity list never flashes.
	hidePopularSongs();
	let loader: HTMLElement | undefined;
	let keepHidden = false;
	try {
		await waitForDocumentReady();

		const guide = document.querySelector<HTMLElement>(
			".page_artist_section_song_guide",
		);
		const list = document.querySelector<HTMLUListElement>(
			".page_artist_section_songs ul.page_artist_songs",
		);
		const topLink = guide?.querySelector<HTMLAnchorElement>(
			'a[href*="/charts/top/song/"]',
		);
		if (!guide || !list || !topLink) return;

		const topUrl = new URL(topLink.getAttribute("href") ?? "", location.origin);
		if (topUrl.origin !== location.origin) return;
		const popularUrl = new URL(topUrl.href);
		popularUrl.pathname = popularUrl.pathname.replace(
			"/charts/top/",
			"/charts/popular/",
		);

		loader = createLoader();
		list.before(loader);
		let songs: TopSong[];
		try {
			songs = await loadTopSongs(topUrl);
		} catch (error) {
			// Keep the popularity list hidden; the option replaces it entirely.
			loader.replaceWith(createError(topUrl));
			loader = undefined;
			keepHidden = true;
			throw error;
		}

		showTopSongs(list, songs);
		showTopSongsHeader(guide, topLink, popularUrl.href);
	} finally {
		loader?.remove();
		if (!keepHidden) showSongsSection();
	}
}
