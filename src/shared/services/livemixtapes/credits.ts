import { matchCreditRole } from "../credit-roles";
import type { TrackCredit } from "../types";

const ROLES = new Map([
	["hosted", "host"],
	["produced", "producer"],
	["co-produced", "co-producer"],
	["executive produced", "executive producer"],
	["exec produced", "executive producer"],
	["exec. produced", "executive producer"],
	["mixed", "mixing engineer"],
	["mastered", "mastering engineer"],
	["recorded", "recording engineer"],
	["engineered", "engineer"],
	["artwork", "artwork"],
	["cover art", "artwork"],
	["cover", "artwork"],
	["photography", "photography"],
]);

// "Produced by X" with up to four role words, optionally followed by a
// colon or dash, as in "Hosted By - DJ T-Money".
const CREDIT_STATEMENT =
	/^((?:[\p{L}][\p{L}.'-]*)(?:\s*(?:,|&|\/|\s)\s*[\p{L}][\p{L}.'-]*){0,3})\s+by\s*[:\-\u2013\u2014]?\s+(.+?)[.!]?$/iu;
const SCOPE_PREFIX =
	/^(?:all\s+(?:tracks|songs|records|beats|music)|entirely)\s+/i;
const NAME =
	/^[\p{L}\p{N}][\p{L}\p{M}\p{N}$.'\u2019_-]*(?:\s+[\p{L}\p{M}\p{N}$.'\u2019_-]+){0,4}$/u;

const toLines = (description: string): string[] => {
	const html = description
		.replace(/%[a-z]+\s*$/i, "")
		.replace(/<br\s*\/?>/gi, "\n")
		.replace(/<\/?(?:p|div|center|li|h\d)\b[^>]*>/gi, "\n");
	const text =
		new DOMParser().parseFromString(html, "text/html").body.textContent ?? "";
	return text.split("\n").map((line) => line.trim());
};

const getRole = (label: string): string => {
	const role = label.toLowerCase().replace(/\s+/g, " ");
	return ROLES.get(role) ?? matchCreditRole(`${role} by`) ?? role;
};

const splitNames = (names: string): string[] =>
	names
		.split(/\s*,\s*|\s+&\s+|\s+and\s+/i)
		.map((name) => name.trim())
		.filter(Boolean);

const readStatement = (sentence: string): TrackCredit[] | undefined => {
	const [, label = "", names = ""] = CREDIT_STATEMENT.exec(sentence) ?? [];
	const roles = label
		.trim()
		.replace(SCOPE_PREFIX, "")
		.split(/\s*(?:,|&|\/)\s*|\s+and\s+/i)
		.filter(Boolean)
		.map(getRole);
	const people = splitNames(names);
	if (
		!roles.length ||
		!people.length ||
		!people.every((name) => NAME.test(name))
	)
		return undefined;
	return people.flatMap((name) => roles.map((role) => ({ name, role })));
};

// Reads release-wide credits such as "Executive Produced by PESH. Produced
// by DUNNA2XX." from a mixtape description. A line counts only when every
// sentence in it is a credit, so prose that mentions a host or producer
// isn't mistaken for one. Unrecognised roles are kept as written.
export function parseDescriptionCredits(description: string): TrackCredit[] {
	const credits = new Map<string, TrackCredit>();
	for (const line of toLines(description)) {
		if (!line) continue;
		const statements = line
			.split(/(?<=[.!])\s+/)
			.map((sentence) => readStatement(sentence));
		if (statements.some((statement) => statement === undefined)) continue;
		for (const credit of statements.flat()) {
			if (credit === undefined) continue;
			credits.set(
				JSON.stringify([credit.name.toLowerCase(), credit.role]),
				credit,
			);
		}
	}
	return [...credits.values()];
}
