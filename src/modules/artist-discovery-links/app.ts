import { getReferenceLinkSettings } from "~/shared/reference-links/settings";
import { waitForDocumentReady } from "~/shared/utils/dom";
import { getArtistControls } from "~/shared/visibility/artist-controls";

export const RYM_INFLUENCES_GUIDE_URL =
	"https://rateyourmusic.com/list/_snacks/influences-guide/";

export const getAppleMusicArtistUrl = (
	artistName: string,
	doc: Document = document,
): string => {
	for (const link of doc.querySelectorAll<HTMLAnchorElement>(
		'a[href*="music.apple.com/"]',
	)) {
		try {
			const url = new URL(link.href);
			if (
				url.hostname === "music.apple.com" &&
				/^\/[a-z]{2}\/artist\//i.test(url.pathname)
			) {
				return url.href;
			}
		} catch {
			// Ignore malformed third-party links and use Apple Music search.
		}
	}

	const search = new URL("https://music.apple.com/us/search");
	search.searchParams.set("term", artistName);
	return search.href;
};

const createLink = (
	doc: Document,
	label: string,
	href: string,
	color: string,
): HTMLAnchorElement => {
	const link = doc.createElement("a");
	link.className =
		"btn blue_btn btn_small ebr-reference-link ebr-artist-discovery-link";
	link.style.setProperty("--ebr-reference-button-color", color);
	link.href = href;
	link.target = "_blank";
	link.rel = "noopener noreferrer";
	link.textContent = label;
	link.setAttribute("aria-label", `${label} (opens in a new tab)`);
	return link;
};

export const renderArtistDiscoveryLinks = (
	doc: Document = document,
	buttonColor = "#60758a",
): boolean => {
	if (doc.querySelector(".ebr-artist-discovery-links")) return true;
	const artistName = doc
		.querySelector<HTMLElement>(".artist_page .artist_name_hdr")
		?.textContent?.trim();
	if (!artistName) return false;

	const controls = getArtistControls();
	if (!controls) return false;
	const container = doc.createElement("div");
	container.className = "ebr-artist-discovery-links";
	container.append(
		createLink(
			doc,
			"RYM Influences Guide",
			RYM_INFLUENCES_GUIDE_URL,
			buttonColor,
		),
		createLink(
			doc,
			"Explore on Apple Music",
			getAppleMusicArtistUrl(artistName, doc),
			buttonColor,
		),
	);
	controls.append(container);
	return true;
};

export const main = async (): Promise<void> => {
	await waitForDocumentReady();
	const settings = await getReferenceLinkSettings();
	renderArtistDiscoveryLinks(document, settings.buttonColor);
};
