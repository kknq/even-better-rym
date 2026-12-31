import { formatDuration, stringToDate } from "~/shared/utils/datetime";
import { fetch } from "~/shared/utils/fetch";
import { getReleaseType } from "~/shared/utils/music";

import { parseDescriptionCredits } from "../credit-text";
import type { ResolveFunction, Track } from "../types";

const getText = (element: Element | null) => {
	const text = element?.textContent?.trim();
	return text === "" ? undefined : text;
};

const getArtists = (element: ParentNode, selector: string) =>
	[...element.querySelectorAll(selector)].flatMap((artist) => {
		const name = getText(artist);
		return name ? [name] : [];
	});

// Whether the text mentions the artist as a whole name.
const namesArtist = (text: string, artist: string) =>
	new RegExp(
		String.raw`(?:^|[^\p{L}\p{N}])${artist.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:$|[^\p{L}\p{N}])`,
		"iu",
	).test(text);

// Traxsource's release artists can combine every track artist and remixer,
// so prefer the artists credited on every track.
const getReleaseArtists = (listed: string[], tracks: Track[]): string[] => {
	const trackArtists = tracks.map((track) => track.artists ?? []);
	if (trackArtists.length === 0 || trackArtists.some((names) => !names.length))
		return listed;
	const shared = (trackArtists[0] ?? []).filter((name) =>
		trackArtists.every((names) => names.includes(name)),
	);
	if (shared.length) return shared;
	const performers = new Set(trackArtists.flat());
	const remixers = new Set(
		tracks.flatMap((track) => track.credits?.map(({ name }) => name) ?? []),
	);
	return listed.filter((name) => performers.has(name) || !remixers.has(name));
};

export const resolve: ResolveFunction = async (url) => {
	const response = await fetch({ url });
	const document_ = new DOMParser().parseFromString(response, "text/html");
	if (
		/^Just a moment\.{3}$/i.test(document_.title.trim()) ||
		document_.querySelector("#challenge-form, #challenge-running")
	) {
		throw new Error(
			"Traxsource returned a Cloudflare verification page instead of release details. Open the release in your browser and complete verification before retrying. Background imports may still be blocked.",
		);
	}

	const pageHead = document_.querySelector(".page-head");
	const title = getText(pageHead?.querySelector(".title") ?? null);
	if (!title) {
		throw new Error("Could not find Traxsource release details");
	}

	const releaseInfo = pageHead?.closest(".t-info") ?? pageHead;
	const artistElement = pageHead?.querySelector(".artists");
	const linkedArtists = artistElement
		? getArtists(artistElement, ".com-artists")
		: [];
	const artistText = getText(artistElement ?? null);
	const listedArtists =
		linkedArtists.length > 0 ? linkedArtists : artistText ? [artistText] : [];
	const trackList = document_.querySelector("#trkListCont") ?? document_;
	const tracks: Track[] = [...trackList.querySelectorAll(".trk-row")].flatMap(
		(row): Track[] => {
			let title = getText(row.querySelector(".trk-cell.title a"));
			if (!title) return [];

			const versionText = getText(
				row.querySelector(".trk-cell.title .version"),
			);
			const version = versionText
				?.replace(/\s*\(\d+(?::\d+){1,2}\)\s*$/, "")
				.trim();
			if (
				version &&
				version.toLowerCase() !== "original mix" &&
				!title.includes(version)
			) {
				title += ` (${version})`;
			}

			const rowArtists = getArtists(row, ".trk-cell.artists .com-artists");
			// Remixers are listed as track artists and named in the version.
			const remixers =
				version && version.toLowerCase() !== "original mix"
					? rowArtists.filter((artist) => namesArtist(version, artist))
					: [];
			const performers = rowArtists.filter(
				(artist) => !remixers.includes(artist),
			);
			// A self-remix leaves the remixer as the track's only artist.
			const trackArtists = performers.length ? performers : rowArtists;

			const duration = (
				getText(row.querySelector(".duration")) ??
				versionText?.match(/\((\d+(?::\d+){1,2})\)\s*$/)?.[1]
			)
				?.replace(/[()]/g, "")
				.trim();

			return [
				{
					position: getText(row.querySelector(".tnum")),
					title,
					duration: duration ? formatDuration(duration) : undefined,
					...(trackArtists.length ? { artists: trackArtists } : {}),
					...(remixers.length
						? {
								credits: remixers.map((name) => ({ name, role: "remixer" })),
							}
						: {}),
				},
			];
		},
	);

	const artists = getReleaseArtists(listedArtists, tracks);
	const catalogDate = getText(releaseInfo?.querySelector(".cat-rdate") ?? null)
		?.split("|")
		.map((part) => part.trim());
	const dateText =
		catalogDate?.find((part) => /^\d{4}-\d{2}-\d{2}$/.test(part)) ??
		getText(document_.querySelector(".bsd-detail-release-date, .release-date"));
	if (dateText && Number.isNaN(Date.parse(dateText))) {
		throw new Error("Could not parse Traxsource release date");
	}
	const image = document_
		.querySelector('meta[property="og:image"]')
		?.getAttribute("content");
	const releaseCredits = parseDescriptionCredits(
		document_.querySelector(".desc")?.innerHTML ?? "",
		{ html: true },
	);

	return {
		url,
		title,
		artists,
		date: dateText ? stringToDate(dateText) : undefined,
		tracks,
		type: getReleaseType(title, tracks.length),
		format: "lossless digital",
		attributes: ["downloadable"],
		label: {
			name: getText(pageHead?.querySelector(".com-label") ?? null),
			catno: catalogDate && catalogDate.length > 1 ? catalogDate[0] : undefined,
		},
		coverArt: image ? [new URL(image, url).href] : [],
		...(releaseCredits.length ? { releaseCredits } : {}),
	};
};
