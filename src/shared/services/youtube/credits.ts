import { mapCreditRole } from "../credit-text";
import type { TrackCredit } from "../types";

const VIDEO_ROLES = new Map([
	["director", "director"],
	["video director", "video director"],
	["directed", "director"],
	["director of photography", "director of photography"],
	["dp", "dp"],
	["dop", "director of photography"],
	["cinematographer", "cinematographer"],
	["cinematography", "cinematography"],
	["editor", "editor"],
	["video editor", "video editor"],
	["edited", "editor"],
	["editing", "editing"],
	["video editing", "video editing"],
	["video producer", "video producer"],
	["video produced", "video producer"],
	["choreographer", "choreographer"],
	["choreography", "choreography"],
	["colorist", "colorist"],
	["colourist", "colorist"],
	["color grading", "color grading"],
	["colour grading", "color grading"],
	["production design", "production design"],
	["style", "styling"],
	["styling", "styling"],
	["stylist", "stylist"],
	["make-up", "make-up"],
	["makeup", "make-up"],
	["vfx", "vfx"],
	["visual effects", "visual effects"],
]);

function getRole(role: string, inVideoCredits: boolean, inCrewBlock: boolean) {
	if (inVideoCredits) {
		if (role === "producer" || role === "produced") return "video producer";
		if (/^(?:executive|exec\.?) produc(?:er|ed)$/.test(role))
			return "executive producer";
	}
	if (inVideoCredits || inCrewBlock) {
		if (role === "production") return "video producer";
		if (role === "sound") return "sound";
	}
	return VIDEO_ROLES.get(role) ?? mapCreditRole(role);
}

function readCreditLine(
	line: string,
	inVideoCredits: boolean,
	inCrewBlock: boolean,
) {
	const [, left = "", right = ""] =
		/^(.+?)(?:\s*:\s*|\s+[-\u2013\u2014]\s+)(.+)$/.exec(line) ?? [];
	const [, label = "", byName = ""] = /^(.+?)\s+by\s+(.+)$/i.exec(line) ?? [];
	const [, person = "", parenthesized = ""] =
		/^(.+?)\s+\(([^()]+)\)$/.exec(line) ?? [];
	let fallback: TrackCredit[] = [];
	for (const [labels, names, roleFirst] of [
		[left, right, true],
		[right, left, false],
		[label, byName, true],
		[parenthesized, person, false],
	] as const) {
		const parsedRoles = labels
			.split(/\s*(?:,|&|\/)\s*|\s+and\s+/i)
			.map((label) => {
				const role = label
					.trim()
					.toLowerCase()
					.replace(/\s+by$/, "");
				return { role, known: getRole(role, inVideoCredits, inCrewBlock) };
			});
		const hasKnownRole = parsedRoles.some(({ known }) => known !== undefined);
		// Keep unmapped roles as written unless the label follows the name.
		const allowUnknown = hasKnownRole || roleFirst;
		const roles = parsedRoles.flatMap(({ role, known }) =>
			known
				? [known]
				: allowUnknown && /^[\p{L}\p{N}][\p{L}\p{N} .()'-]*$/u.test(role)
					? [role]
					: [],
		);
		if (!roles.length) continue;
		const credits = names.split(/\s*,\s*|\s+&\s+/).flatMap((credited) => {
			const name = credited.trim();
			return /^\p{L}[\p{L}\p{M}\p{N} .'\u2019_-]*$/u.test(name)
				? roles.map((role) => ({ name, role }))
				: [];
		});
		if (!credits.length) continue;
		if (hasKnownRole) return credits;
		if (!fallback.length) fallback = credits;
	}
	return fallback;
}

export function parseVideoCredits(description: string): TrackCredit[] {
	const credits = new Map<string, TrackCredit>();
	let section: "video" | "audio" | "lyrics" | undefined;
	let inCrewBlock = false;

	for (const rawLine of description.split(/\r\n?|\n/)) {
		const line = rawLine
			.trim()
			.replace(/^[-*\u2022]\s+/, "")
			.replace(/\(\s*(?:https?:\/\/|www\.)[^()\s]+\s*\)/gi, "")
			.replace(/(^|\s)(?:@|https?:\/\/|www\.)[^\s,]+/gi, "$1")
			.trim();
		if (
			/^(?:music\s+)?video(?:\s+(?:production|crew))?\s+credits\s*:?$/i.test(
				line,
			)
		) {
			section = "video";
			inCrewBlock = false;
			continue;
		}
		if (/^(?:music|audio|song|track)\s+credits\s*:?$/i.test(line)) {
			section = "audio";
			inCrewBlock = false;
			continue;
		}
		if (/^lyrics\s*:?$/i.test(line)) {
			section = "lyrics";
			continue;
		}
		if (
			/^[\p{L} ]+:\s*$/u.test(line) &&
			!getRole(
				line.slice(0, -1).trim().toLowerCase(),
				section === "video",
				inCrewBlock,
			)
		) {
			section = undefined;
			inCrewBlock = false;
			continue;
		}
		if (section === "lyrics") continue;

		const lineCredits = readCreditLine(line, section === "video", inCrewBlock);
		inCrewBlock = lineCredits.length > 0;
		for (const credit of lineCredits) {
			credits.set(
				JSON.stringify([credit.name.toLowerCase(), credit.role]),
				credit,
			);
		}
	}

	return [...credits.values()];
}
