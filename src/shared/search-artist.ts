export const getSearchArtistName = (
	artist: string,
	subtext: string | null = null,
): string => {
	const name = artist.trim();
	const annotation = subtext?.trim();
	return annotation && name.endsWith(annotation)
		? name.slice(0, -annotation.length).trim()
		: name;
};

export const getSearchArtistMetadata = (
	artist: string,
	subtext: string | null = null,
): { artist: string; artistAlias?: string } => {
	const name = getSearchArtistName(artist, subtext);
	const alias = /^\[([^[\]]+)\]$/.exec(subtext?.trim() ?? "")?.[1].trim();
	return {
		artist: name,
		...(alias && alias !== name ? { artistAlias: alias } : {}),
	};
};

const canonicalNames = new Map<string, Promise<string>>();

export const getCanonicalSearchArtist = async (
	urls: string[],
): Promise<string> =>
	(
		await Promise.all(
			urls.map((url) => {
				const parsed = new URL(url);
				if (
					parsed.origin !== "https://rateyourmusic.com" ||
					!/^\/artist\/[^/]+\/?$/.test(parsed.pathname)
				) {
					throw new Error("Invalid RYM artist URL");
				}
				parsed.search = "";
				parsed.hash = "";
				const key = parsed.href;
				let name = canonicalNames.get(key);
				if (!name) {
					name = import("./utils/fetch")
						.then(({ fetchInPage }) =>
							fetchInPage({
								url: key,
								method: "GET",
								credentials: "include",
							}),
						)
						.then((html) => {
							const document = new DOMParser().parseFromString(
								html,
								"text/html",
							);
							const name = document
								.querySelector<HTMLMetaElement>('meta[itemprop="name"]')
								?.content.trim();
							if (!name || !document.querySelector("h1.artist_name_hdr")) {
								throw new Error(
									`RYM artist page did not contain an artist name: ${key}`,
								);
							}
							return name;
						})
						.catch((error: unknown) => {
							canonicalNames.delete(key);
							throw error;
						});
					canonicalNames.set(key, name);
				}
				return name;
			}),
		)
	).join(" & ");
