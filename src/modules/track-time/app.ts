import { waitForElement } from "~/shared/utils/dom";

import { convertDuration, convertTotalTime } from "./convert";

const durationSelector = ".tracklist_total, .tracklist_duration";

export async function main() {
	await waitForElement(".tracklist_total");

	for (const duration of document.querySelectorAll(durationSelector)) {
		convertElement(duration);
	}

	new MutationObserver((records) => {
		const changed = new Set<Element>();
		for (const { target, addedNodes } of records) {
			for (
				let duration =
					target instanceof Element ? target.closest(durationSelector) : null;
				duration;
				duration = duration.parentElement?.closest(durationSelector) ?? null
			) {
				changed.add(duration);
			}
			for (const node of addedNodes) {
				if (!(node instanceof Element) || !node.isConnected) continue;
				if (node.matches(durationSelector)) changed.add(node);
				for (const duration of node.querySelectorAll(durationSelector)) {
					changed.add(duration);
				}
			}
		}
		for (const duration of changed) {
			if (duration.isConnected) convertElement(duration);
		}
	}).observe(document.body, {
		childList: true,
		subtree: true,
	});
}

function convertElement(el: Element) {
	const text = el.textContent;
	if (!text || text.split(":").length === 4) return;
	const converted = el.classList.contains("tracklist_total")
		? convertTotalTime(text)
		: convertDuration(text);
	if (converted) el.textContent = converted;
}
