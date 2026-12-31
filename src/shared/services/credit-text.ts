import { matchCreditRole } from "./credit-roles";
import type { TrackCredit } from "./types";

// Credit wording mapped to RYM roles.
const ROLES = new Map([
	["hosted", "host"],
	["produced", "producer"],
	["prod", "producer"],
	["prod.", "producer"],
	["production", "producer"],
	["beat producer", "producer"],
	["co-produced", "co-producer"],
	["executive produced", "executive producer"],
	["exec produced", "executive producer"],
	["exec. produced", "executive producer"],
	["mix", "mixing engineer"],
	["mixed", "mixing engineer"],
	["master", "mastering engineer"],
	["mastered", "mastering engineer"],
	["recorded", "recording engineer"],
	["recording", "recording engineer"],
	["engineered", "engineer"],
	["written", "writer"],
	["composed", "composer"],
	["arranged", "arranger"],
	["arrangement", "arranger"],
	["words", "lyrics"],
	["remixed", "remixer"],
	["art", "artwork"],
	["cover", "artwork"],
	["cover art", "artwork"],
	["album cover", "artwork"],
	["single cover", "artwork"],
	["photo", "photography"],
	["photos", "photography"],
	["designed", "design"],
	["synth", "synthesizer"],
	["synths", "synthesizer"],
	["keys", "keyboards"],
	["sax", "saxophone"],
]);

// RYM roles that are recognised when written as they are.
const KNOWN_ROLES = new Set([
	...ROLES.values(),
	"lyrics",
	"songwriter",
	"vocals",
	"lead vocals",
	"backing vocals",
	"rap",
	"guitar",
	"acoustic guitar",
	"electric guitar",
	"bass",
	"bass guitar",
	"double bass",
	"drums",
	"percussion",
	"piano",
	"keyboards",
	"organ",
	"rhodes",
	"wurlitzer",
	"strings",
	"violin",
	"viola",
	"cello",
	"trumpet",
	"trombone",
	"flute",
	"clarinet",
	"harmonica",
	"programming",
	"drum programming",
	"turntables",
	"photography",
	"graphic design",
	"layout",
	"illustration",
]);

const ROLE_LABEL = String.raw`[\p{L}][\p{L}.'-]*(?:\s*(?:,|&|\/|\s)\s*[\p{L}][\p{L}.'-]*){0,3}`;
// "Produced by X", optionally followed by a colon or dash, as in
// "Hosted By - DJ T-Money".
const BY_STATEMENT = new RegExp(
	String.raw`^(${ROLE_LABEL})\s+by\s*[:\-\u2013\u2014]?\s+(.+?)[.!]?$`,
	"iu",
);
// "Producer: X" or "Production - X".
const LABELLED_STATEMENT = new RegExp(
	String.raw`^(${ROLE_LABEL})(?:\s*:|\s+[\-\u2013\u2014])\s*(.+?)[.!]?$`,
	"iu",
);
const SCOPE_PREFIX =
	/^(?:(?:all|entirely)\s+)?(?:(?:the\s+)?(?:tracks|songs|records|beats|instrumentals|music)\s+)?/i;
const NAME =
	/^[\p{L}\p{N}][\p{L}\p{M}\p{N}$.'\u2019_-]*(?:\s+[\p{L}\p{M}\p{N}$.'\u2019_-]+){0,4}$/u;
const NOT_NAMES = new Set(["me", "myself", "us", "him", "her", "them", "i"]);
const CREDITS_HEADER =
	/^(?:(?:track|song|album|production)\s+)?(?:credits?|personnel)\s*:?$/i;
// Keep initials and common name abbreviations within the same sentence.
const SENTENCE_BREAK =
	/(?<!(?:^|[^\p{L}])(?:\p{L}|dr|mr|mrs|ms|st|jr|sr)\.)(?<=[.!])\s+/iu;

const toLines = (description: string, html: boolean): string[] => {
	let text = description;
	if (html) {
		const markup = description
			.replace(/%[a-z]+\s*$/i, "")
			.replace(/<br\s*\/?>/gi, "\n")
			.replace(/<\/?(?:p|div|center|li|h\d)\b[^>]*>/gi, "\n");
		text =
			new DOMParser().parseFromString(markup, "text/html").body.textContent ??
			"";
	}
	return text.split(/\r\n?|\n/).map((line) =>
		line
			.replace(/\(\s*(?:https?:\/\/|www\.)[^()]*\)/gi, "")
			.replace(/(?:https?:\/\/|www\.)\S+/gi, "")
			.replace(/^[^\p{L}\p{N}]+/u, "")
			.replace(/[\s,]+$/, "")
			.trim(),
	);
};

// Maps credit wording such as "produced" or "mixed" to its RYM role.
export const mapCreditRole = (label: string): string | undefined => {
	const role = label.toLowerCase().replace(/\s+/g, " ");
	return (
		ROLES.get(role) ?? matchCreditRole(role) ?? matchCreditRole(`${role} by`)
	);
};

const getRole = (label: string) => {
	const role = label.toLowerCase().replace(/\s+/g, " ");
	const mapped = mapCreditRole(role);
	return {
		role: mapped ?? role,
		known: mapped !== undefined || KNOWN_ROLES.has(role),
	};
};

const splitList = (names: string): string[] =>
	names
		.split(/\s*[,;]\s*|\s+&\s+|\s+and\s+/i)
		.map((name) => name.trim())
		.filter(Boolean);

type Statement = {
	credits: (TrackCredit & { known: boolean })[];
	by: boolean;
};

const readStatement = (sentence: string): Statement | undefined => {
	const by = BY_STATEMENT.exec(sentence);
	const [, label = "", names = ""] =
		by ?? LABELLED_STATEMENT.exec(sentence) ?? [];
	const trimmed = label.trim();
	const roles = (trimmed.replace(SCOPE_PREFIX, "") || trimmed)
		.split(/\s*(?:,|&|\/)\s*|\s+and\s+/i)
		.filter(Boolean)
		.map(getRole);
	const people = splitList(names.replace(/\s+at\s+.+$/i, ""));
	if (
		!roles.length ||
		!people.length ||
		!people.every(
			(name) =>
				NAME.test(name) &&
				!/\sby\s/i.test(name) &&
				!NOT_NAMES.has(name.toLowerCase()),
		)
	)
		return undefined;
	return {
		credits: people.flatMap((name) =>
			roles.map(({ role, known }) => ({ name, role, known })),
		),
		by: by !== null,
	};
};

export type DescriptionCreditOptions = {
	// Whether the description is HTML rather than plain text.
	html?: boolean;
	// Where roles that aren't recognised are kept as written: in any "Role by
	// Name" statement, or only within a labelled credits section.
	unknownRoles?: "by-statements" | "credits-section";
};

// Reads credits such as "Executive Produced by PESH. Produced by DUNNA2XX."
// or "Mixed & Mastered: Sol Lane" from a description. A line counts only when
// every sentence in it is a credit, so prose that mentions a producer isn't
// mistaken for one.
export function parseDescriptionCredits(
	description: string,
	{
		html = false,
		unknownRoles = "by-statements",
	}: DescriptionCreditOptions = {},
): TrackCredit[] {
	const credits = new Map<string, TrackCredit>();
	let inSection = false;
	for (const line of toLines(description, html)) {
		if (CREDITS_HEADER.test(line)) {
			inSection = true;
			continue;
		}
		const statements = line
			? line.split(SENTENCE_BREAK).map(readStatement)
			: [undefined];
		if (statements.some((statement) => statement === undefined)) {
			inSection = false;
			continue;
		}
		for (const statement of statements) {
			if (statement === undefined) continue;
			const keepUnknown =
				inSection || (unknownRoles === "by-statements" && statement.by);
			for (const { known, ...credit } of statement.credits) {
				if (!known && !keepUnknown) continue;
				credits.set(
					JSON.stringify([credit.name.toLowerCase(), credit.role]),
					credit,
				);
			}
		}
	}
	return [...credits.values()];
}

const PRODUCER_TAG =
	/\s*[[(]\s*prod(?:\.|uced)?(?:\s+by)?\s+([^\])]+?)\s*[\])]/gi;
const FEATURING = /\s+(?:feat(?:uring)?\.?|ft\.?)\s+/i;

// A lone letter after a joiner marks a duo name such as "Nard & B", so the
// group is kept whole instead of being split into separate names.
const splitJoinedNames = (group: string): string[] => {
	const names = group
		.split(/\s*(?:&|\s+and\s+|\s+x\s+)\s*/i)
		.map((name) => name.trim());
	return names.some((name) => /^\p{L}\.?$/u.test(name))
		? [group.trim()]
		: names;
};

// Splits an artist list such as "Rob49, YTB Fatt & Quavo" into names.
export const splitArtistNames = (names: string): string[] => [
	...new Set(names.split(",").flatMap(splitJoinedNames).filter(Boolean)),
];

// Splits "Main & Other feat. Guest" into main and featured artists.
export const parseArtistCredit = (credit = "") => {
	const [main = "", featured = ""] = credit.split(FEATURING, 2);
	return {
		artists: splitArtistNames(main),
		featured: splitArtistNames(featured),
	};
};

// Returns the producers in title tags such as "[Prod. By X & Y]".
export const getProducerTags = (title: string): string[] => [
	...new Set(
		[...title.matchAll(PRODUCER_TAG)].flatMap(([, names = ""]) =>
			splitArtistNames(names),
		),
	),
];

// Removes producer tags from a title.
export const stripProducerTags = (title: string): string =>
	title
		.replaceAll(PRODUCER_TAG, "")
		.replaceAll(/\s{2,}/g, " ")
		.trim();
