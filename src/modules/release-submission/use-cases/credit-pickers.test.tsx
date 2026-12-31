// @vitest-environment jsdom

import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { ResolveData } from "~/shared/services/types";
import { addCreditLine, removeCreditLine } from "../utils/credit-lines";
import { loadCreditSuggestions } from "../utils/load-credit-suggestions";
import {
	attachCreditRoleSuggestions,
	updateCreditDetails,
} from "../utils/page-functions";
import {
	startArtistSearch,
	watchArtistResultClicks,
} from "../utils/shortcut-popup";
import injectArtistLinkPicker from "./artist-link-picker";
import injectGuestCreditPicker from "./guest-credit-picker";

vi.mock("webextension-polyfill", () => ({ default: {} }));
vi.mock("../utils/credit-lines", async (importOriginal) => ({
	...(await importOriginal<typeof import("../utils/credit-lines")>()),
	addCreditLine: vi.fn(),
	removeCreditLine: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../utils/load-credit-suggestions", () => ({
	loadCreditSuggestions: vi.fn(),
}));
vi.mock("../utils/shortcut-popup", () => ({
	startArtistSearch: vi.fn().mockResolvedValue(undefined),
	watchArtistResultClicks: vi.fn(() => () => undefined),
}));
vi.mock("../utils/page-functions", () => ({
	attachCreditRoleSuggestions: vi.fn().mockResolvedValue(undefined),
	updateCreditDetails: vi.fn().mockResolvedValue(undefined),
	closeShortcutPopup: vi.fn().mockResolvedValue(undefined),
}));

beforeEach(() => {
	vi.mocked(addCreditLine).mockResolvedValue("1");
	vi.mocked(loadCreditSuggestions).mockImplementation((tracks) =>
		Promise.resolve({
			tracks,
			failedPositions: [],
		}),
	);
});

afterEach(() => {
	for (const selector of ["#creditsx", "#tracks_adv"]) {
		const container = document.querySelector(selector)?.nextElementSibling;
		if (container) render(null, container);
	}
	document.body.replaceChildren();
	vi.clearAllMocks();
});

async function setup(data: ResolveData, credits = true, tracks = true) {
	document.body.innerHTML =
		'<input id="parent_id" value="0"><ul id="creditsx"></ul>';
	await act(async () => {
		await injectGuestCreditPicker();
	});
	await act(() => {
		document.dispatchEvent(new CustomEvent("importEvent", { detail: {} }));
		document.dispatchEvent(
			new CustomEvent("importCompleteEvent", {
				detail: { data, options: { fillFields: { tracks, credits } } },
			}),
		);
	});
}

test("loads and offers track and guest credits without importing the tracklist", async () => {
	let finish:
		| ((result: Awaited<ReturnType<typeof loadCreditSuggestions>>) => void)
		| undefined;
	vi.mocked(loadCreditSuggestions).mockImplementation(
		() =>
			new Promise((resolve) => {
				finish = resolve;
			}),
	);
	const tracks = [
		{ position: "1", title: "First", artists: ["Main", "Guest"] },
		{ position: "2", title: "Second", artists: ["Main"], creditsUrl: "song" },
	];
	await setup({ artists: ["Main"], tracks }, true, false);
	await mountTrackPicker("1|Existing one|\n2|Existing two|");
	expect(loadCreditSuggestions).toHaveBeenCalledOnce();
	expect(document.querySelector("#ebr-artist-link-picker")).toBeNull();
	expect(
		document.querySelector("#ebr-suggested-credit-picker output")?.textContent,
	).toContain("Loading song credits");
	const guest = document.querySelector("#ebr-guest-credit-picker");
	expect(guest?.textContent).toContain("Check that they match the");
	const warning = guest?.querySelector<HTMLElement>(
		".ebr-credit-track-warning",
	);
	expect(warning?.style.background).toBe("rgb(255, 240, 240)");
	expect(warning?.style.color).toBe("rgb(138, 28, 28)");
	const guestTable = guest?.querySelector("table");
	expect(guestTable).toBeTruthy();
	expect(guestTable && warning?.compareDocumentPosition(guestTable)).toBe(
		Node.DOCUMENT_POSITION_FOLLOWING,
	);
	expect(
		guest?.querySelector<HTMLInputElement>(
			'input[value="Credit in plain text"]',
		)?.disabled,
	).toBe(true);
	await act(() =>
		finish?.({
			tracks: [
				tracks[0],
				{
					...tracks[1],
					credits: [{ name: "Producer", role: "producer" }],
				},
			],
			failedPositions: [],
		}),
	);
	await vi.waitFor(() => expect(rows()).toHaveLength(1));
	expect(
		document.querySelector("#ebr-suggested-credit-picker")?.textContent,
	).toContain("Check that they match the");
	const suggested = document.querySelector("#ebr-suggested-credit-picker");
	const suggestedWarning = suggested?.querySelector<HTMLElement>(
		".ebr-credit-track-warning",
	);
	expect(suggestedWarning?.style.background).toBe("rgb(255, 240, 240)");
	expect(suggestedWarning?.style.border).toContain("rgb(229, 160, 160)");
	expect(suggestedWarning?.compareDocumentPosition(rows()[0])).toBe(
		Node.DOCUMENT_POSITION_FOLLOWING,
	);
	expect(rows()[0]?.cells[2]?.querySelector("input")?.value).toBe("2");
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>('input[value="Credit in plain text"]')
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenCalledWith({
			id: undefined,
			name: "Producer",
			role: "producer",
			tracks: "2",
		}),
	);
	await act(() =>
		guest
			?.querySelector<HTMLInputElement>('input[value="Credit in plain text"]')
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenCalledWith({
			id: undefined,
			name: "Guest",
			role: "guest",
			tracks: "1",
		}),
	);
	expect(
		document.querySelector<HTMLTextAreaElement>("#track_advanced")?.value,
	).toBe("1|Existing one|\n2|Existing two|");
});

test("offers release-wide and unverified credits when only credits are enabled", async () => {
	await setup(
		{
			releaseCredits: [{ name: "Engineer", role: "engineer" }],
			unverifiedCredits: [{ name: "Unknown" }],
		},
		true,
		false,
	);
	expect(loadCreditSuggestions).not.toHaveBeenCalled();
	expect(rows()).toHaveLength(2);
	expect(rows()[0]?.cells[0]?.querySelector("input")?.value).toBe("Engineer");
	expect(rows()[0]?.cells[2]?.querySelector("input")?.value).toBe("");
	expect(rows()[1]?.cells[0]?.querySelector("input")?.value).toBe("Unknown");
	expect(rows()[1]?.cells[2]?.querySelector("input")?.value).toBe("???");
});

test("formats imported credit names and roles before crediting", async () => {
	await setup({
		releaseCredits: [{ name: "Ａｒｔｉｓｔ ‘name’", role: "mixing — {live}" }],
	});
	expect(rows()[0]?.cells[0]?.querySelector("input")?.value).toBe(
		"Artist 'name'",
	);
	expect(rows()[0]?.cells[1]?.querySelector("input")?.value).toBe(
		"mixing - (live)",
	);
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>('input[value="Credit in plain text"]')
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenCalledWith({
			id: undefined,
			name: "Artist 'name'",
			role: "mixing - (live)",
			tracks: "",
		}),
	);
});

test("does not load or offer credits when both credits and tracks are disabled", async () => {
	await setup(
		{ tracks: [{ creditsUrl: "song", artists: ["Guest"] }] },
		false,
		false,
	);
	expect(loadCreditSuggestions).not.toHaveBeenCalled();
	expect(document.querySelector("#ebr-suggested-credit-picker")).toBeNull();
	expect(document.querySelector("#ebr-guest-credit-picker")).toBeNull();
});

test("offers no guests on DJ mixes, whose tracks are by their own artists", async () => {
	await setup({
		artists: ["Carissa's Wierd"],
		type: "dj mix",
		tracks: [
			{ position: "1", title: "One", artists: ["Carissa's Wierd"] },
			{ position: "2", title: "Two", artists: ["Other Band"] },
		],
	});
	expect(document.querySelector("#ebr-guest-credit-picker")).toBeNull();
});

function rows() {
	return [
		...document.querySelectorAll<HTMLTableRowElement>(
			"#ebr-suggested-credit-picker tbody tr",
		),
	];
}

test("shows album-wide credits with blank Tracks and accepts them without scope corrections", async () => {
	await setup({
		releaseCredits: [
			{ name: "Chris Barnes", role: "vocals" },
			{ name: "Scott Burns", role: "engineer" },
		],
		tracks: [{ position: "1" }, { position: "2" }],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(2));
	expect(document.querySelector(".ebr-credit-track-warning")).toBeNull();
	for (const row of rows()) {
		expect(row.cells[2]?.querySelector("input")?.value).toBe("");
		await act(() =>
			row
				.querySelector<HTMLInputElement>('input[value="Credit in plain text"]')
				?.click(),
		);
	}
	await vi.waitFor(() => expect(addCreditLine).toHaveBeenCalledTimes(2));
	expect(addCreditLine).toHaveBeenCalledWith({
		id: undefined,
		name: "Chris Barnes",
		role: "vocals",
		tracks: "",
	});
	expect(addCreditLine).toHaveBeenCalledWith({
		id: undefined,
		name: "Scott Burns",
		role: "engineer",
		tracks: "",
	});
});

test("uses the selected RYM name for previews when selecting and reusing a credit artist", async () => {
	const name = "Илья Черепко \\-Самохвалов";
	await setup({
		tracks: [
			{
				credits: [
					{ name, role: "composer" },
					{ name, role: "vocals" },
				],
			},
			{ credits: [{ name, role: "composer" }] },
		],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(2));
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>('input[value="Find on RYM"]')
			?.click(),
	);
	await act(() =>
		vi
			.mocked(watchArtistResultClicks)
			.mock.calls.at(-1)?.[0]("1007182", "Илья Черепко-Самохвалов"),
	);
	await vi.waitFor(() => expect(addCreditLine).toHaveBeenCalledOnce());
	expect(addCreditLine).toHaveBeenLastCalledWith({
		id: "1007182",
		name,
		canonicalName: "Илья Черепко-Самохвалов",
		role: "composer",
		tracks: "",
	});
	await vi.waitFor(() =>
		expect(rows()[0]?.cells[3]?.textContent).toBe("[Artist1007182]"),
	);
	await vi.waitFor(() =>
		expect(rows()[1]?.cells[3]?.textContent).toBe(
			"[Artist1007182] (not credited)",
		),
	);
	await act(() =>
		rows()[1]
			?.querySelector<HTMLInputElement>(
				'input[value="Credit with artist link"]',
			)
			?.click(),
	);
	await vi.waitFor(() => expect(addCreditLine).toHaveBeenCalledTimes(2));
	expect(addCreditLine).toHaveBeenLastCalledWith({
		id: "1007182",
		name,
		canonicalName: "Илья Черепко-Самохвалов",
		role: "vocals",
		tracks: "1",
	});
});

test("uses same-side vinyl ranges when accepting suggested and guest credits", async () => {
	const positions = ["A1", "A2", "A3", "A4", "B1", "B2", "B3", "B4"];
	const credited = new Set(["A1", "A2", "A3", "A4", "B1", "B3", "B4"]);
	await setup({
		artists: ["Main"],
		tracks: positions.map((position) => ({
			position,
			artists: credited.has(position) ? ["Main", "Guest"] : ["Main"],
			credits: credited.has(position) ? [{ name: "Ozzy", role: "vocals" }] : [],
		})),
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(1));
	const expectedTracks = "A1-A4, B1, B3, B4";
	expect(rows()[0]?.cells[2]?.querySelector("input")?.value).toBe(
		expectedTracks,
	);
	for (const picker of [
		"#ebr-suggested-credit-picker",
		"#ebr-guest-credit-picker",
	]) {
		await act(() =>
			document
				.querySelector<HTMLInputElement>(
					`${picker} input[value="Credit in plain text"]`,
				)
				?.click(),
		);
	}
	await vi.waitFor(() => expect(addCreditLine).toHaveBeenCalledTimes(2));
	expect(addCreditLine).toHaveBeenNthCalledWith(1, {
		id: undefined,
		name: "Ozzy",
		role: "vocals",
		tracks: expectedTracks,
	});
	expect(addCreditLine).toHaveBeenNthCalledWith(2, {
		id: undefined,
		name: "Guest",
		role: "guest",
		tracks: expectedTracks,
	});
});

async function mountTrackPicker(text = "1|One|\n2|Two|") {
	document.body.insertAdjacentHTML(
		"beforeend",
		`
		<div><div id="tracks_simp"><table><tbody><tr id="track_base"></tr></tbody></table></div>
		<div id="tracks_adv"><textarea id="track_advanced"></textarea></div></div>
	`,
	);
	const input = document.querySelector<HTMLTextAreaElement>("#track_advanced");
	if (input) input.value = text;
	await act(async () => {
		await injectArtistLinkPicker();
	});
}

const trackRows = () => [
	...document.querySelectorAll<HTMLTableRowElement>(
		"#ebr-artist-link-picker tbody tr",
	),
];

test("orders suggested and guest credits by appearance without reordering source data", async () => {
	const data: ResolveData = {
		artists: ["Main"],
		tracks: [
			{
				position: "1",
				artists: ["Main", "Zulu", "éclair", "beta", "Alpha"],
				credits: [
					{ name: "Zulu", role: "mastering" },
					{ name: "Alpha", role: "songwriting" },
					{ name: "beta", role: "mixing" },
					{ name: "Alpha", role: "producer" },
					{ name: "éclair", role: "vocals" },
				],
			},
			{
				position: "2",
				artists: ["Main"],
				credits: [
					{ name: "Alpha", role: "producer" },
					{ name: "Zulu", role: "mastering" },
				],
			},
			{
				position: "3",
				artists: ["Main"],
				credits: [{ name: "Zulu", role: "mastering" }],
			},
		],
	};
	const original = JSON.stringify(data);
	await setup(data);
	await vi.waitFor(() => expect(rows()).toHaveLength(5));
	const guests = [
		...document.querySelectorAll<HTMLTableRowElement>(
			"#ebr-guest-credit-picker tbody tr",
		),
	];
	expect(guests.map((row) => row.cells[0]?.textContent)).toEqual([
		"Zulu",
		"éclair",
		"beta",
		"Alpha",
	]);
	expect(
		rows().map((row) => [
			row.cells[0]?.querySelector("input")?.value,
			row.cells[1]?.querySelector("input")?.value,
			row.cells[2]?.querySelector("input")?.value,
		]),
	).toEqual([
		["Zulu", "mastering", ""],
		["Alpha", "songwriting", "1"],
		["Alpha", "producer", "1, 2"],
		["beta", "mixing", "1"],
		["éclair", "vocals", "1"],
	]);
	await act(() =>
		rows()[1]
			?.querySelector<HTMLInputElement>('input[value="Credit in plain text"]')
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenLastCalledWith({
			id: undefined,
			name: "Alpha",
			role: "songwriting",
			tracks: "1",
		}),
	);
	await act(() =>
		guests[0]
			?.querySelector<HTMLInputElement>('input[value="Credit in plain text"]')
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenLastCalledWith({
			id: undefined,
			name: "Zulu",
			role: "guest",
			tracks: "1",
		}),
	);
	expect(JSON.stringify(data)).toBe(original);
});

test("orders guests by first eligible track appearance rather than frequency or other roles", async () => {
	await setup({
		artists: ["Main"],
		tracks: [
			{ header: true, artists: ["Header"] },
			{
				position: "1",
				artists: ["Main", "Zulu", "Alpha"],
				credits: [
					{ name: "Alpha", role: "featured" },
					{ name: "Beta", role: "producer" },
				],
			},
			{
				position: "2",
				artists: ["Main", "Alpha", "Beta"],
			},
			{
				position: "3",
				artists: ["Main", "Beta", "Alpha"],
			},
		],
	});
	const guests = () => [
		...document.querySelectorAll<HTMLTableRowElement>(
			"#ebr-guest-credit-picker tbody tr",
		),
	];
	await vi.waitFor(() => expect(guests()).toHaveLength(3));
	expect(guests().map((row) => row.cells[0]?.textContent)).toEqual([
		"Zulu",
		"Alpha",
		"Beta",
	]);
	await act(() =>
		guests()[1]
			?.querySelector<HTMLInputElement>('input[value="Credit in plain text"]')
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenLastCalledWith({
			id: undefined,
			name: "Alpha",
			role: "guest",
			tracks: "2, 3",
		}),
	);
});

test("shows track credits by first appearance even when later artists have album-wide credits", async () => {
	const data: ResolveData = {
		releaseCredits: [
			{ name: "Release only", role: "mastering" },
			{ name: "Later", role: "producer" },
		],
		unverifiedCredits: [{ name: "Unverified", role: "???" }],
		tracks: [
			{
				position: "1",
				credits: [
					{ name: "Zulu", role: "vocals" },
					{ name: "Alpha", role: "mixing" },
				],
			},
			{
				position: "2",
				credits: [
					{ name: "Later", role: "vocals" },
					{ name: "Alpha", role: "mixing" },
				],
			},
			{ position: "3", credits: [{ name: "Alpha", role: "mixing" }] },
		],
	};
	const original = JSON.stringify(data);
	await setup(data);
	await vi.waitFor(() => expect(rows()).toHaveLength(6));
	expect(
		rows().map((row) => [
			row.cells[0]?.querySelector("input")?.value,
			row.cells[1]?.querySelector("input")?.value,
			row.cells[2]?.querySelector("input")?.value,
		]),
	).toEqual([
		["Zulu", "vocals", "1"],
		["Alpha", "mixing", ""],
		["Later", "producer", ""],
		["Later", "vocals", "2"],
		["Release only", "mastering", ""],
		["Unverified", "???", "???"],
	]);
	expect(JSON.stringify(data)).toBe(original);
});

test("shows the main artist first only when credited on the first track", async () => {
	await setup({
		artists: ["Main"],
		tracks: [
			{ header: true, title: "Disc 1" },
			{
				position: "1",
				credits: [
					{ name: "Producer", role: "producer" },
					{ name: "Main", role: "vocals" },
				],
			},
			{ position: "2", credits: [{ name: "Main", role: "lyrics" }] },
		],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(3));
	expect(
		rows().map((row) => row.cells[0]?.querySelector("input")?.value),
	).toEqual(["Main", "Main", "Producer"]);
});

test("deduplicates WLR's loaded featured credits against guests using one shared enrichment", async () => {
	let finish:
		| ((result: Awaited<ReturnType<typeof loadCreditSuggestions>>) => void)
		| undefined;
	vi.mocked(loadCreditSuggestions).mockImplementation(
		() =>
			new Promise((resolve) => {
				finish = resolve;
			}),
	);
	const featured = new Map([
		["2", "Kanye West"],
		["6", "Kid Cudi"],
		["10", "Future"],
	]);
	const tracks = Array.from({ length: 24 }, (_, index) => {
		const position = String(index + 1);
		const feature = featured.get(position);
		return {
			position,
			title: "Song",
			artists: feature ? ["Playboi Carti", feature] : ["Playboi Carti"],
			creditsUrl: `https://open.spotify.com/track/${position.padStart(22, "0")}`,
		};
	});
	await setup({ artists: ["Playboi Carti"], tracks });
	expect(
		document.querySelector("#ebr-suggested-credit-picker output")?.textContent,
	).toContain("Loading song credits");
	await mountTrackPicker("2|Go2DaMoon|\n6|M3tamorphosis|\n10|Teen X|");
	expect(
		document.querySelector("#ebr-artist-link-picker")?.textContent,
	).toContain("Loading song credits");
	expect(document.querySelector("#ebr-artist-link-picker input")).toBeNull();
	expect(
		document.querySelector<HTMLInputElement>(
			'#ebr-guest-credit-picker input[value="Credit in plain text"]',
		)?.disabled,
	).toBe(true);
	await act(() =>
		finish?.({
			tracks: tracks.map((track) => ({
				...track,
				credits: featured.has(track.position)
					? [{ name: featured.get(track.position) ?? "", role: "featured" }]
					: [],
			})),
			failedPositions: [],
		}),
	);
	await vi.waitFor(() =>
		expect(document.querySelector("#ebr-guest-credit-picker")).toBeNull(),
	);
	expect(
		document.querySelector("#ebr-suggested-credit-picker output"),
	).toBeNull();
	expect(
		rows().map((row) => [
			row.cells[0]?.querySelector("input")?.value,
			row.cells[1]?.querySelector("input")?.value,
			row.cells[2]?.querySelector("input")?.value,
		]),
	).toEqual([
		["Kanye West", "featured", "2"],
		["Kid Cudi", "featured", "6"],
		["Future", "featured", "10"],
	]);
	expect(loadCreditSuggestions).toHaveBeenCalledOnce();
	expect(addCreditLine).not.toHaveBeenCalled();
	expect(trackRows().map((row) => row.cells[0]?.textContent)).toEqual([
		"Playboi Carti",
	]);
	expect(document.querySelector("textarea")?.value).toBe(
		"2|Go2DaMoon|\n6|M3tamorphosis|\n10|Teen X|",
	);
});

test("keeps and submits only guest appearances not covered by the person's loaded featured credits", async () => {
	vi.mocked(loadCreditSuggestions).mockImplementation((tracks) =>
		Promise.resolve({
			tracks: tracks.map((track, index) => ({
				...track,
				credits: [
					{ name: "Guest", role: index === 0 ? "featured" : "producer" },
				],
			})),
			failedPositions: [],
		}),
	);
	await setup({
		artists: ["Main"],
		tracks: [
			{
				position: "1",
				title: "One",
				artists: ["Main", "Guest"],
				creditsUrl: "song-one",
			},
			{
				position: "2",
				title: "Two",
				artists: ["Main", "Guest"],
				creditsUrl: "song-two",
			},
		],
	});
	await mountTrackPicker();
	expect(trackRows().map((row) => row.cells[0]?.textContent)).toEqual([
		"Main",
		"Guest",
	]);
	const guest = document.querySelector("#ebr-guest-credit-picker tbody tr");
	expect(guest?.textContent).toContain("tracks 2");
	expect(
		rows().map((row) => row.cells[1]?.querySelector("input")?.value),
	).toEqual(["featured", "producer"]);
	await act(() =>
		guest
			?.querySelector<HTMLInputElement>('input[value="Credit in plain text"]')
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenCalledWith({
			id: undefined,
			name: "Guest",
			role: "guest",
			tracks: "2",
		}),
	);
	await act(() =>
		trackRows()[1]
			?.querySelector<HTMLInputElement>('input[value="Put in plain text"]')
			?.click(),
	);
	await vi.waitFor(() =>
		expect(document.querySelector("textarea")?.value).toBe(
			"1|One|\n2|Guest - Two|",
		),
	);
	expect(loadCreditSuggestions).toHaveBeenCalledOnce();
});

test("excludes loaded featured artists from track titles even when credit import is disabled", async () => {
	vi.mocked(loadCreditSuggestions).mockImplementation((tracks) =>
		Promise.resolve({
			tracks: tracks.map((track) => ({
				...track,
				credits: [{ name: "Guest", role: "featured" }],
			})),
			failedPositions: [],
		}),
	);
	await setup(
		{
			artists: ["Main"],
			tracks: [
				{
					position: "1",
					title: "One",
					artists: ["Main", "Guest"],
					creditsUrl: "song",
				},
			],
		},
		false,
	);
	await mountTrackPicker("1|One|");
	expect(trackRows().map((row) => row.cells[0]?.textContent)).toEqual(["Main"]);
	expect(document.querySelector("#ebr-suggested-credit-picker")).toBeNull();
	expect(document.querySelector("#ebr-guest-credit-picker")).toBeNull();
	expect(loadCreditSuggestions).toHaveBeenCalledOnce();
});

test("shares newly discovered co-main artists with the track picker without suggesting them as guests", async () => {
	vi.mocked(loadCreditSuggestions).mockImplementation((tracks) =>
		Promise.resolve({
			tracks: tracks.map((track) => ({
				...track,
				artists: ["1000 Eyes", "Tom Schley"],
				credits: [{ name: "Tom Schley", role: "composition" }],
			})),
			failedPositions: [],
		}),
	);
	await setup({
		artists: ["1000 Eyes", "Tom Schley"],
		tracks: [
			{
				position: "1",
				title: "vholume",
				artists: ["1000 Eyes"],
				creditsUrl: "https://www.deezer.com/track/4266030142",
			},
		],
	});
	await mountTrackPicker("1|vholume|");
	expect(trackRows().map((row) => row.cells[0]?.textContent)).toEqual([
		"1000 Eyes",
		"Tom Schley",
	]);
	expect(document.querySelector("#ebr-guest-credit-picker")).toBeNull();
	expect(rows()[0]?.cells[0]?.querySelector("input")?.value).toBe("Tom Schley");
	expect(rows()[0]?.cells[1]?.querySelector("input")?.value).toBe(
		"composition",
	);
	expect(document.querySelector("textarea")?.value).toBe("1|vholume|");
	expect(loadCreditSuggestions).toHaveBeenCalledOnce();
	expect(
		vi.mocked(loadCreditSuggestions).mock.calls[0]?.[1].releaseArtists,
	).toEqual(["1000 Eyes", "Tom Schley"]);
});

test("shows suggestions below guests with separate roles and correct whole-release/subset tracks", async () => {
	await setup({
		artists: ["Main"],
		tracks: [
			{
				position: "1",
				artists: ["Guest"],
				credits: [
					{ name: "Person", role: "producer" },
					{ name: "Person", role: "songwriting" },
				],
			},
			{ position: "2", credits: [{ name: "Person", role: "producer" }] },
		],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(2));
	expect(
		document.querySelector("#ebr-guest-credit-picker")?.nextElementSibling?.id,
	).toBe("ebr-suggested-credit-picker");
	expect(
		[...document.querySelectorAll("#ebr-suggested-credit-picker th")].map(
			(cell) => cell.textContent,
		),
	).toEqual(["Artist", "Suggested role", "Tracks", "Status", "Actions"]);
	expect(
		rows().map((row) =>
			[...row.cells]
				.slice(0, 3)
				.map((cell) => cell.querySelector("input")?.value ?? cell.textContent),
		),
	).toEqual([
		["Person", "producer", ""],
		["Person", "songwriting", "1"],
	]);
	await act(() =>
		rows()[1]
			?.querySelector<HTMLInputElement>('input[value="Credit in plain text"]')
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenCalledWith({
			id: undefined,
			name: "Person",
			role: "songwriting",
			tracks: "1",
		}),
	);
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>('input[value="Credit in plain text"]')
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenCalledWith({
			id: undefined,
			name: "Person",
			role: "producer",
			tracks: "",
		}),
	);
	expect(removeCreditLine).not.toHaveBeenCalled();
});

test("linking a suggestion credits only that row when the person's roles have different coverage", async () => {
	await setup({
		tracks: [
			{
				title: "Track",
				credits: [
					{ name: "Person", role: "producer" },
					{ name: "Person", role: "songwriting" },
				],
			},
			{ title: "Other track", credits: [{ name: "Person", role: "producer" }] },
		],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(2));
	await act(() =>
		rows()[1]
			?.querySelector<HTMLInputElement>('input[value="Find on RYM"]')
			?.click(),
	);
	await act(() =>
		vi.mocked(watchArtistResultClicks).mock.calls.at(-1)?.[0]("12"),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenCalledExactlyOnceWith({
			id: "12",
			name: "Person",
			role: "songwriting",
			tracks: "1",
		}),
	);
	await vi.waitFor(() =>
		expect(
			rows()[1]?.querySelector('input[value="Replace artist link"]'),
		).not.toBeNull(),
	);
	expect(
		rows()[0]?.querySelector('input[value="Replace artist link"]'),
	).not.toBeNull();
	expect(
		rows()[0]?.querySelector<HTMLInputElement>(
			'input[value="Credit with artist link"]',
		)?.disabled,
	).toBe(false);
	expect(addCreditLine).toHaveBeenCalledOnce();
});

test.each([
	{
		imported: "劣",
		selected: "劣 [Lie]",
		artistId: "2068672",
		token: "[Artist2068672]",
	},
	{
		imported: "Andrei Babrouka",
		selected: "Андрей Бобровко [Andrey Bobrovko]",
		artistId: "1109839",
		token: "[Artist1109839,Andrei Babrouka]",
	},
	{
		imported: "Molchat Doma",
		selected: "Молчат Дома",
		artistId: "1238361",
		token: "[Artist1238361,Molchat Doma]",
	},
	{
		imported: "Molchat Doma",
		selected: "Molchat Doma",
		artistId: "1238361",
		token: "[Artist1238361]",
	},
])("preserves imported artist spelling only when it differs from the RYM name ($selected)", async ({
	imported,
	selected,
	artistId,
	token,
}) => {
	const actual = await vi.importActual<
		typeof import("../utils/shortcut-popup")
	>("../utils/shortcut-popup");
	vi.mocked(watchArtistResultClicks).mockImplementationOnce(
		actual.watchArtistResultClicks,
	);
	await setup({
		artists: [imported],
		tracks: [
			{
				artists: [imported],
				credits: [{ name: imported, role: "vocals" }],
			},
		],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(1));
	const frame = document.createElement("iframe");
	frame.id = "shortcutsearchframe";
	document.body.append(frame);
	const doc = frame.contentDocument;
	if (!doc) throw new Error("Missing artist search document");
	doc.body.innerHTML = `<div onclick="window.parent.createShortcut('a', '${artistId}');return false;">
		<table><tbody><tr id="infobox${artistId}" class="infobox">
			<td></td><td><b><span id="artistname${artistId}">${selected}</span></b>
				<span class="subinfo">a.k.a: ${imported}<br><div>Artist biography</div></span>
			</td>
		</tr></tbody></table>
	</div>`;
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>('input[value="Find on RYM"]')
			?.click(),
	);
	await act(() =>
		doc.querySelector<HTMLElement>(`#artistname${artistId}`)?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenCalledExactlyOnceWith({
			id: artistId,
			name: imported,
			canonicalName: selected,
			...(token.includes(",") ? { creditedName: imported } : {}),
			role: "vocals",
			tracks: "",
		}),
	);
	await vi.waitFor(() => expect(rows()[0]?.cells[3]?.textContent).toBe(token));
});

test.each([
	false,
	true,
])("shows and accepts matching ordinary roles as one editable suggestion (subset=%s)", async (subset) => {
	const credits = [
		{ name: "Person", role: "composition" },
		{ name: "Person", role: "songwriting" },
		{ name: "Person", role: "producer" },
	];
	await setup({
		tracks: [
			{ position: "1", credits },
			{ position: "2", credits },
			{ position: "3", credits },
			...(subset ? [{ position: "4" }] : []),
		],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(1));
	expect(rows()[0]?.cells[1]?.querySelector("input")?.value).toBe(
		"composition, songwriting, producer",
	);
	expect(rows()[0]?.cells[2]?.querySelector("input")?.value).toBe(
		subset ? "1-3" : "",
	);
	expect(addCreditLine).not.toHaveBeenCalled();
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>('input[value="Credit in plain text"]')
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenCalledExactlyOnceWith({
			id: undefined,
			name: "Person",
			role: "composition, songwriting, producer",
			tracks: subset ? "1-3" : "",
		}),
	);
	await editDetail(1, "composition, lyrics");
	await vi.waitFor(() =>
		expect(updateCreditDetails).toHaveBeenCalledExactlyOnceWith(
			"1",
			"composition, lyrics",
			subset ? "1-3" : "",
		),
	);
	expect(addCreditLine).toHaveBeenCalledOnce();
});

test("reuses release-artist links on matching suggestions without adding credits automatically", async () => {
	await setup({});
	await act(() => {
		document.dispatchEvent(
			new CustomEvent("releaseArtistLabelsEvent", {
				detail: {
					names: ["1000 Eyes", "Tom Schley"],
					labels: new Map([
						["1000 Eyes", "[Artist1639184]"],
						["Tom Schley", "[Artist2111224]"],
					]),
				},
			}),
		);
		document.dispatchEvent(
			new CustomEvent("importCompleteEvent", {
				detail: {
					data: {
						tracks: [
							{
								credits: [
									{ name: "1000 eyes", role: "producer" },
									{ name: "Tom Schley", role: "songwriting" },
									{ name: "Other", role: "mixing" },
								],
							},
						],
					},
					options: { fillFields: { tracks: true, credits: true } },
				},
			}),
		);
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(3));
	expect(rows()[0]?.cells[3]?.textContent).toContain("[Artist1639184]");
	expect(rows()[1]?.cells[3]?.textContent).toContain("[Artist2111224]");
	expect(rows()[0]?.cells[3]?.textContent).toContain("not credited");
	expect(addCreditLine).not.toHaveBeenCalled();
	expect(
		rows()[2]?.querySelector<HTMLInputElement>(
			'input[value="Credit with artist link"]',
		)?.disabled,
	).toBe(false);
	await act(() =>
		rows()[2]
			?.querySelector<HTMLInputElement>(
				'input[value="Credit with artist link"]',
			)
			?.click(),
	);
	expect(
		rows()[2]
			?.querySelector('[role="alert"] button')
			?.getAttribute("aria-label"),
	).toBe('Link Other to a RYM artist first, or use "Credit in plain text".');
	expect(addCreditLine).not.toHaveBeenCalled();
	await act(() =>
		rows()[2]
			?.querySelector<HTMLInputElement>('input[value="Find on RYM"]')
			?.click(),
	);
	await act(() =>
		vi.mocked(watchArtistResultClicks).mock.calls.at(-1)?.[0]("12"),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenLastCalledWith({
			id: "12",
			name: "Other",
			role: "mixing",
			tracks: "",
		}),
	);
	expect(rows()[2]?.querySelector('[role="alert"]')).toBeNull();
	await editDetail(1, "producer, mixing");
	await editDetail(2, "2, 4");
	expect(addCreditLine).toHaveBeenCalledOnce();
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>(
				'input[value="Credit with artist link"]',
			)
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenLastCalledWith({
			id: "1639184",
			name: "1000 eyes",
			role: "producer, mixing",
			tracks: "2, 4",
		}),
	);
	await act(() =>
		rows()[1]
			?.querySelector<HTMLInputElement>(
				'input[value="Credit with artist link"]',
			)
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenLastCalledWith({
			id: "2111224",
			name: "Tom Schley",
			role: "songwriting",
			tracks: "",
		}),
	);
});

test("shares a selected suggestion's artist link across roles, but keeps plain-text and skip decisions independent", async () => {
	await setup({
		tracks: [
			{
				credits: [
					{ name: "Person", role: "producer" },
					{ name: "Person", role: "songwriting" },
					{ name: "Person", role: "mixing" },
				],
			},
			{
				credits: [
					{ name: "Person", role: "producer" },
					{ name: "Person", role: "mixing" },
				],
			},
			{ credits: [{ name: "Person", role: "mixing" }] },
		],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(3));
	await act(() =>
		rows()[1]
			?.querySelector<HTMLInputElement>('input[value="Credit in plain text"]')
			?.click(),
	);
	await vi.waitFor(() => expect(addCreditLine).toHaveBeenCalledOnce());
	await act(() =>
		rows()[2]
			?.querySelector<HTMLInputElement>('input[value="Don\'t credit"]')
			?.click(),
	);
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>('input[value="Find on RYM"]')
			?.click(),
	);
	await act(() =>
		vi.mocked(watchArtistResultClicks).mock.calls.at(-1)?.[0]("12"),
	);
	await vi.waitFor(() => expect(addCreditLine).toHaveBeenCalledTimes(2));
	expect(rows()[1]?.cells[3]?.textContent).toBe("credited in plain text");
	expect(rows()[2]?.cells[3]?.textContent).toBe("not credited");
	await act(() =>
		rows()[2]
			?.querySelector<HTMLInputElement>(
				'input[value="Credit with artist link"]',
			)
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenLastCalledWith({
			id: "12",
			name: "Person",
			role: "mixing",
			tracks: "",
		}),
	);
});

test("accepts new track/release associations and clears them for the next import", async () => {
	const data: ResolveData = {
		tracks: [{ credits: [{ name: "Person", role: "producer" }] }],
	};
	await setup(data);
	await vi.waitFor(() => expect(rows()).toHaveLength(1));
	await act(() => {
		document.dispatchEvent(
			new CustomEvent("artistAssociationEvent", {
				detail: { name: "Person", artistId: "12" },
			}),
		);
	});
	expect(rows()[0]?.cells[3]?.textContent).toContain("[Artist12]");
	await act(() => {
		document.dispatchEvent(
			new CustomEvent("releaseArtistLabelsEvent", {
				detail: {
					names: ["Person"],
					labels: new Map([["Person", "[Artist34]"]]),
				},
			}),
		);
	});
	expect(rows()[0]?.cells[3]?.textContent).toContain("[Artist34]");
	expect(addCreditLine).not.toHaveBeenCalled();
	await act(() => {
		document.dispatchEvent(new CustomEvent("importEvent", { detail: {} }));
		document.dispatchEvent(
			new CustomEvent("importCompleteEvent", {
				detail: {
					data,
					options: { fillFields: { credits: true, tracks: true } },
				},
			}),
		);
	});

	await vi.waitFor(() => expect(rows()).toHaveLength(1));
	expect(rows()[0]?.cells[3]?.textContent).toBe("not chosen yet");
	expect(
		rows()[0]?.querySelector<HTMLInputElement>(
			'input[value="Credit with artist link"]',
		)?.disabled,
	).toBe(false);
});

test("clears a remembered alias when a new search selects the same ID under a matching name", async () => {
	await setup({
		tracks: [
			{
				credits: [
					{ name: "Molchat Doma", role: "producer" },
					{ name: "Molchat Doma", role: "vocals" },
				],
			},
			{ credits: [{ name: "Molchat Doma", role: "producer" }] },
		],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(2));
	await act(() => {
		document.dispatchEvent(
			new CustomEvent("releaseArtistLabelsEvent", {
				detail: {
					names: ["Molchat Doma"],
					labels: new Map([["Molchat Doma", "[Artist1238361,Molchat Doma]"]]),
					artistNames: new Map([["Molchat Doma", "Молчат Дома"]]),
				},
			}),
		);
	});
	expect(rows()[1]?.cells[3]?.textContent).toBe(
		"[Artist1238361,Molchat Doma] (not credited)",
	);
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>('input[value="Replace artist link"]')
			?.click(),
	);
	await act(() =>
		vi
			.mocked(watchArtistResultClicks)
			.mock.calls.at(-1)?.[0]("1238361", "Molchat Doma"),
	);
	await vi.waitFor(() =>
		expect(rows()[1]?.cells[3]?.textContent).toBe(
			"[Artist1238361] (not credited)",
		),
	);
	await act(() =>
		rows()[1]
			?.querySelector<HTMLInputElement>(
				'input[value="Credit with artist link"]',
			)
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenLastCalledWith({
			id: "1238361",
			name: "Molchat Doma",
			canonicalName: "Molchat Doma",
			role: "vocals",
			tracks: "1",
		}),
	);
});

test("reuses a guest's link for suggested roles without treating the roles as already credited", async () => {
	await setup({
		artists: ["Main"],
		tracks: [
			{ artists: ["Person"], credits: [{ name: "Person", role: "vocals" }] },
			{ artists: ["Main"] },
		],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(1));
	await act(() =>
		document
			.querySelector<HTMLInputElement>(
				'#ebr-guest-credit-picker input[value="Find on RYM"]',
			)
			?.click(),
	);
	await act(() =>
		vi.mocked(watchArtistResultClicks).mock.calls.at(-1)?.[0]("12"),
	);
	await vi.waitFor(() => expect(addCreditLine).toHaveBeenCalledOnce());
	await vi.waitFor(() =>
		expect(rows()[0]?.cells[3]?.textContent).toBe("[Artist12] (not credited)"),
	);
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>(
				'input[value="Credit with artist link"]',
			)
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenLastCalledWith({
			id: "12",
			name: "Person",
			role: "vocals",
			tracks: "1",
		}),
	);
	expect(addCreditLine).toHaveBeenCalledTimes(2);
	expect(removeCreditLine).not.toHaveBeenCalled();
});

test.each([
	false,
	true,
])("preserves a release artist's credited alias across suggested roles (search=%s)", async (search) => {
	await setup({
		tracks: [
			{
				credits: [
					{ name: "zavet", role: "producer" },
					{ name: "zavet", role: "vocals" },
				],
			},
			{ credits: [{ name: "zavet", role: "producer" }] },
		],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(2));
	await act(() => {
		document.dispatchEvent(
			new CustomEvent("releaseArtistLabelsEvent", {
				detail: {
					names: ["zavet"],
					labels: new Map([["zavet", "[Artist1479561,zavet]"]]),
				},
			}),
		);
	});
	expect(rows()[0]?.cells[3]?.textContent).toBe(
		"[Artist1479561,zavet] (not credited)",
	);
	expect(addCreditLine).not.toHaveBeenCalled();
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>(
				`input[value="${search ? "Replace artist link" : "Credit with artist link"}"]`,
			)
			?.click(),
	);
	if (search)
		await act(() =>
			vi.mocked(watchArtistResultClicks).mock.calls.at(-1)?.[0]("1479561"),
		);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenCalledExactlyOnceWith({
			id: "1479561",
			name: "zavet",
			creditedName: "zavet",
			role: "producer",
			tracks: "",
		}),
	);
	await vi.waitFor(() =>
		expect(rows()[0]?.cells[3]?.textContent).toBe("[Artist1479561,zavet]"),
	);
	expect(
		rows()[0]?.querySelector<HTMLInputElement>(
			'input[value="Credit with artist link"]',
		)?.disabled,
	).toBe(false);
	await act(() =>
		rows()[1]
			?.querySelector<HTMLInputElement>(
				'input[value="Credit with artist link"]',
			)
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenLastCalledWith({
			id: "1479561",
			name: "zavet",
			creditedName: "zavet",
			role: "vocals",
			tracks: "1",
		}),
	);
	await editDetail(1, "mixing");
	await vi.waitFor(() =>
		expect(updateCreditDetails).toHaveBeenCalledWith("1", "mixing", ""),
	);
	expect(rows()[0]?.cells[3]?.textContent).toBe("[Artist1479561,zavet]");
});

test("retains title-based featured suggestions when song-credit loading partially fails", async () => {
	vi.mocked(loadCreditSuggestions).mockImplementation((tracks) =>
		Promise.resolve({
			tracks,
			failedPositions: ["2"],
		}),
	);
	await setup({
		artists: ["Main"],
		tracks: [
			{ position: "1", title: "First", artists: ["Main", "Kanye West"] },
			{
				position: "2",
				title: "Go2DaMoon (feat. Kanye West)",
				artists: ["Main", "Kanye West"],
				creditsUrl: "song",
			},
		],
	});
	await mountTrackPicker("1|First|\n2|Go2DaMoon|");
	await vi.waitFor(() =>
		expect(document.querySelector('[role="alert"]')?.textContent).toContain(
			"tracks 2",
		),
	);
	expect(rows()[0]?.cells[0]?.querySelector("input")?.value).toBe("Kanye West");
	expect(rows()[0]?.cells[1]?.querySelector("input")?.value).toBe("featured");
	expect(rows()[0]?.cells[2]?.querySelector("input")?.value).toBe("2");
	const guest = document.querySelector("#ebr-guest-credit-picker tbody tr");
	expect(guest?.textContent).toContain("Kanye West");
	expect(guest?.textContent).toContain("tracks 1");
	expect(guest?.textContent).not.toContain("tracks 1, 2");
	expect(
		guest?.querySelector<HTMLInputElement>(
			'input[value="Credit in plain text"]',
		)?.disabled,
	).toBe(false);
	await act(() =>
		trackRows()[1]
			?.querySelector<HTMLInputElement>('input[value="Put in plain text"]')
			?.click(),
	);
	await vi.waitFor(() =>
		expect(document.querySelector("textarea")?.value).toBe(
			"1|Kanye West - First|\n2|Go2DaMoon|",
		),
	);
});

test("does not restore old guests or suggestions over a new import after cancelling loading", async () => {
	let finish:
		| ((result: Awaited<ReturnType<typeof loadCreditSuggestions>>) => void)
		| undefined;
	vi.mocked(loadCreditSuggestions).mockImplementation(
		() =>
			new Promise((resolve) => {
				finish = resolve;
			}),
	);
	await setup({
		artists: ["Main"],
		tracks: [{ title: "Track", artists: ["Main", "Old"], creditsUrl: "song" }],
	});
	await mountTrackPicker();
	expect(document.querySelector('[role="status"]')).not.toBeNull();
	expect(
		document.querySelector("#ebr-guest-credit-picker")?.textContent,
	).toContain("Old");
	await act(() => {
		document.dispatchEvent(new CustomEvent("importEvent", { detail: {} }));
		document.dispatchEvent(
			new CustomEvent("importCompleteEvent", {
				detail: {
					data: {
						artists: ["Main"],
						tracks: [{ title: "New track", artists: ["Main", "New"] }],
					},
					options: { fillFields: { tracks: true, credits: true } },
				},
			}),
		);
	});
	await act(async () => {
		finish?.({
			tracks: [
				{
					artists: ["Main", "Old"],
					credits: [{ name: "Old", role: "producer" }],
				},
			],
			failedPositions: [],
		});
		await Promise.resolve();
	});
	expect(document.querySelector("#ebr-suggested-credit-picker")).toBeNull();
	expect(
		document.querySelector("#ebr-guest-credit-picker")?.textContent,
	).toContain("New");
	expect(
		document.querySelector("#ebr-guest-credit-picker")?.textContent,
	).not.toContain("Old");
	expect(loadCreditSuggestions).toHaveBeenCalledOnce();
	expect(trackRows().map((row) => row.cells[0]?.textContent)).toEqual([
		"Main",
		"New",
	]);
});

test("does not load or offer suggestions when credit import is disabled", async () => {
	await setup(
		{ tracks: [{ creditsUrl: "song", title: "Track (feat. Guest)" }] },
		false,
	);
	expect(loadCreditSuggestions).not.toHaveBeenCalled();
	expect(document.querySelector("#ebr-suggested-credit-picker")).toBeNull();
});

test("offers an unmapped album-wide artwork role without question-mark placeholders", async () => {
	await setup({
		tracks: [
			{ credits: [{ name: "rose-engine", role: "artwork by" }] },
			{ credits: [{ name: "rose-engine", role: "artwork by" }] },
		],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(1));
	expect(rows()[0]?.cells[1]?.querySelector("input")?.value).toBe("artwork by");
	expect(rows()[0]?.cells[2]?.querySelector("input")?.value).toBe("");
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>('input[value="Credit in plain text"]')
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenCalledExactlyOnceWith({
			id: undefined,
			name: "rose-engine",
			role: "artwork by",
			tracks: "",
		}),
	);
});

test("puts unverified names last and prevents placeholder values from being submitted", async () => {
	await setup({
		tracks: [{ credits: [{ name: "Track Person", role: "producer" }] }],
		unverifiedCredits: [
			{ name: "Release Person", role: "mixing engineer" },
			{ name: "Description Person" },
		],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(3));
	expect(
		rows().map((row) => row.cells[0]?.querySelector("input")?.value),
	).toEqual(["Track Person", "Release Person", "Description Person"]);
	expect(rows()[1]?.cells[1]?.querySelector("input")?.value).toBe(
		"mixing engineer",
	);
	expect(rows()[1]?.cells[2]?.querySelector("input")?.value).toBe("???");
	expect(rows()[2]?.cells[1]?.querySelector("input")?.value).toBe("???");
	expect(rows()[2]?.cells[2]?.querySelector("input")?.value).toBe("???");
	expect(
		rows()[2]?.querySelector<HTMLInputElement>(
			'input[value="Credit in plain text"]',
		)?.disabled,
	).toBe(true);

	const edit = async (column: number, value: string) => {
		const input = rows()[2]?.cells[column]?.querySelector("input");
		if (!input) throw new Error("Missing unverified credit detail");
		await act(() => {
			input.value = value;
			input.dispatchEvent(new Event("input", { bubbles: true }));
			input.dispatchEvent(new Event("change", { bubbles: true }));
		});
	};
	await edit(1, "writer");
	expect(
		rows()[2]?.querySelector<HTMLInputElement>(
			'input[value="Credit in plain text"]',
		)?.disabled,
	).toBe(true);
	await edit(2, "1");
	expect(
		rows()[2]?.querySelector<HTMLInputElement>(
			'input[value="Credit in plain text"]',
		)?.disabled,
	).toBe(false);
	await act(() =>
		rows()[2]
			?.querySelector<HTMLInputElement>('input[value="Credit in plain text"]')
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenLastCalledWith({
			id: undefined,
			name: "Description Person",
			role: "writer",
			tracks: "1",
		}),
	);
});

test("only offers RYM's allowed special credits on a non-primary issue", async () => {
	await setup({
		tracks: [
			{
				title: "Track (feat. Guest)",
				credits: [{ name: "Person", role: "producer" }],
			},
		],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(2));
	await act(() => {
		const parent = document.querySelector<HTMLInputElement>("#parent_id");
		if (!parent) throw new Error("Missing parent input");
		parent.value = "123";
		parent.dispatchEvent(new Event("change", { bubbles: true }));
	});
	expect(rows()).toHaveLength(1);
	expect(rows()[0]?.cells[1]?.querySelector("input")?.value).toBe("featured");
});

test("requires unverified reissue credits to use an allowed role and preserves editable suggestions", async () => {
	await setup({
		unverifiedCredits: [{ name: "Person", role: "producer" }],
	});
	await act(() => {
		const parent = document.querySelector<HTMLInputElement>("#parent_id");
		if (!parent) throw new Error("Missing parent input");
		parent.value = "123";
		parent.dispatchEvent(new Event("change", { bubbles: true }));
	});
	expect(rows()).toHaveLength(1);
	await editDetail(2, "1");
	expect(
		rows()[0]?.querySelector<HTMLInputElement>(
			'input[value="Credit in plain text"]',
		)?.disabled,
	).toBe(true);
	expect(addCreditLine).not.toHaveBeenCalled();
	expect(
		rows()[0]?.querySelector(
			'[aria-label="Reissue credits must use featured, guest, or remixer."]',
		),
	).not.toBeNull();
	await editDetail(1, "featured");
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>('input[value="Credit in plain text"]')
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenCalledWith({
			id: undefined,
			name: "Person",
			role: "featured",
			tracks: "1",
		}),
	);
	await editDetail(1, "producer");
	expect(updateCreditDetails).not.toHaveBeenCalled();
	await editDetail(1, "guest");
	await vi.waitFor(() =>
		expect(updateCreditDetails).toHaveBeenCalledWith("1", "guest", "1"),
	);
});

test.each([
	"Anonymous",
	"unknown artist",
])("only offers plain-text credit for %s", async (name) => {
	await setup({ releaseCredits: [{ name, role: "vocals" }] });
	expect(
		rows()[0]?.querySelector<HTMLInputElement>('input[value="Find on RYM"]')
			?.disabled,
	).toBe(true);
	expect(
		rows()[0]?.querySelector<HTMLInputElement>(
			'input[value="Credit with artist link"]',
		)?.disabled,
	).toBe(true);
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>('input[value="Credit in plain text"]')
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenCalledWith({
			id: undefined,
			name,
			role: "vocals",
			tracks: "",
		}),
	);
});

test("converts an existing linked credit to plain text when renamed Anonymous", async () => {
	await setup({ releaseCredits: [{ name: "Person", role: "vocals" }] });
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>('input[value="Find on RYM"]')
			?.click(),
	);
	await act(() =>
		vi.mocked(watchArtistResultClicks).mock.calls.at(-1)?.[0]("12"),
	);
	await vi.waitFor(() => expect(addCreditLine).toHaveBeenCalledOnce());
	await editDetail(0, "Anonymous");
	await vi.waitFor(() =>
		expect(updateCreditDetails).toHaveBeenCalledWith(
			"1",
			"vocals",
			"",
			"Anonymous",
		),
	);
	expect(rows()[0]?.cells[3]?.textContent).toBe("credited in plain text");
});

async function editDetail(column: number, value: string) {
	const input = rows()[0]?.cells[column]?.querySelector("input");
	if (!input) throw new Error("Missing credit detail input");
	await act(() => {
		input.value = value;
		input.dispatchEvent(new Event("input", { bubbles: true }));
		input.dispatchEvent(new Event("change", { bubbles: true }));
		if (column === 0) {
			input.focus();
			input.blur();
		}
	});
}

test("uses a corrected artist name for plain-text credits without changing imported data", async () => {
	const data: ResolveData = {
		tracks: [
			{
				credits: [
					{ name: "Matt Redenbo (studio)", role: "recording engineer" },
				],
			},
		],
	};
	const original = JSON.stringify(data);
	await setup(data);
	await vi.waitFor(() => expect(rows()).toHaveLength(1));
	expect(
		rows()[0]?.cells[0]?.querySelector("input")?.getAttribute("aria-label"),
	).toBe("Artist name for Matt Redenbo (studio) (recording engineer)");
	await editDetail(0, " Matt Redenbo ");
	expect(addCreditLine).not.toHaveBeenCalled();
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>('input[value="Credit in plain text"]')
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenCalledExactlyOnceWith({
			id: undefined,
			name: "Matt Redenbo",
			role: "recording engineer",
			tracks: "",
		}),
	);
	expect(JSON.stringify(data)).toBe(original);
});

test("searches using the corrected name and keeps it as the linked credited name", async () => {
	await setup({
		tracks: [{ credits: [{ name: "Matt", role: "recording engineer" }] }],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(1));
	await editDetail(0, "Matt Redenbo");
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>('input[value="Find on RYM"]')
			?.click(),
	);
	expect(startArtistSearch).toHaveBeenCalledExactlyOnceWith(
		"ebr-suggested-credit-picker",
		"Matt Redenbo",
		expect.any(HTMLTableRowElement),
	);
	await act(() =>
		vi.mocked(watchArtistResultClicks).mock.calls.at(-1)?.[0]("12"),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenCalledExactlyOnceWith({
			id: "12",
			name: "Matt Redenbo",
			creditedName: "Matt Redenbo",
			role: "recording engineer",
			tracks: "",
		}),
	);
	await vi.waitFor(() =>
		expect(rows()[0]?.cells[3]?.textContent).toBe("[Artist12,Matt Redenbo]"),
	);
});

test("keeps an inherited artist link when correcting one suggested row without renaming other roles", async () => {
	await setup({
		tracks: [
			{
				position: "1",
				credits: [
					{ name: "Matt", role: "producer" },
					{ name: "Matt", role: "vocals" },
				],
			},
			{ position: "2", credits: [{ name: "Matt", role: "producer" }] },
		],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(2));
	await act(() => {
		document.dispatchEvent(
			new CustomEvent("releaseArtistLabelsEvent", {
				detail: { names: ["Matt"], labels: new Map([["Matt", "[Artist12]"]]) },
			}),
		);
	});
	await editDetail(0, "Matt Redenbo");
	expect(rows()[1]?.cells[0]?.querySelector("input")?.value).toBe("Matt");
	expect(rows()[0]?.cells[3]?.textContent).toBe(
		"[Artist12,Matt Redenbo] (not credited)",
	);
	expect(addCreditLine).not.toHaveBeenCalled();
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>(
				'input[value="Credit with artist link"]',
			)
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenCalledExactlyOnceWith({
			id: "12",
			name: "Matt Redenbo",
			creditedName: "Matt Redenbo",
			role: "producer",
			tracks: "",
		}),
	);
	expect(rows()[1]?.cells[3]?.textContent).toBe("[Artist12] (not credited)");
});

test.each([
	false,
	true,
])("updates an accepted name in place and preserves its artist choice (linked=%s)", async (linked) => {
	await setup({
		tracks: [{ credits: [{ name: "Matt", role: "recording engineer" }] }],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(1));
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>(
				`input[value="${linked ? "Find on RYM" : "Credit in plain text"}"]`,
			)
			?.click(),
	);
	if (linked)
		await act(() =>
			vi.mocked(watchArtistResultClicks).mock.calls.at(-1)?.[0]("12"),
		);
	await vi.waitFor(() => expect(addCreditLine).toHaveBeenCalledOnce());
	await editDetail(0, "Matt Redenbo");
	await vi.waitFor(() =>
		expect(updateCreditDetails).toHaveBeenCalledExactlyOnceWith(
			"1",
			"recording engineer",
			"",
			linked ? "[Artist12,Matt Redenbo]" : "Matt Redenbo",
		),
	);
	expect(rows()[0]?.cells[3]?.textContent).toBe(
		linked ? "[Artist12,Matt Redenbo]" : "credited in plain text",
	);
	await editDetail(1, "mixing engineer");
	await vi.waitFor(() =>
		expect(updateCreditDetails).toHaveBeenLastCalledWith(
			"1",
			"mixing engineer",
			"",
		),
	);
	expect(rows()[0]?.cells[3]?.textContent).toBe(
		linked ? "[Artist12,Matt Redenbo]" : "credited in plain text",
	);
	expect(addCreditLine).toHaveBeenCalledOnce();
	expect(removeCreditLine).not.toHaveBeenCalled();
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>('input[value="Don\'t credit"]')
			?.click(),
	);
	await vi.waitFor(() =>
		expect(removeCreditLine).toHaveBeenCalledExactlyOnceWith("1"),
	);
	expect(rows()[0]?.cells[3]?.textContent).toBe("not credited");
});

test("updates a linked artist preview on Enter, not while typing, and not again on blur", async () => {
	await setup({
		tracks: [{ credits: [{ name: "Matt", role: "recording engineer" }] }],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(1));
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>('input[value="Find on RYM"]')
			?.click(),
	);
	await act(() =>
		vi.mocked(watchArtistResultClicks).mock.calls.at(-1)?.[0]("12"),
	);
	await vi.waitFor(() => expect(addCreditLine).toHaveBeenCalledOnce());
	const nameInput =
		rows()[0]?.cells[0]?.querySelector<HTMLInputElement>("input");
	if (!nameInput) throw new Error("Missing artist name input");

	await act(() => {
		nameInput.focus();
		nameInput.value = "Matt R";
		nameInput.dispatchEvent(new Event("input", { bubbles: true }));
		nameInput.value = "Matt Redenbo";
		nameInput.dispatchEvent(new Event("input", { bubbles: true }));
	});
	expect(updateCreditDetails).not.toHaveBeenCalled();

	await act(() => {
		nameInput.dispatchEvent(
			new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
		);
	});
	await vi.waitFor(() =>
		expect(updateCreditDetails).toHaveBeenCalledExactlyOnceWith(
			"1",
			"recording engineer",
			"",
			"[Artist12,Matt Redenbo]",
		),
	);
	await act(() => {
		nameInput.blur();
	});
	expect(updateCreditDetails).toHaveBeenCalledOnce();
});

test("rejects blank names and cancels an active search when its name is edited", async () => {
	await setup({
		tracks: [{ credits: [{ name: "Matt", role: "recording engineer" }] }],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(1));
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>('input[value="Find on RYM"]')
			?.click(),
	);
	await editDetail(0, " ");
	expect(
		rows()[0]?.querySelector('input[value="Cancel selection"]'),
	).toBeNull();
	expect(
		rows()[0]
			?.querySelector('[role="alert"] button')
			?.getAttribute("aria-label"),
	).toBe("Enter an artist name.");
	for (const value of [
		"Find on RYM",
		"Credit with artist link",
		"Credit in plain text",
	]) {
		expect(
			rows()[0]?.querySelector<HTMLInputElement>(`input[value="${value}"]`)
				?.disabled,
		).toBe(true);
	}
	expect(addCreditLine).not.toHaveBeenCalled();
	expect(updateCreditDetails).not.toHaveBeenCalled();
	await editDetail(0, "Matt Redenbo");
	expect(
		rows()[0]?.querySelector<HTMLInputElement>('input[value="Find on RYM"]')
			?.disabled,
	).toBe(false);
});

test("attaches RYM's role suggestions only to the focused role field", async () => {
	await setup({
		tracks: [
			{
				credits: [
					{ name: "Person", role: "producer" },
					{ name: "Other", role: "mixing" },
				],
			},
		],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(2));
	const role = rows()[0]?.cells[1]?.querySelector("input");
	const otherRole = rows()[1]?.cells[1]?.querySelector("input");
	const tracks = rows()[0]?.cells[2]?.querySelector("input");
	if (!role || !otherRole || !tracks) throw new Error("Missing detail inputs");
	expect(role.id).not.toBe(otherRole.id);
	expect(role.hasAttribute("data-ebr-credit-role")).toBe(true);
	await act(() => role.focus());
	expect(attachCreditRoleSuggestions).toHaveBeenCalledExactlyOnceWith(role.id);
	await act(() => tracks.focus());
	expect(attachCreditRoleSuggestions).toHaveBeenCalledOnce();
});

test("uses edited role and tracks when accepting a suggestion", async () => {
	await setup({
		tracks: [{ credits: [{ name: "Person", role: "producer" }] }],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(1));
	await editDetail(1, "producer, mixing");
	await editDetail(2, "1, 3-5");
	expect(addCreditLine).not.toHaveBeenCalled();
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>('input[value="Credit in plain text"]')
			?.click(),
	);
	await vi.waitFor(() =>
		expect(addCreditLine).toHaveBeenCalledExactlyOnceWith({
			id: undefined,
			name: "Person",
			role: "producer, mixing",
			tracks: "1, 3-5",
		}),
	);
});

test.each([
	false,
	true,
])("updates accepted details without losing the artist choice (linked=%s)", async (linked) => {
	await setup({
		tracks: [{ credits: [{ name: "Person", role: "producer" }] }],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(1));
	await act(() =>
		rows()[0]
			?.querySelector<HTMLInputElement>(
				`input[value="${linked ? "Find on RYM" : "Credit in plain text"}"]`,
			)
			?.click(),
	);
	if (linked) {
		await act(() =>
			vi.mocked(watchArtistResultClicks).mock.calls.at(-1)?.[0]("12"),
		);
	}
	await vi.waitFor(() => expect(addCreditLine).toHaveBeenCalledTimes(1));
	await editDetail(1, "mixing");
	await vi.waitFor(() =>
		expect(updateCreditDetails).toHaveBeenCalledExactlyOnceWith(
			"1",
			"mixing",
			"",
		),
	);
	await editDetail(2, "2");
	await vi.waitFor(() => expect(updateCreditDetails).toHaveBeenCalledTimes(2));
	expect(updateCreditDetails).toHaveBeenLastCalledWith("1", "mixing", "2");
	await editDetail(2, "");
	await vi.waitFor(() => expect(updateCreditDetails).toHaveBeenCalledTimes(3));
	expect(updateCreditDetails).toHaveBeenLastCalledWith("1", "mixing", "");
	expect(addCreditLine).toHaveBeenCalledOnce();
	expect(removeCreditLine).not.toHaveBeenCalled();
	expect(
		rows()[0]?.querySelector(
			`input[value="${linked ? "Replace artist link" : "Find on RYM"}"]`,
		),
	).not.toBeNull();
});

test("shows an error and does not add a credit with a blank role", async () => {
	await setup({
		tracks: [{ credits: [{ name: "Person", role: "producer" }] }],
	});
	await vi.waitFor(() => expect(rows()).toHaveLength(1));
	await editDetail(1, " ");
	expect(
		rows()[0]
			?.querySelector('[role="alert"] button')
			?.getAttribute("aria-label"),
	).toBe("Enter a credit role.");
	expect(
		rows()[0]?.querySelector<HTMLInputElement>(
			'input[value="Credit in plain text"]',
		)?.disabled,
	).toBe(true);
	expect(addCreditLine).not.toHaveBeenCalled();
	await editDetail(1, "mixing");
	expect(rows()[0]?.querySelector('[role="alert"]')).toBeNull();
});
