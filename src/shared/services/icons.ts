import AppleMusicIcon from "./applemusic/icon";
import BandcampIcon from "./bandcamp/icon";
import DeezerIcon from "./deezer/icon";
import QobuzIcon from "./qobuz/icon";
import SoundcloudIcon from "./soundcloud/icon";
import SpotifyIcon from "./spotify/icon";
import TidalIcon from "./tidal/icon";
import type { Icon, ServiceId } from "./types";
import YoutubeIcon from "./youtube/icon";

// Icons for the services RYM shows media link buttons for, without loading the
// services' clients. Listed in the order release pages show suggested links.
const ORDERED_ICONS: [ServiceId, Icon][] = [
	["applemusic", AppleMusicIcon],
	["bandcamp", BandcampIcon],
	["soundcloud", SoundcloudIcon],
	["spotify", SpotifyIcon],
	["youtube", YoutubeIcon],
	["deezer", DeezerIcon],
	["qobuz", QobuzIcon],
	["tidal", TidalIcon],
];

export const MEDIA_LINK_ORDER: ServiceId[] = ORDERED_ICONS.map(([id]) => id);

export const MEDIA_LINK_ICONS: Partial<Record<ServiceId, Icon>> =
	Object.fromEntries(ORDERED_ICONS);
