const shortcutClass = "ebr-catalog-discography-shortcut";

export const addCatalogDiscographyShortcuts = (): void => {
	const catalog = document.getElementById("catalog_list");
	if (!catalog) return;

	const artists = new Map<string, string>();
	for (const artist of document.querySelectorAll<HTMLAnchorElement>(
		".album_info tr:first-child a.artist",
	)) {
		const name = artist.textContent.trim();
		if (!name) continue;
		// RYM collection search does not resolve single-digit artist tokens.
		// https://rateyourmusic.com/rymzilla/view?id=6255
		const token = /^\[Artist\d{2,}\]$/.test(artist.title)
			? artist.title
			: `"${name}"`;
		artists.set(token, name);
	}
	if (!artists.size) return;

	const update = () => {
		for (const header of catalog.querySelectorAll(".catalog_header")) {
			if (header.querySelector(`.${shortcutClass}`)) continue;
			const profile = header.querySelector<HTMLAnchorElement>(
				".catalog_user > a.user",
			);
			if (!profile) continue;
			const username = /^\/~([^/]+)\/?$/.exec(profile.pathname)?.[1];
			if (!username) continue;
			const user = profile.textContent.trim() || username;

			for (const [token, name] of artists) {
				const link = document.createElement("a");
				link.className = shortcutClass;
				link.href = `/collection/${username}/strm_a,ss.rd/${encodeURIComponent(token)}`;
				link.textContent = "[A]";
				link.title = `Find ${name} in ${user}'s collection`;
				link.setAttribute("aria-label", link.title);
				header.append(link);
			}
		}
	};
	update();

	// RYM replaces the catalog's children when changing ratings pages or filters.
	new MutationObserver(update).observe(catalog, { childList: true });
};
