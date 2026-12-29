// @vitest-environment jsdom
// @vitest-environment-options {"url": "https://rateyourmusic.com/releases/ac"}

import { afterEach, expect, test, vi } from "vitest";
import { fetchInPage } from "~/shared/utils/fetch";
import { importRymEdition } from "./import-rym-edition";
import { addArtistCredit, goInfobox } from "./page-functions";
import type { ReleaseOptions } from "./types";

vi.mock("webextension-polyfill", () => ({ default: {} }));
vi.mock("~/shared/utils/fetch", () => ({ fetchInPage: vi.fn() }));
vi.mock("./page-functions", () => ({
	closeShortcutPopup: vi.fn(),
	showAdvancedTracklist: vi.fn(),
	showSimpleTracklist: vi.fn(),
	goInfobox: vi.fn(),
	addArtistCredit: vi.fn(),
}));

afterEach(() => {
	document.body.replaceChildren();
	vi.resetAllMocks();
	vi.unstubAllGlobals();
});

const options: ReleaseOptions = {
	capitalization: "title-case",
	preserveTrackLengths: false,
	fillFields: {
		artists: true,
		type: true,
		date: true,
		title: true,
		format: true,
		discSize: true,
		attributes: true,
		tracks: true,
		label: true,
		countries: true,
		credits: true,
	},
};

function creditRow(index: number, token: string, roles: string, tracks = "") {
	return `<li class="sortable_credit" id="credits_${index}">
		<input id="credits_artist_${index}" value="${token}">
		<div class="credits_artist_preview">Example Artist</div>
		<input id="credits_roles_${index}" value="${roles}">
		<input id="credits_tracks_${index}" value="${tracks}">
	</li>`;
}

function form(isSource = false, parent = isSource ? "other" : "0") {
	return `<form id="release_ac">
		<select id="parent_id">
			<option value="0" ${parent === "0" ? "selected" : ""}>Primary</option>
			<option value="other" ${parent === "other" ? "selected" : ""}>Other</option>
		</select>
		<input id="parent_shortcut" value="${isSource ? "[Album123]" : ""}">
		<input id="album_id" value="${isSource ? "456" : "0"}">
		<input type="radio" id="filed_under_same_as_parent_yes" name="filed_under_same_as_parent" value="1" ${isSource ? "checked" : ""}>
		<input id="title" value="${isSource ? "A Title [red and blue vinyl]" : ""}">
		<input id="addendum" value="${isSource ? "Edition" : ""}">
		<input type="radio" name="format" value="95" ${isSource ? "checked" : ""}>
		<input type="radio" name="disc_size" value="88" ${isSource ? "checked" : ""}>
		<select id="year"><option value="00"></option><option ${isSource ? "selected" : ""}>2026</option></select>
		<input id="label" value="${isSource ? "107831" : "0"}">
		<input id="catalog_no" value="${isSource ? "EX 24" : ""}">
		<input id="countries" value="${isSource ? "United States" : ""}">
		<input type="checkbox" id="attrib32" ${isSource ? "checked" : ""}>
		<input type="checkbox" id="attrib16" ${isSource ? "" : "checked"}>
		${
			isSource
				? `
			<div id="tracks_simp"><table>
				<tr id="track_2">
					<td><input id="track_track_number2" value="A1"></td>
					<td><input id="track_track_title2" value="[Artist345] - e.e. song"></td>
					<td><input id="track_track_length2" value="2:34"></td>
				</tr>
			</table></div>
		`
				: ""
		}
		<div id="tracks_adv" ${isSource ? 'style="display:none"' : ""}>
			<textarea id="track_advanced">${isSource ? "" : "1|Old title|1:00"}</textarea>
		</div>
		<ul id="creditsx">${
			isSource
				? creditRow(1, "[Artist345,Alias]", "producer, featured, guest", "A1") +
					creditRow(2, "[Artist300]", "producer") +
					creditRow(3, "[Artist246]", "remixer")
				: creditRow(1, "[Artist345,Alias]", "featured", "A1")
		}</ul>
		<textarea id="notes">${isSource ? "Old sources" : "My evidence"}</textarea>
	</form>`;
}

function serve(html: string) {
	return vi.mocked(fetchInPage).mockResolvedValue(html);
}

const field = (id: string) =>
	document.querySelector<HTMLInputElement | HTMLTextAreaElement>(`#${id}`);

test("prefills native fields on a new sibling edition and copies only eligible, nonduplicate credits", async () => {
	document.body.innerHTML = form();
	const fetchEdition = serve(form(true));
	const parentChanges = vi.fn(() => field("parent_shortcut")?.value);
	field("parent_id")?.addEventListener("change", parentChanges);
	vi.mocked(addArtistCredit)
		.mockResolvedValue(undefined)
		.mockImplementation(() => {
			const list = document.querySelector("#creditsx");
			list?.insertAdjacentHTML(
				"beforeend",
				`<li class="sortable_credit" id="credits_${list.children.length + 1}"></li>`,
			);
			return Promise.resolve();
		});

	await importRymEdition(" 456 ", options);

	expect(fetchEdition).toHaveBeenCalledWith(
		{
			url: "https://rateyourmusic.com/releases/ac?album_id=456",
			credentials: "same-origin",
		},
		{ redirect: "error" },
	);
	expect(parentChanges).toHaveReturnedWith("[Album123]");
	expect(field("filed_under_same_as_parent_yes")).toHaveProperty(
		"checked",
		true,
	);
	expect(field("title")?.value).toBe("A Title [red and blue vinyl]");
	expect(field("addendum")?.value).toBe("Edition");
	expect(field("year")?.value).toBe("2026");
	expect(document.querySelector('input[name="format"]:checked')).toHaveProperty(
		"value",
		"95",
	);
	expect(
		document.querySelector('input[name="disc_size"]:checked'),
	).toHaveProperty("value", "88");
	expect(field("attrib32")).toHaveProperty("checked", true);
	expect(field("attrib16")).toHaveProperty("checked", false);
	expect(goInfobox).toHaveBeenCalledWith(107831);
	expect(field("catalog_no")?.value).toBe("EX 24");
	expect(field("countries")?.value).toBe("United States");
	expect(field("track_advanced")?.value).toBe(
		"A1|[Artist345] - e.e. song|2:34",
	);
	expect(field("notes")?.value).toBe("My evidence");
	expect(field("album_id")?.value).toBe("0");
	expect(
		vi
			.mocked(addArtistCredit)
			.mock.calls.map(([credit]) => [
				credit.id,
				credit.creditedName,
				credit.role,
				credit.tracks,
			]),
	).toEqual([
		["345", "Alias", "guest", "A1"],
		["246", undefined, "remixer", ""],
	]);
});

test("uses a primary source as the new parent and skips scoped credits whose tracks were not copied", async () => {
	document.body.innerHTML = form();
	serve(form(true, "0"));
	vi.mocked(addArtistCredit).mockImplementation(() => {
		document
			.querySelector("#creditsx")
			?.insertAdjacentHTML(
				"beforeend",
				'<li class="sortable_credit" id="credits_2"></li>',
			);
		return Promise.resolve();
	});
	await importRymEdition("456", {
		...options,
		fillFields: { ...options.fillFields, tracks: false, title: false },
	});
	expect(field("parent_shortcut")?.value).toBe("[Album456]");
	expect(field("track_advanced")?.value).toBe("1|Old title|1:00");
	expect(field("title")?.value).toBe("");
	expect(addArtistCredit).toHaveBeenCalledExactlyOnceWith(
		expect.objectContaining({ role: "remixer", tracks: "" }),
	);
});

test.each([
	"456",
	"Album456",
	" [Album456] ",
])("normalizes %s to the same edit URL", async (input) => {
	document.body.innerHTML = form();
	const fetchEdition = serve(form(true));
	await importRymEdition(input, {
		...options,
		fillFields: { ...options.fillFields, credits: false },
	});
	expect(fetchEdition).toHaveBeenCalledWith(
		{
			url: "https://rateyourmusic.com/releases/ac?album_id=456",
			credentials: "same-origin",
		},
		{ redirect: "error" },
	);
});

test("reports a page fetch failure without changing the draft", async () => {
	document.body.innerHTML = form();
	vi.mocked(fetchInPage).mockRejectedValue(new Error("HTTP 403: Forbidden"));
	await expect(importRymEdition("456", options)).rejects.toThrow(
		"HTTP 403: Forbidden",
	);
	expect(field("parent_id")?.value).toBe("0");
	expect(field("title")?.value).toBe("");
});

test("rejects invalid IDs and nonmatching edit forms without modifying the draft", async () => {
	document.body.innerHTML = form();
	const fetchEdition = serve(
		form(true).replace(
			'id="album_id" value="456"',
			'id="album_id" value="999"',
		),
	);
	for (const input of ["456&other=1", "[Album456", "Album456]", "456.0"]) {
		await expect(importRymEdition(input, options)).rejects.toThrow(
			"Enter a RYM Album ID",
		);
	}
	expect(fetchEdition).not.toHaveBeenCalled();
	await expect(importRymEdition("456", options)).rejects.toThrow(
		"did not return an edit form",
	);
	expect(field("parent_id")?.value).toBe("0");
	expect(field("title")?.value).toBe("");
});

test("preserves an existing primary issue link and only keeps track lengths present in the draft", async () => {
	document.body.innerHTML = form(false, "other");
	const shortcut = field("parent_shortcut");
	const editor = field("track_advanced");
	if (!shortcut || !editor) throw new Error("Incomplete test form");
	shortcut.value = "[Album789]";
	editor.value = "";
	serve(form(true));

	await importRymEdition("456", {
		...options,
		preserveTrackLengths: true,
		fillFields: { ...options.fillFields, credits: false },
	});

	expect(shortcut.value).toBe("[Album789]");
	expect(editor.value).toBe("A1|[Artist345] - e.e. song|2:34");
});
