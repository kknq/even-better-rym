export const pages = {
	streamLinks: "/release/",
	streamAppLinks: "/",
	streamLinkIcons: "/",
	descriptorLinks: "/release/",
	trackTime: "/release/",
	trackRatingAverage: "/release/",
	catalogDiscographyShortcuts: "/release/",
	releaseLists: "/release/",
	trackTags: ["/release/", "/song/"],
	releaseComments: "/release/",
	releaseExpansion: "/release/",
	releaseTheme: "/release/",
	releaseSubmission: "/releases/ac",
	artistSubmission: "/artist/profile_ac",
	coverArt: "/images/upload",
	userReception: "/release/",
	whoSampled: "/release/",
	wikipedia: "/release/",
	discogsSearch: "/release/",
	albumIdCopy: "/release/",
	discogsCarousel: "/release/",
	streamLinkSubmission: "/submit_media_link",
	userCollection: "/collection",
	wishlistShuffle: ["/collection", "/~"],
	filmCollection: "/film_collection",
	userPage: "/~",
	deadTags: "/~",
	followStatus: ["/~", "/friends/", "/account/friends"],
	listComments: "/list/",
	voteHistoryGenres: "/rgenre/vote_history",
	voteHistoryDescriptors: "/rdescriptor/vote_history",
	streamLinkMissing: "/misc/media_link_you_know",
	searchBar: "/",
	searchFocus: "/",
	genreChartControls: "/genre/",
	artistSearchHint: "/artist/",
	artistTopSongs: "/artist/",
	artistTopReleases: "/artist/",
	artistIssueRatings: "/artist/",
	discographyProgress: "/artist/",
	discographySort: "/artist/",
	discographyFilters: "/artist/",
	discographyOrder: "/artist/",
	timeline: "/artist/",
	map: "/artist/",
	hideVotes: "/r",
	switchGenreDescriptor: "/r",
	hideRatings: "/",
	hideReviews: "/",
	hideCommentBoxes: "/release/",
	chartShortcuts: "/charts/",
	chartDateFilter: "/charts/",
	imageCropper: "/admin/imaq/crop",
} as const;

export type PageKey = keyof typeof pages;

export const pageLabels: Record<PageKey, string> = {
	streamLinks: "Suggested Streaming Links",
	streamAppLinks: "Open Streaming Links in Apps",
	streamLinkIcons: "Extension Streaming Icons",
	descriptorLinks: "Descriptor Links",
	trackTime: "Release Length to Hours Conversion",
	trackRatingAverage: "Suggested Rating Based on Track Average",
	catalogDiscographyShortcuts: "Artist Ratings by Same User Shortcut",
	releaseLists: "Load More or Less Release Lists",
	trackTags: "Track Genres and Descriptors (beta)",
	releaseComments: "Load All Release Comments",
	releaseExpansion: "Button to Expand Release Sections",
	releaseTheme: "Cover-Based Release Themes (beta)",
	releaseSubmission: "Release Submission Helper",
	artistSubmission: "Clear Buttons on Artist Submission",
	coverArt: "Cover Art Submission Helper",
	userReception: "User Reception",
	whoSampled: "WhoSampled Link",
	wikipedia: "Wikipedia Search",
	discogsSearch: "Discogs Search",
	albumIdCopy: "Click Album ID to Copy",
	discogsCarousel: "Discogs Release Image Carousel",
	streamLinkSubmission: "Media Links Submission Helper",
	userCollection: "Music Collection Enhancements",
	wishlistShuffle: "Wishlist Shuffle",
	filmCollection: "Film Collection Enhancements",
	userPage: "Profile Edit Boxes",
	deadTags: "Fix Dead Tags Link",
	followStatus: "Follow Status",
	listComments: "List Comment Enhancements",
	voteHistoryGenres: "Enhancements for Music and Film Genre Vote History",
	voteHistoryDescriptors: "Enhancements for Descriptor Vote History",
	streamLinkMissing: 'Filtering in "Media Link You Know" List',
	searchBar: "Search Bar Shortcuts",
	searchFocus: "Focus Search",
	genreChartControls: "Genre Chart Controls",
	artistSearchHint: "Artist Search Hint",
	artistTopSongs: "Replace Popular Songs with Top Songs",
	artistTopReleases: "Look up Artist's Top Main Releases",
	artistIssueRatings: "Artist Issue Ratings",
	discographyProgress: "Discography Progress",
	discographySort: "Keep Discography Sorting",
	discographyFilters: "Discography Filters",
	discographyOrder: "Discography Section Order",
	timeline: "Artist Timeline",
	map: "Artist Location Map",
	hideVotes: "Hide Votes on Genre/Descriptor Pages",
	switchGenreDescriptor: "Genre/Descriptor Switch Links",
	hideRatings: "Hide Ratings",
	hideReviews: "Hide Reviews",
	hideCommentBoxes: "Hide Comment Boxes",
	chartShortcuts: "Chart Shortcuts",
	chartDateFilter: "Chart Date Filter",
	imageCropper: "Image Cropper Controls",
};

export const featureGroups: readonly (readonly [string, readonly PageKey[]])[] =
	[
		["Global Modifiers", ["streamAppLinks", "streamLinkIcons"]],
		["Search and navigation", ["searchBar", "searchFocus"]],
		["Charts", ["genreChartControls", "chartShortcuts", "chartDateFilter"]],
		[
			"Release Page",
			[
				"streamLinks",
				"descriptorLinks",
				"switchGenreDescriptor",
				"trackTime",
				"trackRatingAverage",
				"catalogDiscographyShortcuts",
				"releaseLists",
				"trackTags",
				"releaseExpansion",
				"releaseTheme",
				"albumIdCopy",
				"releaseComments",
				"discogsCarousel",
				"userReception",
			],
		],
		[
			"Release Submission Tools",
			["imageCropper", "coverArt", "releaseSubmission", "streamLinkSubmission"],
		],
		["External reference links", ["whoSampled", "wikipedia", "discogsSearch"]],
		[
			"Library and user profiles",
			[
				"userCollection",
				"wishlistShuffle",
				"filmCollection",
				"userPage",
				"deadTags",
				"followStatus",
				"listComments",
				"streamLinkMissing",
				"voteHistoryGenres",
				"voteHistoryDescriptors",
			],
		],
		[
			"Artist profiles",
			[
				"artistSearchHint",
				"artistTopSongs",
				"artistTopReleases",
				"artistIssueRatings",
				"discographyProgress",
				"discographySort",
				"discographyFilters",
				"discographyOrder",
				"timeline",
				"map",
				"artistSubmission",
			],
		],
		[
			"Content visibility",
			["hideRatings", "hideReviews", "hideCommentBoxes", "hideVotes"],
		],
	] as const;

export const pageHints: Record<PageKey, string> = {
	streamLinks:
		"Automatically tries to search Spotify, Apple Music and other services to display missing links on release pages.",
	streamAppLinks:
		"Opens Spotify, Apple Music, Deezer, Tidal and Qobuz links in their apps instead of the browser on every page, including charts and the home page. Works with RYM's links and suggested streaming links. Choose services under Configure.",
	streamLinkIcons:
		"Replaces RYM's streaming link icons on every page with the extension's icons, matching suggested streaming links. Icon colors follow the Suggested Streaming Links settings.",
	descriptorLinks:
		"Turns each descriptor tag into a clickable link to the RYM top charts filtered by that descriptor.",
	trackTime:
		"Reformats the tracklist total length from MM:SS to H:MM:SS when the total exceeds one hour.",
	trackRatingAverage:
		"Shows your track-rating average and a suggested release rating rounded to the nearest half-star, with a button to apply it. Choose whether unrated tracks count as zero or are ignored.",
	catalogDiscographyShortcuts:
		"Adds shortcuts in a release's Ratings section to find the same artist in each user's collection.",
	releaseLists:
		"Sets how many lists a release page shows (RYM default is 16) and adds buttons to load the next page or all pages on the dedicated Lists page.",
	trackTags:
		"Shows accepted track genres and descriptors on release and song pages. Choose automatic or on-demand loading; results are cached for one week.",
	releaseComments:
		"Loads all release comments in batches with a random 750-850 ms pause between requests. Click Stop loading to stop the loop.",
	releaseExpansion:
		"Adds a floating button to expand or collapse issues, review text and credits. Configure whether to start expanded.",
	releaseTheme:
		"Themes release pages using their cover-art colors, in light and dark modes.",
	releaseSubmission:
		"Pre-fills the release submission form with data found on the provided page.",
	artistSubmission:
		"Adds clear buttons for artist profile dates and locations when submitting or editing profiles.",
	coverArt: "Adds download controls to the cover art upload page.",
	userReception:
		"Summarizes the release's rating distribution into a user reception meter and ranked categories.",
	whoSampled: "Adds a direct WhoSampled album link for the current release.",
	wikipedia:
		"Searches Wikipedia for the release, trying English first and other languages if no match is found.",
	discogsSearch:
		"Opens the matching issue on Discogs, or its master page if the issue is not found.",
	albumIdCopy: "Copies the Album ID to the clipboard when clicked.",
	discogsCarousel:
		"Adds an optional carousel of secondary Discogs release images to music release pages.",
	streamLinkSubmission:
		"Helps convert SoundCloud and Bandcamp links to embed codes and Tidal album links to a format RYM accepts.",
	userCollection:
		"Adds configurable filters, columns, and page-size controls to music collections.",
	wishlistShuffle:
		"Shuffles your wishlist from your profile or music collection.",
	filmCollection:
		"Adds configurable filters, columns, and page-size controls to film collections.",
	userPage:
		"Adds edit buttons for favorite artists and other comments on your profile.",
	deadTags: "Adds a link to dead tags page in your profile's tags tab.",
	followStatus:
		"Shows whether users follow you on profiles, in your friends list, and beside friends' activity and online status. Also marks which followers you follow back.",
	listComments:
		"Makes list comments wider and taller, improves readability, enlarges the editor, and adds top/bottom scroll controls.",
	voteHistoryGenres:
		"Adds history navigation and a searchable genre selector dropdown to music and film genre vote history pages.",
	voteHistoryDescriptors:
		"Adds history navigation and a searchable descriptor selector dropdown to the descriptor vote history page.",
	streamLinkMissing:
		'Adds filtering controls to the "Media Link You Know" submission list.',
	searchBar: "Adds shortcuts to the site-wide search bar.",
	searchFocus:
		"Press / to open and focus the site-wide search bar when not typing in another field.",
	genreChartControls:
		"Adds chart controls to music genre pages and film genre pages, and links film chart genres to their film genre pages.",
	artistSearchHint: "Shows the artist's search hint below their name",
	artistTopSongs:
		"Replaces the popularity-ranked song list on artist profiles with the all-time Top Songs chart.",
	artistTopReleases:
		"Adds a link to the artist's all-time top albums, EPs, mixtapes, and DJ mixes.",
	artistIssueRatings:
		"Shows your first rated issue and average rating for releases with multiple cataloged issues on artist pages.",
	discographyProgress:
		"Shows listening progress by release type and overall on artist pages. Configure which release types count toward overall coverage.",
	discographySort:
		"On artist pages, keeps your chosen discography sort when showing all releases in a section, and keeps expanded sections open after sorting.",
	discographyFilters:
		"Adds controls to hide soundtracks, remix and archival releases on artist pages.",
	discographyOrder:
		"On artist pages, shows discography sections in your preferred order, for example additional releases above singles.",
	timeline:
		"On artist pages, adds an inline timeline visualizing member activity and discography.",
	map: "On artist pages, adds an interactive map showing concert locations.",
	hideVotes:
		"On genre and descriptor pages adds toggle buttons to show or hide user votes.",
	switchGenreDescriptor:
		"Adds links to switch between a release's genre and descriptor pages.",
	hideRatings:
		"Hides ratings on supported pages with configurable page and release behavior.",
	hideReviews: "Hides review content on configurable supported pages.",
	hideCommentBoxes: "Hides comment boxes on release pages.",
	chartShortcuts:
		"Adds keyboard shortcuts for applying genre/descriptor matches, toggling sub-genre and 'must contain all' options, and updating the chart to chart pages.",
	chartDateFilter:
		"Adds month, day and custom date ranges to chart and genre-page date controls.",
	imageCropper: "Adds +/- 10 and 50 pixel controls to the image crop editor.",
};

// Page keys whose features are global and should not affect the toolbar icon
export const globalPageKeys = new Set<PageKey>([
	"searchBar",
	"searchFocus",
	"hideRatings",
	"hideReviews",
	"streamAppLinks",
	"streamLinkIcons",
]);
