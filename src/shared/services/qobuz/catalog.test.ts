import { beforeEach, describe, expect, test, vi } from "vitest";
import { fetch } from "~/shared/utils/fetch";

import { getAppId } from "./api";
import { isAvailable, searchCatalog } from "./catalog";

vi.mock("~/shared/utils/fetch", () => ({ fetch: vi.fn() }));
vi.mock("~/shared/utils/cache", () => ({
	withCache: (_key: string, function_: unknown) => function_,
}));
vi.mock("./api", async (importOriginal) => ({
	...(await importOriginal<typeof import("./api")>()),
	getAppId: vi.fn(),
}));

const url = "https://open.qobuz.com/album/o4ta2z5ymstsb";

beforeEach(() => {
	vi.mocked(fetch).mockReset();
	vi.mocked(getAppId).mockResolvedValue("123");
});

describe("isAvailable", () => {
	test("reports albums missing from the local catalog", async () => {
		vi.mocked(fetch).mockRejectedValue(new Error("HTTP 404"));
		await expect(isAvailable(url)).resolves.toBe(false);
		expect(fetch).toHaveBeenCalledWith({
			url: "https://www.qobuz.com/api.json/0.2/album/get",
			urlParameters: { app_id: "123", album_id: "o4ta2z5ymstsb", limit: "1" },
			credentials: "omit",
		});
	});

	test("keeps links when the album exists or the check fails", async () => {
		vi.mocked(fetch).mockResolvedValueOnce('{"id":"available"}');
		await expect(
			isAvailable("https://open.qobuz.com/album/available"),
		).resolves.toBe(true);
		vi.mocked(fetch).mockRejectedValueOnce(new Error("HTTP 500"));
		await expect(
			isAvailable("https://open.qobuz.com/album/servererror"),
		).resolves.toBe(true);
		vi.mocked(getAppId).mockRejectedValueOnce(new Error("offline"));
		await expect(
			isAvailable("https://open.qobuz.com/album/offline"),
		).resolves.toBe(true);
	});

	test("reuses answers only within the page and retries failed checks", async () => {
		const missing = "https://open.qobuz.com/album/missingonpage";
		vi.mocked(fetch).mockRejectedValue(new Error("HTTP 404"));
		await isAvailable(missing);
		await expect(isAvailable(missing)).resolves.toBe(false);
		expect(fetch).toHaveBeenCalledTimes(1);

		const flaky = "https://open.qobuz.com/album/flaky";
		vi.mocked(fetch).mockRejectedValueOnce(new Error("HTTP 500"));
		await expect(isAvailable(flaky)).resolves.toBe(true);
		await Promise.resolve();
		await expect(isAvailable(flaky)).resolves.toBe(false);
		expect(fetch).toHaveBeenCalledTimes(3);
	});
});

describe("searchCatalog", () => {
	test("reads titles with versions, main artists and track counts", async () => {
		vi.mocked(fetch).mockResolvedValue(
			JSON.stringify({
				albums: {
					items: [
						{
							id: "um6xi7ff7e3fw",
							title: "Halfway Between the Gutter and the Stars",
							version: "15th Anniversary",
							tracks_count: 26,
							artist: { name: "Fatboy Slim" },
							artists: [
								{ name: "Fatboy Slim", roles: ["main-artist"] },
								{ name: "Macy Gray", roles: ["featured-artist"] },
							],
						},
						{ id: 1, title: "Invalid" },
					],
				},
			}),
		);
		await expect(searchCatalog("Fatboy Slim Halfway")).resolves.toEqual([
			{
				id: "um6xi7ff7e3fw",
				title: "Halfway Between the Gutter and the Stars (15th Anniversary)",
				artists: ["Fatboy Slim"],
				trackCount: 26,
			},
		]);
	});
});
