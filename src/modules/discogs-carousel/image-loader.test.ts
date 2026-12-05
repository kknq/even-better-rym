import { describe, expect, test, vi } from "vitest";

import { createSecondaryImageLoader } from "./image-loader";

describe("createSecondaryImageLoader", () => {
	const result = {
		images: ["https://example.com/image.jpg"],
		sourceUrl: "https://www.discogs.com/release/123",
	};

	test("does not load until requested", async () => {
		const load = vi.fn().mockResolvedValue(result);
		const loadImages = createSecondaryImageLoader(load);

		expect(load).not.toHaveBeenCalled();
		await expect(loadImages()).resolves.toEqual(result);
		expect(load).toHaveBeenCalledTimes(1);
	});

	test("retries after a failed load and caches a successful result", async () => {
		const load = vi
			.fn<() => Promise<typeof result | undefined>>()
			.mockRejectedValueOnce(new Error("offline"))
			.mockResolvedValueOnce(result);
		const loadImages = createSecondaryImageLoader(load);

		await expect(loadImages()).rejects.toThrow("offline");
		await expect(loadImages()).resolves.toEqual(result);
		await expect(loadImages()).resolves.toEqual(result);
		expect(load).toHaveBeenCalledTimes(2);
	});

	test("retries an empty result on the next request", async () => {
		const load = vi
			.fn<() => Promise<typeof result | undefined>>()
			.mockResolvedValueOnce({ ...result, images: [] })
			.mockResolvedValueOnce(result);
		const loadImages = createSecondaryImageLoader(load);

		await expect(loadImages()).resolves.toEqual({ ...result, images: [] });
		await expect(loadImages()).resolves.toEqual(result);
		expect(load).toHaveBeenCalledTimes(2);
	});

	test("retries a missing match on the next request", async () => {
		const load = vi
			.fn<() => Promise<typeof result | undefined>>()
			.mockResolvedValueOnce(undefined)
			.mockResolvedValueOnce(result);
		const loadImages = createSecondaryImageLoader(load);

		await expect(loadImages()).resolves.toBeUndefined();
		await expect(loadImages()).resolves.toEqual(result);
		expect(load).toHaveBeenCalledTimes(2);
	});
});
