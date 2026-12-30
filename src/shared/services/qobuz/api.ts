import { fetch } from "~/shared/utils/fetch";

const API_URL = "https://www.qobuz.com/api.json/0.2";

// Reads the public web player's app_id, which Qobuz's metadata API requires.
export async function getAppId(
	pageUrl = "https://open.qobuz.com/",
): Promise<string> {
	const html = await fetch({ url: pageUrl, credentials: "omit" });
	const document_ = new DOMParser().parseFromString(html, "text/html");
	const scripts = [
		...document_.querySelectorAll<HTMLScriptElement>("script[src]"),
	];
	const script = scripts
		.map(
			(element) =>
				new URL(element.getAttribute("src") ?? "", "https://open.qobuz.com"),
		)
		.find(
			(url) =>
				url.origin === "https://open.qobuz.com" &&
				!url.username &&
				!url.password &&
				/^\/resources\/[^/]+\/js\/main\.js$/.test(url.pathname),
		);
	if (!script) throw new Error("Could not find Qobuz public metadata client");
	const source = await fetch({ url: script.href, credentials: "omit" });
	const appId = /(?:\bapp_id|["']app_id["'])\s*:\s*["'](\d+)["']/.exec(
		source,
	)?.[1];
	if (!appId)
		throw new Error("Could not initialize Qobuz public metadata client");
	return appId;
}

export const callApi = async (
	appId: string,
	path: string,
	urlParameters: Record<string, string>,
): Promise<unknown> =>
	JSON.parse(
		await fetch({
			url: `${API_URL}/${path}`,
			urlParameters: { app_id: appId, ...urlParameters },
			credentials: "omit",
		}),
	);

export async function createAlbumLoader(
	id: string,
): Promise<(offset: number) => Promise<unknown>> {
	const appId = await getAppId(`https://open.qobuz.com/album/${id}`);
	return (offset) =>
		callApi(appId, "album/get", {
			album_id: id,
			limit: "100",
			offset: String(offset),
		});
}
