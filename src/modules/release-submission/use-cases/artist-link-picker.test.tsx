// @vitest-environment jsdom

import { render } from "preact";
import { act } from "preact/test-utils";
import { expect, test, vi } from "vitest";
import { resolve } from "~/shared/services/bandcamp/resolve";
import { runScript } from "~/shared/utils/dom";
import { fetch } from "~/shared/utils/fetch";
import { importRelease } from "../utils/import-release";
import {
	startArtistSearch,
	watchArtistResultClicks,
} from "../utils/shortcut-popup";
import { waitForTracklistEdits } from "../utils/simple-tracklist";
import type { ReleaseOptions } from "../utils/types";
import injectArtistLinkPicker from "./artist-link-picker";

vi.mock("webextension-polyfill", () => ({ default: {} }));
vi.mock("~/shared/utils/fetch", () => ({ fetch: vi.fn() }));
vi.mock("../utils/shortcut-popup", () => ({
	cancelPendingArtistSearch: vi.fn(),
	startArtistSearch: vi.fn().mockResolvedValue(undefined),
	watchArtistResultClicks: vi.fn(() => () => undefined),
}));
vi.mock("~/shared/utils/messaging", () => ({ sendBackgroundMessage: vi.fn() }));
vi.mock("~/shared/utils/dom", async (importOriginal) => ({
	...(await importOriginal<typeof import("~/shared/utils/dom")>()),
	runScript: vi.fn().mockResolvedValue(undefined),
}));

test.each([
	undefined,
	"Tom Schley",
])("shows an accessible error indicator instead of adding an unlinked main artist (label=%s)", async (label) => {
	document.body.innerHTML = `
			<div><div id="tracks_simp"><table><tbody><tr id="track_base"></tr></tbody></table></div>
			<div id="tracks_adv"><textarea id="track_advanced">1|First|</textarea></div></div>
		`;
	await act(async () => {
		await injectArtistLinkPicker();
	});
	const container = document.querySelector("#tracks_adv")?.nextElementSibling;
	try {
		await act(() => {
			document.dispatchEvent(
				new CustomEvent("releaseArtistLabelsEvent", {
					detail: {
						names: ["Tom Schley"],
						labels: new Map(label === undefined ? [] : [["Tom Schley", label]]),
					},
				}),
			);
			document.dispatchEvent(
				new CustomEvent("importCompleteEvent", {
					detail: {
						data: {
							artists: ["Tom Schley"],
							tracks: [{ position: "1", title: "First" }],
						},
						options: { fillFields: { tracks: true } },
					},
				}),
			);
		});
		const button = document.querySelector<HTMLInputElement>(
			'input[value="Add to track titles"]',
		);
		expect(button).not.toBeNull();
		expect(button?.disabled).toBe(false);
		await act(() => button?.click());
		const error = document.querySelector<HTMLElement>('[role="alert"]');
		const indicator = error?.querySelector("button");
		expect(indicator?.querySelector("svg")?.getAttribute("width")).toBe("24");
		expect(indicator?.getAttribute("aria-label")).toBe(
			'Link Tom Schley to a RYM artist first, or use "Put in plain text".',
		);
		expect(error?.style.width).toBe("24px");
		expect(error?.parentElement?.style.minHeight).toBe("");
		expect(error?.previousElementSibling?.tagName).toBe("SELECT");
		expect(document.querySelector("textarea")?.value).toBe("1|First|");

		await act(() => {
			document.dispatchEvent(
				new CustomEvent("releaseArtistLabelsEvent", {
					detail: {
						names: ["Tom Schley"],
						labels: new Map([["Tom Schley", "[Artist2111224]"]]),
					},
				}),
			);
		});
		expect(document.querySelector('[role="alert"]')).toBeNull();
		expect(indicator?.isConnected).toBe(false);
		await act(() => button?.click());
		await vi.waitFor(() =>
			expect(document.querySelector("textarea")?.value).toBe(
				"1|[Artist2111224] - First|",
			),
		);
	} finally {
		await act(async () => await waitForTracklistEdits());
		if (container) render(null, container);
		document.body.replaceChildren();
	}
});

test("bases picker titles on the completed import, not the pre-import tracklist", async () => {
	document.body.innerHTML = `
		<div><div id="tracks_simp"><table><tbody><tr id="track_base"></tr></tbody></table></div>
		<div id="tracks_adv"><textarea id="track_advanced">1|Old title|</textarea></div></div>
		<input id="catalog_no">
	`;
	const options: ReleaseOptions = {
		capitalization: "as-is",
		preserveTrackLengths: false,
		fillFields: {
			artists: false,
			tracks: true,
			label: true,
			credits: false,
			type: false,
			date: false,
			title: false,
			format: false,
			discSize: false,
			attributes: false,
			countries: false,
		},
	};
	let finishLabel: (() => void) | undefined;
	vi.mocked(runScript).mockImplementation((script) =>
		script === "goInfobox(897)"
			? new Promise<void>((resolve) => {
					finishLabel = resolve;
				})
			: Promise.resolve(),
	);
	await act(async () => {
		await injectArtistLinkPicker();
	});
	const container = document.querySelector("#tracks_adv")?.nextElementSibling;
	try {
		const importing = importRelease(
			{
				artists: ["Various Artists"],
				label: { id: 897 },
				tracks: [{ position: "1", title: "New title", artists: ["Guest"] }],
			},
			options,
		);
		await act(async () => {
			await vi.waitFor(() => expect(finishLabel).toBeDefined());
		});
		expect(document.querySelector("#ebr-artist-link-picker")).toBeNull();
		await act(async () => {
			finishLabel?.();
			await importing;
		});
		await act(() => {
			document
				.querySelector<HTMLInputElement>('input[value="Put in plain text"]')
				?.click();
		});
		await vi.waitFor(() => {
			expect(document.querySelector("textarea")?.value).toBe(
				"1|Guest - New title|",
			);
		});
	} finally {
		await act(async () => await waitForTracklistEdits());
		if (container) render(null, container);
		document.body.replaceChildren();
	}
});

test("Bandcamp compilation artist buttons update individual tracks without duplicating names", async () => {
	const source = {
		id: 789,
		artist: "Sello Impermanente",
		item_type: "album",
		current: { title: "Latinameric Anfútbol", about: "Un split/compilación" },
		trackinfo: [
			{
				artist: "Cámara Chilena De La Destrucción",
				title: "Cámara Chilena De La Destrucción - GTA Santiago",
				duration: 180,
				track_num: 1,
			},
			{
				artist: "Kidchen",
				title: "Kidchen - Asamblea Internacional de Máscaras",
				duration: 120,
				track_num: 2,
			},
		],
	};
	vi.mocked(fetch).mockResolvedValue(
		`<script data-tralbum="${JSON.stringify(source).replaceAll('"', "&quot;")}"></script>`,
	);
	const data = await resolve(
		"https://selloimpermanente.bandcamp.com/album/latinameric-anf-tbol",
	);
	document.body.innerHTML = `
		<div><div id="tracks_simp"><table><tbody><tr id="track_base"></tr></tbody></table></div>
		<div id="tracks_adv"><textarea id="track_advanced"></textarea></div></div>
		<textarea id="notes"></textarea>
	`;
	await act(async () => {
		await injectArtistLinkPicker();
	});
	const container = document.querySelector("#tracks_adv")?.nextElementSibling;
	const readText = () =>
		document.querySelector<HTMLTextAreaElement>("#track_advanced")?.value;
	const click = async (value: string, index = 0) => {
		await act(() => {
			const button = document.querySelectorAll<HTMLInputElement>(
				`input[value="${value}"]`,
			)[index];
			if (!button) throw new Error(`Missing ${value} button`);
			button.click();
		});
	};
	try {
		vi.mocked(runScript).mockResolvedValue(undefined);
		await act(async () => {
			await importRelease(data, {
				capitalization: "as-is",
				preserveTrackLengths: false,
				fillFields: {
					tracks: true,
					artists: false,
					credits: false,
					label: false,
					type: false,
					date: false,
					title: false,
					format: false,
					discSize: false,
					attributes: false,
					countries: false,
				},
			});
		});
		const original =
			"1|Cámara Chilena De La Destrucción - GTA Santiago|3:00\n2|Kidchen - Asamblea Internacional de Máscaras|2:00";
		await vi.waitFor(() => expect(readText()).toBe(original));
		await click("Leave out");
		await vi.waitFor(() =>
			expect(readText()).toBe(
				"1|GTA Santiago|3:00\n2|Kidchen - Asamblea Internacional de Máscaras|2:00",
			),
		);
		await click("Undo");
		await vi.waitFor(() => expect(readText()).toBe(original));
		await click("Redo");
		await vi.waitFor(() => expect(readText()).toContain("1|GTA Santiago|"));
		await click("Find on RYM", 1);
		await act(() => {
			vi.mocked(watchArtistResultClicks).mock.calls.at(-1)?.[0](
				"123",
				"Kidchen",
			);
		});
		await vi.waitFor(() =>
			expect(readText()).toBe(
				"1|GTA Santiago|3:00\n2|[Artist123] - Asamblea Internacional de Máscaras|2:00",
			),
		);
		await click("Put in plain text");
		await vi.waitFor(() =>
			expect(readText()).toContain(
				"1|Cámara Chilena De La Destrucción - GTA Santiago|",
			),
		);
		await act(() => {
			const textarea =
				document.querySelector<HTMLTextAreaElement>("#track_advanced");
			if (!textarea) throw new Error("Missing tracklist");
			textarea.value = textarea.value.replace("GTA Santiago", "Manual title");
			textarea.dispatchEvent(new Event("input", { bubbles: true }));
		});
		await click("Leave out");
		await vi.waitFor(() =>
			expect(readText()).toContain(
				"1|Cámara Chilena De La Destrucción - Manual title|",
			),
		);
	} finally {
		await act(async () => await waitForTracklistEdits());
		if (container) render(null, container);
		document.body.replaceChildren();
		vi.mocked(fetch).mockReset();
	}
});

test("explicitly adds main artists to ordinary album titles without a new search", async () => {
	document.body.innerHTML = `
			<div><div id="tracks_simp"><table><tbody><tr id="track_base"></tr></tbody></table></div>
			<div id="tracks_adv"><textarea id="track_advanced">1|First|\n2|Second|</textarea></div></div>
		`;
	await act(async () => {
		await injectArtistLinkPicker();
	});
	const container = document.querySelector("#tracks_adv")?.nextElementSibling;
	try {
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
							artists: ["1000 Eyes", "Tom Schley"],
							tracks: [
								{ position: "1", title: "First" },
								{ position: "2", title: "Second" },
							],
						},
						options: { fillFields: { tracks: true } },
					},
				}),
			);
		});
		const buttons = document.querySelectorAll<HTMLInputElement>(
			'#ebr-artist-link-picker input[value="Add to track titles"]',
		);
		expect(buttons).toHaveLength(2);
		expect(document.querySelector("textarea")?.value).toBe(
			"1|First|\n2|Second|",
		);
		await act(() => buttons[0]?.click());
		await vi.waitFor(() =>
			expect(document.querySelector("textarea")?.value).toBe(
				"1|[Artist1639184] - First|\n2|[Artist1639184] - Second|",
			),
		);
		expect(
			document.querySelectorAll('input[value="Replace artist link"]'),
		).toHaveLength(1);
		await act(() => buttons[1]?.click());
		await vi.waitFor(() =>
			expect(document.querySelector("textarea")?.value).toBe(
				"1|[Artist1639184] & [Artist2111224] - First|\n2|[Artist1639184] & [Artist2111224] - Second|",
			),
		);
		expect(
			document.querySelectorAll('input[value="Replace artist link"]'),
		).toHaveLength(2);
		await act(() => {
			document.dispatchEvent(new CustomEvent("importEvent", { detail: {} }));
		});
		expect(document.querySelector("#ebr-artist-link-picker")).toBeNull();
	} finally {
		await act(async () => await waitForTracklistEdits());
		if (container) render(null, container);
		document.body.replaceChildren();
	}
});

test("writes track artists as text immediately when no release artist is on any track", async () => {
	document.body.innerHTML = `
			<div><div id="tracks_simp"><table><tbody><tr id="track_base"></tr></tbody></table></div>
			<div id="tracks_adv"><textarea id="track_advanced">1|Nasty|\n2|Don't Mind|</textarea></div></div>
		`;
	await act(async () => {
		await injectArtistLinkPicker();
	});
	const container = document.querySelector("#tracks_adv")?.nextElementSibling;
	const readText = () => document.querySelector("textarea")?.value;
	try {
		await act(() => {
			document.dispatchEvent(
				new CustomEvent("importCompleteEvent", {
					detail: {
						data: {
							artists: ["DJ Host"],
							tracks: [
								{ position: "1", title: "Nasty", artists: ["Future"] },
								{
									position: "2",
									title: "Don't Mind",
									artists: ["Quavo", "PartyNextDoor"],
								},
							],
						},
						options: { fillFields: { tracks: true } },
					},
				}),
			);
		});
		await vi.waitFor(() =>
			expect(readText()).toBe(
				"1|Future - Nasty|\n2|Quavo & PartyNextDoor - Don't Mind|",
			),
		);
		await act(() => {
			document
				.querySelector<HTMLInputElement>('input[value="Find on RYM"]')
				?.click();
		});
		await act(() => {
			vi.mocked(watchArtistResultClicks).mock.calls.at(-1)?.[0](
				"537944",
				"Future",
			);
		});
		await vi.waitFor(() =>
			expect(readText()).toBe(
				"1|[Artist537944] - Nasty|\n2|Quavo & PartyNextDoor - Don't Mind|",
			),
		);
	} finally {
		await act(async () => await waitForTracklistEdits());
		if (container) render(null, container);
		document.body.replaceChildren();
	}
});

test("writes DJ mix track artists as text immediately, including the DJ's own tracks", async () => {
	document.body.innerHTML = `
			<div><div id="tracks_simp"><table><tbody><tr id="track_base"></tr></tbody></table></div>
			<div id="tracks_adv"><textarea id="track_advanced">1|Nasty|\n2|Own Track|</textarea></div></div>
		`;
	await act(async () => {
		await injectArtistLinkPicker();
	});
	const container = document.querySelector("#tracks_adv")?.nextElementSibling;
	try {
		await act(() => {
			document.dispatchEvent(
				new CustomEvent("importCompleteEvent", {
					detail: {
						data: {
							artists: ["DJ Host"],
							type: "dj mix",
							tracks: [
								{ position: "1", title: "Nasty", artists: ["Future"] },
								{ position: "2", title: "Own Track", artists: ["DJ Host"] },
							],
						},
						options: { fillFields: { tracks: true } },
					},
				}),
			);
		});
		await vi.waitFor(() =>
			expect(document.querySelector("textarea")?.value).toBe(
				"1|Future - Nasty|\n2|DJ Host - Own Track|",
			),
		);
	} finally {
		await act(async () => await waitForTracklistEdits());
		if (container) render(null, container);
		document.body.replaceChildren();
	}
});

test("leaves the DJ out of a DJ mix's tracks that list no artists", async () => {
	document.body.innerHTML = `
			<div><div id="tracks_simp"><table><tbody><tr id="track_base"></tr></tbody></table></div>
			<div id="tracks_adv"><textarea id="track_advanced">1|Lodge Mix|</textarea></div></div>
		`;
	await act(async () => {
		await injectArtistLinkPicker();
	});
	const container = document.querySelector("#tracks_adv")?.nextElementSibling;
	try {
		await act(() => {
			document.dispatchEvent(
				new CustomEvent("importCompleteEvent", {
					detail: {
						data: {
							artists: ["HUERCO S."],
							type: "dj mix",
							tracks: [{ position: "1", title: "Lodge Mix" }],
						},
						options: { fillFields: { tracks: true } },
					},
				}),
			);
		});
		await act(async () => await waitForTracklistEdits());
		expect(document.querySelector("textarea")?.value).toBe("1|Lodge Mix|");
		expect(
			document.querySelector("#ebr-artist-link-picker")?.textContent,
		).toContain("HUERCO S.");
	} finally {
		await act(async () => await waitForTracklistEdits());
		if (container) render(null, container);
		document.body.replaceChildren();
	}
});

test("leaves track artists out by default where the service asks for it, as on Mixcloud", async () => {
	document.body.innerHTML = `
			<div><div id="tracks_simp"><table><tbody><tr id="track_base"></tr></tbody></table></div>
			<div id="tracks_adv"><textarea id="track_advanced">1|Lodge Mix|</textarea></div></div>
		`;
	await act(async () => {
		await injectArtistLinkPicker();
	});
	const container = document.querySelector("#tracks_adv")?.nextElementSibling;
	try {
		await act(() => {
			document.dispatchEvent(
				new CustomEvent("importCompleteEvent", {
					detail: {
						data: {
							artists: ["HUERCO S."],
							type: "dj mix",
							trackArtistDefault: "skipped",
							tracks: [
								{ position: "1", title: "Lodge Mix", artists: ["Pendant"] },
							],
						},
						options: { fillFields: { tracks: true } },
					},
				}),
			);
		});
		await act(async () => await waitForTracklistEdits());
		expect(document.querySelector("textarea")?.value).toBe("1|Lodge Mix|");
		expect(
			document.querySelector("#ebr-artist-link-picker")?.textContent,
		).toContain("Pendant");
	} finally {
		await act(async () => await waitForTracklistEdits());
		if (container) render(null, container);
		document.body.replaceChildren();
	}
});

test("selecting a track artist does not search for the next one", async () => {
	const associated = vi.fn(
		(event: CustomEvent<{ name: string; artistId: string }>) => event.detail,
	);
	document.addEventListener("artistAssociationEvent", associated);
	vi.mocked(startArtistSearch).mockClear();
	vi.mocked(watchArtistResultClicks).mockClear();
	document.body.innerHTML = `
			<div><div id="tracks_simp"><table><tbody><tr id="track_base"></tr></tbody></table></div>
			<div id="tracks_adv"><textarea id="track_advanced">1|First|\n2|Second|</textarea></div></div>
		`;
	await act(async () => {
		await injectArtistLinkPicker();
	});
	const container = document.querySelector("#tracks_adv")?.nextElementSibling;
	try {
		await act(() => {
			document.dispatchEvent(
				new CustomEvent("importCompleteEvent", {
					detail: {
						data: {
							artists: ["Various Artists"],
							tracks: [
								{ position: "1", artists: ["First artist"] },
								{ position: "2", artists: ["Second artist"] },
							],
						},
						options: { fillFields: { tracks: true } },
					},
				}),
			);
		});
		await act(() => {
			document
				.querySelector<HTMLInputElement>('input[value="Find on RYM"]')
				?.click();
		});
		expect(startArtistSearch).toHaveBeenCalledExactlyOnceWith(
			"ebr-artist-link-picker",
			"First artist",
			expect.any(HTMLTableRowElement),
		);
		expect(
			vi.mocked(startArtistSearch).mock.calls[0]?.[2]?.textContent,
		).toContain("First artist");
		await act(() => {
			vi.mocked(watchArtistResultClicks).mock.calls.at(-1)?.[0](
				"123",
				"Canonical artist",
			);
		});
		expect(startArtistSearch).toHaveBeenCalledTimes(1);
		expect(associated.mock.calls[0]?.[0].detail).toEqual({
			name: "First artist",
			artistId: "123",
			canonicalName: "Canonical artist",
		});
		await vi.waitFor(() =>
			expect(document.querySelector("textarea")?.value).toContain(
				"1|[Artist123,First artist] - First|",
			),
		);
		expect(
			document.querySelector('input[value="Cancel selection"]'),
		).toBeNull();
	} finally {
		await act(async () => await waitForTracklistEdits());
		document.removeEventListener("artistAssociationEvent", associated);
		if (container) render(null, container);
		document.body.replaceChildren();
	}
});
test.each([
	false,
	true,
])("preserves the release alias in track titles (direct search=%s)", async (search) => {
	document.body.innerHTML = `
		<div><div id="tracks_simp"><table><tbody><tr id="track_base"></tr></tbody></table></div>
		<div id="tracks_adv"><textarea id="track_advanced">1|Gotika|</textarea></div></div>
	`;
	await act(async () => {
		await injectArtistLinkPicker();
	});
	const container = document.querySelector("#tracks_adv")?.nextElementSibling;
	try {
		await act(() => {
			document.dispatchEvent(
				new CustomEvent("releaseArtistLabelsEvent", {
					detail: {
						names: ["zavet"],
						labels: new Map([["zavet", "[Artist1479561,zavet]"]]),
					},
				}),
			);
			document.dispatchEvent(
				new CustomEvent("importCompleteEvent", {
					detail: {
						data: {
							artists: ["zavet"],
							tracks: [{ position: "1", title: "Gotika", artists: ["zavet"] }],
						},
						options: { fillFields: { tracks: true } },
					},
				}),
			);
		});
		await act(() =>
			document
				.querySelector<HTMLInputElement>(
					`input[value="${search ? "Find on RYM" : "Add to track titles"}"]`,
				)
				?.click(),
		);
		if (search)
			await act(() =>
				vi
					.mocked(watchArtistResultClicks)
					.mock.calls.at(-1)?.[0]("1479561", "Kai Angel"),
			);
		await vi.waitFor(() =>
			expect(document.querySelector("textarea")?.value).toBe(
				"1|[Artist1479561,zavet] - Gotika|",
			),
		);
	} finally {
		await act(async () => await waitForTracklistEdits());
		if (container) render(null, container);
		document.body.replaceChildren();
	}
});

test("removes a main artist without waiting for undecided guests, including undo and redo", async () => {
	document.body.innerHTML = `
		<div><div id="tracks_simp"><table><tbody><tr id="track_base"></tr></tbody></table></div>
		<div id="tracks_adv"><textarea id="track_advanced">1|Gotika|\n2|Guest track|</textarea></div></div>
	`;
	await act(async () => {
		await injectArtistLinkPicker();
	});
	const container = document.querySelector("#tracks_adv")?.nextElementSibling;
	const click = async (label: string) => {
		await act(() =>
			document
				.querySelector<HTMLInputElement>(`input[value="${label}"]`)
				?.click(),
		);
	};
	const expectText = async (value: string) => {
		await vi.waitFor(() =>
			expect(document.querySelector("textarea")?.value).toBe(value),
		);
	};
	try {
		await act(() => {
			document.dispatchEvent(
				new CustomEvent("releaseArtistLabelsEvent", {
					detail: {
						names: ["zavet"],
						labels: new Map([["zavet", "[Artist1479561,zavet]"]]),
					},
				}),
			);
			document.dispatchEvent(
				new CustomEvent("importCompleteEvent", {
					detail: {
						data: {
							artists: ["zavet"],
							tracks: [
								{ position: "1", title: "Gotika", artists: ["zavet"] },
								{ position: "2", title: "Guest track", artists: ["Guest"] },
							],
						},
						options: { fillFields: { tracks: true } },
					},
				}),
			);
		});
		const original = "1|Gotika|\n2|Guest track|";
		const linked = "1|[Artist1479561,zavet] - Gotika|\n2|Guest track|";
		await click("Add to track titles");
		await expectText(linked);
		await click("Leave out");
		await expectText(original);
		await click("Undo");
		await expectText(linked);
		await click("Redo");
		await expectText(original);
		await click("Add to track titles");
		await expectText(linked);
		await click("Leave out");
		await expectText(original);
	} finally {
		await act(async () => await waitForTracklistEdits());
		if (container) render(null, container);
		document.body.replaceChildren();
	}
});

test("adds and removes each main artist independently on a mixed-artist release", async () => {
	document.body.innerHTML = `
		<div><div id="tracks_simp"><table><tbody><tr id="track_base"></tr></tbody></table></div>
		<div id="tracks_adv"><textarea id="track_advanced">1|Vholume|\n2|Conaptend|</textarea></div></div>
	`;
	vi.mocked(runScript).mockResolvedValue(undefined);
	await act(async () => {
		await injectArtistLinkPicker();
	});
	const container = document.querySelector("#tracks_adv")?.nextElementSibling;
	const releaseArtists = ["1000 Eyes", "Tom Schley"];
	try {
		await act(() => {
			document.dispatchEvent(
				new CustomEvent("releaseArtistLabelsEvent", {
					detail: {
						names: releaseArtists,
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
							artists: releaseArtists,
							tracks: [
								{ position: "1", title: "Vholume", artists: releaseArtists },
								{
									position: "2",
									title: "Conaptend",
									artists: ["Konstantin Schimanowski"],
								},
							],
						},
						options: { fillFields: { tracks: true } },
					},
				}),
			);
		});
		expect(
			document.querySelector('input[value="Apply to tracklist"]'),
		).toBeNull();
		expect(
			document.querySelectorAll('input[value="Add to track titles"]'),
		).toHaveLength(2);
		expect(document.querySelector("textarea")?.value).toBe(
			"1|Vholume|\n2|Conaptend|",
		);
		await act(() => {
			document
				.querySelector<HTMLInputElement>(
					'#ebr-artist-link-picker input[value="Add to track titles"]',
				)
				?.click();
		});
		await vi.waitFor(() =>
			expect(document.querySelector("textarea")?.value).toBe(
				"1|[Artist1639184] - Vholume|\n2|Conaptend|",
			),
		);
		const textButtons = document.querySelectorAll<HTMLInputElement>(
			'input[value="Put in plain text"]',
		);
		await act(() => {
			textButtons[textButtons.length - 1]?.click();
		});
		await vi.waitFor(() => {
			expect(document.querySelector("textarea")?.value).toBe(
				"1|[Artist1639184] - Vholume|\n2|Konstantin Schimanowski - Conaptend|",
			);
		});
		await act(() => {
			document
				.querySelectorAll<HTMLInputElement>(
					'input[value="Add to track titles"]',
				)[1]
				?.click();
		});
		await vi.waitFor(() => {
			expect(document.querySelector("textarea")?.value).toBe(
				"1|[Artist1639184] & [Artist2111224] - Vholume|\n2|Konstantin Schimanowski - Conaptend|",
			);
		});
		await act(() => {
			document
				.querySelector<HTMLInputElement>('input[value="Leave out"]')
				?.click();
		});
		await vi.waitFor(() => {
			expect(document.querySelector("textarea")?.value).toBe(
				"1|[Artist2111224] - Vholume|\n2|Konstantin Schimanowski - Conaptend|",
			);
		});
	} finally {
		await act(async () => await waitForTracklistEdits());
		if (container) render(null, container);
		document.body.replaceChildren();
	}
});
