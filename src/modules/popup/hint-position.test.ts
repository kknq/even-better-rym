// @vitest-environment jsdom

import { afterEach, describe, expect, test, vi } from "vitest";

import { positionHint } from "./hint-position";

const rect = (top: number, height: number) =>
	({ top, bottom: top + height, height }) as DOMRect;

const setup = (rowTop: number, hintHeight: number) => {
	const row = document.createElement("label");
	const hint = document.createElement("span");
	vi.spyOn(row, "getBoundingClientRect").mockReturnValue(rect(rowTop, 40));
	vi.spyOn(hint, "getBoundingClientRect").mockReturnValue(rect(0, hintHeight));
	return { row, hint };
};

afterEach(() => {
	vi.restoreAllMocks();
});

describe("positionHint", () => {
	test("shows the hint below a row near the top", () => {
		vi.spyOn(window, "innerHeight", "get").mockReturnValue(600);
		const { row, hint } = setup(100, 120);
		positionHint(row, hint);
		expect(hint.style.top).toBe("146px");
	});

	test("shows the hint above a row without room below", () => {
		vi.spyOn(window, "innerHeight", "get").mockReturnValue(600);
		const { row, hint } = setup(500, 120);
		positionHint(row, hint);
		expect(hint.style.top).toBe("374px");
	});

	test("keeps the hint inside the popup when neither side fits", () => {
		vi.spyOn(window, "innerHeight", "get").mockReturnValue(200);
		const { row, hint } = setup(60, 150);
		positionHint(row, hint);
		expect(hint.style.top).toBe("6px");
	});
});
