import * as storage from "~/shared/utils/storage";

export type UnratedTrackMode = "zero" | "ignore";

const unratedTrackModeKey = "track-rating-average.unrated-tracks";

export const isUnratedTrackMode = (value: unknown): value is UnratedTrackMode =>
	value === "zero" || value === "ignore";

export async function getUnratedTrackMode(): Promise<UnratedTrackMode> {
	const value = await storage.get<unknown>(unratedTrackModeKey);
	return isUnratedTrackMode(value) ? value : "zero";
}

export function setUnratedTrackMode(mode: UnratedTrackMode): Promise<void> {
	return storage.set(unratedTrackModeKey, mode);
}
