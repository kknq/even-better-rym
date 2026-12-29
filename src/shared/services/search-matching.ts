import { getCanonicalSearchArtist } from "../search-artist";
import type { ReleaseType, SearchFunction } from "./types";

// Words that mark a bracketed label as naming a different edition, not translating the title.
const EDITION_WORDS =
	/\b(?:acoustic|anniversary|bonus|bootleg|demos?|deluxe|disc|edition|edits?|ep|expanded|extended|instrumentals?|live|lp|mix(?:es|ed|tape)?|ost|part|pt|reissued?|remaster(?:ed)?|remix(?:es|ed)?|rework(?:s|ed)?|score|sessions?|single|soundtrack|special|stems|unplugged|versions?|vol(?:ume)?)\b/;
// Finds a digit or Roman numeral, which marks a sequel or volume.
const SEQUEL_NUMBER = /\d|\b[ivxlc]+\b/;

export const normalizeSearchText = (value: string): string =>
	value.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();

const stripTerminalPunctuation = (value: string): string => {
	const trimmed = value.trimEnd();
	let end = trimmed.length;
	while (end > 0 && "?.!".includes(trimmed[end - 1])) end--;
	return trimmed.slice(0, end).trimEnd() || trimmed;
};

const replaceVolumeSeparator = (
	value: string,
	pattern: RegExp,
	separator: string,
): string => {
	let result = "";
	let end = 0;
	for (const match of value.matchAll(pattern)) {
		result += value.slice(end, match.index).trimEnd() + separator + match[1];
		end = match.index + match[0].length;
	}
	return result + value.slice(end);
};

export const normalizeSearchTitle = (value: string): string =>
	stripTerminalPunctuation(
		replaceVolumeSeparator(
			normalizeSearchText(value)
				.replace(/\b(?:volume|vol\.?)(?=\s*\d)/g, "vol.")
				.replace(/ ?\/ ?/g, "/"),
			/[:,]\s*(vol\.\s*\d+)\b/g,
			" ",
		).replace(/\b(vol\.\s*\d+)\s*(?:[:,]|\s[-–—])\s*/g, "$1 "),
	);

// Drops punctuation between words.
export const stripPunctuation = (text: string): string =>
	text
		.replace(/['‘’]/g, "")
		.replace(/\p{P}+/gu, " ")
		.replace(/\s+/g, " ")
		.trim();

// Reduces a title to its words, so "Minecraft – Volume Alpha" and "Minecraft, Volume Alpha" compare equal.
export const getLooseTitle = (title: string): string => {
	const normalized = normalizeSearchTitle(title);
	// A title made only of punctuation has to match exactly.
	return stripPunctuation(normalized) || normalized;
};

type TitleScript = "latin" | "non-latin" | "mixed";

// Returns which scripts a title's letters use, or undefined when it has no letters.
const getTitleScript = (title: string): TitleScript | undefined => {
	let script: TitleScript | undefined;
	for (const character of title) {
		if (!/\p{L}/u.test(character)) continue;
		const next = /\p{Script=Latin}/u.test(character) ? "latin" : "non-latin";
		if (script && script !== next) return "mixed";
		script = next;
	}
	return script;
};

type TranslatedTitle = { main: string; subtitle: string };

// Splits a title ending in a bracketed subtitle into the two, or returns undefined.
const splitTranslatedTitle = (title: string): TranslatedTitle | undefined => {
	const opening = title.lastIndexOf(" (");
	if (opening < 1 || !title.endsWith(")")) return undefined;
	const subtitle = title.slice(opening + 2, -1);
	if (!subtitle || /[()]/.test(subtitle)) return undefined;
	return { main: title.slice(0, opening), subtitle };
};

// Lists the titles a store may use in place of a title with a bracketed translation.
export const getTitlesWithoutTranslation = (title: string): string[] => {
	const parts = splitTranslatedTitle(title.trim());
	if (!parts) return [];
	const { main, subtitle } = parts;
	const mainScript = getTitleScript(main);
	const subtitleScript = getTitleScript(subtitle);
	if (mainScript === "mixed") {
		// The title already has both scripts, so the subtitle is a translation stores may leave out.
		const words = normalizeSearchText(subtitle);
		const isTranslation =
			subtitleScript === "latin" &&
			!EDITION_WORDS.test(words) &&
			!SEQUEL_NUMBER.test(words);
		return isTranslation ? [main] : [];
	}
	const isOtherScript =
		mainScript !== undefined &&
		subtitleScript !== undefined &&
		subtitleScript !== "mixed" &&
		mainScript !== subtitleScript;
	return isOtherScript ? [main, subtitle] : [];
};

export const isAlternateSearchTitle = (
	candidate: string,
	title: string,
): boolean => {
	const actual = normalizeSearchTitle(candidate);
	const original = normalizeSearchTitle(title);
	if (!actual || !original || actual === original) return false;

	const parts = splitTranslatedTitle(original);
	if (!parts) return false;
	if (actual === `${parts.main} - ${parts.subtitle}`) return true;
	const looseActual = getLooseTitle(actual);
	return getTitlesWithoutTranslation(original).some(
		(shorter) => getLooseTitle(shorter) === looseActual,
	);
};

export const getSearchTitleSuffix = (
	candidate: string,
	title: string,
): string => candidate.slice(title.length).replace(/^[?!.]+(?=\s)/, "");

export const isEpTitle = (
	candidate: string,
	title: string,
	releaseType?: ReleaseType | null,
): boolean => {
	if (releaseType !== "ep") return false;
	const withoutLabel = (value: string) =>
		normalizeSearchTitle(value)
			.replace(/(?: -)? ep$/, "")
			.trimEnd();
	const original = withoutLabel(title);
	return original.length > 0 && withoutLabel(candidate) === original;
};

export const getSearchTitleVariants = (
	title: string,
	releaseType?: ReleaseType,
): string[] => {
	const abbreviated = title.replace(/\b(?:volume|vol\.?)(?=\s*\d)/gi, "Vol.");
	const alternate = replaceVolumeSeparator(
		abbreviated,
		/:\s*(Vol\.\s*\d+)\b/g,
		", ",
	).replace(/\b(Vol\.\s*\d+)\s+[-–—]\s*/g, "$1: ");
	const expanded = abbreviated.replace(/\bVol\.(?=\s*\d)/g, "Volume");
	const expandedAlternate = replaceVolumeSeparator(
		expanded,
		/,\s*(Volume\s*\d+)\b/g,
		": ",
	).replace(/\b(Volume\s*\d+)\s*:\s*/g, "$1 - ");
	const variants = [title, abbreviated, alternate, expanded, expandedAlternate];
	variants.push(...variants.map(stripTerminalPunctuation));
	if (releaseType === "ep") {
		variants.push(
			...variants.map((variant) =>
				variant.replace(/(?: -)? EP$/i, (label) =>
					label.startsWith(" -") ? " EP" : " - EP",
				),
			),
		);
	}
	return [...new Set(variants)].filter(
		(variant) => variant.length > 0 || variant === title,
	);
};

export const withSearchTitleVariants =
	(search: SearchFunction): SearchFunction =>
	async (metadata) => {
		for (const title of getSearchTitleVariants(
			metadata.title,
			metadata.releaseType,
		)) {
			const result = await search({ ...metadata, title });
			if (result !== undefined) return result;
		}
		return undefined;
	};

const variousArtistNames = new Set([
	"various artists",
	"różni wykonawcy",
	"artistes divers",
	"varios artistas",
	"vários artistas",
	"artisti vari",
	"verschiedene interpreten",
]);

export const isVariousArtists = (artist: string): boolean =>
	variousArtistNames.has(normalizeSearchText(artist));

export const isCompilationSearchTitle = (
	candidate: string,
	title: string,
): boolean => {
	const expected = getLooseTitle(title);
	return expected.length > 0 && getLooseTitle(candidate) === expected;
};

export const getCompilationSeriesQuery = (
	title: string,
): string | undefined => {
	const normalized = title.replace(/\s+/g, " ");
	const volume = /\b(?:vol\.?|volume) ?\d/i.exec(normalized);
	if (!volume) return undefined;
	const prefix = normalized.slice(0, volume.index).split(":", 1)[0].trim();
	let end = prefix.length;
	while (end > 0 && " ,–—-".includes(prefix[end - 1])) end--;
	return prefix.slice(0, end) || undefined;
};

export const getAlbumSearchQuery = (artist: string, title: string): string =>
	isVariousArtists(artist) ? title : `${artist} ${title}`;

const latinLetters: Readonly<Record<string, string>> = {
	æ: "ae",
	ð: "d",
	ø: "o",
	þ: "th",
	ß: "ss",
	đ: "d",
	ł: "l",
	œ: "oe",
};

export const normalizeSearchArtist = (name: string): string =>
	normalizeSearchText(name)
		.normalize("NFKD")
		.replace(/\p{M}/gu, "")
		.replace(/[æðøþßđłœ]/g, (letter) => latinLetters[letter]);

// For cases where services and RYM disagree on a leading "The" (e.g. "The Cleaners From Venus").
export const getArtistMatchKey = (name: string): string =>
	normalizeSearchArtist(name).replace(/^the (?=\S)/, "");

export const getWhitespaceArtistMatchKey = (name: string): string =>
	normalizeSearchText(name).replaceAll(" ", "");

export const getSearchArtists = (artist: string, alias?: string): string[] => {
	const name = artist.trim();
	const alternate = alias?.trim();
	return alternate &&
		normalizeSearchText(alternate) !== normalizeSearchText(name)
		? [name, alternate]
		: [name];
};

export const getUnbracketedArtist = (artist: string): string | undefined => {
	const name = /^\[([^[\]]+)]$/.exec(artist.trim())?.[1].trim();
	if (!name) return undefined;
	return name;
};

export const matchesArtistCollaboration = (
	candidate: string,
	artist: string,
): boolean => {
	const split = (name: string) =>
		normalizeSearchText(name)
			.split(/ & |, /)
			.map(normalizeSearchArtist);
	const expected = split(artist);
	const actual = split(candidate);
	return (
		expected.length > 1 &&
		expected.every(Boolean) &&
		new Set(expected).size === expected.length &&
		actual.length === expected.length &&
		new Set(actual).size === actual.length &&
		expected.every((name) => actual.includes(name))
	);
};

export const withArtistAlias =
	(search: SearchFunction): SearchFunction =>
	async (metadata) => {
		const result = await search(metadata);
		if (result !== undefined) return result;

		const artists = getSearchArtists(metadata.artist, metadata.artistAlias);
		const attempted = new Set([normalizeSearchText(metadata.artist)]);
		const candidates = [
			...artists.slice(1),
			...artists.map((name) => normalizeSearchArtist(name)),
			...artists.flatMap((name) => {
				const unbracketed = getUnbracketedArtist(name);
				return unbracketed
					? [unbracketed, normalizeSearchArtist(unbracketed)]
					: [];
			}),
		];
		for (const artist of candidates) {
			const name = normalizeSearchText(artist);
			if (attempted.has(name)) continue;
			attempted.add(name);
			const result = await search({
				...metadata,
				artist,
				artistAlias: metadata.artist,
			});
			if (result !== undefined) return result;
		}
		if (metadata.artistUrls?.length && !isVariousArtists(metadata.artist)) {
			const artist = await getCanonicalSearchArtist(metadata.artistUrls);
			if (!attempted.has(normalizeSearchText(artist))) {
				return withArtistAlias(search)({
					...metadata,
					artistUrls: undefined,
					artist,
					artistAlias: metadata.artist,
				});
			}
		}
		return undefined;
	};

// Searches again under the release's other title when the first one finds nothing.
export const withTitleAlias =
	(search: SearchFunction): SearchFunction =>
	async (metadata) => {
		const result = await search(metadata);
		if (result !== undefined) {
			return result;
		}

		const { title, titleAlias } = metadata;
		if (
			!titleAlias ||
			normalizeSearchText(titleAlias) === normalizeSearchText(title)
		) {
			return undefined;
		}
		return search({ ...metadata, title: titleAlias, titleAlias: title });
	};

export const isReissueTitle = (candidate: string, title: string): boolean => {
	const normalized = normalizeSearchTitle(candidate);
	const original = normalizeSearchTitle(title);
	return (
		original.length > 0 &&
		normalized.startsWith(original) &&
		/^(?:\s*\((?:переиздание|reissue|reissued)\)|\s*\[(?:переиздание|reissue|reissued)\]|\s+[-–—]\s+(?:переиздание|reissue|reissued))$/u.test(
			getSearchTitleSuffix(normalized, original),
		)
	);
};

export const isExpandedTitle = (candidate: string, title: string): boolean => {
	const normalized = normalizeSearchTitle(candidate);
	const original = normalizeSearchTitle(title);
	return (
		original.length > 0 &&
		normalized.startsWith(original) &&
		/^(?: \[expanded(?: edition)?]| \(expanded(?: edition)?\)| [-–—] expanded(?: edition)?)$/.test(
			getSearchTitleSuffix(normalized, original),
		)
	);
};

export const isEditionSuffix = (suffix: string): boolean => {
	const normalized = suffix.replace(/\s+/g, " ");
	const prefix = / *(?:[([] *|[-–—] )/y;
	const remaster = /(?:\d{4} )?remaster(?:ed)?(?: (?:version|\d{4}))?/y;
	const label =
		/deluxe(?: (?:edition|version))?|(?:special|world tour) edition/y;
	let position = 0;
	while (position < normalized.length) {
		prefix.lastIndex = position;
		if (!prefix.exec(normalized)) return false;
		position = prefix.lastIndex;
		remaster.lastIndex = position;
		label.lastIndex = position;
		if (remaster.exec(normalized)) position = remaster.lastIndex;
		else if (label.exec(normalized)) position = label.lastIndex;
		else return false;
		if (normalized[position] === ")" || normalized[position] === "]")
			position++;
	}
	return position > 0;
};

export const isEditionTitle = (candidate: string, title: string): boolean => {
	const normalized = normalizeSearchTitle(candidate);
	const original = normalizeSearchTitle(title);
	return (
		original.length > 0 &&
		normalized.startsWith(original) &&
		isEditionSuffix(getSearchTitleSuffix(normalized, original))
	);
};

const isSoundtrackSuffix = (suffix: string): boolean => {
	let label: string;
	if (suffix.startsWith(" (") && suffix.endsWith(")")) {
		label = suffix.slice(2, -1);
	} else if (/^ [-–—] /.test(suffix)) {
		label = suffix.slice(3);
	} else return false;
	const namedGameSoundtrack = label.endsWith(" original game soundtrack")
		? label.slice(0, -" original game soundtrack".length).trim()
		: "";
	return (
		[
			"soundtrack",
			"official soundtrack",
			"original soundtrack",
			"original motion picture soundtrack",
			"music from the original motion picture soundtrack",
			"original game soundtrack",
			"original video game soundtrack",
			"original score",
			"music from the animated series",
		].includes(label) ||
		(namedGameSoundtrack.length > 0 &&
			!/[()[\]]/.test(namedGameSoundtrack) &&
			!/\b(?:unofficial|remix(?:es)?)\b/.test(namedGameSoundtrack))
	);
};

export const isSoundtrackTitle = (
	candidate: string,
	title: string,
): boolean => {
	const normalized = normalizeSearchTitle(candidate);
	const original = normalizeSearchTitle(title);
	if (!original) return false;
	if (
		normalized.startsWith(original) &&
		isSoundtrackSuffix(getSearchTitleSuffix(normalized, original))
	)
		return true;
	const suffixStarts = [
		normalized.lastIndexOf(" ("),
		normalized.lastIndexOf(" - "),
		normalized.lastIndexOf(" – "),
		normalized.lastIndexOf(" — "),
	];
	const looseTitle = getLooseTitle(original);
	return suffixStarts.some(
		(start) =>
			start > 0 &&
			getLooseTitle(normalized.slice(0, start)) === looseTitle &&
			isSoundtrackSuffix(normalized.slice(start)),
	);
};
