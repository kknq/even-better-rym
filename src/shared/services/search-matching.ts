import { getCanonicalSearchArtist } from "../search-artist";
import type { ReleaseType, SearchFunction } from "./types";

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

const getTitleScript = (title: string): "latin" | "non-latin" | undefined => {
	let script: "latin" | "non-latin" | undefined;
	for (const character of title) {
		if (!/\p{L}/u.test(character)) continue;
		const next = /\p{Script=Latin}/u.test(character) ? "latin" : "non-latin";
		if (script && script !== next) return undefined;
		script = next;
	}
	return script;
};

export const isAlternateSearchTitle = (
	candidate: string,
	title: string,
): boolean => {
	const actual = normalizeSearchTitle(candidate);
	const original = normalizeSearchTitle(title);
	if (!actual || !original || actual === original) return false;

	const opening = original.lastIndexOf(" (");
	if (opening < 1 || !original.endsWith(")")) return false;
	const main = original.slice(0, opening);
	const subtitle = original.slice(opening + 2, -1);
	if (!subtitle || /[()]/.test(subtitle)) return false;
	if (actual === `${main} - ${subtitle}`) return true;

	const mainScript = getTitleScript(main);
	const subtitleScript = getTitleScript(subtitle);
	return (
		mainScript !== undefined &&
		subtitleScript !== undefined &&
		mainScript !== subtitleScript &&
		(actual === main || actual === subtitle)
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

export const getAlbumSearchQuery = (artist: string, title: string): string =>
	normalizeSearchText(artist) === "various artists"
		? title
		: `${artist} ${title}`;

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
		normalizeSearchText(name).split(" & ").map(normalizeSearchArtist);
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
		if (metadata.artistUrls?.length) {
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

export const isSoundtrackTitle = (
	candidate: string,
	title: string,
): boolean => {
	const normalized = normalizeSearchTitle(candidate);
	const original = normalizeSearchTitle(title);
	const suffix = getSearchTitleSuffix(normalized, original);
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
		original.length > 0 &&
		normalized.startsWith(original) &&
		([
			"soundtrack",
			"official soundtrack",
			"original soundtrack",
			"original motion picture soundtrack",
			"original video game soundtrack",
			"original score",
			"music from the animated series",
		].includes(label) ||
			(namedGameSoundtrack.length > 0 &&
				!/[()[\]]/.test(namedGameSoundtrack) &&
				!/\b(?:unofficial|remix(?:es)?)\b/.test(namedGameSoundtrack)))
	);
};
