export type BeatportNextData = {
	props?: {
		pageProps?: {
			release?: {
				release_id?: number;
				release_name?: string;
				release_date?: string;
				image_url?: string;
				track_count?: number;
				name?: string;
				artists: BeatportArtist[];
				publish_date?: string;
				image?: { uri: string };
				catalog_number: string;
				label: { name: string };
			};
			anonSession?: { access_token?: string; expirationTime?: number };
			dehydratedState?: { queries?: BeatportQuery[] };
		};
	};
};

export type BeatportArtist = {
	name: string;
};

export type BeatportQuery = {
	queryKey: unknown[];
	state: { data?: { results?: BeatportTrack[] } };
};

export type BeatportTrack = {
	id?: number;
	name: string;
	mix_name?: string;
	remixers?: BeatportArtist[];
	artists?: BeatportArtist[];
	length_ms?: number;
};

export type BeatportTrackPage = {
	results: BeatportTrack[];
	count: number;
	next?: string | null;
};
