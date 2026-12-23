import { waitForDocumentReady } from "~/shared/utils/dom";
import { getArtistControls } from "~/shared/visibility/artist-controls";

const relationshipLabels = new Set([
	"also known as",
	"member of",
	"related artists",
	"associated acts",
	"associated bands",
]);

const getChartArtist = (pathname: string): string | undefined =>
	/^\/artist\/([^/]+)\/?$/
		.exec(pathname)?.[1]
		.replaceAll("-", "%2D")
		.replaceAll(",", "%2C");

const getRelatedArtists = (): string[] => {
	const artists = new Set<string>();
	for (const heading of document.querySelectorAll(
		".artist_info_main > .info_hdr",
	)) {
		if (!relationshipLabels.has(heading.textContent.trim().toLowerCase()))
			continue;
		const content = heading.nextElementSibling;
		if (!content?.matches(".info_content")) continue;

		for (const link of content.querySelectorAll<HTMLAnchorElement>(
			"a.artist[href]",
		)) {
			if (link.origin !== location.origin) continue;
			const artist = getChartArtist(link.pathname);
			if (artist) artists.add(artist);
		}
	}
	return [...artists];
};

export async function main(): Promise<void> {
	await waitForDocumentReady();
	const artist = getChartArtist(location.pathname);
	const header = document.querySelector(".artist_page .section_artist_name");
	if (
		!artist ||
		!header?.querySelector(".artist_name_hdr") ||
		document.querySelector(".ebr-artist-top-releases")
	) {
		return;
	}

	const control = getArtistControls();
	if (!control) return;

	const link = document.createElement("a");
	link.className = "btn blue_btn ebr-artist-top-releases";
	const setChartArtists = (artists: string[]) => {
		link.href = `/charts/top/album,ep,mixtape,djmix/all-time/a:${artists.join(",")}/`;
	};
	setChartArtists([artist]);
	link.target = "_blank";
	link.rel = "noopener";
	link.setAttribute(
		"aria-label",
		"Open the Top Main Releases Chart (opens in a new tab)",
	);
	link.textContent = "Open the Top Main Releases Chart";
	link.title = link.textContent;
	const icon = document.createElement("span");
	icon.className = "ebr-artist-top-releases-icon";
	icon.setAttribute("aria-hidden", "true");
	link.append(icon);

	const chartControl = document.createElement("div");
	chartControl.className = "ebr-artist-chart-control";
	chartControl.append(link);
	control.append(chartControl);

	const relatedArtists = getRelatedArtists().filter(
		(related) => related !== artist,
	);
	if (relatedArtists.length === 0) return;

	const label = document.createElement("label");
	const checkbox = document.createElement("input");
	checkbox.type = "checkbox";
	checkbox.addEventListener("change", () => {
		setChartArtists(checkbox.checked ? [artist, ...relatedArtists] : [artist]);
	});
	label.title = "Also include AKAs, bands and related artists";
	label.append(checkbox, label.title);
	chartControl.append(label);
}
