import { getModuleEnabled } from "../page-settings";
import * as storage from "../utils/storage";
import { APP_LINK_SERVICE_IDS, type AppLinkServiceId } from "./app-links";

export type AppLinkSettings = Record<AppLinkServiceId, boolean>;

const settingsKey = "streamAppLinks.settings";

export const defaultAppLinkSettings: AppLinkSettings = {
	spotify: true,
	applemusic: true,
	deezer: true,
	tidal: true,
	qobuz: true,
};

export const getAppLinkSettings = async (): Promise<AppLinkSettings> => {
	const stored =
		await storage.get<Partial<Record<AppLinkServiceId, unknown>>>(settingsKey);
	return Object.fromEntries(
		APP_LINK_SERVICE_IDS.map((id) => [
			id,
			typeof stored?.[id] === "boolean"
				? stored[id]
				: defaultAppLinkSettings[id],
		]),
	) as AppLinkSettings;
};

export const setAppLinkSettings = (settings: AppLinkSettings): Promise<void> =>
	storage.set(settingsKey, settings);

export const getAppLinkServices = (
	settings: AppLinkSettings,
): Set<AppLinkServiceId> =>
	new Set(APP_LINK_SERVICE_IDS.filter((id) => settings[id]));

// Services whose links should open in their apps, or none when the feature is off.
export const getEnabledAppLinkServices = async (): Promise<
	Set<AppLinkServiceId>
> => {
	if (!(await getModuleEnabled("streamAppLinks"))) return new Set();
	return getAppLinkServices(await getAppLinkSettings());
};
