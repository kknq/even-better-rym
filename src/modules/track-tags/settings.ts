import * as storage from "~/shared/utils/storage";

const key = "track-tags.load-on-demand";
const contentKey = "track-tags.content";

export type TrackTagContent = "both" | "genres" | "descriptors";

export function isTrackTagContent(value: unknown): value is TrackTagContent {
	return value === "both" || value === "genres" || value === "descriptors";
}

export async function getTrackTagContent(): Promise<TrackTagContent> {
	const value = await storage.get<unknown>(contentKey);
	return isTrackTagContent(value) ? value : "both";
}

export function setTrackTagContent(value: TrackTagContent): Promise<void> {
	return storage.set(contentKey, value);
}

export async function getLoadOnDemand(): Promise<boolean> {
	return (await storage.get<unknown>(key)) === true;
}

export function setLoadOnDemand(enabled: boolean): Promise<void> {
	return storage.set(key, enabled);
}
