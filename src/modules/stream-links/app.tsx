import { render } from "preact";

import { getEnabledAppLinkServices } from "~/shared/stream-links/app-link-settings";
import { getStreamLinkSettings } from "~/shared/stream-links/settings";
import { waitForElement } from "~/shared/utils/dom";

import { insertAfterCover, insertStreamLinks } from "./placement";
import { StreamLinks } from "./stream-links";

export const main = async () => {
	const app = document.createElement("div");
	app.id = "even-better-rym";
	app.className = "ebr-stream-links";

	try {
		const siblingElement = await waitForElement(
			'.hide-for-small a[href^="buy"]',
		);
		insertAfterCover(siblingElement, app);
	} catch {
		const siblingElement = await waitForElement<HTMLElement>(
			".page_release_art_frame .hide-for-small",
		);
		insertStreamLinks(siblingElement, app);
	}

	const [settings, appLinkServices] = await Promise.all([
		getStreamLinkSettings(),
		getEnabledAppLinkServices(),
	]);
	render(
		<StreamLinks settings={settings} appLinkServices={appLinkServices} />,
		app,
	);
};
