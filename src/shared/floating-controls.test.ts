// @vitest-environment jsdom

import { beforeEach, expect, test } from "vitest";

import {
	appendFloatingControl,
	floatingControlOrder,
} from "./floating-controls";

const button = (id: string): HTMLButtonElement => {
	const element = document.createElement("button");
	element.id = id;
	return element;
};

beforeEach(() => {
	document.documentElement.innerHTML = "<head></head><body></body>";
});

test("stacks page controls in a shared order beside module toggles", () => {
	appendFloatingControl(
		button("reviews"),
		"page",
		floatingControlOrder.reviews,
	);
	appendFloatingControl(
		button("module"),
		"module",
		floatingControlOrder.ratings,
	);
	appendFloatingControl(
		button("expand"),
		"page",
		floatingControlOrder.expansion,
	);
	appendFloatingControl(
		button("ratings"),
		"page",
		floatingControlOrder.ratings,
	);

	const stacks = document.querySelectorAll("#ebr-floating-controls");
	expect(stacks).toHaveLength(1);
	const columns = [...(stacks[0]?.children ?? [])] as HTMLElement[];
	expect(columns.map((column) => column.dataset.column)).toEqual([
		"module",
		"page",
	]);
	const page = [...(columns[1]?.children ?? [])] as HTMLElement[];
	expect(
		page
			.sort((a, b) => Number(a.style.order) - Number(b.style.order))
			.map(({ id }) => id),
	).toEqual(["expand", "ratings", "reviews"]);
	for (const control of document.querySelectorAll(
		"#ebr-floating-controls button",
	)) {
		expect(control.classList).toContain("ebr-floating-control");
	}
	expect(
		document.querySelectorAll("#ebr-floating-control-styles"),
	).toHaveLength(1);
	expect(
		document.getElementById("ebr-floating-control-styles")?.textContent,
	).toContain("var(--ebr-theme-button)");
});
