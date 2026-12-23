// @vitest-environment jsdom

import { describe, expect, test } from "vitest";
import { decimalYearOf } from "./date-utils";
import { buildGraph } from "./graph";
import { parseMembersFromText } from "./members";
import type { Member } from "./types";

describe("buildGraph", () => {
	test("shows September's undated memberships across the band's full lifetime", () => {
		const container = document.createElement("div");
		const parsed = parseMembersFromText(
			"Tihomir Pop Asanović (organ), Janez Bončina Benč (vocals, guitar), Braco Doblekar (saxophone, percussion), Petar Ugrin (trumpet, violin, 1975-77), Ratko Divjak (drums, 1975-77), Karel Novak (bass guitar, 1975-77), Marjan Maliković (guitar, 1977-79), Jadran Ogrin (bass, 1977-79), Delfi Depanger (drums, 1977-79), Ante Mažuran (guitar, 1979), Dani Gančev (bass, 1979), Tone Dimnik (drums, 1979)",
		);
		buildGraph(container, parsed.members, {
			formedYear: 1975,
			disbandedYear: decimalYearOf(new Date(1979, 11, 31)),
		});

		const rows = [...container.querySelectorAll(".rymmt-row")];
		const janezRow = rows.find(
			(row) =>
				row.querySelector(".rymmt-name")?.textContent === "Janez Bončina Benč",
		);
		const bar = janezRow?.querySelector<HTMLElement>(".rymmt-bar");
		expect(bar?.style.left).toBe("0%");
		expect(bar?.style.width).toBe("100%");
		expect(container.querySelector(".rymmt-bar-estimated")).toBeNull();
		expect(container.querySelector(".rymmt-estimate-note")).toBeNull();
	});

	test("scales a disbanded band's members and releases to its last year", () => {
		const container = document.createElement("div");
		const parsed = parseMembersFromText("Danny (guitar, 1990-2002, 2003-20)");
		buildGraph(container, parsed.members, {
			formedYear: 1990,
			disbandedYear: decimalYearOf(new Date(2020, 11, 31)),
			axisEndLabel: "2020",
			markers: {
				album: [{ year: 2020.5, title: "Final", type: "album" }],
				live: [],
				ep: [],
				single: [],
				additional: [],
				show: [],
			},
		});
		const bars = container.querySelectorAll<HTMLElement>(".rymmt-bar");
		expect(Number.parseFloat(bars[1].style.left)).toBeCloseTo(
			(13 / 31) * 100,
			0,
		);
		expect(
			container.querySelector(".rymmt-mgroup")?.getAttribute("title"),
		).toBe("Final (LP)");
		expect(container.querySelector(".rymmt-axis-track")?.textContent).toContain(
			"2020",
		);
	});

	test("explains estimated dates in the legend rather than bar tooltips", () => {
		const container = document.createElement("div");
		const parsed = parseMembersFromText(
			"Sam (drums, 2017-?), Nicholas (drums, ?-present)",
		);
		buildGraph(container, parsed.members, { formedYear: 2017, endYear: 2026 });
		const bars = [...container.querySelectorAll<HTMLElement>(".rymmt-bar")];
		expect(bars).toHaveLength(2);
		expect(
			bars.every((bar) => bar.classList.contains("rymmt-bar-estimated")),
		).toBe(true);
		expect(bars[0].title).toBe("Sam (drums, 2017-?)");
		expect(bars[1].title).toBe("Nicholas (drums, ?-present)");
		expect(
			container.querySelector(".rymmt-legend-section .rymmt-estimate-note")
				?.textContent,
		).toBe(
			"Faded, dashed bars indicate estimated or unknown membership dates.",
		);
		expect(bars.every((bar) => bar.style.left === "0%")).toBe(true);
		expect(bars.every((bar) => bar.style.width === "100%")).toBe(true);
		expect(container.querySelectorAll(".rymmt-stripe")).toHaveLength(2);
	});

	test("keeps returning stints visible and marks only the uncertain stint", () => {
		const container = document.createElement("div");
		const parsed = parseMembersFromText("Sarah (violin, 1998-2011, ?-present)");
		buildGraph(container, parsed.members, { formedYear: 1995, endYear: 2026 });
		expect(container.querySelectorAll(".rymmt-bar")).toHaveLength(2);
		expect(container.querySelectorAll(".rymmt-bar-estimated")).toHaveLength(1);
	});

	test("assigns distinct colors to members without roles", () => {
		const container = document.createElement("div");
		const members: Member[] = [
			{
				name: "Matt",
				roles: [],
				stints: [],
				raw: "Matt",
			},
			{
				name: "Leigh",
				roles: [],
				stints: [],
				raw: "Leigh",
			},
		];

		buildGraph(container, members, { endYear: 2020 });

		const stripes = [
			...container.querySelectorAll<HTMLElement>(".rymmt-stripe"),
		];
		expect(stripes).toHaveLength(2);
		expect(stripes[0].style.background).not.toBe("");
		expect(stripes[0].style.background).not.toBe(stripes[1].style.background);
		expect(container.querySelector(".rymmt-estimate-note")).toBeNull();
	});

	test("omits the estimate note when all stints have known dates", () => {
		const container = document.createElement("div");
		const parsed = parseMembersFromText("Sam (drums, 2017-present)");
		buildGraph(container, parsed.members, { formedYear: 2017, endYear: 2026 });
		expect(container.querySelector(".rymmt-estimate-note")).toBeNull();
	});
});
