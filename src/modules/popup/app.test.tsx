// @vitest-environment jsdom

import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import browser from "webextension-polyfill";

import {
	getExtensiveLogging,
	setExtensiveLogging,
} from "~/shared/debug-settings";
import { getAllModulesEnabled, setModuleEnabled } from "~/shared/page-settings";
import { type PageKey, pageLabels, pages } from "~/shared/pages";
import { getSpotifyFailures } from "~/shared/spotify-diagnostics";
import { App, Toggle } from "./app";

vi.mock("webextension-polyfill", () => ({
	default: {
		storage: { local: { get: vi.fn(), set: vi.fn() } },
		runtime: {
			getURL: (path: string) => `moz-extension://test/${path}`,
			sendMessage: vi.fn(),
		},
		downloads: { download: vi.fn() },
	},
}));
vi.mock("~/shared/spotify-diagnostics", () => ({
	getSpotifyFailures: vi.fn(),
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
vi.mock("./release-theme-view", () => ({
	ReleaseThemeView: ({
		onSettingsChange,
	}: {
		onSettingsChange: () => void;
	}) => (
		<button type="button" onClick={onSettingsChange}>
			Release theme settings
		</button>
	),
}));
vi.mock("./release-submission-view", () => ({
	ReleaseSubmissionView: ({
		onSettingsChange,
	}: {
		onSettingsChange: () => void;
	}) => (
		<button type="button" onClick={onSettingsChange}>
			Release submission settings
		</button>
	),
}));
vi.mock("./stream-link-icons-view", () => ({
	StreamLinkIconsView: ({
		onSettingsChange,
	}: {
		onSettingsChange: () => void;
	}) => (
		<button type="button" onClick={onSettingsChange}>
			Streaming icon settings
		</button>
	),
}));
vi.mock("./stream-app-links-view", () => ({
	StreamAppLinksView: ({
		onSettingsChange,
	}: {
		onSettingsChange: () => void;
	}) => (
		<button type="button" onClick={onSettingsChange}>
			Streaming app link settings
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
vi.mock("./track-rating-average-view", () => ({
	TrackRatingAverageView: ({
		onSettingsChange,
	}: {
		onSettingsChange: () => void;
	}) => (
		<button type="button" onClick={onSettingsChange}>
			Track rating average settings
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
		Object.keys(pages).map((key) => [
			key,
			!["hideRatings", "hideReviews"].includes(key),
		]),
	) as Record<PageKey, boolean>;
	vi.mocked(getAllModulesEnabled).mockResolvedValue(features);
	vi.mocked(setModuleEnabled).mockResolvedValue();
	vi.mocked(getExtensiveLogging).mockResolvedValue(false);
	vi.mocked(setExtensiveLogging).mockResolvedValue();
	vi.mocked(getSpotifyFailures).mockResolvedValue([]);
	vi.mocked(browser.downloads.download).mockResolvedValue(1);
	vi.mocked(browser.runtime.sendMessage).mockResolvedValue({ ok: true });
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
	test("configures and saves a custom opening count for release lists", async () => {
		const key = "release-lists.release-page-count";
		vi.mocked(browser.storage.local.get).mockResolvedValue({ [key]: 75 });
		vi.mocked(browser.storage.local.set).mockResolvedValue();
		await showApp();
		await act(() => findButton("Release Page").click());
		await act(() =>
			featureRow("releaseLists").querySelector("button")?.click(),
		);
		const input = await vi.waitFor(() => {
			const control = container.querySelector<HTMLInputElement>(
				'input[type="number"]',
			);
			if (!control) throw new Error("Missing release list count input");
			return control;
		});
		expect(input.value).toBe("75");
		expect(container.textContent).toContain("(0–150)");
		expect(container.querySelector("form, button[type='submit']")).toBeNull();
		const alert = () => container.querySelector('[role="alert"]');
		const type = (value: string) =>
			act(() => {
				input.value = value;
				input.dispatchEvent(new Event("input", { bubbles: true }));
			});

		await type("151");
		await act(() => {
			input.dispatchEvent(new FocusEvent("blur"));
		});
		expect(alert()?.textContent).toContain("0 to 150");
		expect(alert()?.nextElementSibling?.textContent).toContain("RYM shows 16");
		expect(browser.storage.local.set).not.toHaveBeenCalled();

		await type("125");
		await act(() => {
			input.dispatchEvent(
				new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
			);
		});
		expect(browser.storage.local.set).toHaveBeenCalledExactlyOnceWith({
			[key]: 125,
		});
		expect(alert()).toBeNull();

		await act(() => {
			input.dispatchEvent(new FocusEvent("blur"));
		});
		expect(browser.storage.local.set).toHaveBeenCalledOnce();
	});

	test("opens the Discogs disclaimer in a separate Disclosures view", async () => {
		await showApp();
		expect(container.querySelector("main")?.textContent).not.toContain(
			"This application uses Discogs’ API",
		);
		const disclosures = findButton("Disclosures");
		expect(disclosures.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
		await act(() => disclosures.click());
		expect(container.querySelector("header")?.textContent).toContain(
			"Disclosures",
		);
		expect(container.querySelector("main")?.textContent).toContain(
			"This application uses Discogs’ API but is not affiliated with, sponsored or endorsed by Discogs. ‘Discogs’ is a trademark of Zink Media, LLC.",
		);
		await act(() =>
			container
				.querySelector<HTMLButtonElement>('[aria-label="Back"]')
				?.click(),
		);
		expect(container.querySelector("header")?.textContent).toContain(
			"EvenBetterRYM",
		);
	});

	test("exports saved Spotify logs even when logging is disabled", async () => {
		const logs = [
			{ requestId: "test", diagnostics: [{ stage: "error", details: "ć" }] },
		];
		vi.mocked(getSpotifyFailures).mockResolvedValue(logs);
		await showApp();
		await act(() => findButton("Debug Options").click());
		await act(() => findButton("Export Spotify logs").click());
		await vi.waitFor(() =>
			expect(browser.downloads.download).toHaveBeenCalledOnce(),
		);
		const options = vi.mocked(browser.downloads.download).mock.calls[0][0];
		expect(options.filename).toBe("even-better-rym-spotify-logs.txt");
		expect(options.url.startsWith("data:text/plain;charset=utf-8,")).toBe(true);
		expect(JSON.parse(decodeURIComponent(options.url.split(",")[1]))).toEqual(
			logs,
		);
		await vi.waitFor(() =>
			expect(container.querySelector("output")?.textContent).toBe(
				"Spotify log download started.",
			),
		);
	});

	test("shows a message instead of exporting when no Spotify logs exist", async () => {
		await showApp();
		await act(() => findButton("Debug Options").click());
		await act(() => findButton("Export Spotify logs").click());
		await vi.waitFor(() =>
			expect(container.querySelector("output")?.textContent).toBe(
				"No Spotify logs to export.",
			),
		);
		expect(browser.downloads.download).not.toHaveBeenCalled();
	});

	test("clears Spotify logs through the background", async () => {
		await showApp();
		await act(() => findButton("Debug Options").click());
		await act(() => findButton("Clear Spotify logs").click());
		await vi.waitFor(() =>
			expect(container.querySelector("output")?.textContent).toBe(
				"Spotify logs cleared.",
			),
		);
		expect(browser.runtime.sendMessage).toHaveBeenCalledExactlyOnceWith({
			type: "clearSpotifySearchFailures",
		});
		expect(setExtensiveLogging).not.toHaveBeenCalled();
	});

	test.each([
		"read",
		"download",
		"clear",
	] as const)("reports a Spotify log %s failure", async (operation) => {
		const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
		vi.mocked(getSpotifyFailures).mockResolvedValue([{ requestId: "test" }]);
		if (operation === "read")
			vi.mocked(getSpotifyFailures).mockRejectedValue(new Error("storage"));
		if (operation === "download")
			vi.mocked(browser.downloads.download).mockRejectedValue(
				new Error("download"),
			);
		if (operation === "clear")
			vi.mocked(browser.runtime.sendMessage).mockResolvedValue({ ok: false });
		await showApp();
		await act(() => findButton("Debug Options").click());
		await act(() =>
			findButton(
				operation === "clear" ? "Clear Spotify logs" : "Export Spotify logs",
			).click(),
		);
		await vi.waitFor(() =>
			expect(container.querySelector('[role="alert"]')?.textContent).toBe(
				`Could not ${operation === "clear" ? "clear" : "export"} Spotify logs.`,
			),
		);
		expect(log).toHaveBeenCalled();
		log.mockRestore();
	});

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
		["hideRatings", false, true],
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

	test("configures Start expanded without enabling release expansion", async () => {
		features.releaseExpansion = false;
		vi.mocked(browser.storage.local.get).mockResolvedValue({});
		vi.mocked(browser.storage.local.set).mockResolvedValue();
		await showApp();
		await act(() => findButton("Release Page").click());
		const row = featureRow("releaseExpansion");
		expect(
			row.querySelector('[role="switch"]')?.getAttribute("aria-checked"),
		).toBe("false");
		await act(() => row.querySelector("button")?.click());
		const setting = await vi.waitFor(() => {
			const button = container.querySelector<HTMLButtonElement>(
				'[aria-labelledby="release-start-expanded-label"]',
			);
			if (!button) throw new Error("Missing Start expanded setting");
			return button;
		});
		expect(setting.getAttribute("aria-checked")).toBe("false");
		await act(() => setting.click());
		expect(browser.storage.local.set).toHaveBeenCalledWith({
			"release-expansion.start-expanded": true,
		});
		await vi.waitFor(() =>
			expect(setting.getAttribute("aria-checked")).toBe("true"),
		);
		expect(setModuleEnabled).not.toHaveBeenCalled();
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
			"Release Submission Tools",
			"releaseSubmission",
			"Release Submission Helper",
			"Release submission settings",
		],
		[
			"Release Page",
			"streamLinks",
			"Suggested Streaming Links",
			"Streaming link settings",
		],
		[
			"Global Modifiers",
			"streamAppLinks",
			"Open Streaming Links in Apps",
			"Streaming app link settings",
		],
		[
			"Global Modifiers",
			"streamLinkIcons",
			"Extension Streaming Icons",
			"Streaming icon settings",
		],
		[
			"Release Page",
			"trackTags",
			"Track Genres and Descriptors (beta)",
			"Track tag settings",
		],
		[
			"Release Page",
			"trackRatingAverage",
			"Suggested Rating Based on Track Average",
			"Track rating average settings",
		],
		[
			"Release Page",
			"releaseTheme",
			"Cover-Based Release Themes (beta)",
			"Release theme settings",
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
