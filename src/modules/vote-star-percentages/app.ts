import { getVoteVisibilitySettings } from "~/shared/hide-votes/settings";
import { getModuleEnabled } from "~/shared/page-settings";
import { waitForDocumentReady } from "~/shared/utils/dom";

const groups = ["★★★", "★★", "★", "Unrated"] as const;
type Counts = Record<(typeof groups)[number], number>;

export function parseVoteGroups(span: Element): Counts | undefined {
	const header = span.querySelector("b")?.textContent ?? "";
	if (!/^voted (for|against):$/i.test(header.trim())) return undefined;
	const text = span.textContent ?? "";
	const total = /voted (?:for|against):\s*\(([\d,]+)/i.exec(text)?.[1];
	if (!total) return undefined;
	const counts: Counts = { "★★★": 0, "★★": 0, "★": 0, Unrated: 0 };
	const list = span.querySelector(".ebr-user-list") ?? span;
	let current: keyof Counts | undefined;
	for (const node of list.childNodes) {
		if (node.nodeType === Node.TEXT_NODE) {
			const match = /(?:^|\s)(★{1,3})?\s*:\s*$/.exec(node.textContent ?? "");
			if (match) current = (match[1] || "Unrated") as keyof Counts;
		} else if (
			node instanceof Element &&
			node.matches("b") &&
			/^\[not rated\]$/i.test(node.textContent?.trim() ?? "")
		) {
			current = "Unrated";
		} else if (node instanceof Element && node.matches("a.user")) {
			if (!current) return undefined;
			counts[current]++;
		}
	}
	return Object.values(counts).reduce((sum, count) => sum + count, 0) ===
		Number(total.replaceAll(",", ""))
		? counts
		: undefined;
}

export function renderVotePercentages(doc: Document = document): void {
	for (const span of doc.querySelectorAll<HTMLElement>(
		".genrea span.small, .genred span.small, .descriptora span.small, .descriptord span.small",
	)) {
		const existing = span.querySelector<HTMLElement>(
			":scope > .ebr-vote-star-percentages",
		);
		const counts = parseVoteGroups(span);
		if (!counts) {
			existing?.remove();
			continue;
		}
		const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
		const entries = groups.flatMap((group) => {
			const count = counts[group];
			return count && total
				? [`${group}: ${count} (${((count / total) * 100).toFixed(1)}%)`]
				: [];
		});
		if (!entries.length) {
			existing?.remove();
			continue;
		}
		const summary = existing ?? doc.createElement("span");
		summary.className = "ebr-vote-star-percentages";
		summary.style.display = "block";
		const text = entries.join(" · ");
		if (summary.textContent !== text) summary.textContent = text;
		if (!existing) span.append(summary);
	}
}

export async function main(): Promise<void> {
	await waitForDocumentReady();
	if (
		(await getModuleEnabled("hideVotes")) &&
		(await getVoteVisibilitySettings()).hideStats
	)
		return;
	let pending = false;
	const refresh = () => {
		if (pending) return;
		pending = true;
		queueMicrotask(() => {
			pending = false;
			renderVotePercentages();
		});
	};
	new MutationObserver(refresh).observe(document.body, {
		childList: true,
		subtree: true,
	});
	refresh();
}
