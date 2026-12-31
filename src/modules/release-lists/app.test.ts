// @vitest-environment jsdom

import { afterEach, describe, expect, test, vi } from "vitest";

import { fetchInPage } from "~/shared/utils/fetch";
import { addReleaseListLoader, showReleaseListPreview } from "./app";

vi.mock("~/shared/utils/fetch", () => ({ fetchInPage: vi.fn() }));

const release = "/release/album/black-country-new-road/ants-from-up-there-1/";
const path = `${release}lists/`;
const row = (id: number) => `
	<li>
		<div class="list_image" data-bkg="//cdn.sonemic.net/i/75/example"></div>
		<div class="list_info">
			<div class="list_name"><a href="/list/listener/list-${id}/">List ${id}</a></div>
			<div class="list_author"><a class="user" href="/~listener">Listener</a></div>
		</div>
	</li>`;
const range = (start: number, count: number) =>
	Array.from({ length: count }, (_, index) => row(start + index)).join("");
const page = (rows: string, next?: string) => `
	<div class="section_lists">
		<div class="review_list">
			${next ? `<span class="navspan"><a class="navlinknext" href="${next}">&gt;&gt;</a></span>` : ""}
		</div>
		<ul class="lists expanded">${rows}</ul>
		<div class="review_list">Bottom pager</div>
	</div>`;
const preview = (rows: string, total?: number) => `
	<div class="section_lists">
		<ul class="lists not_expanded">${rows}${
			total === undefined
				? ""
				: `<li class="expand_button"><a href="${path}">See all ${total} lists</a></li>`
		}</ul>
	</div>`;
const names = (selector: string) =>
	Array.from(
		document.querySelectorAll(`${selector} > li:not([hidden]) .list_name`),
		(name) => name.textContent,
	);
// Serves each page in order through the page-context fetch, by URL.
const stubFetch = (...pages: (string | Error)[]) => {
	const fetchPage = vi.fn<(url: URL) => Promise<string>>();
	for (const html of pages) {
		if (html instanceof Error) fetchPage.mockRejectedValueOnce(html);
		else fetchPage.mockResolvedValueOnce(html);
	}
	vi.mocked(fetchInPage).mockImplementation(({ url }) =>
		fetchPage(new URL(url)),
	);
	return fetchPage;
};

afterEach(() => {
	document.body.replaceChildren();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
	vi.mocked(fetchInPage).mockReset();
});

describe("showReleaseListPreview", () => {
	test("keeps RYM's 16 lists without a request at the default count", async () => {
		history.replaceState(null, "", release);
		document.body.innerHTML = preview(range(1, 16), 5408);
		const fetchPage = stubFetch();

		await showReleaseListPreview(16);

		expect(names(".not_expanded")).toHaveLength(16);
		expect(fetchPage).not.toHaveBeenCalled();
	});

	test("hides lists beyond a lower count without a request", async () => {
		history.replaceState(null, "", release);
		document.body.innerHTML = preview(range(1, 16), 5408);
		const fetchPage = stubFetch();

		await showReleaseListPreview(5);

		expect(names(".not_expanded")).toEqual([
			"List 1",
			"List 2",
			"List 3",
			"List 4",
			"List 5",
		]);
		expect(fetchPage).not.toHaveBeenCalled();
	});

	test("hides every list at 0 while keeping the heading and See all link", async () => {
		history.replaceState(null, "", release);
		document.body.innerHTML = preview(range(1, 16), 5408).replace(
			'<div class="section_lists">',
			'<div class="section_lists"><h2>Lists</h2>',
		);
		const fetchPage = stubFetch();

		await showReleaseListPreview(0);

		expect(names(".not_expanded")).toEqual([]);
		const seeAll = document.querySelector<HTMLElement>(".expand_button");
		expect(seeAll?.hidden).toBe(false);
		expect(seeAll?.textContent).toBe("See all 5408 lists");
		expect(document.querySelector("h2")?.textContent).toBe("Lists");
		expect(fetchPage).not.toHaveBeenCalled();
	});

	test.each([
		["has no See all link", preview(range(1, 3))],
		["already shows every list", preview(range(1, 3), 3)],
	])("does not request more when the release %s", async (_, html) => {
		history.replaceState(null, "", release);
		document.body.innerHTML = html;
		const fetchPage = stubFetch();

		await showReleaseListPreview(150);

		expect(names(".not_expanded")).toHaveLength(3);
		expect(fetchPage).not.toHaveBeenCalled();
	});

	test("fills up to a higher count from the Lists page, skipping duplicates, before See all", async () => {
		history.replaceState(null, "", release);
		document.body.innerHTML = preview(range(1, 16), 5408);
		const fetchPage = stubFetch(
			page(row(1) + range(101, 49), `${path}2/`),
			page(range(201, 50), `${path}3/`),
		);

		await showReleaseListPreview(80);

		expect(fetchPage.mock.calls.map(([url]) => url.pathname)).toEqual([
			path,
			`${path}2/`,
		]);
		const shown = names(".not_expanded");
		expect(shown).toHaveLength(80);
		expect(new Set(shown).size).toBe(80);
		expect(shown.slice(15, 18)).toEqual(["List 16", "List 101", "List 102"]);
		expect(
			document.querySelector(".not_expanded > li:last-child")?.className,
		).toBe("expand_button");
	});

	test("keeps the RYM preview when the Lists page cannot be loaded", async () => {
		history.replaceState(null, "", release);
		document.body.innerHTML = preview(range(1, 16), 5408);
		stubFetch(new Error("HTTP 403: Forbidden"));
		vi.spyOn(console, "warn").mockReturnValue(undefined);

		await showReleaseListPreview(50);

		expect(names(".not_expanded")).toHaveLength(16);
	});
});

describe("addReleaseListLoader", () => {
	const button = () => {
		const control = document.querySelector<HTMLButtonElement>(
			".ebr-release-lists-controls button",
		);
		if (!control) throw new Error("Missing load more button");
		return control;
	};
	const status = () => document.querySelector('[role="status"]')?.textContent;

	test("appends one page per click and stops at the last page", async () => {
		history.replaceState(null, "", path);
		document.body.innerHTML = page(range(1, 50), `${path}2/`);
		const fetchPage = stubFetch(
			page(range(51, 50), `${path}3/`),
			page(row(101)),
		);

		addReleaseListLoader();
		expect(fetchPage).not.toHaveBeenCalled();
		button().click();
		button().click();
		await vi.waitFor(() => expect(names(".expanded")).toHaveLength(100));
		expect(fetchPage).toHaveBeenCalledOnce();
		expect(fetchInPage).toHaveBeenCalledExactlyOnceWith(
			{
				url: new URL(`${path}2/`, location.href).href,
				credentials: "same-origin",
			},
			{ redirect: "error" },
		);

		button().click();
		await vi.waitFor(() =>
			expect(status()).toBe("1 list added. No more lists."),
		);
		expect(names(".expanded")).toHaveLength(101);
		expect(button().disabled).toBe(true);
	});

	test("reports a failed request and retries the same page", async () => {
		history.replaceState(null, "", `${path}2/`);
		document.body.innerHTML = page(row(51), `${path}3/`);
		const fetchPage = stubFetch(
			new Error("HTTP 403: Forbidden"),
			page(row(101)),
		);
		vi.spyOn(console, "warn").mockReturnValue(undefined);

		addReleaseListLoader();
		button().click();
		await vi.waitFor(() =>
			expect(status()).toBe("Could not load more lists. Try again."),
		);
		expect(names(".expanded")).toHaveLength(1);

		button().click();
		await vi.waitFor(() => expect(names(".expanded")).toHaveLength(2));
		expect(fetchPage.mock.calls.map(([url]) => url.pathname)).toEqual([
			`${path}3/`,
			`${path}3/`,
		]);
	});

	test("does not add a button on the last page or on the release page", () => {
		history.replaceState(null, "", path);
		document.body.innerHTML = page(row(1));
		addReleaseListLoader();
		expect(document.querySelector(".ebr-release-lists-controls")).toBeNull();

		history.replaceState(null, "", release);
		document.body.innerHTML = page(row(1), `${path}2/`);
		addReleaseListLoader();
		expect(document.querySelector(".ebr-release-lists-controls")).toBeNull();
	});

	const loadAllButton = () => {
		const control = document.querySelector<HTMLButtonElement>(
			".ebr-release-lists-controls button:nth-of-type(2)",
		);
		if (!control) throw new Error("Missing load all button");
		return control;
	};

	test("loads every remaining page in order with a 750-850 ms pause between requests", async () => {
		vi.useFakeTimers();
		vi.spyOn(Math, "random").mockReturnValue(0.5);
		history.replaceState(null, "", path);
		document.body.innerHTML = page(range(1, 50), `${path}2/`);
		const fetchPage = stubFetch(
			page(range(51, 50), `${path}3/`),
			page(range(101, 3)),
		);
		try {
			addReleaseListLoader();
			loadAllButton().click();
			await vi.waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(1));
			expect(button().disabled).toBe(true);
			expect(loadAllButton().textContent).toBe("Stop loading");

			await vi.advanceTimersByTimeAsync(799);
			expect(fetchPage).toHaveBeenCalledTimes(1);
			await vi.advanceTimersByTimeAsync(1);
			await vi.waitFor(() => expect(status()).toBe("All 103 lists loaded."));

			expect(fetchPage.mock.calls.map(([url]) => url.pathname)).toEqual([
				`${path}2/`,
				`${path}3/`,
			]);
			expect(names(".expanded")).toHaveLength(103);
			expect(loadAllButton().textContent).toBe("All lists loaded");
			expect(loadAllButton().disabled).toBe(true);
			expect(button().disabled).toBe(true);
		} finally {
			vi.useRealTimers();
		}
	});

	test("stops during the pause without another request and can resume", async () => {
		vi.useFakeTimers();
		history.replaceState(null, "", path);
		document.body.innerHTML = page(range(1, 50), `${path}2/`);
		const fetchPage = stubFetch(
			page(range(51, 50), `${path}3/`),
			page(range(101, 2)),
		);
		try {
			addReleaseListLoader();
			loadAllButton().click();
			await vi.waitFor(() => expect(names(".expanded")).toHaveLength(100));
			loadAllButton().click();
			await vi.waitFor(() =>
				expect(status()).toBe("Stopped. 100 lists loaded."),
			);
			await vi.advanceTimersByTimeAsync(2000);
			expect(fetchPage).toHaveBeenCalledOnce();
			expect(loadAllButton().textContent).toBe("Load all");
			expect(button().disabled).toBe(false);

			loadAllButton().click();
			await vi.waitFor(() => expect(status()).toBe("All 102 lists loaded."));
			expect(fetchPage).toHaveBeenCalledTimes(2);
		} finally {
			vi.useRealTimers();
		}
	});

	test("keeps the Stop loading button in the same place on screen as lists load", async () => {
		history.replaceState(null, "", path);
		document.body.innerHTML = page(range(1, 50), `${path}2/`);
		stubFetch(page(range(51, 50)));
		// Each list row adds 40 px above the controls, which start 300 px down.
		vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
			function (this: Element) {
				const rows = document.querySelectorAll(".expanded > li").length;
				return DOMRect.fromRect({ y: 300 + (rows - 50) * 40 });
			},
		);
		const scrollBy = vi.fn();
		vi.stubGlobal("scrollBy", scrollBy);

		addReleaseListLoader();
		button().click();
		await vi.waitFor(() => expect(names(".expanded")).toHaveLength(100));
		expect(scrollBy).not.toHaveBeenCalled();

		document.body.innerHTML = page(range(1, 50), `${path}2/`);
		stubFetch(page(range(51, 50)));
		addReleaseListLoader();
		loadAllButton().click();
		await vi.waitFor(() => expect(status()).toBe("All 100 lists loaded."));
		expect(scrollBy).toHaveBeenCalledExactlyOnceWith(0, 2000);
	});
});
