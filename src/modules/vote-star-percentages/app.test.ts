// @vitest-environment jsdom
import { beforeEach, describe, expect, test, vi } from "vitest";
import { parseVoteGroups, renderVotePercentages } from "./app";

vi.mock("~/shared/page-settings", () => ({ getModuleEnabled: vi.fn() }));
vi.mock("~/shared/utils/dom", () => ({ waitForDocumentReady: vi.fn() }));

beforeEach(() => {
	document.body.innerHTML = "";
});

describe("rating group percentages", () => {
	test("shows each vote list's rating breakdown even with the voter list hidden", () => {
		document.body.innerHTML = `<div class="genrea">
		<span class="small ebr-votes-hidden"><b>voted for:</b> (3/5, 60%) :<span class="ebr-user-list"><br>★★★: <a class="user">A</a>, <a class="user">B</a><br><b>[not rated]</b>: <a class="user">C</a></span></span>
		<span class="small"><b>voted against:</b> (2/5, 40%) :<span class="ebr-user-list"><br>★★★: <a class="user">D</a><br>★: <a class="user">E</a></span></span></div>`;
		renderVotePercentages();
		renderVotePercentages();
		const summaries = document.querySelectorAll(".ebr-vote-star-percentages");
		expect(summaries).toHaveLength(2);
		expect(summaries[0].textContent).toContain("★★★: 2 (66.7%)");
		expect(summaries[0].textContent).toContain("Unrated: 1 (33.3%)");
		expect(summaries[0].textContent).not.toContain("Breakdown");
		expect(summaries[0].closest(".ebr-user-list")).toBeNull();
		containerForTest().querySelectorAll("a.user")[0].remove();
		renderVotePercentages();
		expect(
			document.querySelectorAll(".ebr-vote-star-percentages"),
		).toHaveLength(1);
	});

	test("refuses truncated lists and recognizes unrated voters", () => {
		document.body.innerHTML = `<span class="small"><b>voted for:</b> (2) :<span class="ebr-user-list"><br>: <a class="user">A</a></span></span>`;
		const span = document.querySelector("span.small")!;
		expect(parseVoteGroups(span)).toBeUndefined();
		span
			.querySelector(".ebr-user-list")!
			.insertAdjacentHTML("beforeend", ', <a class="user">B</a>');
		expect(parseVoteGroups(span)?.Unrated).toBe(2);
	});
});

function containerForTest(): Element {
	const container = document.querySelector(".genrea");
	if (!container) throw new Error("Missing vote container");
	return container;
}
