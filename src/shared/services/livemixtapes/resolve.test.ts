// @vitest-environment jsdom

import { afterEach, expect, test, vi } from "vitest";
import { getSuggestedCredits } from "~/modules/release-submission/utils/suggested-credits";
import { formatTracks } from "~/modules/release-submission/utils/tracklist";
import { fetch } from "~/shared/utils/fetch";
import { resolve } from "./resolve";

vi.mock("~/shared/utils/fetch", () => ({ fetch: vi.fn() }));

afterEach(() => {
	vi.resetAllMocks();
});

const url = "https://livemixtapes.com/mixtape/example";
const page = (
	tracks: { title: string; artist?: string }[],
	data: {
		artist?: string | null;
		djs?: { name: string }[];
		description?: string;
	} = {
		artist: "Remy Park",
	},
) =>
	`<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
		props: {
			pageProps: {
				initialMixtape: {
					data: {
						title: "Example",
						uploaded: "2026-12-01",
						cover: "https://images.example/cover.jpg",
						...data,
					},
					included: { tracks },
				},
			},
		},
	})}</script>`;

test("suggests producers from title tags and keeps featured tags for suggestions", async () => {
	vi.mocked(fetch).mockResolvedValueOnce(
		page([
			{ title: "Intro [Prod. By Sol Lane]", artist: "Remy Park" },
			{
				title:
					"Night Drive (Feat. Ari Cole & Jay Quinn) [Prod. by Sol Lane & Kelly Rae]",
				artist: "Remy Park",
			},
			{
				title: "Outro [Prod by Riley Gray, Alex Ray] (Bonus)",
				artist: "Remy Park",
			},
			{ title: "Skit (Production Notes) [Producer Tag]", artist: "Remy Park" },
		]),
	);

	const { tracks = [] } = await resolve(url);
	expect(tracks.map(({ title }) => title)).toEqual([
		"Intro",
		"Night Drive (Feat. Ari Cole & Jay Quinn)",
		"Outro (Bonus)",
		"Skit (Production Notes) [Producer Tag]",
	]);
	expect(tracks[3]?.credits).toBeUndefined();
	expect(
		getSuggestedCredits(tracks).map(({ name, role, positions }) => ({
			name,
			role,
			positions,
		})),
	).toEqual([
		{ name: "Sol Lane", role: "producer", positions: ["1", "2"] },
		{ name: "Kelly Rae", role: "producer", positions: ["2"] },
		{ name: "Ari Cole", role: "featured", positions: ["2"] },
		{ name: "Jay Quinn", role: "featured", positions: ["2"] },
		{ name: "Riley Gray", role: "producer", positions: ["3"] },
		{ name: "Alex Ray", role: "producer", positions: ["3"] },
	]);
	expect(formatTracks(tracks, "as-is")).not.toContain("Feat.");
});

test("keeps duo producer names with a single-letter member together", async () => {
	vi.mocked(fetch).mockResolvedValueOnce(
		page([
			{ title: "Fast [Prod. By Nard & B]", artist: "Remy Park" },
			{ title: "Slow [Prod. By Sol Lane, Nard & B]", artist: "Remy Park" },
			{ title: "Loud [Prod. By KT & Kyle Shelton]", artist: "Remy Park" },
		]),
	);

	const { tracks = [] } = await resolve(url);
	expect(tracks.map(({ credits }) => credits?.map(({ name }) => name))).toEqual(
		[["Nard & B"], ["Sol Lane", "Nard & B"], ["KT", "Kyle Shelton"]],
	);
});

test("splits artist mixtape credits without suggesting the listed DJ", async () => {
	vi.mocked(fetch).mockResolvedValueOnce(
		page(
			[
				{ title: "My Song [Prod. By Dunna2x]", artist: "Darrien B" },
				{ title: "Duet", artist: "Darrien B & Ari Cole" },
			],
			{
				artist: "Darrien B & Dunna2x",
				djs: [{ name: "LMT Pro" }],
				description:
					"<center><strong>NO SIGN UP / LOGIN REQUIRED FOR THIS EXCLUSIVE RELEASE!</strong></center><br />DARRIEN is a self-titled, 11-track journey into the world of Darrien B.\n<br /><br />\nExecutive Produced by PESH. Produced by DUNNA2XX. Powered by MLSTN MUSIC%back",
			},
		),
	);

	const result = await resolve(url);
	expect(result).toMatchObject({
		artists: ["Darrien B", "Dunna2x"],
		tracks: [
			{ title: "My Song", artists: ["Darrien B"] },
			{ title: "Duet", artists: ["Darrien B", "Ari Cole"] },
		],
	});
	expect(result.releaseCredits).toEqual([
		{ name: "PESH", role: "executive producer" },
		{ name: "DUNNA2XX", role: "producer" },
		{ name: "MLSTN MUSIC", role: "powered" },
	]);
});

test("keeps DJ-hosted compilation artists out of titles as linkable track artists", async () => {
	vi.mocked(fetch).mockResolvedValueOnce(
		page(
			[
				{ title: "Nasty", artist: "Future" },
				{ title: "Don't Mind", artist: "Quavo & PartyNextDoor" },
				{ title: "Pop Star", artist: "Swazy Styles feat. Penny" },
				{
					title: "Bank Rolls On Deck",
					artist: "Bankroll Mafia feat. T.I., Shad Da God & Young Thug",
				},
				{ title: "Dont Come Back (feat. Young Thug)", artist: "HittMan" },
			],
			{ artist: null, djs: [{ name: "DJ MLK" }] },
		),
	);

	const result = await resolve(url);
	expect(result).toMatchObject({
		artists: ["DJ MLK"],
		releaseCredits: [{ name: "DJ MLK", role: "host" }],
	});
	const tracks = result.tracks ?? [];
	expect(tracks.map(({ title, artists }) => ({ title, artists }))).toEqual([
		{ title: "Nasty", artists: ["Future"] },
		{ title: "Don't Mind", artists: ["Quavo", "PartyNextDoor"] },
		{ title: "Pop Star", artists: ["Swazy Styles"] },
		{ title: "Bank Rolls On Deck", artists: ["Bankroll Mafia"] },
		{ title: "Dont Come Back (feat. Young Thug)", artists: ["HittMan"] },
	]);
	expect(
		getSuggestedCredits(tracks, result.releaseCredits).map(
			({ name, role, positions }) => [name, role, positions.join(",")],
		),
	).toEqual([
		["DJ MLK", "host", ""],
		["Penny", "featured", "3"],
		["T.I.", "featured", "4"],
		["Shad Da God", "featured", "4"],
		["Young Thug", "featured", "4,5"],
	]);
});
