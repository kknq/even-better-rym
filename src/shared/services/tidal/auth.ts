import { fetch } from "~/shared/utils/fetch";

import type { TokenResponse } from "./codecs";

export const requestToken = async (): Promise<TokenResponse> => {
	const clientId: unknown = import.meta.env.VITE_TIDAL_ID;
	const clientSecret: unknown = import.meta.env.VITE_TIDAL_SECRET;
	if (
		typeof clientId !== "string" ||
		!clientId.trim() ||
		typeof clientSecret !== "string" ||
		!clientSecret.trim()
	) {
		throw new Error(
			"Tidal application credentials are missing. Set VITE_TIDAL_ID and VITE_TIDAL_SECRET and rebuild the extension.",
		);
	}

	const response = await fetch({
		method: "POST",
		url: `https://auth.tidal.com/v1/oauth2/token`,
		urlParameters: {
			grant_type: "client_credentials",
			client_id: clientId.trim(),
			client_secret: clientSecret.trim(),
		},
		headers: {
			"Content-Type": "application/x-www-form-urlencoded",
		},
	});

	const data = JSON.parse(response) as TokenResponse;

	if (!data.access_token) {
		throw new Error("Failed to get access token");
	}
	return data;
};
