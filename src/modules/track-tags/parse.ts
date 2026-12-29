export type Genre = { name: string; path: string; isScene: boolean };
export type TrackTags = {
	primary: Genre[];
	secondary: Genre[];
	descriptors: string[];
};
export type VotingTrack = { id: string; title: string; workNumber?: string };
export type DisplayedTrack = { title: string; workNumber?: string };

export function parseVotingPage(html: string): {
	token: string;
	tracks: VotingTrack[];
} {
	const token = /\bvar\s+login_token\s*=\s*'([^'\\]*)'\s*;/.exec(html)?.[1];
	const selector =
		/<ul\s+class=["']trackselector["'][^>]*>[\s\S]*?<\/ul>/i.exec(html)?.[0];
	if (token === undefined || !selector) {
		throw new Error(
			"Could not read the RYM voting page. Sign in and try again.",
		);
	}
	const doc = new DOMParser().parseFromString(selector, "text/html");
	const tracks: VotingTrack[] = [];
	for (const item of doc.querySelectorAll<HTMLElement>(".trackselect_btn")) {
		const id = /^trackselect_btn_([a-zA-Z0-9._-]+)$/.exec(item.id)?.[1];
		if (!id) continue;
		const number = item.querySelector(".tracknum")?.textContent?.trim();
		item.querySelector(".tracknum")?.remove();
		item.querySelector(".duration")?.remove();
		const title = item.textContent?.trim();
		if (!title) throw new Error("Could not read a voting track title.");
		tracks.push({
			id,
			title,
			...(/^\[Work\d+]$/.test(title) && number ? { workNumber: number } : {}),
		});
	}
	if (!tracks.length) throw new Error("The voting page has no tracks.");
	return { token, tracks };
}

function decodeLiteral(value: string): string {
	return value.replace(
		/\\(?:u[\da-fA-F]{4}|x[\da-fA-F]{2}|[\s\S])/g,
		(escaped) => {
			const character = escaped.slice(1);
			if (
				/^u[\da-fA-F]{4}$/.test(character) ||
				/^x[\da-fA-F]{2}$/.test(character)
			) {
				return String.fromCodePoint(Number.parseInt(character.slice(1), 16));
			}
			switch (character) {
				case "n":
					return "\n";
				case "r":
					return "\r";
				case "t":
					return "\t";
				case "b":
					return "\b";
				case "f":
					return "\f";
				case "v":
					return "\v";
				case "'":
				case '"':
				case "\\":
				case "/":
					return character;
				default:
					throw new Error("Unrecognized escape in RYM's voting response.");
			}
		},
	);
}

export function parseVotingResponse(
	response: string,
	albumId: string,
	kind: "genre" | "descriptor",
): Pick<TrackTags, "primary" | "secondary"> | Pick<TrackTags, "descriptors"> {
	const expected =
		kind === "genre"
			? [`genreListlg${albumId}`, `genreListls${albumId}`]
			: [`descriptorListl${albumId}`];
	const assignment =
		/document\.getElementById\('([^']+)'\)\.innerHTML\s*=\s*'((?:\\[\s\S]|[^'\\])*)'\s*;/y;
	const fragments = new Map<string, Document>();
	let offset = 0;
	while (offset < response.length) {
		while (/\s/.test(response[offset] ?? "") && offset < response.length)
			offset++;
		if (offset === response.length) break;
		assignment.lastIndex = offset;
		const match = assignment.exec(response);
		if (!match || !expected.includes(match[1]) || fragments.has(match[1])) {
			throw new Error("Unrecognized RYM voting response.");
		}
		const html = decodeLiteral(match[2]);
		if (
			/<(?:img|iframe|script|link|style|video|audio|source|object|embed)\b/i.test(
				html,
			)
		) {
			throw new Error("Unexpected embedded content in RYM's voting response.");
		}
		fragments.set(match[1], new DOMParser().parseFromString(html, "text/html"));
		offset = assignment.lastIndex;
	}
	if (expected.some((id) => !fragments.has(id))) {
		throw new Error("Incomplete RYM voting response.");
	}
	if (kind === "descriptor") {
		const descriptors = Array.from(
			fragments.get(expected[0])?.querySelectorAll(".descriptora") ?? [],
			(card) => card.querySelector("td > div")?.textContent?.trim(),
		);
		if (descriptors.some((name) => !name)) {
			throw new Error("Could not read a descriptor in RYM's response.");
		}
		return {
			descriptors: descriptors.filter((name): name is string => !!name),
		};
	}
	const genres = (id: string): Genre[] =>
		Array.from(fragments.get(id)?.querySelectorAll(".genrea") ?? [], (card) => {
			const link = card.querySelector<HTMLAnchorElement>("a.genre, a.gray");
			const name = link?.textContent?.trim();
			const href = link?.getAttribute("href");
			const url = href ? new URL(href, "https://rateyourmusic.com") : undefined;
			if (
				!link ||
				!name ||
				url?.origin !== "https://rateyourmusic.com" ||
				!url.pathname.startsWith("/genre/")
			) {
				throw new Error("Could not read a genre in RYM's response.");
			}
			const category = link.closest("div")?.nextElementSibling;
			const categories =
				category?.tagName === "P"
					? (category.textContent ?? "").replace(/^\s*⤷\s*/, "").split(",")
					: [];
			const isScene =
				categories.length > 0 &&
				categories.every((item) => item.trim() === "Scenes & Movements");
			return {
				name,
				path: url.pathname,
				isScene,
			};
		});
	return { primary: genres(expected[0]), secondary: genres(expected[1]) };
}

export function getReleaseScenePaths(doc: Document): string[] {
	const genres = new Set<string>();
	const scenes = new Set<string>();
	for (const row of doc.querySelectorAll("tr.release_genres")) {
		const label = row.querySelector("th")?.textContent?.trim();
		let target: Set<string>;
		if (label === "Genres") {
			target = genres;
		} else if (
			label === "Scenes" ||
			label === "Movements" ||
			label === "Scenes & Movements"
		) {
			target = scenes;
		} else {
			continue;
		}
		for (const link of row.querySelectorAll<HTMLAnchorElement>(
			"a.genre[href]",
		)) {
			const url = new URL(
				link.getAttribute("href") ?? "",
				"https://rateyourmusic.com",
			);
			if (
				url.origin === "https://rateyourmusic.com" &&
				url.pathname.startsWith("/genre/")
			) {
				target.add(url.pathname);
			}
		}
	}
	return [...scenes].filter((path) => !genres.has(path));
}

export function matchesTracklist(
	displayed: DisplayedTrack[],
	voting: VotingTrack[],
	allowTrailingTracks: boolean,
): boolean {
	const normalize = (text: string) =>
		text
			.replace(/^\[Artist\d+]\s*-\s*/, "")
			.normalize("NFKC")
			.replace(/\s+/g, " ")
			.trim()
			.toLocaleLowerCase();
	// Bonus material may follow the complete voting tracklist, but must not shift it.
	return (
		displayed.length >= voting.length &&
		(allowTrailingTracks || displayed.length === voting.length) &&
		voting.every(
			(track, index) =>
				normalize(displayed[index].title) === normalize(track.title) ||
				(!!track.workNumber &&
					track.workNumber === displayed[index].workNumber &&
					/^\[Work\d+]$/.test(track.title)),
		)
	);
}
