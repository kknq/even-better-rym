import { runModule } from "~/shared/page-settings";

import { addReleaseListLoader, showReleaseListPreview } from "./app";
import { defaultInitialListCount, getInitialListCount } from "./settings";

await runModule("releaseLists", async () => {
	addReleaseListLoader();
	const count = await getInitialListCount().catch((error: unknown) => {
		console.warn("EvenBetterRYM: could not read release list settings", error);
		return defaultInitialListCount;
	});
	await showReleaseListPreview(count);
});
