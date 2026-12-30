import { runModule } from "~/shared/page-settings";
import {
	getAppLinkServices,
	getAppLinkSettings,
} from "~/shared/stream-links/app-link-settings";

import { observeMediaLinks } from "./app";

await runModule("streamAppLinks", async () => {
	observeMediaLinks(getAppLinkServices(await getAppLinkSettings()));
});
