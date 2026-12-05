import { fetch } from "~/shared/utils/fetch";

import type { TokenResponse } from "./codecs";

export const requestToken = async (): Promise<TokenResponse> => {
	const clientId: unknown = import.meta.env.VITE_SPOTIFY_ID;
	const clientSecret: unknown = import.meta.env.VITE_SPOTIFY_SECRET;
	if (
		typeof clientId !== "string" ||
		!clientId.trim() ||
		typeof clientSecret !== "string" ||
		!clientSecret.trim()
	) {
		throw new Error(
			"Spotify application credentials are missing. Set VITE_SPOTIFY_ID and VITE_SPOTIFY_SECRET and rebuild the extension.",
		);
	}

	return JSON.parse(
		await fetch({
			method: "POST",
			url: "https://accounts.spotify.com/api/token",
			body: "grant_type=client_credentials",
			headers: {
				Authorization: `Basic ${btoa([clientId.trim(), clientSecret.trim()].join(":"))}`,
				"Content-Type": "application/x-www-form-urlencoded",
			},
		}),
	) as TokenResponse;
};
