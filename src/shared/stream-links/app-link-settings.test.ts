import { beforeEach, describe, expect, test, vi } from "vitest";

import { getModuleEnabled } from "../page-settings";
import * as storage from "../utils/storage";
import {
	getAppLinkSettings,
	getEnabledAppLinkServices,
} from "./app-link-settings";

vi.mock("../utils/storage", () => ({ get: vi.fn(), set: vi.fn() }));
vi.mock("../page-settings", () => ({ getModuleEnabled: vi.fn() }));

beforeEach(() => {
	vi.resetAllMocks();
});

describe("app link settings", () => {
	test("enables every service by default and keeps stored choices", async () => {
		vi.mocked(storage.get).mockResolvedValue({ tidal: false, qobuz: "no" });
		await expect(getAppLinkSettings()).resolves.toEqual({
			spotify: true,
			applemusic: true,
			deezer: true,
			tidal: false,
			qobuz: true,
		});
	});

	test("returns no services while the feature is disabled", async () => {
		vi.mocked(getModuleEnabled).mockResolvedValue(false);
		await expect(getEnabledAppLinkServices()).resolves.toEqual(new Set());

		vi.mocked(getModuleEnabled).mockResolvedValue(true);
		vi.mocked(storage.get).mockResolvedValue({ spotify: false });
		await expect(getEnabledAppLinkServices()).resolves.toEqual(
			new Set(["applemusic", "deezer", "tidal", "qobuz"]),
		);
	});
});
