// @vitest-environment jsdom

import { afterEach, expect, test, vi } from "vitest";
import { getSuggestedCredits } from "~/modules/release-submission/utils/suggested-credits";
import { fetch } from "~/shared/utils/fetch";
import { requestToken } from "./auth";
import type { TrackObject } from "./codecs";
import { resolve } from "./resolve";

vi.mock("~/shared/utils/fetch", () => ({ fetch: vi.fn() }));
vi.mock("./auth", () => ({ requestToken: vi.fn() }));

afterEach(() => {
	vi.resetAllMocks();
});

const url = "https://soundcloud.com/uploader/example";
const track = (fields: Partial<TrackObject>): TrackObject => ({
	id: 1,
	kind: "track",
	display_date: "2026-12-01T00:00:00Z",
	downloadable: false,
	duration: 180_000,
	permalink_url: url,
	title: "Song",
	artwork_url: null,
	user: { username: "uploader" },
	license: "all-rights-reserved",
	...fields,
});

const mockApi = (resolved: unknown, tracks: TrackObject[] = []) => {
	vi.mocked(requestToken).mockResolvedValue("client");
	vi.mocked(fetch).mockImplementation(({ url }) =>
		Promise.resolve(
			JSON.stringify(
				url === "https://api-v2.soundcloud.com/resolve" ? resolved : tracks,
			),
		),
	);
};

test("reads a single's artists, producer tag, writers and description credits", async () => {
	mockApi(
		track({
			title: "Это Не Любовь (feat. OG Buda) [prod. By CjD]",
			user: { username: "label-account" },
			publisher_metadata: {
				artist: "Платина feat. OG Buda",
				writer_composer: "CjD, Ivan Petrov",
			},
			description:
				"Mixed & Mastered by Jay Starz at Some Studio, Moscow\nInstagram: @platina\nUndertale by Toby Fox\nlisten: https://example.com",
		}),
	);

	const result = await resolve(url);
	expect(result).toMatchObject({
		title: "Это Не Любовь (feat. OG Buda)",
		artists: ["Платина"],
		tracks: [{ title: "Это Не Любовь (feat. OG Buda)", artists: ["Платина"] }],
	});
	expect(
		getSuggestedCredits(result.tracks ?? [], result.releaseCredits).map(
			({ name, role, positions }) => [name, role, positions.join(",")],
		),
	).toEqual([
		["CjD", "producer, writer, composer", ""],
		["OG Buda", "featured", ""],
		["Ivan Petrov", "writer, composer", ""],
		["Jay Starz", "mixing engineer, mastering engineer", ""],
		["Toby Fox", "undertale", ""],
	]);
});

test("uses the artist shared by a label's playlist and its credits section", async () => {
	mockApi(
		{
			kind: "playlist",
			permalink_url: url,
			title: "Jura",
			display_date: "2026-12-01T00:00:00Z",
			artwork_url: null,
			user: { username: "Time2Fly Records" },
			description:
				"stay rebel!\n\ncredits:\ntrack by: Bollini Verdi\nmaster by: Severus\n\nOriginal song by Toby Fox",
			tracks: [
				track({
					id: 1,
					title: "Jura 1",
					publisher_metadata: { artist: "Qcb" },
				}),
				{ id: 2 },
			],
		},
		[
			track({
				id: 2,
				title: "Jura 2",
				publisher_metadata: { artist: "Qcb & Guest" },
				description: "Produced by: Arta\nTrack produced by Someone",
			}),
		],
	);

	const result = await resolve(url);
	expect(result.artists).toEqual(["Qcb"]);
	expect(result.tracks?.map(({ title, artists }) => [title, artists])).toEqual([
		["Jura 1", ["Qcb"]],
		["Jura 2", ["Qcb", "Guest"]],
	]);
	expect(result.releaseCredits).toEqual([
		{ name: "Bollini Verdi", role: "track" },
		{ name: "Severus", role: "mastering engineer" },
		{ name: "Toby Fox", role: "original song" },
	]);
	expect(result.tracks?.[1]?.credits).toEqual([
		{ name: "Arta", role: "producer" },
		{ name: "Someone", role: "track produced" },
	]);
});

test("falls back to the uploader without release metadata", async () => {
	mockApi(track({ title: "Loose Track" }));

	const result = await resolve(url);
	expect(result.artists).toEqual(["uploader"]);
	expect(result.tracks).toEqual([
		{ title: "Loose Track", duration: "3:00", cc: false },
	]);
	expect(result.releaseCredits).toBeUndefined();
});
