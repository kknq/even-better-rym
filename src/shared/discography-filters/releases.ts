import type { Filter } from "./settings";

function releaseTags(release: Element): Set<string> {
	return new Set(
		[...release.querySelectorAll(".disco_mainline .subtext")].flatMap(
			(element) => {
				const text = (element.textContent ?? "").trim();
				if (!text.startsWith("[") || text.indexOf("]", 1) !== text.length - 1) {
					return [];
				}
				return text
					.slice(1, -1)
					.split(",")
					.map((tag) => tag.trim().toLowerCase());
			},
		),
	);
}

export function getReleaseFilters(release: Element): Set<Filter> {
	const tags = releaseTags(release);
	const matches = new Set<Filter>();
	if (
		[...tags].some((tag) => /\bsoundtrack\b/.test(tag) || tag === "film score")
	) {
		matches.add("soundtracks");
	}
	if (tags.has("remixes")) matches.add("remixes");
	if (tags.has("archival")) matches.add("archival");
	return matches;
}

export function readReleaseFilters(root: ParentNode): Map<string, Set<Filter>> {
	const result = new Map<string, Set<Filter>>();
	for (const release of root.querySelectorAll(".disco_release")) {
		const id = /^release_(\d+)$/.exec(release.id)?.[1];
		if (id) result.set(`release_${id}`, getReleaseFilters(release));
	}
	return result;
}

export function isExcludedRelease(
	filters: ReadonlySet<Filter>,
	enabledFilters: Readonly<Record<Filter, boolean>>,
): boolean {
	return (
		filters.size > 0 && [...filters].some((filter) => enabledFilters[filter])
	);
}
