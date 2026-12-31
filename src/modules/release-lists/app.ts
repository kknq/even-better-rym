import { fetchInPage } from "~/shared/utils/fetch";

const listsPageSelector = ".section_lists > ul.lists.expanded";
const previewSelector = ".section_lists > ul.lists.not_expanded";
const rowSelector = ":scope > li:has(.list_name > a)";
const releasePattern = /^\/release\/[^/]+\/[^/]+\/[^/]+\/?$/;
const pagePattern = /^(\/release\/[^/]+\/[^/]+\/[^/]+\/lists)\/(?:(\d+)\/?)?$/;
const pageSize = 50;
// Matches the pause used by Load All Release Comments.
const minPause = 750;
const pauseJitter = 100;

const findNextPage = (list: Element, page: URL): URL | undefined => {
	const link = list.previousElementSibling?.querySelector("a.navlinknext");
	const href = link?.getAttribute("href");
	if (!href) return;

	const next = new URL(href, page);
	const currentMatch = pagePattern.exec(page.pathname);
	const nextMatch = pagePattern.exec(next.pathname);
	if (
		next.origin !== page.origin ||
		!currentMatch ||
		nextMatch?.[1] !== currentMatch[1] ||
		Number(nextMatch?.[2]) !== Number(currentMatch[2] ?? 1) + 1
	) {
		throw new Error("Unexpected release list pagination link");
	}
	return next;
};

const readLink = (element: Element | null, page: URL, path: RegExp) => {
	const href = element?.getAttribute("href");
	const text = element?.textContent?.trim();
	if (!href || !text) return;
	const url = new URL(href, page);
	if (url.origin !== page.origin || !path.test(url.pathname)) return;
	return { url, text };
};

const listPath = /^\/list\/[^/]+\/[^/]+\/?$/;
const listKey = (url: URL) => url.pathname.replace(/\/$/, "");

const readListKeys = (list: Element) =>
	new Set(
		Array.from(
			list.querySelectorAll<HTMLAnchorElement>(".list_name > a"),
			(link) => listKey(new URL(link.href)),
		),
	);

const createRow = (
	entry: Element,
	page: URL,
	title: { url: URL; text: string },
): HTMLLIElement => {
	const row = document.createElement("li");
	const artwork = document.createElement("div");
	artwork.className = "list_image";
	const imageSource = entry.querySelector(".list_image");
	const imagePath =
		imageSource?.getAttribute("data-bkg2x") ??
		imageSource?.getAttribute("data-bkg") ??
		(imageSource instanceof HTMLElement
			? /^url\(["']?([^"')]+)["']?\)$/.exec(
					imageSource.style.backgroundImage,
				)?.[1]
			: undefined);
	if (imagePath) {
		const url = new URL(imagePath, page);
		if (url.protocol === "https:" && url.hostname === "cdn.sonemic.net") {
			const image = document.createElement("img");
			image.className = "ebr-release-list-artwork";
			image.src = url.href;
			image.alt = "";
			image.loading = "lazy";
			artwork.append(image);
		}
	}

	const info = document.createElement("div");
	info.className = "list_info";
	const name = document.createElement("div");
	name.className = "list_name";
	const nameLink = document.createElement("a");
	nameLink.href = title.url.href;
	nameLink.textContent = title.text;
	name.append(nameLink);
	info.append(name);

	const author = readLink(
		entry.querySelector(".list_author > a.user"),
		page,
		/^\/~[^/]+\/?$/,
	);
	if (author) {
		const byline = document.createElement("div");
		byline.className = "list_author";
		const authorLink = document.createElement("a");
		authorLink.className = "user";
		authorLink.href = author.url.href;
		authorLink.textContent = author.text;
		byline.append(authorLink);
		info.append(byline);
	}
	row.append(artwork, info);
	return row;
};

/** Reads list rows from a fetched page, skipping lists that are already shown. */
const readPageRows = (source: Element, page: URL, seen: Set<string>) => {
	const rows = new Map<string, HTMLLIElement>();
	let foundList = false;
	for (const entry of source.querySelectorAll(":scope > li")) {
		const title = readLink(
			entry.querySelector(".list_name > a"),
			page,
			listPath,
		);
		if (!title) continue;
		foundList = true;
		const key = listKey(title.url);
		if (seen.has(key) || rows.has(key)) continue;
		rows.set(key, createRow(entry, page, title));
	}
	if (!foundList)
		throw new Error("The next page did not contain any list entries");
	return rows;
};

const fetchListsPage = async (target: URL) => {
	// Firefox content-script fetches lack the page context and RYM rejects them.
	const html = await fetchInPage(
		{ url: target.href, credentials: "same-origin" },
		{ redirect: "error" },
	);
	const source = new DOMParser()
		.parseFromString(html, "text/html")
		.querySelector(listsPageSelector);
	if (!source) throw new Error("The page did not contain a release list");
	return { source, nextPage: findNextPage(source, target) };
};

/** Shows the configured number of lists in a release page's Lists preview. */
export const showReleaseListPreview = async (count: number): Promise<void> => {
	const page = new URL(location.href);
	if (!releasePattern.test(page.pathname)) return;
	const list = document.querySelector(previewSelector);
	if (!list) return;

	const rows = Array.from(list.querySelectorAll<HTMLLIElement>(rowSelector));
	rows.forEach((row, index) => {
		row.hidden = index >= count;
	});
	if (count <= rows.length) return;

	// Releases without a "See all" link already show every list.
	const expandButton = list.querySelector(":scope > li.expand_button");
	const href = expandButton?.querySelector("a[href]")?.getAttribute("href");
	if (!expandButton || !href) return;
	const total = Number(/\d+/.exec(expandButton.textContent ?? "")?.[0]);
	if (total <= rows.length) return;

	let nextPage: URL | undefined = new URL(href, page);
	const listsPath = `${page.pathname.replace(/\/?$/, "/")}lists`;
	if (
		nextPage.origin !== page.origin ||
		pagePattern.exec(nextPage.pathname)?.[1] !== listsPath ||
		pagePattern.exec(nextPage.pathname)?.[2]
	) {
		console.warn("EvenBetterRYM: unexpected release lists link", href);
		return;
	}

	const seen = readListKeys(list);
	let shown = rows.length;
	try {
		for (
			let request = 0;
			nextPage && shown < count && request < Math.ceil(count / pageSize);
			request++
		) {
			const { source, nextPage: followingPage } =
				await fetchListsPage(nextPage);
			const incoming = [...readPageRows(source, nextPage, seen)].slice(
				0,
				count - shown,
			);
			expandButton.before(...incoming.map(([, row]) => row));
			for (const [key] of incoming) seen.add(key);
			shown += incoming.length;
			nextPage = followingPage;
		}
	} catch (error) {
		console.warn("EvenBetterRYM: could not load more release lists", error);
	}
};

/** Adds a button to append the next page on a release's dedicated Lists page. */
export const addReleaseListLoader = (): void => {
	const page = new URL(location.href);
	if (!pagePattern.test(page.pathname)) return;

	const list = document.querySelector(listsPageSelector);
	if (!list) return;
	let nextPage: URL | undefined;
	try {
		nextPage = findNextPage(list, page);
	} catch (error) {
		console.warn(
			"EvenBetterRYM: could not read release list pagination",
			error,
		);
		return;
	}
	if (!nextPage) return;

	const seen = readListKeys(list);
	const controls = document.createElement("div");
	controls.className = "ebr-release-lists-controls";
	const createButton = (text: string) => {
		const control = document.createElement("button");
		control.type = "button";
		control.className = "btn blue_btn btn_small";
		control.textContent = text;
		return control;
	};
	const button = createButton(`Load ${pageSize} more`);
	const loadAllButton = createButton("Load all");
	loadAllButton.title = `Loads the remaining pages one at a time with a random ${minPause}-${minPause + pauseJitter} ms pause between requests.`;
	const status = document.createElement("span");
	status.setAttribute("role", "status");
	controls.append(button, loadAllButton, status);
	list.after(controls);

	let busy = false;
	let loadingAll = false;
	let stopRequested = false;
	let wakePause: (() => void) | undefined;
	const listCount = () => list.querySelectorAll(":scope > li").length;
	const updateButtons = () => {
		button.disabled = busy || !nextPage;
		loadAllButton.disabled =
			!nextPage || (busy && !loadingAll) || stopRequested;
	};

	const loadPage = async (keepControlsInPlace = false) => {
		if (!nextPage) return 0;
		const target = nextPage;
		const { source, nextPage: followingPage } = await fetchListsPage(target);
		const incoming = readPageRows(source, target, seen);
		const controlsTop = keepControlsInPlace
			? controls.getBoundingClientRect().top
			: undefined;
		list.append(...incoming.values());
		// New lists push the controls down; keep Stop loading under the pointer.
		if (controlsTop !== undefined) {
			const shift = controls.getBoundingClientRect().top - controlsTop;
			if (shift) window.scrollBy(0, shift);
		}
		for (const key of incoming.keys()) seen.add(key);
		nextPage = followingPage;
		return incoming.size;
	};

	const loadNextPage = async () => {
		if (!nextPage || busy) return;
		busy = true;
		updateButtons();
		status.textContent = "Loading lists…";
		try {
			const added = await loadPage();
			status.textContent = `${added} ${added === 1 ? "list" : "lists"} added.${nextPage ? "" : " No more lists."}`;
		} catch (error) {
			console.warn("EvenBetterRYM: could not load more release lists", error);
			status.textContent = "Could not load more lists. Try again.";
		} finally {
			busy = false;
			updateButtons();
		}
	};

	const pause = () =>
		new Promise<void>((resolve) => {
			const timeout = setTimeout(
				() => {
					wakePause = undefined;
					resolve();
				},
				minPause + Math.floor(Math.random() * (pauseJitter + 1)),
			);
			wakePause = () => {
				clearTimeout(timeout);
				wakePause = undefined;
				resolve();
			};
		});

	const loadAll = async () => {
		if (!nextPage || busy) return;
		busy = true;
		loadingAll = true;
		stopRequested = false;
		loadAllButton.textContent = "Stop loading";
		list.setAttribute("aria-busy", "true");
		updateButtons();
		try {
			while (nextPage && !stopRequested) {
				status.textContent = `Loading lists… ${listCount()} loaded`;
				await loadPage(true);
				if (nextPage && !stopRequested) await pause();
			}
			status.textContent = nextPage
				? `Stopped. ${listCount()} lists loaded.`
				: `All ${listCount()} lists loaded.`;
		} catch (error) {
			console.warn("EvenBetterRYM: could not load all release lists", error);
			status.textContent = `Could not load more lists after ${listCount()}. Try again.`;
		} finally {
			busy = false;
			loadingAll = false;
			stopRequested = false;
			loadAllButton.textContent = nextPage ? "Load all" : "All lists loaded";
			list.removeAttribute("aria-busy");
			updateButtons();
		}
	};

	button.addEventListener("click", () => void loadNextPage());
	loadAllButton.addEventListener("click", () => {
		if (!loadingAll) {
			void loadAll();
			return;
		}
		stopRequested = true;
		loadAllButton.textContent = "Stopping...";
		status.textContent = "Stopping after the current request, if any...";
		updateButtons();
		wakePause?.();
	});
};
