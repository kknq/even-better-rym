import * as storage from "~/shared/utils/storage";

export type ReleaseBackgroundMode = "original" | "gradient" | "solid";

const backgroundModeKey = "release-theme.background-mode";

export const isReleaseBackgroundMode = (
	value: unknown,
): value is ReleaseBackgroundMode =>
	value === "original" || value === "gradient" || value === "solid";

export async function getBackgroundMode(): Promise<ReleaseBackgroundMode> {
	const storedMode = await storage.get<unknown>(backgroundModeKey);
	if (isReleaseBackgroundMode(storedMode)) return storedMode;
	return "gradient";
}

export function setBackgroundMode(mode: ReleaseBackgroundMode): Promise<void> {
	return storage.set(backgroundModeKey, mode);
}
