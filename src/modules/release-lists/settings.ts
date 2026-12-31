import * as storage from "~/shared/utils/storage";

const key = "release-lists.release-page-count";
// Matches the number of lists RYM shows on release pages.
export const defaultInitialListCount = 16;
export const maxInitialListCount = 150;

export const isInitialListCount = (value: unknown): value is number =>
	typeof value === "number" &&
	Number.isInteger(value) &&
	value >= 0 &&
	value <= maxInitialListCount;

export const getInitialListCount = async (): Promise<number> => {
	const value = await storage.get<unknown>(key);
	return isInitialListCount(value) ? value : defaultInitialListCount;
};

export const setInitialListCount = async (value: number): Promise<void> => {
	if (!isInitialListCount(value)) {
		throw new RangeError(
			`Enter a whole number from 0 to ${maxInitialListCount}.`,
		);
	}
	await storage.set(key, value);
};
