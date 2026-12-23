import { forceQuerySelector, runScript } from "~/shared/utils/dom";
import { addCreditLine, enqueueCreditEdit } from "./credit-lines";
import { clearLabel } from "./fillers";
import { runReleaseImport } from "./import-release";
import { goInfobox } from "./page-functions";
import { parseArtistToken } from "./release-artist-links";
import { editAdvancedTracklist, readTracklistText } from "./simple-tracklist";
import { isSpecialCreditRole } from "./suggested-credits";
import { getTrackDurations } from "./tracklist";
import type { ReleaseOptions } from "./types";

type ValueControl = HTMLInputElement | HTMLSelectElement;

const FORM = "form#release_ac";
const ALBUM_ID = /^[1-9]\d*$/;
const ALBUM_SHORTCUT = /^\[Album([1-9]\d*)]$/i;
const ATTRIBUTES = 'input[type="checkbox"][id^="attrib"]';
const CREDITS = "#creditsx li.sortable_credit";

const value = (root: ParentNode, id: string): string =>
	root.querySelector<ValueControl>(`#${id}`)?.value ?? "";

function setValue(root: ParentNode, id: string, next: string): void {
	const field = forceQuerySelector<ValueControl>(root)(`#${id}`);
	if (field.value === next) return;
	if (
		field instanceof HTMLSelectElement &&
		![...field.options].some((option) => option.value === next)
	)
		throw new Error(`RYM does not offer "${next}" for ${id}.`);
	field.value = next;
	field.dispatchEvent(new Event("input", { bubbles: true }));
	field.dispatchEvent(new Event("change", { bubbles: true }));
}

function copyValues(
	source: ParentNode,
	target: ParentNode,
	ids: string[],
): void {
	for (const id of ids) {
		if (source.querySelector(`#${id}`)) setValue(target, id, value(source, id));
	}
}

function copyRadio(source: ParentNode, target: ParentNode, name: string): void {
	const selected = source.querySelector<HTMLInputElement>(
		`input[type="radio"][name="${name}"]:checked`,
	);
	if (!selected) return;
	const radio = [
		...target.querySelectorAll<HTMLInputElement>(
			`input[type="radio"][name="${name}"]`,
		),
	].find((field) => field.value === selected.value);
	if (!radio)
		throw new Error(`RYM does not offer "${selected.value}" for ${name}.`);
	if (!radio.checked) radio.click();
}

const readAlbumShortcut = (root: ParentNode): string | undefined =>
	ALBUM_SHORTCUT.exec(value(root, "parent_shortcut").trim())?.[1];

function primaryIssue(source: ParentNode, albumId: string): string {
	const parent = value(source, "parent_id");
	if (parent === "0") return albumId;
	const id = parent === "other" ? readAlbumShortcut(source) : parent;
	if (!id || !ALBUM_ID.test(id) || id === albumId) {
		throw new Error(
			"Could not identify the primary issue on the RYM edit page.",
		);
	}
	return id;
}

function setParent(target: ParentNode, albumId: string): void {
	const parent = forceQuerySelector<HTMLSelectElement>(target)("#parent_id");
	if ([...parent.options].some((option) => option.value === albumId)) {
		setValue(target, "parent_id", albumId);
	} else if (parent.value === "other") {
		setValue(target, "parent_shortcut", `[Album${albumId}]`);
	} else {
		// updateParentIssue reads both fields when the select's change event fires.
		forceQuerySelector<HTMLInputElement>(target)("#parent_shortcut").value =
			`[Album${albumId}]`;
		setValue(target, "parent_id", "other");
	}
}

async function copyFiledUnder(
	source: ParentNode,
	target: ParentNode,
	inherited: boolean,
): Promise<void> {
	if (inherited) {
		const same = forceQuerySelector<HTMLInputElement>(target)(
			"#filed_under_same_as_parent_yes",
		);
		if (!same.checked) same.click();
		return;
	}
	copyRadio(source, target, "category");
	copyRadio(source, target, "filed_under_same_as_parent");
	for (const kind of ["performer", "composer"]) {
		const base = `filed_under_${kind}`;
		const rows = (root: ParentNode) =>
			root.querySelectorAll<HTMLLIElement>(`#${base}x li.sortable_${base}`);
		const entries = [...rows(source)].map((row) => {
			const index = row.id.slice(base.length + 1);
			const token = value(row, `${base}_artist_${index}`);
			const artist = parseArtistToken(token);
			if (!artist)
				throw new Error("Could not read an artist from the RYM edit page.");
			const name = row
				.querySelector(".filed_under_artist_preview")
				?.textContent?.trim();
			return {
				id: artist.id,
				token,
				name: name ?? artist.name ?? token,
				credited:
					row.querySelector<HTMLInputElement>(`#${base}_name_credit_${index}`)
						?.checked === true,
			};
		});
		const current = [...rows(target)].map((row) =>
			row.id.slice(base.length + 1),
		);
		if (current.length === 0 && entries.length === 0) continue;
		await runScript(`
			(() => {
				const kind = ${JSON.stringify(kind)};
				const base = "filed_under_" + kind;
				for (const index of ${JSON.stringify(current)}) deleteFiledUnder(index, kind);
				for (const entry of ${JSON.stringify(entries)}) {
					addFiledUnder(kind, entry.id, entry.name);
					const index = window[base + "_num"];
					const input = document.getElementById(base + "_artist_" + index);
					if (input.value !== entry.token) {
						input.value = entry.token;
						input.dispatchEvent(new Event("change", { bubbles: true }));
					}
					document.getElementById(base + "_name_credit_" + index).checked = entry.credited;
				}
				updateFiledUnderOrder(kind);
			})();
		`);
	}
	copyRadio(source, target, "credited_name");
	copyRadio(source, target, "credited_composer_display");
	copyValues(source, target, [
		"credited_firstname",
		"credited_lastname",
		"credited_composers_firstname",
		"credited_composers_lastname",
	]);
}

const roles = (value: string): string[] =>
	value
		.split(",")
		.map((role) => role.trim())
		.filter(Boolean);

function readCredits(root: ParentNode) {
	return [...root.querySelectorAll(CREDITS)]
		.map((row) => {
			const index = row.id.slice("credits_".length);
			const token = value(row, `credits_artist_${index}`).trim();
			const name = row
				.querySelector(".credits_artist_preview")
				?.textContent?.trim();
			return {
				token,
				name: name ?? token,
				roles: roles(value(row, `credits_roles_${index}`)),
				tracks: value(row, `credits_tracks_${index}`).trim(),
			};
		})
		.filter((credit) => credit.token && credit.roles.length > 0);
}

async function copyCredits(
	source: ParentNode,
	target: ParentNode,
	isReissue: boolean,
	tracksMatch: boolean,
): Promise<void> {
	const key = (token: string, tracks: string, role: string) =>
		JSON.stringify([token, tracks, role.toLowerCase()]);
	const existing = new Set(
		readCredits(target).flatMap(({ token, tracks, roles }) =>
			roles.map((role) => key(token, tracks, role)),
		),
	);
	for (const credit of readCredits(source)) {
		if (credit.tracks && !tracksMatch) continue;
		const newRoles = new Set<string>();
		for (const role of credit.roles) {
			if (isReissue && !isSpecialCreditRole(role)) continue;
			const roleKey = key(credit.token, credit.tracks, role);
			if (existing.has(roleKey)) continue;
			existing.add(roleKey);
			newRoles.add(role);
		}
		if (!newRoles.size) continue;
		const artist = parseArtistToken(credit.token);
		await addCreditLine({
			id: artist?.id,
			name: artist ? credit.name : credit.token,
			creditedName: artist?.name,
			role: [...newRoles].join(", "),
			tracks: credit.tracks,
		});
	}
}

export async function importRymEdition(
	input: string,
	{ fillFields, preserveTrackLengths }: ReleaseOptions,
): Promise<void> {
	const entry = input.trim();
	const albumId = ALBUM_ID.test(entry)
		? entry
		: (ALBUM_SHORTCUT.exec(entry)?.[1] ??
			/^Album([1-9]\d*)$/i.exec(entry)?.[1]);
	if (!albumId)
		throw new Error(
			"Enter a RYM Album ID like 16339126, Album16339126 or [Album16339126].",
		);
	const target = forceQuerySelector<HTMLFormElement>(document)(FORM);
	if (value(target, "album_id") === albumId) {
		throw new Error(
			"Enter an Album ID other than the edition you are editing.",
		);
	}

	const response = await fetch(`/releases/ac?album_id=${albumId}`, {
		mode: "same-origin",
		redirect: "error",
	});
	if (!response.ok)
		throw new Error(`Could not load the RYM edit page (${response.status}).`);
	// Only read values from the source; never attach its markup to the live page.
	const template = document.createElement("template");
	template.innerHTML = await response.text();
	const source = template.content.querySelector(FORM);
	if (
		!source ||
		value(source, "album_id") !== albumId ||
		!value(source, "title")
	) {
		throw new Error(
			"RYM did not return an edit form for this Album ID. Check the ID and that you are signed in.",
		);
	}
	const primaryId = primaryIssue(source, albumId);
	const tracks =
		fillFields.tracks || fillFields.credits
			? readTracklistText(source)
			: undefined;

	await runReleaseImport(async () => {
		const parent = forceQuerySelector<HTMLSelectElement>(target)("#parent_id");
		if (
			!ALBUM_ID.test(value(target, "album_id")) &&
			(["", "0"].includes(parent.value) ||
				(parent.value === "other" && !readAlbumShortcut(target)))
		) {
			setParent(target, primaryId);
		}
		const isReissue = !["", "0"].includes(parent.value);
		const sourceInherits =
			primaryId !== albumId &&
			source.querySelector<HTMLInputElement>("#filed_under_same_as_parent_yes")
				?.checked === true;
		if (fillFields.artists && (isReissue || !sourceInherits)) {
			await copyFiledUnder(
				source,
				target,
				isReissue && (primaryId === albumId || sourceInherits),
			);
		}
		if (fillFields.type) {
			copyRadio(source, target, "type");
			copyValues(source, target, [
				"va_classifiers",
				"va_labels",
				"va_tributes",
			]);
		}
		if (fillFields.date) copyValues(source, target, ["year", "month", "day"]);
		if (fillFields.title)
			copyValues(source, target, ["title", "title_en", "addendum"]);
		if (fillFields.format) copyRadio(source, target, "format");
		if (fillFields.discSize) copyRadio(source, target, "disc_size");
		if (fillFields.label) {
			const label = value(source, "label");
			if (label === "0") clearLabel();
			else if (ALBUM_ID.test(label)) await goInfobox(Number(label));
			copyValues(source, target, ["catalog_no"]);
		}
		if (fillFields.countries) copyValues(source, target, ["countries"]);
		if (fillFields.attributes) {
			for (const checkbox of target.querySelectorAll<HTMLInputElement>(
				ATTRIBUTES,
			)) {
				if (isReissue && checkbox.closest("#section_performance_attributes"))
					continue;
				const original = source.querySelector<HTMLInputElement>(
					`#${checkbox.id}`,
				);
				if (original && original.checked !== checkbox.checked) checkbox.click();
			}
		}
		if (fillFields.tracks && tracks !== undefined) {
			await editAdvancedTracklist((current) => {
				if (!preserveTrackLengths) return tracks;
				const durations = current.trim()
					? getTrackDurations(current.trimEnd())
					: [];
				return tracks
					.split("\n")
					.map((line, index) => {
						const [position, title, duration] = line.split("|");
						return title === undefined
							? line
							: `${position}|${title}|${durations[index] ?? duration ?? ""}`;
					})
					.join("\n");
			});
		}
		if (fillFields.credits && tracks !== undefined) {
			const withoutLengths = (text: string) =>
				text
					.split("\n")
					.map((line) => line.split("|").slice(0, 2).join("|"))
					.join("\n");
			const tracksMatch =
				fillFields.tracks ||
				withoutLengths(tracks) === withoutLengths(readTracklistText(target));
			await enqueueCreditEdit(() =>
				copyCredits(source, target, isReissue, tracksMatch),
			);
		}
	});
}
