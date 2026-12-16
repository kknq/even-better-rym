import { getReferenceLinkSettings } from "~/shared/reference-links/settings";
import { waitForDocumentReady } from "~/shared/utils/dom";
import wikipediaLogo from "../reference-links/assets/wikipedia.svg";

type PageContext = {
	pattern: RegExp;
	titleSelectors: readonly string[];
	qualifier: string;
};

const contexts: readonly PageContext[] = [
	{
		pattern: /^\/artist\/[^/]+\/?$/,
		titleSelectors: [".artist_page .artist_name_hdr", ".artist_name_hdr", "h1"],
		qualifier: "musician",
	},
	{
		pattern: /^\/label\/[^/]+\/?$/,
		titleSelectors: [".label_name_hdr", ".label_name", "main h1", "h1"],
		qualifier: "record label",
	},
	{
		pattern: /^\/film\/[^/]+\/?$/,
		titleSelectors: ["#page_film .film_title", ".film_title", "main h1", "h1"],
		qualifier: "film",
	},
	{
		pattern: /^\/films\//,
		titleSelectors: [".artist_name_hdr", ".film_person_name", "main h1", "h1"],
		qualifier: "film director",
	},
];

export const getWikipediaSearchUrl = (
	title: string,
	qualifier: string,
): string => {
	const query = `"${title.trim()}" ${qualifier}`;
	return `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(query)}`;
};

const findTitle = (
	doc: Document,
	selectors: readonly string[],
): HTMLElement | undefined => {
	for (const selector of selectors) {
		const title = doc.querySelector<HTMLElement>(selector);
		if (title?.textContent?.trim()) return title;
	}
	return undefined;
};

export const renderWikipediaPageLink = (
	doc: Document = document,
	pathname: string = location.pathname,
	buttonColor?: string,
): boolean => {
	if (doc.querySelector(".ebr-page-wikipedia-link")) return true;
	const context = contexts.find(({ pattern }) => pattern.test(pathname));
	if (!context) return false;

	const title = findTitle(doc, context.titleSelectors);
	const titleText = title?.textContent?.trim();
	if (!title || !titleText) return false;

	const link = doc.createElement("a");
	link.className =
		"btn blue_btn btn_small ebr-page-wikipedia-link ebr-reference-link";
	if (buttonColor)
		link.style.setProperty("--ebr-reference-button-color", buttonColor);
	link.href = getWikipediaSearchUrl(titleText, context.qualifier);
	link.target = "_blank";
	link.rel = "noopener noreferrer";
	link.setAttribute(
		"aria-label",
		`Search Wikipedia for ${titleText} (opens in a new tab)`,
	);

	const logo = doc.createElement("img");
	logo.className = "ebr-page-wikipedia-logo";
	logo.src = wikipediaLogo;
	logo.alt = "";
	const label = doc.createElement("span");
	label.textContent = "Search Wikipedia";
	link.append(logo, label);
	title.after(link);
	return true;
};

export const main = async (): Promise<void> => {
	await waitForDocumentReady();
	const settings = await getReferenceLinkSettings();
	renderWikipediaPageLink(document, location.pathname, settings.buttonColor);
};
