import { runModule } from "~/shared/page-settings";
import { getStreamLinkSettings } from "~/shared/stream-links/settings";

import { observeMediaLinkIcons } from "./app";

await runModule("streamLinkIcons", async () => {
	const settings = await getStreamLinkSettings();
	observeMediaLinkIcons(settings.useServiceColors ? settings.colors : {});
});
