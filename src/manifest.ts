import pkg from "../package.json";

const hostsArray = [
	"https://rateyourmusic.com/*",
	"https://*.spotify.com/*",
	"https://*.apple.com/*",
	"https://*.music.apple.com/*",
	"https://bandcamp.com/*",
	"https://*.bandcamp.com/*",
	"https://*.bcbits.com/*",
	"https://www.beatport.com/*",
	"https://*.beatport.com/*",
	"https://*.traxsource.com/*",
	"https://*.nts.live/*",
	"https://*.ntslive.co.uk/*",
	"https://*.mixcloud.com/*",
	"https://deezer.com/*",
	"https://www.deezer.com/*",
	"https://api.deezer.com/*",
	"https://*.dzcdn.net/*",
	"https://discogs.com/*",
	"https://*.discogs.com/*",
	"https://melon.com/*",
	"https://*.melon.com/*",
	"https://qobuz.com/*",
	"https://*.qobuz.com/*",
	"https://soundcloud.com/*",
	"https://api-v2.soundcloud.com/*",
	"https://tidal.com/*",
	"https://*.tidal.com/*",
	"https://youtube.com/*",
	"https://*.youtube.com/*",
	"https://youtu.be/*",
	"https://youtube.googleapis.com/*",
	"https://www.googleapis.com/*",
	"https://*.livemixtapes.com/*",
	"https://livemixtapes.com/*",
	"https://*.metal-archives.com/*",
	"https://metal-archives.com/*",
	"https://en.wikipedia.org/*",
	"https://www.wikidata.org/*",
	"https://musicbrainz.org/*",
	"https://nominatim.openstreetmap.org/*",
];

const spotifyPageErrors = {
	js: ["src/modules/spotify-search/page-errors.ts"],
	matches: ["https://open.spotify.com/search/*"],
	all_frames: true,
	run_at: "document_start",
	world: "MAIN",
} satisfies NonNullable<chrome.runtime.ManifestV3["content_scripts"]>[number];

const sharedManifest = {
	content_scripts: [
		spotifyPageErrors,
		{
			js: ["src/modules/spotify-search/main.ts"],
			matches: ["https://open.spotify.com/search/*"],
			all_frames: true,
			run_at: "document_start",
		},
		{
			js: ["src/modules/tidal-credits/main.ts"],
			matches: ["https://tidal.com/album/*/credits"],
			all_frames: true,
			run_at: "document_idle",
		},
		{
			js: ["src/modules/cover-art/main.ts"],
			matches: ["*://*.rateyourmusic.com/images/upload*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/release-submission/main.ts"],
			css: ["src/modules/release-submission/import-controls.css"],
			matches: ["*://*.rateyourmusic.com/releases/ac*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/artist-submission/main.ts"],
			matches: ["*://*.rateyourmusic.com/artist/profile_ac*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/search-bar/main.ts"],
			matches: ["*://*.rateyourmusic.com/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/search-focus/main.ts"],
			matches: ["*://*.rateyourmusic.com/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/hide-ratings/main.ts"],
			css: [
				"src/shared/visibility/bootstrap.css",
				"src/shared/visibility/artist-controls.css",
			],
			matches: ["*://*.rateyourmusic.com/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/hide-reviews/main.ts"],
			matches: ["*://*.rateyourmusic.com/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/hide-comment-boxes/main.ts"],
			matches: [
				"*://*.rateyourmusic.com/release/*",
				"*://*.rateyourmusic.com/film/*",
			],
			run_at: "document_start",
		},
		{
			js: ["src/modules/stream-link-missing/main.ts"],
			matches: ["*://*.rateyourmusic.com/misc/media_link_you_know*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/stream-link-submission/main.ts"],
			matches: ["*://*.rateyourmusic.com/submit_media_link*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/descriptor-links/main.ts"],
			matches: ["*://*.rateyourmusic.com/release/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/track-time/main.ts"],
			matches: ["*://*.rateyourmusic.com/release/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/track-rating-average/main.ts"],
			css: ["src/modules/track-rating-average/track-rating-average.css"],
			matches: ["*://*.rateyourmusic.com/release/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/catalog-discography-shortcuts/main.ts"],
			css: [
				"src/modules/catalog-discography-shortcuts/catalog-discography-shortcuts.css",
			],
			matches: ["*://*.rateyourmusic.com/release/*"],
			run_at: "document_idle",
		},
		{
			js: ["src/modules/release-lists/main.ts"],
			css: ["src/modules/release-lists/release-lists.css"],
			matches: ["*://*.rateyourmusic.com/release/*"],
			run_at: "document_idle",
		},
		{
			js: ["src/modules/track-tags/main.ts"],
			css: ["src/modules/track-tags/track-tags.css"],
			matches: [
				"*://*.rateyourmusic.com/release/*",
				"*://*.rateyourmusic.com/song/*",
			],
			run_at: "document_start",
		},
		{
			js: ["src/modules/release-comments/main.ts"],
			css: ["src/modules/release-comments/release-comments.css"],
			matches: ["*://*.rateyourmusic.com/release/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/release-expansion/main.ts"],
			matches: ["*://*.rateyourmusic.com/release/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/release-theme/main.ts"],
			css: ["src/modules/release-theme/release-theme.css"],
			matches: ["*://*.rateyourmusic.com/release/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/artist-search-hint/main.ts"],
			css: ["src/modules/artist-search-hint/artist-search-hint.css"],
			matches: ["*://*.rateyourmusic.com/artist/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/artist-top-songs/main.ts"],
			css: ["src/modules/artist-top-songs/artist-top-songs.css"],
			matches: ["*://*.rateyourmusic.com/artist/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/artist-top-releases/main.ts"],
			css: ["src/modules/artist-top-releases/artist-top-releases.css"],
			matches: ["*://*.rateyourmusic.com/artist/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/artist-issue-ratings/main.ts"],
			css: ["src/modules/artist-issue-ratings/artist-issue-ratings.css"],
			matches: ["*://*.rateyourmusic.com/artist/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/discography-progress/main.ts"],
			css: ["src/modules/discography-progress/discography-progress.css"],
			matches: ["*://*.rateyourmusic.com/artist/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/discography-sort/main.ts"],
			matches: ["*://*.rateyourmusic.com/artist/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/discography-filters/main.ts"],
			css: ["src/modules/discography-filters/discography-filters.css"],
			matches: ["*://*.rateyourmusic.com/artist/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/discography-order/main.ts"],
			matches: ["*://*.rateyourmusic.com/artist/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/timeline/main.ts"],
			css: ["src/modules/timeline/timeline.css", "src/modules/map/map.css"],
			matches: ["*://*.rateyourmusic.com/artist/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/stream-links/main.ts"],
			matches: ["*://*.rateyourmusic.com/release/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/stream-app-links/main.ts"],
			matches: ["*://*.rateyourmusic.com/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/stream-link-icons/main.ts"],
			matches: ["*://*.rateyourmusic.com/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/user-reception/main.ts"],
			css: ["src/modules/user-reception/user-reception.css"],
			matches: [
				"*://*.rateyourmusic.com/release/*",
				"*://*.rateyourmusic.com/film/*",
			],
			run_at: "document_start",
		},
		{
			js: ["src/modules/reference-links/main.ts"],
			css: ["src/modules/reference-links/reference-links.css"],
			matches: ["*://*.rateyourmusic.com/release/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/discogs-carousel/main.tsx"],
			css: ["src/modules/discogs-carousel/discogs-carousel.css"],
			matches: ["*://*.rateyourmusic.com/release/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/user-collection/main.ts"],
			css: [
				"src/modules/user-collection/collection.css",
				"src/shared/components/checkbox.css",
			],
			matches: [
				"*://*.rateyourmusic.com/collection*",
				"*://*.rateyourmusic.com/film_collection*",
			],
			run_at: "document_start",
		},
		{
			js: ["src/modules/wishlist-shuffle/main.ts"],
			css: ["src/modules/wishlist-shuffle/wishlist-shuffle.css"],
			matches: [
				"*://*.rateyourmusic.com/collection/*",
				"*://*.rateyourmusic.com/~*",
			],
			run_at: "document_start",
		},
		{
			js: ["src/modules/user-page/main.ts"],
			matches: ["*://*.rateyourmusic.com/~*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/dead-tags/main.ts"],
			css: ["src/modules/dead-tags/dead-tags.css"],
			matches: ["*://*.rateyourmusic.com/~*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/follow-status/main.ts"],
			css: ["src/modules/follow-status/follow-status.css"],
			matches: [
				"*://*.rateyourmusic.com/~*",
				"*://*.rateyourmusic.com/friends/*",
				"*://*.rateyourmusic.com/account/friends/*",
			],
			run_at: "document_start",
		},
		{
			js: ["src/modules/list-comments/main.ts"],
			css: ["src/modules/list-comments/list-comments.css"],
			matches: ["*://*.rateyourmusic.com/list/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/vote-history/genres.ts"],
			matches: [
				"*://*.rateyourmusic.com/rgenre/vote_history*",
				"*://*.rateyourmusic.com/rgenre/film_vote_history*",
			],
			run_at: "document_start",
		},
		{
			js: ["src/modules/vote-history/descriptors.ts"],
			matches: ["*://*.rateyourmusic.com/rdescriptor/vote_history*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/genre-chart-controls/main.ts"],
			css: [
				"src/modules/genre-chart-controls/film-controls.css",
				"src/modules/genre-chart-controls/music-genre-controls.css",
				"src/modules/chart-date-filter/chart-date-filter.css",
			],
			matches: [
				"*://*.rateyourmusic.com/charts/*/film/*",
				"*://*.rateyourmusic.com/film_genre/*",
				"*://*.rateyourmusic.com/genre/*",
			],
			run_at: "document_start",
		},
		{
			js: ["src/modules/hide-votes/main.ts"],
			matches: [
				"*://*.rateyourmusic.com/rgenre/*",
				"*://*.rateyourmusic.com/rdescriptor/*",
			],
			run_at: "document_idle",
		},
		{
			js: ["src/modules/switch-genre-descriptor/main.ts"],
			matches: [
				"*://*.rateyourmusic.com/rgenre/*",
				"*://*.rateyourmusic.com/rdescriptor/*",
			],
			run_at: "document_idle",
		},
		{
			js: ["src/modules/chart-shortcuts/main.ts"],
			matches: ["*://*.rateyourmusic.com/charts/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/chart-date-filter/main.ts"],
			css: ["src/modules/chart-date-filter/chart-date-filter.css"],
			matches: ["*://*.rateyourmusic.com/charts/*"],
			run_at: "document_start",
		},
		{
			js: ["src/modules/image-cropper/main.ts"],
			matches: ["*://*.rateyourmusic.com/admin/imaq/crop*"],
			run_at: "document_start",
		},
	],
	icons: {
		"16": "icons/sonemic-16.png",
		"48": "icons/sonemic-48.png",
		"128": "icons/sonemic-128.png",
	},
	permissions: [
		"storage",
		"downloads",
		"tabs",
		"scripting",
		"activeTab",
	] as chrome.runtime.ManifestPermissions[],
} satisfies Partial<chrome.runtime.ManifestBase>;

const browserAction = {
	default_title: "EvenBetterRYM",
	default_popup: "src/modules/popup/index.html",
};

const ManifestV2 = {
	...sharedManifest,
	background: {
		scripts: ["src/modules/background/index.ts"],
	},
	browser_action: browserAction,
	permissions: [
		...sharedManifest.permissions,
		...hostsArray,
		"webRequest",
		"webRequestBlocking",
	],
};

const ManifestV3 = {
	...sharedManifest,
	action: browserAction,
	background: {
		service_worker: "src/modules/background/index.ts",
	},
	host_permissions: hostsArray,
	permissions: [
		...sharedManifest.permissions,
		"offscreen",
		"browsingData",
		"webRequest",
		"declarativeNetRequestWithHostAccess",
	] satisfies chrome.runtime.ManifestPermissions[],
	minimum_chrome_version: "116",
};

export function getManifest(
	manifestVersion: number,
): chrome.runtime.ManifestV2 | chrome.runtime.ManifestV3 {
	const manifest = {
		author: pkg.author,
		description: pkg.description,
		name: pkg.displayName ?? pkg.name,
		version: pkg.version,
	};

	if (manifestVersion === 2) {
		return {
			...manifest,
			...ManifestV2,
			manifest_version: manifestVersion,
			browser_specific_settings: {
				gecko: {
					id: "{ccc663fe-bdb6-4bf1-a2fa-0c55849e29ad}",
					data_collection_permissions: {
						required: ["none"],
					},
				},
			},
		};
	}

	if (manifestVersion === 3) {
		return {
			...manifest,
			...ManifestV3,
			manifest_version: manifestVersion,
		};
	}

	throw new Error(
		`Missing manifest definition for manifestVersion ${manifestVersion}`,
	);
}
