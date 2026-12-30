import { SERVICE_IDS, type ServiceId } from "../services/types";
import * as storage from "../utils/storage";

export type StreamLinkSettings = {
	useServiceColors: boolean;
	colors: Partial<Record<ServiceId, string>>;
	searchDownvotedLinks: boolean;
};

export const defaultStreamLinkColors: Partial<Record<ServiceId, string>> = {
	applemusic: "#fa243c",
	bandcamp: "#629aa9",
	soundcloud: "#ff5500",
	spotify: "#1db954",
	youtube: "#ff0000",
	deezer: "#a238ff",
	qobuz: "#007fb0",
};

// Tidal's branding is black or white depending on the background, so by default
// it follows RYM's theme text color instead of a fixed color.
export const themeColoredServices: readonly ServiceId[] = ["tidal"];

// Former defaults that are now theme colored; saved copies of them are dropped.
const legacyDefaultColors: Partial<Record<ServiceId, string>> = {
	tidal: "#000000",
};

export const defaultStreamLinkSettings: StreamLinkSettings = {
	useServiceColors: true,
	colors: defaultStreamLinkColors,
	searchDownvotedLinks: true,
};

export const getStreamLinkSettings = async (): Promise<StreamLinkSettings> => {
	const settings = await storage.get<Partial<StreamLinkSettings>>(
		"streamLinks.settings",
	);
	const colors = { ...defaultStreamLinkColors };
	for (const id of SERVICE_IDS) {
		const color = settings?.colors?.[id];
		if (
			typeof color === "string" &&
			/^#[\da-f]{6}$/i.test(color) &&
			color.toLowerCase() !== legacyDefaultColors[id]
		) {
			colors[id] = color;
		}
	}
	return {
		useServiceColors:
			typeof settings?.useServiceColors === "boolean"
				? settings.useServiceColors
				: defaultStreamLinkSettings.useServiceColors,
		colors,
		searchDownvotedLinks: settings?.searchDownvotedLinks !== false,
	};
};

export const setStreamLinkSettings = (
	settings: StreamLinkSettings,
): Promise<void> => storage.set("streamLinks.settings", settings);
