// @vitest-environment jsdom

import { expect, test } from "vitest";
import { parseDescriptionCredits } from "./credit-text";

test.each([
	{
		description: "Hosted By - DJ T-Money",
		expected: [{ name: "DJ T-Money", role: "host" }],
	},
	{
		description:
			"27th @ 3PM EST! | Spotted at MixFeed<br>All Tracks Produced by Lex Luger",
		expected: [{ name: "Lex Luger", role: "producer" }],
	},
	{
		description:
			"Presented by BLU<br>Featuring standout tracks:<br>Presented by BLU.",
		expected: [{ name: "BLU", role: "presented" }],
	},
	{
		description: "Mixed &amp; Mastered by Sol Lane and Kelly Rae",
		expected: [
			{ name: "Sol Lane", role: "mixing engineer" },
			{ name: "Sol Lane", role: "mastering engineer" },
			{ name: "Kelly Rae", role: "mixing engineer" },
			{ name: "Kelly Rae", role: "mastering engineer" },
		],
	},
])("reads standalone credit statements: $description", ({
	description,
	expected,
}) => {
	expect(parseDescriptionCredits(description, { html: true })).toEqual(
		expected,
	);
});

test.each([
	"Hosted by DJ Waffles &amp; Fort Knox, Vice Season Vol. 1 is a return to the essence of mixtape culture.",
	'Released on December 30, 2011, "January 10th (The Mixtape)" serves as a prelude. Presented by Cocaine Muzik and premiering on LiveMixtapes, this mixtape set the tone.',
	"Gold on Deck the highly anticipated mix-tape before 2012 Produced By Soulja Boy &amp; Lil Keis.",
	"Previous Mixtape: Boosie Badazz - Boosie Blues Cafe",
	"Skyye Lyne Hye mixtape hosted by @djlazyk get it live here",
])("ignores credits mentioned in prose: %s", (description) => {
	expect(parseDescriptionCredits(description, { html: true })).toEqual([]);
});
