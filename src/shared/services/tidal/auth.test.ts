import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { fetch } from "~/shared/utils/fetch";
import { requestToken } from "./auth";

vi.mock("~/shared/utils/fetch", () => ({ fetch: vi.fn() }));

beforeEach(() => {
	vi.stubEnv("VITE_TIDAL_ID", "test-client");
	vi.stubEnv("VITE_TIDAL_SECRET", "test-secret");
});

afterEach(() => {
	vi.unstubAllEnvs();
	vi.resetAllMocks();
});

describe("Tidal authentication", () => {
	test("preserves the client credentials token request", async () => {
		const token = {
			access_token: "test-token",
			expires_in: 3600,
			token_type: "Bearer",
		};
		vi.mocked(fetch).mockResolvedValue(JSON.stringify(token));

		await expect(requestToken()).resolves.toEqual(token);
		expect(fetch).toHaveBeenCalledWith({
			method: "POST",
			url: "https://auth.tidal.com/v1/oauth2/token",
			urlParameters: {
				grant_type: "client_credentials",
				client_id: "test-client",
				client_secret: "test-secret",
			},
			headers: { "Content-Type": "application/x-www-form-urlencoded" },
		});
	});

	test.each([
		"VITE_TIDAL_ID",
		"VITE_TIDAL_SECRET",
	])("rejects missing, empty, or blank %s before making a request", async (name) => {
		for (const value of [undefined, "", " \t "]) {
			vi.stubEnv(name, value);
			await expect(requestToken()).rejects.toThrow(
				"Tidal application credentials are missing. Set VITE_TIDAL_ID and VITE_TIDAL_SECRET and rebuild the extension.",
			);
		}
		expect(fetch).not.toHaveBeenCalled();
	});

	test("trims credentials before making a token request", async () => {
		vi.stubEnv("VITE_TIDAL_ID", " test-client ");
		vi.stubEnv("VITE_TIDAL_SECRET", "\ttest-secret ");
		vi.mocked(fetch).mockResolvedValue('{"access_token":"test-token"}');

		await requestToken();

		expect(vi.mocked(fetch).mock.calls[0]?.[0].urlParameters).toEqual({
			grant_type: "client_credentials",
			client_id: "test-client",
			client_secret: "test-secret",
		});
	});

	test("still rejects a response without an access token", async () => {
		vi.mocked(fetch).mockResolvedValue("{}");
		await expect(requestToken()).rejects.toThrow("Failed to get access token");
	});
});
