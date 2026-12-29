import { describe, expect, test, vi } from "vitest";

vi.mock("~/shared/utils/messaging", () => ({ sendBackgroundMessage: vi.fn() }));

import { sendBackgroundMessage } from "~/shared/utils/messaging";
import { findWikidataFilmId, isFilmType, selectFilmImdbId } from "./wikidata";

const film = (name: string, year: number, id: string) => ({
	labels: { en: { value: name } },
	claims: {
		P31: [{ mainsnak: { datavalue: { value: { id: "Q11424" } } } }],
		P577: [
			{
				mainsnak: {
					datavalue: { value: { time: `+${year}-05-21T00:00:00Z` } },
				},
			},
		],
		P345: [{ mainsnak: { datavalue: { value: id } } }],
	},
});

describe("Wikidata film matching", () => {
	test("recognizes film subtypes while rejecting unrelated or cyclic types", () => {
		const parent = (id: string) => ({
			claims: { P279: [{ mainsnak: { datavalue: { value: { id } } } }] },
		});
		const classes = {
			Q20650540: parent("Q202866"),
			Q202866: parent("Q11424"),
			Q999: parent("Q999"),
		};
		expect(isFilmType("Q20650540", classes)).toBe(true);
		expect(isFilmType("Q999", classes)).toBe(false);
		const anime = film("Spirited Away", 2001, "tt0245429");
		anime.claims.P31[0].mainsnak.datavalue.value.id = "Q20650540";
		expect(
			selectFilmImdbId([anime], ["Spirited Away"], "2001", [], {}, classes),
		).toBe("tt0245429");
	});
	test("searches with each anglicized director", async () => {
		const queries: string[] = [];
		vi.mocked(sendBackgroundMessage).mockImplementation(async (message) => {
			const params = (
				message as { data: { urlParameters: Record<string, string> } }
			).data.urlParameters;
			if (params.srsearch) queries.push(params.srsearch);
			return {
				id: "test",
				type: "fetch",
				data: {
					status: 200,
					statusText: "OK",
					body: JSON.stringify(
						params.action === "wbsearchentities"
							? { search: [] }
							: { query: { search: [] } },
					),
				},
			};
		});
		await findWikidataFilmId(["The End of Evangelion"], "1997", [
			["庵野秀明", "Hideaki Anno"],
			["鶴巻和哉", "Kazuya Tsurumaki"],
		]);
		expect(queries).toEqual([
			"The End of Evangelion Hideaki Anno",
			"The End of Evangelion Kazuya Tsurumaki",
		]);
	});
	test("selects an exact title and release year", () => {
		expect(
			selectFilmImdbId(
				[
					film("The Shining", 1997, "tt0118460"),
					film("The Shining", 1980, "tt0081505"),
				],
				["The Shining"],
				"1980",
			),
		).toBe("tt0081505");
		expect(
			selectFilmImdbId(
				[film("Pulp Fiction", 1994, "tt0110912")],
				["Pulp Fiction"],
				"1994",
			),
		).toBe("tt0110912");
	});
	test("does not guess when multiple films match", () => {
		expect(
			selectFilmImdbId(
				[film("Example", 2000, "tt123"), film("Example", 2000, "tt456")],
				["Example"],
				"2000",
			),
		).toBeUndefined();
	});
	test("uses multiple directors and a neighboring release year", () => {
		const candidate = film("The End of Evangelion", 1997, "tt0119824");
		Object.assign(candidate.claims, {
			P57: [
				{ mainsnak: { datavalue: { value: { id: "Q1" } } } },
				{ mainsnak: { datavalue: { value: { id: "Q2" } } } },
			],
		});
		const people = {
			Q1: { labels: { en: { value: "Hideaki Anno" } } },
			Q2: { labels: { en: { value: "Kazuya Tsurumaki" } } },
		};
		expect(
			selectFilmImdbId(
				[candidate],
				[
					"新世紀エヴァンゲリオン劇場版 Air/まごころを、君に",
					"The End of Evangelion",
				],
				"1998",
				[
					["庵野秀明", "Hideaki Anno"],
					["鶴巻和哉", "Kazuya Tsurumaki"],
				],
				people,
			),
		).toBe("tt0119824");
		expect(
			selectFilmImdbId(
				[candidate],
				["The End of Evangelion"],
				"1998",
				[["Wrong Director"]],
				people,
			),
		).toBeUndefined();
	});
});
