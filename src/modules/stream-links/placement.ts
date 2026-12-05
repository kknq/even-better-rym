const attributionSelector = ".ebr-discogs-carousel-attribution-target";

const insertAfter = (
	cover: Element,
	app: HTMLElement,
	attribution: Element | null | undefined,
) => {
	if (
		attribution &&
		(cover.compareDocumentPosition(attribution) &
			Node.DOCUMENT_POSITION_FOLLOWING) !==
			0
	) {
		attribution.after(app);
	} else {
		cover.after(app);
	}
};

export const insertAfterCover = (cover: Element, app: HTMLElement) => {
	const attribution = cover.parentElement?.querySelector(
		`:scope > ${attributionSelector}`,
	);
	insertAfter(cover, app, attribution);
};

export const insertStreamLinks = (container: HTMLElement, app: HTMLElement) => {
	const previewLink = container.querySelector(".coverart_yt")?.closest("a");
	const discogsCover = container.querySelector(
		":scope > .ebr-discogs-cover-placeholder",
	);
	const attribution = container.querySelector(attributionSelector);
	const cover = previewLink ?? discogsCover;
	if (cover) insertAfter(cover, app, attribution);
	else if (attribution) attribution.after(app);
	else container.prepend(app);
};
