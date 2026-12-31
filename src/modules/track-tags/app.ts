import { descriptorChartUrl } from "~/shared/descriptor-chart";
import * as cache from "~/shared/utils/cache";
import { waitForDocumentReady } from "~/shared/utils/dom";
import { fetchInPage } from "~/shared/utils/fetch";
import {
	type DisplayedTrack,
	getReleaseScenePaths,
	matchesTracklist,
	parseVotingPage,
	parseVotingResponse,
	type TrackTags,
	type VotingTrack,
} from "./parse";
import {
	getDisplayScenesAndMovements,
	getLoadOnDemand,
	getTrackTagContent,
	type TrackTagContent,
} from "./settings";

const week = 7 * 24 * 60 * 60 * 1000;
const indexCachePrefix = "track-tags.v1";
const tagsCachePrefix = "track-tags.v3";
const releaseScenesCachePrefix = "track-tags.release-scenes.v1";

type TrackRow = DisplayedTrack & { element: HTMLElement };
type Context = {
	albumId: string;
	rows: TrackRow[];
	lists: TrackRow[][];
	statusHosts: Element[];
	song: boolean;
	releaseUrl?: string;
	selectedIndex?: number;
};

function withoutTrailingSlashes(path: string): string {
	let end = path.length;
	while (end > 0 && path[end - 1] === "/") end--;
	return path.slice(0, end);
}

function getRows(list: Element, includeUnlinked: boolean): TrackRow[] {
	return Array.from(list.querySelectorAll<HTMLElement>(":scope > li.track"))
		.map((element): TrackRow | undefined => {
			const container = element.querySelector(".tracklist_title");
			const number = element
				.querySelector(".tracklist_num")
				?.textContent?.trim();
			if (includeUnlinked && number === "") return undefined;
			const titleElement =
				container?.querySelector("a.song") ??
				(includeUnlinked
					? container?.querySelector(
							".rendered_text:not(:has(a.artist), a.artist *)",
						)
					: undefined);
			const rawTitle = titleElement?.textContent?.trim();
			const title =
				rawTitle && container?.querySelector("a.artist")
					? rawTitle.replace(/^\s*-\s*/, "")
					: rawTitle;
			const workNumber = container?.querySelector("a.work")
				? number
				: undefined;
			return title ? { title, element, workNumber } : undefined;
		})
		.filter((row): row is TrackRow => !!row);
}

function getContext(): Context | undefined {
	if (location.pathname.startsWith("/song/")) {
		const host = document.querySelector(".page_song_header_info");
		if (!host) return undefined;
		const list = document.querySelector("#track_ratings");
		const rows = list ? getRows(list, false) : [];
		const album = document.querySelector<HTMLAnchorElement>(
			'#my_track_ratings .track_rating_release_title a[title^="[Album"]',
		);
		const albumId = /^\[Album(\d+)]$/.exec(
			album?.getAttribute("title") ?? "",
		)?.[1];
		const selectedIndex = rows.findIndex((row) =>
			row.element.classList.contains("selected"),
		);
		const selectedLink = rows[
			selectedIndex
		]?.element.querySelector<HTMLAnchorElement>(".tracklist_title a.song");
		const selectedPath = selectedLink
			? withoutTrailingSlashes(
					new URL(selectedLink.href, location.href).pathname,
				)
			: "";
		const currentPath = withoutTrailingSlashes(location.pathname);
		return {
			albumId: albumId ?? "",
			rows,
			lists: [],
			statusHosts: [host],
			song: true,
			releaseUrl: album?.getAttribute("href") ?? undefined,
			selectedIndex: selectedPath === currentPath ? selectedIndex : -1,
		};
	}
	const lists = Array.from(
		document.querySelectorAll("#tracks, #tracks_mobile"),
		(list) => getRows(list, true),
	).filter((rows) => rows.length > 0);
	if (!lists.length) return undefined;
	const votingId = Array.from(
		document.querySelectorAll<HTMLAnchorElement>(
			'a[href*="/rgenre/set?album_id="]',
		),
	)
		.map((link) =>
			new URL(link.href, location.href).searchParams.get("album_id"),
		)
		.find((id) => id && /^\d+$/.test(id));
	// List and secondary review pages omit the voting links and release
	// classifications, but link back to the release in their return banner.
	const returnLink = votingId
		? null
		: document.querySelector<HTMLAnchorElement>(
				'.return_banner a[title^="[Album"]',
			);
	const albumId =
		votingId ??
		/^\[Album(\d+)]$/.exec(returnLink?.getAttribute("title") ?? "")?.[1];
	const statusHosts = Array.from(
		document.querySelectorAll("#tracks, #tracks_mobile"),
		(list) =>
			list
				.closest(".section_tracklisting")
				?.querySelector(".release_page_header"),
	).filter((host): host is Element => !!host);
	return {
		albumId: albumId ?? "",
		rows: lists[0],
		lists,
		statusHosts,
		song: false,
		releaseUrl: returnLink?.getAttribute("href") ?? undefined,
	};
}

function createStatus(host: Element, song: boolean): HTMLElement {
	const status = document.createElement("div");
	status.className = "ebr-track-tags-status";
	status.setAttribute("role", "status");
	if (song) {
		const anchor =
			host.querySelector(":scope > .page_song_header_info_genre") ??
			host.querySelector(":scope > .page_song_header_info_artist");
		if (anchor) anchor.after(status);
		else host.prepend(status);
	} else host.after(status);
	return status;
}

function setStatus(statuses: HTMLElement[], text: string, loading = false) {
	for (const status of statuses) {
		status.replaceChildren();
		if (loading) {
			const spinner = document.createElement("span");
			spinner.className = "ebr-track-tags-spinner";
			spinner.setAttribute("aria-hidden", "true");
			status.append(spinner);
		}
		status.append(document.createTextNode(text));
	}
}

function renderTags(
	host: Element,
	tags: TrackTags,
	song: boolean,
	content: TrackTagContent,
	displayScenesAndMovements: boolean,
) {
	host.querySelector(":scope > .ebr-track-tags")?.remove();
	const container = document.createElement("div");
	container.className = "ebr-track-tags";
	const addGenres = (genres: TrackTags["primary"], primary = false) => {
		const visibleGenres = genres.filter(
			(genre) => displayScenesAndMovements || !genre.isScene,
		);
		if (!visibleGenres.length) return;
		const line = document.createElement("div");
		line.className = primary
			? "ebr-track-tags-primary"
			: "ebr-track-tags-secondary";
		visibleGenres.forEach((genre, index) => {
			if (index) line.append(", ");
			const link = document.createElement("a");
			link.href = genre.path;
			link.textContent = genre.name;
			line.append(link);
		});
		container.append(line);
	};
	const addDescriptors = () => {
		if (!tags.descriptors.length) return;
		const line = document.createElement("div");
		line.className = "ebr-track-tags-descriptors";
		tags.descriptors.forEach((descriptor, index) => {
			if (index) line.append(", ");
			const link = document.createElement("a");
			link.href = descriptorChartUrl(descriptor);
			link.textContent = descriptor;
			line.append(link);
		});
		container.append(line);
	};
	addGenres(tags.primary, true);
	addGenres(tags.secondary);
	addDescriptors();
	if (!container.hasChildNodes() && song) {
		const label = content === "both" ? "genres or descriptors" : content;
		container.textContent = `No accepted ${label} for this track.`;
	}
	if (container.hasChildNodes()) {
		if (!song) {
			host.append(container);
		} else {
			const original = host.querySelector(
				":scope > .page_song_header_info_genre",
			);
			const artist = host.querySelector(
				":scope > .page_song_header_info_artist",
			);
			if (original && content === "descriptors") original.after(container);
			else if (original) original.replaceWith(container);
			else if (artist) artist.after(container);
			else host.prepend(container);
			host
				.closest("#page_song_temp_section_header")
				?.classList.add("ebr-track-tags-song-header");
		}
	}
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return value !== null && typeof value === "object";
}

function validIndex(value: unknown): value is VotingTrack[] {
	return (
		Array.isArray(value) &&
		value.length > 0 &&
		value.every(
			(track: unknown) =>
				isRecord(track) &&
				typeof track.id === "string" &&
				/^[a-zA-Z0-9._-]+$/.test(track.id) &&
				typeof track.title === "string" &&
				(track.workNumber === undefined ||
					typeof track.workNumber === "string"),
		)
	);
}

function validGenres(
	value: unknown,
): value is Pick<TrackTags, "primary" | "secondary"> {
	if (!isRecord(value)) return false;
	const tags = value;
	const genres = (items: unknown) =>
		Array.isArray(items) &&
		items.every(
			(item: unknown) =>
				isRecord(item) &&
				typeof item.name === "string" &&
				typeof item.path === "string" &&
				typeof item.isScene === "boolean" &&
				/^\/genre\/[^?#]*$/.test(item.path),
		);
	return genres(tags.primary) && genres(tags.secondary);
}

function validDescriptors(
	value: unknown,
): value is Pick<TrackTags, "descriptors"> {
	return (
		isRecord(value) &&
		Array.isArray(value.descriptors) &&
		value.descriptors.every((item: unknown) => typeof item === "string")
	);
}

function validScenePaths(value: unknown): value is string[] {
	return (
		Array.isArray(value) &&
		value.every(
			(path: unknown) =>
				typeof path === "string" && /^\/genre\/[^?#]*$/.test(path),
		)
	);
}

function createVotingClient(context: Context, content: TrackTagContent) {
	const { albumId } = context;
	let lastRequest: number | undefined;
	let votingPage: ReturnType<typeof parseVotingPage> | undefined;
	const request = async (data: Parameters<typeof fetchInPage>[0]) => {
		if (lastRequest !== undefined) {
			const delay =
				750 + Math.floor(Math.random() * 101) - (Date.now() - lastRequest);
			if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay));
		}
		try {
			return await fetchInPage(data);
		} finally {
			lastRequest = Date.now();
		}
	};
	const getVotingPage = async () => {
		if (!votingPage) {
			const html = await request({
				url: `${location.origin}/rgenre/set?album_id=${albumId}`,
				credentials: "same-origin",
			});
			votingPage = parseVotingPage(html);
		}
		return votingPage;
	};
	let scenePaths: Set<string> | undefined;
	const getScenePaths = async (): Promise<Set<string>> => {
		if (scenePaths) return scenePaths;
		const key = `${releaseScenesCachePrefix}.${albumId}`;
		let paths: string[];
		if (!context.song && !context.releaseUrl) {
			paths = getReleaseScenePaths(document);
		} else {
			const cached = await cache.get<unknown>(key);
			if (validScenePaths(cached)) {
				scenePaths = new Set(cached);
				return scenePaths;
			}
			const url = context.releaseUrl
				? new URL(context.releaseUrl, location.origin)
				: undefined;
			if (
				url?.origin !== location.origin ||
				!url.pathname.startsWith("/release/")
			) {
				throw new Error("Could not identify this song's release page.");
			}
			const html = await request({ url: url.href, credentials: "same-origin" });
			const doc = new DOMParser().parseFromString(html, "text/html");
			if (!doc.querySelector("#tracks, #tracks_mobile")) {
				throw new Error(
					"Could not read genres and scenes on the release page.",
				);
			}
			paths = getReleaseScenePaths(doc);
		}
		await cache.set(key, paths, week);
		scenePaths = new Set(paths);
		return scenePaths;
	};
	const getTags = async (track: VotingTrack): Promise<TrackTags> => {
		const key = `${tagsCachePrefix}.${albumId}.${track.id}`;
		const post = async (kind: "genre" | "descriptor") => {
			const { token } = await getVotingPage();
			const action =
				kind === "genre"
					? `RefreshGenre2|${token}|${albumId}|l|g|${track.id}`
					: `RefreshDescriptor2|${token}|${albumId}|l|${track.id}`;
			const response = await request({
				url: `${location.origin}/go/process`,
				method: "POST",
				credentials: "same-origin",
				headers: { "Content-Type": "application/x-www-form-urlencoded" },
				body: new URLSearchParams({ action }).toString(),
			});
			return parseVotingResponse(response, albumId, kind);
		};
		const legacy = await cache.get<unknown>(key);
		const getGenres = async (): Promise<
			Pick<TrackTags, "primary" | "secondary">
		> => {
			if (content === "descriptors") return { primary: [], secondary: [] };
			const cached = await cache.get<unknown>(`${key}.genres`);
			if (validGenres(cached)) return cached;
			if (validGenres(legacy) && validDescriptors(legacy)) return legacy;
			const result = await post("genre");
			if (!("primary" in result)) throw new Error("Incomplete track genres.");
			await cache.set(`${key}.genres`, result, week);
			return result;
		};
		const getDescriptors = async (): Promise<
			Pick<TrackTags, "descriptors">
		> => {
			if (content === "genres") return { descriptors: [] };
			const cached = await cache.get<unknown>(`${key}.descriptors`);
			if (validDescriptors(cached)) return cached;
			if (validGenres(legacy) && validDescriptors(legacy)) return legacy;
			const result = await post("descriptor");
			if (!("descriptors" in result))
				throw new Error("Incomplete track descriptors.");
			await cache.set(`${key}.descriptors`, result, week);
			return result;
		};
		const genre = await getGenres();
		const descriptor = await getDescriptors();
		const scenes =
			content === "descriptors" ? new Set<string>() : await getScenePaths();
		const classify = (item: TrackTags["primary"][number]) => ({
			...item,
			isScene: item.isScene || scenes.has(item.path),
		});
		return {
			primary: genre.primary.map(classify),
			secondary: genre.secondary.map(classify),
			descriptors: descriptor.descriptors,
		};
	};
	return { getVotingPage, getTags };
}

async function getTrackIndex(
	context: Context,
	getVotingPage: ReturnType<typeof createVotingClient>["getVotingPage"],
): Promise<VotingTrack[]> {
	const key = `${indexCachePrefix}.index.${context.albumId}`;
	const cached = await cache.get<unknown>(key);
	const matches = (index: VotingTrack[]) =>
		matchesTracklist(context.rows, index, !context.song);
	if (validIndex(cached) && matches(cached)) return cached;
	const index = (await getVotingPage()).tracks;
	if (!matches(index)) {
		throw new Error(
			"The displayed tracklist does not match RYM's voting page.",
		);
	}
	await cache.set(key, index, week);
	return index;
}

function renderTrack(
	context: Context,
	rowIndex: number,
	tags: TrackTags,
	content: TrackTagContent,
	displayScenesAndMovements: boolean,
): void {
	if (context.song) {
		renderTags(
			context.statusHosts[0],
			tags,
			true,
			content,
			displayScenesAndMovements,
		);
		return;
	}
	for (const rows of context.lists) {
		const row = rows[rowIndex];
		if (row?.title === context.rows[rowIndex].title) {
			renderTags(row.element, tags, false, content, displayScenesAndMovements);
		}
	}
}

async function loadTracks(
	context: Context,
	statuses: HTMLElement[],
	content: TrackTagContent,
	displayScenesAndMovements: boolean,
): Promise<boolean> {
	if (
		!context.albumId ||
		!context.rows.length ||
		(context.song && context.selectedIndex === -1)
	) {
		throw new Error("Could not identify this song's release and tracklist.");
	}
	const client = createVotingClient(context, content);
	const index = await getTrackIndex(context, client.getVotingPage);
	const indexes = context.song
		? [context.selectedIndex ?? -1]
		: index.map((_, i) => i);

	// Each track must finish before the next starts to preserve request pacing.
	await indexes.reduce<Promise<void>>(
		(previous, rowIndex, position) =>
			previous.then(async () => {
				const track = index[rowIndex];
				if (!track)
					throw new Error("Could not match this track to the voting page.");
				setStatus(
					statuses,
					`Requesting track ${contentLabel(content)} in the background... ${position + 1}/${indexes.length}`,
					true,
				);
				const tags = await client.getTags(track);
				renderTrack(
					context,
					rowIndex,
					tags,
					content,
					displayScenesAndMovements,
				);
			}),
		Promise.resolve(),
	);
	return context.rows.length > index.length;
}

function addRetry(statuses: HTMLElement[], retryAction: () => void): void {
	for (const status of statuses) {
		const retry = document.createElement("button");
		retry.type = "button";
		retry.className = "btn flat_btn btn_small";
		retry.textContent = "Retry";
		retry.addEventListener("click", retryAction);
		status.append(" ", retry);
	}
}

function addLoadControls(
	context: Context,
	statuses: HTMLElement[],
	controls: HTMLElement[],
	load: () => void,
	content: TrackTagContent,
): void {
	for (const [index, status] of statuses.entries()) {
		const button = document.createElement("button");
		button.type = "button";
		button.className = "btn blue_btn btn_small ebr-track-tags-load";
		button.textContent = `Load track ${contentLabel(content)}`;
		button.addEventListener("click", load);
		if (context.song) {
			status.append(button);
		} else {
			const host = context.statusHosts[index];
			const heading = host.querySelector(":scope > h2");
			host.classList.add("ebr-track-tags-header");
			if (heading) heading.after(button);
			else host.prepend(button);
			controls.push(button);
		}
	}
}

function contentLabel(content: TrackTagContent): string {
	return content === "both" ? "genres and descriptors" : content;
}

function addVisibilityControls(
	context: Context,
	content: TrackTagContent,
): void {
	if (context.song) return;
	let visible = true;
	const buttons: HTMLButtonElement[] = [];
	const sections = context.statusHosts.map((host) =>
		host.closest(".section_tracklisting"),
	);
	const update = () => {
		for (const section of sections) {
			section?.classList.toggle("ebr-track-tags-hidden", !visible);
		}
		for (const button of buttons) {
			button.textContent = `${visible ? "Hide" : "Show"} ${contentLabel(content)}`;
			button.setAttribute("aria-expanded", String(visible));
		}
	};
	for (const host of context.statusHosts) {
		const button = document.createElement("button");
		button.type = "button";
		button.className = "ebr-track-tags-visibility";
		const list = host
			.closest(".section_tracklisting")
			?.querySelector("#tracks, #tracks_mobile");
		if (list?.id) button.setAttribute("aria-controls", list.id);
		button.addEventListener("click", () => {
			visible = !visible;
			update();
		});
		host.classList.add("ebr-track-tags-header");
		const credits = host.querySelector(":scope > .track_credit_show_link");
		if (credits) credits.before(button);
		else host.append(button);
		buttons.push(button);
	}
	update();
}

export async function main(): Promise<void> {
	await waitForDocumentReady();
	const context = getContext();
	if (!context?.statusHosts.length) return;
	const statuses = context.statusHosts.map((host) =>
		createStatus(host, context.song),
	);
	const controls: HTMLElement[] = [];
	let running = false;
	let content: TrackTagContent = "both";
	let displayScenesAndMovements = false;
	const load = async () => {
		if (running) return;
		running = true;
		for (const control of controls) control.remove();
		controls.length = 0;
		setStatus(
			statuses,
			`Requesting track ${contentLabel(content)} in the background...`,
			true,
		);
		try {
			const hasUnmatchedTracks = await loadTracks(
				context,
				statuses,
				content,
				displayScenesAndMovements,
			);
			setStatus(
				statuses,
				hasUnmatchedTracks
					? "Only tracks listed on RYM's voting page are tagged."
					: "",
			);
		} catch (error) {
			console.error(
				"EvenBetterRYM: could not load track genres and descriptors",
				error,
			);
			setStatus(
				statuses,
				error instanceof Error
					? error.message
					: "Could not load track genres and descriptors.",
			);
			addRetry(statuses, () => void load());
		} finally {
			running = false;
		}
	};
	const start = async () => {
		try {
			const [onDemand, selectedContent, displayScenes] = await Promise.all([
				getLoadOnDemand(),
				getTrackTagContent(),
				getDisplayScenesAndMovements(),
			]);
			content = selectedContent;
			displayScenesAndMovements = displayScenes;
			addVisibilityControls(context, content);
			if (onDemand) {
				setStatus(statuses, "");
				addLoadControls(
					context,
					statuses,
					controls,
					() => void load(),
					content,
				);
			} else {
				await load();
			}
		} catch (error) {
			console.error("EvenBetterRYM: could not load track tag settings", error);
			setStatus(statuses, "Could not load track tag settings.");
			addRetry(statuses, () => void start());
		}
	};
	await start();
}
