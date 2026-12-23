import * as storage from "~/shared/utils/storage";

const QUICK_OPTIONS_KEY = "release-submission.quick-options-at-top";

export async function getQuickOptionsAtTop(): Promise<boolean> {
	return (await storage.get<unknown>(QUICK_OPTIONS_KEY)) === true;
}

export function setQuickOptionsAtTop(enabled: boolean): Promise<void> {
	return storage.set(QUICK_OPTIONS_KEY, enabled);
}
