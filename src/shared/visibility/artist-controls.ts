export function getArtistControls(): HTMLElement | null {
	const navigation = document.querySelector<HTMLElement>(
		".section_artist_page_section_nav:has(> .artist_page_section_nav)",
	);
	if (!navigation) return null;

	const existing = navigation.querySelector<HTMLElement>(
		":scope > .ebr-profile-rating-control",
	);
	if (existing) return existing;

	const control = document.createElement("div");
	control.className = "ebr-profile-rating-control";
	navigation.append(control);
	return control;
}
