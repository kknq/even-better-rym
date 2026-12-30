import { beforeEach, describe, expect, test, vi } from "vitest";

import * as storage from "../utils/storage";
import {
	defaultStreamLinkColors,
	defaultStreamLinkSettings,
	getStreamLinkSettings,
	setStreamLinkSettings,
} from "./settings";

vi.mock("../utils/storage", () => ({
	get: vi.fn(),
	set: vi.fn(),
}));

beforeEach(() => {
	vi.resetAllMocks();
});

describe("stream link settings", () => {
	test("defaults to branding colors", async () => {
		vi.mocked(storage.get).mockResolvedValue(undefined);
		await expect(getStreamLinkSettings()).resolves.toEqual(
			defaultStreamLinkSettings,
		);
		expect(defaultStreamLinkSettings.useServiceColors).toBe(true);
		expect(defaultStreamLinkColors.spotify).toBe("#1db954");
		expect(defaultStreamLinkColors.soundcloud).toBe("#ff5500");
	});

	test("merges partial settings with new defaults and rejects invalid colors", async () => {
		vi.mocked(storage.get).mockResolvedValue({
			useServiceColors: true,
			colors: { spotify: "#123ABC", soundcloud: "orange", youtube: null },
		});
		await expect(getStreamLinkSettings()).resolves.toEqual({
			useServiceColors: true,
			colors: { ...defaultStreamLinkColors, spotify: "#123ABC" },
			searchDownvotedLinks: true,
		});
	});

	test("searches downvoted links unless explicitly turned off", async () => {
		vi.mocked(storage.get).mockResolvedValueOnce({
			searchDownvotedLinks: false,
		});
		await expect(getStreamLinkSettings()).resolves.toMatchObject({
			searchDownvotedLinks: false,
		});

		vi.mocked(storage.get).mockResolvedValueOnce({
			searchDownvotedLinks: "false",
		});
		await expect(getStreamLinkSettings()).resolves.toMatchObject({
			searchDownvotedLinks: true,
		});
	});

	test("keeps gray icons when turned off and ignores invalid flags", async () => {
		vi.mocked(storage.get).mockResolvedValueOnce({ useServiceColors: false });
		await expect(getStreamLinkSettings()).resolves.toMatchObject({
			useServiceColors: false,
		});

		vi.mocked(storage.get).mockResolvedValueOnce({ useServiceColors: "false" });
		await expect(getStreamLinkSettings()).resolves.toEqual(
			defaultStreamLinkSettings,
		);
	});

	test("lets Tidal follow the site theme unless a custom color is saved", async () => {
		vi.mocked(storage.get).mockResolvedValueOnce({
			colors: { tidal: "#000000" },
		});
		await expect(getStreamLinkSettings()).resolves.not.toHaveProperty(
			"colors.tidal",
		);

		vi.mocked(storage.get).mockResolvedValueOnce({
			colors: { tidal: "#33ffee" },
		});
		await expect(getStreamLinkSettings()).resolves.toHaveProperty(
			"colors.tidal",
			"#33ffee",
		);
	});

	test("persists custom colors even when disabled", async () => {
		const settings = {
			useServiceColors: false,
			colors: { ...defaultStreamLinkColors, spotify: "#445566" },
			searchDownvotedLinks: true,
		};
		vi.mocked(storage.set).mockResolvedValue(undefined);
		await setStreamLinkSettings(settings);
		expect(storage.set).toHaveBeenCalledWith("streamLinks.settings", settings);
	});
});
