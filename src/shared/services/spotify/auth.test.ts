import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { fetch } from "~/shared/utils/fetch";
import { requestToken } from "./auth";

vi.mock("~/shared/utils/fetch", () => ({ fetch: vi.fn() }));

beforeEach(() => {
	vi.stubEnv("VITE_SPOTIFY_ID", "test-client");
	vi.stubEnv("VITE_SPOTIFY_SECRET", "test-secret");
});

afterEach(() => {
	vi.unstubAllEnvs();
	vi.resetAllMocks();
});

describe("Spotify authentication", () => {
	test("sends the client credentials grant as a form-encoded body", async () => {
		const token = {
			access_token: "test-token",
			expires_in: 3600,
			token_type: "Bearer",
		};
		vi.mocked(fetch).mockResolvedValue(JSON.stringify(token));

		await expect(requestToken()).resolves.toEqual(token);
		expect(fetch).toHaveBeenCalledWith({
			method: "POST",
			url: "https://accounts.spotify.com/api/token",
			body: "grant_type=client_credentials",
			headers: {
				Authorization: `Basic ${btoa("test-client:test-secret")}`,
				"Content-Type": "application/x-www-form-urlencoded",
			},
		});
	});

	test.each([
		"VITE_SPOTIFY_ID",
		"VITE_SPOTIFY_SECRET",
	])("rejects missing, empty, or blank %s before making a request", async (name) => {
		for (const value of [undefined, "", " \t "]) {
			vi.stubEnv(name, value);
			await expect(requestToken()).rejects.toThrow(
				"Spotify application credentials are missing. Set VITE_SPOTIFY_ID and VITE_SPOTIFY_SECRET and rebuild the extension.",
			);
		}
		expect(fetch).not.toHaveBeenCalled();
	});

	test("trims credentials before constructing the authorization header", async () => {
		vi.stubEnv("VITE_SPOTIFY_ID", " test-client ");
		vi.stubEnv("VITE_SPOTIFY_SECRET", "\ttest-secret ");
		vi.mocked(fetch).mockResolvedValue('{"access_token":"test-token"}');

		await requestToken();

		expect(vi.mocked(fetch).mock.calls[0]?.[0].headers?.Authorization).toBe(
			`Basic ${btoa("test-client:test-secret")}`,
		);
	});
});
