// @vitest-environment jsdom

import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import {
	getExtensiveLogging,
	setExtensiveLogging,
} from "~/shared/debug-settings";
import { getAllModulesEnabled, setModuleEnabled } from "~/shared/page-settings";
import { type PageKey, pageLabels, pages } from "~/shared/pages";
import { App, Toggle } from "./app";

vi.mock("webextension-polyfill", () => ({
	default: {
		runtime: { getURL: (path: string) => `moz-extension://test/${path}` },
	},
}));
vi.mock("~/shared/page-settings", () => ({
	getAllModulesEnabled: vi.fn(),
	setModuleEnabled: vi.fn(),
}));
vi.mock("~/shared/debug-settings", () => ({
	getExtensiveLogging: vi.fn(),
	setExtensiveLogging: vi.fn(),
}));
vi.mock("./collection-view", () => ({
	CollectionView: ({
		kind,
		onSettingsChange,
	}: {
		kind: string;
		onSettingsChange: () => void;
	}) => (
		<button type="button" onClick={onSettingsChange}>
			Collection {kind} settings
		</button>
	),
}));
vi.mock("./shortcut-view", () => ({
	ShortcutView: ({ onSettingsChange }: { onSettingsChange: () => void }) => (
		<button type="button" onClick={onSettingsChange}>
			Shortcut settings
		</button>
	),
}));
vi.mock("./reference-links-view", () => ({
	ReferenceLinksView: ({
		onSettingsChange,
	}: {
		onSettingsChange: () => void;
	}) => (
		<button type="button" onClick={onSettingsChange}>
			Reference link settings
		</button>
	),
}));
vi.mock("./stream-links-view", () => ({
	StreamLinksView: ({ onSettingsChange }: { onSettingsChange: () => void }) => (
		<button type="button" onClick={onSettingsChange}>
			Streaming link settings
		</button>
	),
}));
vi.mock("./track-tags-view", () => ({
	TrackTagsView: ({ onSettingsChange }: { onSettingsChange: () => void }) => (
		<button type="button" onClick={onSettingsChange}>
			Track tag settings
		</button>
	),
}));
vi.mock("./discography-progress-view", () => ({
	DiscographyProgressView: () => <div>Discography coverage settings</div>,
}));
vi.mock("./discography-order-view", () => ({
	DiscographyOrderView: () => <div>Discography section order settings</div>,
}));
vi.mock("./visibility-view", () => ({
	RatingVisibilityView: ({
		onSettingsChange,
	}: {
		onSettingsChange: () => void;
	}) => (
		<button type="button" onClick={onSettingsChange}>
			Rating settings
		</button>
	),
	ReviewVisibilityView: ({
		onSettingsChange,
	}: {
		onSettingsChange: () => void;
	}) => (
		<button type="button" onClick={onSettingsChange}>
			Review settings
		</button>
	),
}));
vi.mock("./vote-visibility-view", () => ({
	VoteVisibilityView: ({
		onSettingsChange,
	}: {
		onSettingsChange: () => void;
	}) => (
		<button type="button" onClick={onSettingsChange}>
			Vote settings
		</button>
	),
}));

let container: HTMLDivElement;
let features: Record<PageKey, boolean>;

beforeEach(() => {
	vi.resetAllMocks();
	features = Object.fromEntries(
		Object.keys(pages).map((key) => [key, key !== "hideReviews"]),
	) as Record<PageKey, boolean>;
	vi.mocked(getAllModulesEnabled).mockResolvedValue(features);
	vi.mocked(setModuleEnabled).mockResolvedValue();
	vi.mocked(getExtensiveLogging).mockResolvedValue(false);
	vi.mocked(setExtensiveLogging).mockResolvedValue();
	container = document.createElement("div");
	document.body.appendChild(container);
});

afterEach(async () => {
	await act(() => render(null, container));
	container.remove();
});

function findButton(text: string): HTMLButtonElement {
	const button = [...container.querySelectorAll("button")].find((candidate) =>
		candidate.textContent?.startsWith(text),
	);
	if (!button) throw new Error(`Missing button: ${text}`);
	return button;
}

function featureRow(key: PageKey): HTMLLabelElement {
	const row = [...container.querySelectorAll("label")].find((candidate) =>
		candidate.textContent?.startsWith(pageLabels[key]),
	);
	if (!row) throw new Error(`Missing feature: ${key}`);
	return row;
}

async function showApp() {
	await act(() => render(<App />, container));
	await vi.waitFor(() => {
		expect(container.querySelector("output")).toBeNull();
	});
}

describe("App", () => {
	test("opens Debug Options and saves the extensive logging switch", async () => {
		await showApp();
		await act(() => findButton("Debug Options").click());
		await vi.waitFor(() =>
			expect(container.querySelector('[role="switch"]')).not.toBeNull(),
		);
		const toggle =
			container.querySelector<HTMLButtonElement>('[role="switch"]')!;
		expect(toggle.getAttribute("aria-checked")).toBe("false");
		expect(toggle.getAttribute("aria-labelledby")).toBe(
			"extensive-logging-label",
		);
		await act(() => toggle.click());
		await vi.waitFor(() =>
			expect(toggle.getAttribute("aria-checked")).toBe("true"),
		);
		expect(setExtensiveLogging).toHaveBeenCalledExactlyOnceWith(true);
		await act(() => toggle.click());
		await vi.waitFor(() =>
			expect(toggle.getAttribute("aria-checked")).toBe("false"),
		);
		expect(setExtensiveLogging).toHaveBeenLastCalledWith(false);
		expect(
			container.querySelector('[aria-label="Dismiss reload notice"]'),
		).toBeNull();
	});

	test("reports a debug setting save failure without changing the switch", async () => {
		vi.spyOn(console, "error").mockImplementation(() => undefined);
		vi.mocked(setExtensiveLogging).mockRejectedValue(new Error("storage"));
		await showApp();
		await act(() => findButton("Debug Options").click());
		await vi.waitFor(() =>
			expect(container.querySelector('[role="switch"]')).not.toBeNull(),
		);
		const toggle =
			container.querySelector<HTMLButtonElement>('[role="switch"]')!;
		await act(() => toggle.click());
		await vi.waitFor(() =>
			expect(container.querySelector('[role="alert"]')?.textContent).toBe(
				"Could not save debug settings.",
			),
		);
		expect(toggle.getAttribute("aria-checked")).toBe("false");
		vi.restoreAllMocks();
	});

	test("loads the saved debug setting when reopening the section", async () => {
		vi.mocked(getExtensiveLogging)
			.mockResolvedValueOnce(false)
			.mockResolvedValueOnce(true);
		await showApp();
		await act(() => findButton("Debug Options").click());
		await vi.waitFor(() =>
			expect(container.querySelector('[role="switch"]')).not.toBeNull(),
		);
		await act(() => findButton("Debug Options").click());
		await act(() => findButton("Debug Options").click());
		await vi.waitFor(() =>
			expect(
				container
					.querySelector('[role="switch"]')
					?.getAttribute("aria-checked"),
			).toBe("true"),
		);
	});

	test("offers a retry when debug settings cannot be loaded", async () => {
		vi.spyOn(console, "error").mockImplementation(() => undefined);
		vi.mocked(getExtensiveLogging)
			.mockRejectedValueOnce(new Error("storage"))
			.mockResolvedValueOnce(false);
		await showApp();
		await act(() => findButton("Debug Options").click());
		await vi.waitFor(() =>
			expect(container.querySelector('[role="alert"]')?.textContent).toBe(
				"Could not load debug settings.",
			),
		);
		await act(() => findButton("Retry").click());
		await vi.waitFor(() =>
			expect(container.querySelector('[role="switch"]')).not.toBeNull(),
		);
		vi.restoreAllMocks();
	});
	test("shows external project and donation links at the bottom of the menu", async () => {
		await showApp();
		const links = [
			...container.querySelectorAll("nav[aria-label='External links'] a"),
		];
		expect(
			links.map((link) => [link.textContent, link.getAttribute("href")]),
		).toEqual([
			["GitHub", "https://github.com/kknq/even-better-rym"],
			[
				"RYM List",
				"https://rateyourmusic.com/list/kknq/evenbetterrym-browser-extension/",
			],
			["Donate", "https://ko-fi.com/kknqqq"],
		]);
		expect(
			links.every((link) => link.getAttribute("target") === "_blank"),
		).toBe(true);
		expect(
			links.map((link) => link.querySelector("img")?.getAttribute("src")),
		).toEqual([
			"moz-extension://test/icons/github.svg",
			"moz-extension://test/icons/sonemic-16.png",
			"moz-extension://test/icons/kofi.svg",
		]);
	});

	test("shows a loading indicator before feature settings resolve", async () => {
		vi.mocked(getAllModulesEnabled).mockReturnValue(
			new Promise(() => undefined),
		);
		await act(() => render(<App />, container));
		expect(container.querySelector("output")?.textContent).toContain(
			"Loading settings",
		);
		expect(container.querySelector("img")?.src).toBe(
			"moz-extension://test/icons/sonemic-48.png",
		);
		expect(container.querySelector('[role="switch"]')).toBeNull();
	});

	test("expands and collapses groups without changing saved settings", async () => {
		await showApp();
		const group = findButton("Search and navigation");
		expect(group.getAttribute("aria-expanded")).toBe("false");
		await act(() => group.click());
		expect(group.getAttribute("aria-expanded")).toBe("true");
		expect(featureRow("searchBar").textContent).toContain(
			"Search Bar Shortcuts",
		);
		await act(() => group.click());
		expect(group.getAttribute("aria-expanded")).toBe("false");
		expect(container.querySelector('[role="switch"]')).toBeNull();
		expect(setModuleEnabled).not.toHaveBeenCalled();
	});

	test.each([
		["hideRatings", true, false],
		["hideReviews", false, true],
	] as const)("persists %s changes and offers a dismissible reload notice", async (key, initial, next) => {
		await showApp();
		await act(() => findButton("Content visibility").click());
		const toggle =
			featureRow(key).querySelector<HTMLButtonElement>('[role="switch"]');
		expect(toggle?.getAttribute("aria-checked")).toBe(String(initial));

		await act(() => toggle?.click());
		await vi.waitFor(() => {
			expect(toggle?.getAttribute("aria-checked")).toBe(String(next));
		});
		expect(setModuleEnabled).toHaveBeenCalledExactlyOnceWith(key, next);
		const dismiss = container.querySelector<HTMLButtonElement>(
			'[aria-label="Dismiss reload notice"]',
		);
		expect(dismiss).not.toBeNull();
		await act(() => dismiss?.click());
		expect(
			container.querySelector('[aria-label="Dismiss reload notice"]'),
		).toBeNull();
	});

	test("updates the switch only after persistence finishes", async () => {
		const saved = Promise.withResolvers<void>();
		vi.mocked(setModuleEnabled).mockReturnValue(saved.promise);
		await showApp();
		await act(() => findButton("Search and navigation").click());
		const toggle =
			featureRow("searchBar").querySelector<HTMLButtonElement>(
				'[role="switch"]',
			);
		await act(() => toggle?.click());
		expect(toggle?.getAttribute("aria-checked")).toBe("true");
		expect(
			container.querySelector('[aria-label="Dismiss reload notice"]'),
		).toBeNull();
		await act(() => saved.resolve());
		await vi.waitFor(() => {
			expect(toggle?.getAttribute("aria-checked")).toBe("false");
		});
	});

	test("offers Album ID copying as its own release tool", async () => {
		await showApp();
		await act(() => findButton("Release Page").click());
		const row = featureRow("albumIdCopy");
		expect(row.textContent).toContain("Click Album ID to Copy");
		const toggle = row.querySelector<HTMLButtonElement>('[role="switch"]')!;
		expect(toggle.getAttribute("aria-checked")).toBe("true");
		await act(() => toggle.click());
		await vi.waitFor(() => {
			expect(toggle.getAttribute("aria-checked")).toBe("false");
		});
		expect(setModuleEnabled).toHaveBeenCalledWith("albumIdCopy", false);
	});

	test.each([
		"descriptorLinks",
		"switchGenreDescriptor",
	] as const)("shows %s under Release Page and preserves its switch", async (key) => {
		features[key] = false;
		await showApp();
		await act(() => findButton("Charts").click());
		expect(container.textContent).not.toContain(pageLabels[key]);

		await act(() => findButton("Release Page").click());
		const toggle =
			featureRow(key).querySelector<HTMLButtonElement>('[role="switch"]');
		expect(toggle?.getAttribute("aria-checked")).toBe("false");
		await act(() => toggle?.click());
		await vi.waitFor(() => {
			expect(toggle?.getAttribute("aria-checked")).toBe("true");
		});
		expect(setModuleEnabled).toHaveBeenCalledExactlyOnceWith(key, true);
	});

	test("offers cover-based release themes as an opt-in feature", async () => {
		features.releaseTheme = false;
		await showApp();
		await act(() => findButton("Release Page").click());

		const row = featureRow("releaseTheme");
		expect(row.textContent).toContain("Cover-Based Release Themes (beta)");
		const toggle = row.querySelector<HTMLButtonElement>('[role="switch"]')!;
		expect(toggle.getAttribute("aria-checked")).toBe("false");
		await act(() => toggle.click());
		await vi.waitFor(() => {
			expect(toggle.getAttribute("aria-checked")).toBe("true");
		});
		expect(setModuleEnabled).toHaveBeenCalledWith("releaseTheme", true);
	});

	test.each([
		["Charts", "chartShortcuts", "Chart Shortcuts", "Shortcut settings"],
		[
			"Release Page",
			"streamLinks",
			"Suggested Streaming Links",
			"Streaming link settings",
		],
		[
			"Release Page",
			"trackTags",
			"Track Genres and Descriptors (beta)",
			"Track tag settings",
		],
		[
			"External reference links",
			"whoSampled",
			"External Reference Links",
			"Reference link settings",
		],
		[
			"External reference links",
			"discogsSearch",
			"External Reference Links",
			"Reference link settings",
		],
		["Content visibility", "hideRatings", "Hide Ratings", "Rating settings"],
		["Content visibility", "hideReviews", "Hide Reviews", "Review settings"],
		["Content visibility", "hideVotes", "Hide Votes", "Vote settings"],
		[
			"Library and user profiles",
			"userCollection",
			"Music Collection",
			"Collection music settings",
		],
		[
			"Library and user profiles",
			"filmCollection",
			"Film Collection",
			"Collection film settings",
		],
	] as const)("opens %s / %s configuration and returns to the expanded feature list", async (group, key, title, child) => {
		await showApp();
		await act(() => findButton(group).click());
		await act(() => featureRow(key).querySelector("button")?.click());
		expect(container.querySelector("header")?.textContent).toContain(title);
		expect(container.querySelector("header img")).toBeNull();

		await act(() => findButton(child).click());
		expect(
			container.querySelector('[aria-label="Dismiss reload notice"]'),
		).not.toBeNull();
		await act(() =>
			container
				.querySelector<HTMLButtonElement>('[aria-label="Back"]')
				?.click(),
		);
		expect(findButton(group).getAttribute("aria-expanded")).toBe("true");
		expect(container.querySelector("header")?.textContent).toContain(
			"EvenBetterRYM",
		);
		expect(setModuleEnabled).not.toHaveBeenCalled();
	});

	test("opens section ordering settings without a separate enable switch", async () => {
		await showApp();
		await act(() => findButton("Artist profiles").click());
		expect(
			featureRow("discographyOrder").querySelector('[role="switch"]'),
		).toBeNull();
		await act(() =>
			featureRow("discographyOrder").querySelector("button")?.click(),
		);
		expect(container.textContent).toContain(
			"Discography section order settings",
		);
		expect(setModuleEnabled).not.toHaveBeenCalled();
	});

	test("opens discography coverage settings from Artist profiles without toggling the feature", async () => {
		await showApp();
		await act(() => findButton("Artist profiles").click());
		await act(() =>
			featureRow("discographyProgress").querySelector("button")?.click(),
		);
		expect(container.querySelector("header")?.textContent).toContain(
			"Discography Progress",
		);
		expect(container.textContent).toContain("Discography coverage settings");
		expect(setModuleEnabled).not.toHaveBeenCalled();
		await act(() =>
			container
				.querySelector<HTMLButtonElement>('[aria-label="Back"]')
				?.click(),
		);
		expect(findButton("Artist profiles").getAttribute("aria-expanded")).toBe(
			"true",
		);
	});
});

describe("Toggle", () => {
	test.each([
		true,
		false,
	])("exposes the checked state and delegates clicks (%s)", async (checked) => {
		const onChange = vi.fn();
		await act(() =>
			render(<Toggle checked={checked} onChange={onChange} />, container),
		);
		const toggle =
			container.querySelector<HTMLButtonElement>('[role="switch"]');
		expect(toggle?.getAttribute("aria-checked")).toBe(String(checked));
		await act(() => toggle?.click());
		expect(onChange).toHaveBeenCalledOnce();
	});
});
