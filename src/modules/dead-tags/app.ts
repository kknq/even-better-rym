import { waitForDocumentReady } from "~/shared/utils/dom";
import { isOwnUserPage } from "~/shared/utils/user";

export function addDeadTagsLink(): void {
	if (!isOwnUserPage()) return;

	const tags = document.querySelector("#musictag");
	if (!tags || tags.querySelector(".ebr-dead-tags")) return;

	const container = document.createElement("div");
	container.className = "ebr-dead-tags";
	const link = document.createElement("a");
	link.className = "btn btn_small blue_btn";
	link.href = "/misc/deadtags";
	link.textContent = "Fix Dead Tags";
	container.append(link);
	tags.append(container);
}

export async function main(): Promise<void> {
	await waitForDocumentReady();
	addDeadTagsLink();
}
