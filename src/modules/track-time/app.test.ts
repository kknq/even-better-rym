// @vitest-environment jsdom

import { describe, expect, test, vi } from "vitest";

import { main } from "./app";
import { convertDuration, convertTotalTime } from "./convert";

vi.mock("~/shared/utils/dom", () => ({
	waitForElement: vi.fn().mockResolvedValue(undefined),
}));

test("converts new and updated duration rows without rescanning the release", async () => {
	document.body.innerHTML = `
		<div class="tracklist_total">Total length: 3660:00</div>
		<div class="tracklist_duration">75:30</div>
		<div id="new-rows"></div>`;
	await main();
	try {
		const scan = vi.spyOn(document, "querySelectorAll");
		const total = document.querySelector(".tracklist_total");
		const existing = document.querySelector(".tracklist_duration");
		const newRows = document.querySelector("#new-rows");
		if (!total || !existing || !newRows)
			throw new Error("Missing tracklist fixture");

		newRows.innerHTML = '<div class="tracklist_duration">80:00</div>';
		existing.textContent = "95:45";
		await Promise.resolve();
		expect(total.textContent).toBe("Total length: 61:00:00");
		expect(existing.textContent).toBe("1:35:45");
		expect(newRows.textContent).toBe("1:20:00");
		expect(scan).not.toHaveBeenCalled();
	} finally {
		document.body.replaceChildren();
		vi.restoreAllMocks();
	}
});

describe("convertTotalTime", () => {
	test("Converts minutes over 60 to hours", () => {
		expect(convertTotalTime("Total length: 75:30")).toBe(
			"Total length: 1:15:30",
		);
		expect(convertTotalTime("Total length: 120:00")).toBe(
			"Total length: 2:00:00",
		);
		expect(convertTotalTime("Total length: 61:05")).toBe(
			"Total length: 1:01:05",
		);
	});

	test("Pads remaining minutes with a leading zero", () => {
		expect(convertTotalTime("Total length: 65:09")).toBe(
			"Total length: 1:05:09",
		);
	});

	test("Returns null when total is less than 60 minutes", () => {
		expect(convertTotalTime("Total length: 45:20")).toBeNull();
		expect(convertTotalTime("Total length: 59:59")).toBeNull();
	});

	test("Returns null when text does not match expected pattern", () => {
		expect(convertTotalTime("something else")).toBeNull();
		expect(convertTotalTime("")).toBeNull();
	});
});

describe("convertDuration", () => {
	test("Converts minutes over 60 to hours", () => {
		expect(convertDuration("75:30")).toBe("1:15:30");
		expect(convertDuration("120:00")).toBe("2:00:00");
		expect(convertDuration("61:05")).toBe("1:01:05");
	});

	test("Pads remaining minutes with a leading zero", () => {
		expect(convertDuration("65:09")).toBe("1:05:09");
	});

	test("Returns null when duration is less than 60 minutes", () => {
		expect(convertDuration("45:20")).toBeNull();
		expect(convertDuration("59:59")).toBeNull();
	});

	test("Returns null when text does not match expected pattern", () => {
		expect(convertDuration("something else")).toBeNull();
		expect(convertDuration("")).toBeNull();
	});
});
