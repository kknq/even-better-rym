import { runModule } from "~/shared/page-settings";
import { waitForDocumentReady } from "~/shared/utils/dom";
import { addReleaseExpansion } from "./app";
import { getStartExpanded } from "./settings";

await runModule("releaseExpansion", () => {
	void Promise.all([waitForDocumentReady(), getStartExpanded()])
		.then(([, startExpanded]) => {
			const release = document.querySelector(".release_page");
			if (release) addReleaseExpansion(release, startExpanded);
		})
		.catch((error: unknown) => {
			console.error("EvenBetterRYM: could not set up release expansion", error);
		});
});
