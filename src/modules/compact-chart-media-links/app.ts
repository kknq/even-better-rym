const ENABLED_CLASS = "ebr-compact-chart-media-links";

export const mountCompactChartMediaLinks = (doc: Document = document): void => {
	doc.body.classList.add(ENABLED_CLASS);
};

export const main = (doc: Document = document): void => {
	if (doc.body) {
		mountCompactChartMediaLinks(doc);
		return;
	}

	doc.addEventListener(
		"DOMContentLoaded",
		() => mountCompactChartMediaLinks(doc),
		{ once: true },
	);
};
