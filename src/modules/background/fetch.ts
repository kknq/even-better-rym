import type { FetchRequest, FetchResponse } from "~/shared/utils/messaging";
import { sleep } from "~/shared/utils/sleep";

const nextRequestAt = new Map<string, number>();

// Claims the host's next free request slot and waits for it. Only the starts are
// spaced, so a slow response doesn't hold up later requests.
const waitForRequestSlot = async (host: string, intervalMs: number) => {
	const now = Date.now();
	const slot = Math.max(now, nextRequestAt.get(host) ?? 0);
	nextRequestAt.set(host, slot + intervalMs);
	if (slot > now) await sleep(slot - now);
};

export const backgroundFetch = async ({
	id,
	data: {
		url,
		method = "GET",
		urlParameters = {},
		body,
		headers,
		credentials,
		cache,
		minIntervalMs,
		timeoutMs,
	},
}: FetchRequest): Promise<FetchResponse> => {
	const urlObject = new URL(url);
	if (urlParameters) {
		for (const [key, value] of Object.entries(urlParameters)) {
			if (value != null) urlObject.searchParams.append(key, value);
		}
	}

	if (minIntervalMs) await waitForRequestSlot(urlObject.host, minIntervalMs);
	const controller = timeoutMs ? new AbortController() : undefined;
	const timeout = controller && setTimeout(() => controller.abort(), timeoutMs);

	try {
		const response = await fetch(urlObject.toString(), {
			method,
			body,
			headers,
			credentials,
			...(cache ? { cache } : {}),
			...(controller ? { signal: controller.signal } : {}),
		});
		const responseBody = await response.text();

		return {
			id,
			type: "fetch",
			data: {
				body: responseBody,
				status: response.status,
				statusText: response.statusText,
				...(response.ok
					? {}
					: {
							error: `HTTP ${response.status}${response.statusText ? `: ${response.statusText}` : ""}`,
						}),
			},
		};
	} catch (error) {
		return {
			id,
			type: "fetch",
			data: {
				body: "",
				status: 0,
				statusText: "Network error",
				error: controller?.signal.aborted
					? `Timed out after ${timeoutMs} ms`
					: error instanceof Error
						? error.message
						: "The fetch request failed.",
			},
		};
	} finally {
		clearTimeout(timeout);
	}
};
