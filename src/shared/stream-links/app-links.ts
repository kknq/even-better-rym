import type { ServiceId } from "../services/types";

export const APP_LINK_SERVICE_IDS = [
	"spotify",
	"applemusic",
	"deezer",
	"tidal",
	"qobuz",
] as const satisfies readonly ServiceId[];

export type AppLinkServiceId = (typeof APP_LINK_SERVICE_IDS)[number];

const SPOTIFY_REGEX =
	/^https?:\/\/open\.spotify\.com\/(?:intl-[\w-]+\/)?(?:embed\/)?(album|track|artist|playlist)\/(\w+)/i;
const APPLE_MUSIC_REGEX =
	/^https?:\/\/((?:geo\.|classical\.)?music\.apple\.com\/.+)$/i;
const DEEZER_REGEX =
	/^https?:\/\/(?:www\.)?deezer\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(album|track|artist|playlist)\/(\d+)/i;
const TIDAL_REGEX =
	/^https?:\/\/(?:(?:www|listen|open)\.)?tidal\.com\/(?:browse\/)?(?:[a-z]{2}\/)?(album|track|artist|video)\/(?:[^/?#]+\/)?(\d+)(?=[/?#]|$)/i;
const QOBUZ_REGEX =
	/^https?:\/\/(?:open\.qobuz\.com\/(album|track|artist|playlist)\/([a-z0-9]+)|(?:www\.)?qobuz\.com\/[a-z]{2}-[a-z]{2}\/(album)\/[^/?#]+\/([a-z0-9]+))\/?(?:[?#].*)?$/i;

const converters: Record<
	AppLinkServiceId,
	(url: string) => string | undefined
> = {
	spotify: (url) => {
		const match = SPOTIFY_REGEX.exec(url);
		return match ? `spotify:${match[1].toLowerCase()}:${match[2]}` : undefined;
	},
	applemusic: (url) => {
		const match = APPLE_MUSIC_REGEX.exec(url);
		return match ? `music://${match[1]}` : undefined;
	},
	deezer: (url) => {
		const match = DEEZER_REGEX.exec(url);
		return match
			? `deezer://www.deezer.com/${match[1].toLowerCase()}/${match[2]}`
			: undefined;
	},
	tidal: (url) => {
		const match = TIDAL_REGEX.exec(url);
		return match ? `tidal://${match[1].toLowerCase()}/${match[2]}` : undefined;
	},
	qobuz: (url) => {
		const match = QOBUZ_REGEX.exec(url);
		if (!match) return undefined;
		const type = (match[1] ?? match[3]).toLowerCase();
		return `qobuzapp://${type}/${match[2] ?? match[4]}`;
	},
};

// Converts a web link to an app link for the first enabled service that recognizes it.
export const toAppUrl = (
	url: string,
	services: ReadonlySet<ServiceId>,
): string | undefined => {
	for (const id of APP_LINK_SERVICE_IDS) {
		if (!services.has(id)) continue;
		const appUrl = converters[id](url);
		if (appUrl) return appUrl;
	}
	return undefined;
};
