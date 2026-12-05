import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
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

describe("YouTube API credentials", () => {
	test.each([
		"https://www.youtube.com/watch?v=test-video",
		"https://www.youtube.com/playlist?list=test-playlist",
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

		await expect(
			resolve("https://www.youtube.com/watch?v=test-video"),
		).resolves.toMatchObject({ title: "Digital Love", artists: ["Daft Punk"] });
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
					items: [{ snippet, contentDetails: { duration: "PT3M" } }],
				}),
			);

		await expect(
			resolve("https://www.youtube.com/playlist?list=test-playlist"),
		).resolves.toMatchObject({
			tracks: [{ title: "Digital Love", duration: "3:00" }],
		});
		expect(fetch).toHaveBeenCalledTimes(4);
		for (const [data] of vi.mocked(fetch).mock.calls) {
			expect(data.urlParameters?.key).toBe("test-key");
		}
		expect(vi.mocked(fetch).mock.calls[2]?.[0].urlParameters?.pageToken).toBe(
			"second-page",
		);
	});
});
