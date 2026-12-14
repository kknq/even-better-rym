import { beforeEach, expect, test, vi } from "vitest";
import * as storage from "~/shared/utils/storage";
import { getUnratedTrackMode, setUnratedTrackMode } from "./settings";

const saved = vi.hoisted(() => new Map<string, unknown>());
vi.mock("~/shared/utils/storage", () => ({
	get: vi.fn((key: string) => Promise.resolve(saved.get(key))),
	set: vi.fn((key: string, value: unknown) => {
		saved.set(key, value);
		return Promise.resolve();
	}),
}));

beforeEach(() => {
	saved.clear();
	vi.clearAllMocks();
});

test("counts unrated tracks as zero by default", async () => {
	expect(await getUnratedTrackMode()).toBe("zero");
});

test("falls back to counting unrated tracks as zero for unknown values", async () => {
	saved.set("track-rating-average.unrated-tracks", "skip");
	expect(await getUnratedTrackMode()).toBe("zero");
});

test("persists the unrated track mode", async () => {
	await setUnratedTrackMode("ignore");
	expect(storage.set).toHaveBeenCalledExactlyOnceWith(
		"track-rating-average.unrated-tracks",
		"ignore",
	);
	expect(await getUnratedTrackMode()).toBe("ignore");
});
