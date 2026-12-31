import * as storage from "~/shared/utils/storage";

const key = "release-expansion.start-expanded";

export const getStartExpanded = async (): Promise<boolean> =>
	(await storage.get<boolean>(key)) === true;

export const setStartExpanded = (expanded: boolean): Promise<void> =>
	storage.set(key, expanded);
