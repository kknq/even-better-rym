import * as storage from "~/shared/utils/storage";

const key = "track-tags.load-on-demand";

export async function getLoadOnDemand(): Promise<boolean> {
	return (await storage.get<unknown>(key)) === true;
}

export function setLoadOnDemand(enabled: boolean): Promise<void> {
	return storage.set(key, enabled);
}
