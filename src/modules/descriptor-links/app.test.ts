// @vitest-environment jsdom
import { expect, test, vi } from "vitest";
import { main } from "./app";

vi.mock("~/shared/utils/dom", () => ({
	waitForElement: (selector: string) => {
		const element = document.querySelector(selector);
		if (!element) return Promise.reject(new Error("Missing element"));
		return Promise.resolve(element);
	},
}));

test("replaces release descriptors with chart links", async () => {
	document.body.innerHTML = `<table><tbody><tr class="release_descriptors"><td>
		<span class="release_pri_descriptors">female vocalist</span>
		<meta content="female vocalist"><meta content="energetic">
	</td></tr></tbody></table>`;
	await main();
	const links = [
		...document.querySelectorAll<HTMLAnchorElement>(".ebr-descriptor-link"),
	];
	expect(links.map((link) => [link.textContent, link.href])).toEqual([
		[
			"female vocalist",
			"https://rateyourmusic.com/charts/top/album/all-time/d:female-vocalist",
		],
		[
			"energetic",
			"https://rateyourmusic.com/charts/top/album/all-time/d:energetic",
		],
	]);
	expect(
		document.querySelector<HTMLSpanElement>(".release_pri_descriptors")?.style
			.display,
	).toBe("none");
});
