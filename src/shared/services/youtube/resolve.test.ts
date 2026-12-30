import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { getSuggestedCredits } from "~/modules/release-submission/utils/suggested-credits";
import { fetch } from "~/shared/utils/fetch";
import { resolve } from "./resolve";

vi.mock("~/shared/utils/fetch", () => ({ fetch: vi.fn() }));

beforeEach(() => {
	vi.stubEnv("VITE_YOUTUBE_KEY", "test-key");
});

afterEach(() => {
	vi.unstubAllEnvs();
	vi.resetAllMocks();
});

const snippet = {
	title: "Daft Punk - Digital Love",
	channelTitle: "Daft Punk",
	publishedAt: "2025-01-02T00:00:00Z",
	thumbnails: {},
};

test.each([
	"https://www.youtube.com/watch?v=test-video",
	"https://www.youtube.com/watch?v=test-video&list=RDtest-video",
])("offers whole-video credits without requesting a playlist for %s", async (url) => {
	vi.mocked(fetch).mockResolvedValue(
		JSON.stringify({
			items: [
				{
					id: "test-video",
					snippet: { ...snippet, description: "Directed by Sol Lane" },
				},
			],
		}),
	);

	const result = await resolve(url);
	expect(result.url).toBe("https://www.youtube.com/watch?v=test-video");
	expect(result.type).toBe("music video");
	expect(result.tracks).toBeUndefined();
	expect(fetch).toHaveBeenCalledTimes(1);
	expect(vi.mocked(fetch).mock.calls[0]?.[0]).toMatchObject({
		url: "https://youtube.googleapis.com/youtube/v3/videos",
		urlParameters: { id: "test-video" },
	});
	expect(getSuggestedCredits([], result.releaseCredits)).toMatchObject([
		{ name: "Sol Lane", role: "director", positions: [] },
	]);
});

test("rejects a Mix playlist link without a video ID", async () => {
	await expect(
		resolve("https://www.youtube.com/playlist?list=RDtest-video"),
	).rejects.toThrow("Use a video link to import from a YouTube Mix");
	expect(fetch).not.toHaveBeenCalled();
});

describe("YouTube API credentials", () => {
	test.each([
		"https://www.youtube.com/watch?v=test-video",
		"https://www.youtube.com/watch?v=test-video&list=test-playlist",
	])("rejects a missing, empty, or blank key before requesting %s", async (url) => {
		for (const value of [undefined, "", " \t "]) {
			vi.stubEnv("VITE_YOUTUBE_KEY", value);
			await expect(resolve(url)).rejects.toThrow(
				"YouTube API key is missing. Set VITE_YOUTUBE_KEY and rebuild the extension.",
			);
		}
		expect(fetch).not.toHaveBeenCalled();
	});

	test("uses the trimmed key for video imports", async () => {
		vi.stubEnv("VITE_YOUTUBE_KEY", " \ttest-key ");
		vi.mocked(fetch).mockResolvedValue(
			JSON.stringify({ items: [{ id: "test-video", snippet }] }),
		);

		const result = await resolve("https://www.youtube.com/watch?v=test-video");
		expect(result).toMatchObject({
			title: "Digital Love",
			artists: ["Daft Punk"],
		});
		expect(result.releaseCredits).toBeUndefined();
		expect(vi.mocked(fetch).mock.calls[0]?.[0].urlParameters).toEqual({
			id: "test-video",
			part: "snippet,contentDetails",
			key: "test-key",
		});
	});

	test("uses the key for playlist metadata, every page, and track details", async () => {
		vi.mocked(fetch)
			.mockResolvedValueOnce(
				JSON.stringify({ items: [{ id: "test-playlist", snippet }] }),
			)
			.mockResolvedValueOnce(
				JSON.stringify({
					items: [{ contentDetails: { videoId: "test-video" } }],
					nextPageToken: "second-page",
				}),
			)
			.mockResolvedValueOnce(JSON.stringify({ items: [] }))
			.mockResolvedValueOnce(
				JSON.stringify({
					items: [
						{
							snippet: { ...snippet, description: "Directed by Sol Lane" },
							contentDetails: { duration: "PT3M" },
						},
					],
				}),
			);

		const result = await resolve(
			"https://www.youtube.com/playlist?list=test-playlist",
		);
		expect(result.tracks).toEqual([
			{ title: "Digital Love", duration: "3:00" },
		]);
		expect(result.releaseCredits).toBeUndefined();
		expect(fetch).toHaveBeenCalledTimes(4);
		for (const [data] of vi.mocked(fetch).mock.calls) {
			expect(data.urlParameters?.key).toBe("test-key");
		}
		expect(vi.mocked(fetch).mock.calls[2]?.[0].urlParameters?.pageToken).toBe(
			"second-page",
		);
	});
});
