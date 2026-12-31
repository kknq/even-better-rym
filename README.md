# even-better-rym

A browser extension that adds quality-of-life improvements to [RateYourMusic](https://rateyourmusic.com). Forked from the original [better-rym](https://github.com/jgchk/better-rym) to keep things maintained and moving forward. Contributions welcome.

Kudos to [jgchk](https://github.com/jgchk) and all the beautiful people who maintained and improved it over the years.

## Features

Turn each feature on or off from the extension popup. Settings are grouped by purpose: Search and navigation, Charts, Release and submission tools, Release insights, External reference links, Library and user profiles, Artist profiles, and Content visibility.

Debug Options includes an off-by-default Extensive logging switch for additional console logs and locally stored Spotify failure diagnostics. Turning it off stops new diagnostic logs; previously saved diagnostics remain in extension storage.

---

### Suggested Streaming Links on Release Pages

Shows links to supported streaming services below the cover art. Existing RYM links are used first, otherwise, the extension looks for a matching release. Qobuz links that aren't available in your country are replaced with your country's version of the release when one exists.

Icons use service branding colors by default, with customizable colors for each service. You can switch them to gray icons of old style in the extension settings. Tidal follows the site theme by default, since its branding is black or white.

---

### Open Streaming Links in Apps

Opens Spotify, Apple Music, Deezer, Tidal and Qobuz links directly in their apps instead of the browser, on every page with streaming links, including charts and the home page. Works with both RYM's own links and suggested streaming links. Disabled by default. Choose which services open in their apps in the extension settings.

---

### Extension Streaming Icons

Replaces RYM's streaming link icons on every page with the extension's icons, so they match the suggested streaming links. Icon colors are shared with Suggested Streaming Links and can be changed from either feature's settings. Disabled by default.

---

### Release Submission Helper

Paste a supported music-service link to fill in a release submission faster. It can bring in release details and cover art, and adds handy buttons for dates, labels, catalogue numbers, track lengths, and credits.

Now can pre-fill data based on RYM's AlbumID!

---

### Cover Art Submission Helper

Download cover art from a supported service with a pasted link. The artwork source is filled in for you, too.

---

### User Reception

Adds a summary between the rating distribution and rating trend on release pages. Ratings are grouped into six reception categories and shown with a ranked breakdown plus a positive-reception meter ranging from Panned to Acclaim.

---

### Cover-Based Release Themes (beta)

Uses a release's cover-art color palette to theme its page. Disabled by default, enable it from the extension popup.

---

### WhoSampled Link

Adds a direct WhoSampled album link for the current release.

---

### Wikipedia Search

Adds a button to the right of the release title that searches Wikipedia using the album and artist names.

---

### Discogs Release Image Carousel

On music release pages, looks up the selected release issue on Discogs using its catalogue number and displays the matching secondary release images in a navigable carousel. The feature is enabled by default and can be disabled from the extension popup. Requests use Discogs' public API; releases without matching secondary images show an empty state.

---

### Descriptor Links on Release Pages

Makes descriptors clickable so you can explore charts for each one.

---

### Genre Chart Controls

Adds chart type, release type, and date controls to music genre pages; adds chart controls to film genre pages; and links film-chart genres to their corresponding film genre pages. The year chooser is generated from the current year, so it stays up to date automatically.

---

### Chart Date Filter

Choose a month, day or date range using a calendar or manual entry on the Charts pages. If Genre Chart Controls is enabled also adds this to those.

---

### Track Time Conversion on Release Pages

Displays album lengths over an hour in a clearer hours-and-minutes format.

---

### Track Genres and Descriptors (beta)

Shows accepted track genres and descriptors on release and song pages when the displayed tracklist matches the voting page. Enable the feature in the extension popup and optionally choose to load results only when you click a button. Scenes, movements, and their descendants are hidden by default unless they are also genres. Enable **Display scenes and movements** in the feature settings to include them. Requests are spaced out, and results are cached for one week.

---

### Track Rating Average

Shows the average of your track ratings and a suggested release rating rounded to the nearest half-star. By default unrated tracks count as zero, you can configure to ignore them instead. The average updates as you edit. Click **Set release rating** to apply the suggestion. Disabled by default, enable it under **Release Page** in the extension popup.

---

### Artist Ratings by Same User Shortcut

Click **[A]** next to a user in a release's Ratings section to see how they rated other releases by that artist. Enabled by default.

---

### Load More or Less Release Lists

Choose how many lists a release page shows (0–150, default 16 like RYM; 0 hides the lists but keeps the heading and **See all** link). Lists beyond the 16 RYM shows are loaded from the release's Lists page. On the Lists page you can click **Load 50 more** to add the next page without losing the ones already displayed or **Load all** to add every remaining page one at a time with a random 750-850 ms pause between requests. Click **Stop loading** to stop after the current request. Enable it under **Release Page** in the extension popup, then click **Configure** to set the count.

---

### Button to Expand Release Sections

Adds a themed floating button to expand or collapse issues, review text and credits on release pages. Disabled by default. Turn on **Start expanded** to open them automatically.

### Load All Release Comments

Adds a **Load all comments** button beside the Comments heading on release pages. Loads batches one at a time with a random 750-850 ms pause between requests and stops if loading stalls. Click **Stop loading** to prevent further requests; any in-flight request can finish. This does not guarantee avoiding site rate limits.

---

### Media Links Submission Helper

Helps turn supported music-service links into embed codes and automatically converts new Tidal album links to a format RYM accepts.

---

### Music/Film Collection Enhancements

Adds search, ownership, and rating filters to music and film collections. Music collections also support release-type and format filters, custom columns, and alternate views. Use the rating buttons for a single score or **Use Range** for a range.

The three-dot menu lets you choose which filters to show and, for music, select and reorder columns. You can also choose a preset or custom number of items per page. Settings are saved and shared with the extension popup, separately for music and film.

---

### Wishlist Shuffle

Shuffle your own wishlist from its collection page or your profile's wishlist tab. The shuffle temporarily opens a large collection page; use your browser's Back button to return to the previous view.

---

### Profile Edit Boxes

Lets you edit your favorite artists and other comments directly from your profile page.

### Fix Dead Tags Link

Adds a link to dead tags page in your profile's tags tab.

---

### Follow Status

Shows **follows you** in green or **does not follow you** in muted red at the bottom of other users' profile details and beneath names in your friends list. Your followers list is cached for one minute.

In your Followers list, ticks and crosses show which users you follow back, with a nearby legend explaining the icons.

On the friends' recent activity page, green ticks and muted-red crosses beside nicknames show the same status in recently updated activity and the online/offline list.

---

### List Comment Enhancements

Makes list comments larger and easier to read, with resizable panels, a bigger editor, and **Top/Bottom** scroll buttons.

---

### Enhancements for Genre Vote History

Adds an easy genre picker and keeps your view settings when moving between pages.

---

### Enhancements for Descriptor Vote History

Adds an easy descriptor picker and keeps your view settings when moving between pages.

---

### Media Link You Know Filters

Adds filters and search to the list of releases missing streaming links.

---

### Artist Search Hint

Shows RYM's short artist search hint as a subtitle directly below the artist name (initial placement).

---

### Replace Popular Songs with Top Songs

Replaces the popularity-ranked song list on artist profiles with the artist's all-time Top Songs chart. Results are cached for a week. Disabled by default.

---

### Look up Artist's Top Main Releases

Adds a button beside the discography tabs to open the artist's all-time chart of albums, EPs, mixtapes and DJ mixes. Check **Also include AKAs, bands and related artists** to add the aliases, bands and related artists listed on the profile.

---

### Artist Issue Ratings

Shows your first rated issue and average rating for releases with multiple cataloged issues, alongside the catalog count. Click to see the individual issues. Issue details are cached for 30 seconds.

---

### Artist Timeline

Adds a timeline showing group members' activity and releases. Artist pages with shows also include a map of concert locations.

---

### Discography Progress

Tracks rated and listened releases by category and overall. Choose which categories count in the extension popup; albums, EPs and mixtapes are included by default. Optionally hide overall coverage when it is zero or exclude releases hidden by Discography Filters. Release data is cached for an hour.

---

### Keep Discography Sorting

Keeps your chosen discography sort when you show all releases in a section, and keeps expanded sections open when you change the sort.

---

### Discography Filters

Adds checkboxes to hide soundtracks, remix releases and archival releases on artist pages. Your choices apply across all the artist pages.

---

### Discography Section Order

Shows artist discography sections in your preferred order, for example additional releases above singles. Drag sections or use the arrows in the extension popup. A custom order enables reordering automatically; returning to RYM's default order disables it.

---

### Clear Buttons on Artist Submission

Adds **clear date** buttons for birth/formation and death/disbandment dates plus **clear location** buttons for origin, current, and relevant locations when submitting or editing an artist profile.

---

### Search Bar Shortcuts

Lets you use RYM markup, such as `[Artist67]` or `[Album42]`, to go straight to a page from the search bar.

---

### Focus Search

Press `/` to open and focus RYM's search bar from any page, without adding `/` to the query.

---

### Hide Votes on Genre and Descriptor Pages

Lets you show or hide user votes on genre and descriptor pages. Configure genre and descriptor votes independently to start hidden or shown.

---

### Genre/Descriptor Switch Links

Adds links on release genre and descriptor pages to switch between their genre and descriptor views.

---

### Hide Ratings

Hides community rating values while preserving page layout. Configure the supported pages and whether ratings are hidden only until you rate a release or at all times; a toggle reveals them on demand.

Release and film visibility buttons appear inline with Rate/Catalog by default, wrapping individually on smaller screens. Switch to a separate section in the rating or review settings; this shared layout preference applies to both controls.

- **Release pages** (`/release/*`, `/film/*`) — Ratings remain visible when you have rated the release; otherwise, averages, rankings, review ratings, and track scores are hidden.
- **Artist pages** (`/artist/*`) — Ratings remain visible only for releases you have rated. Lazy-loaded discography entries follow the current toggle state.
- **Charts, homepage, and new releases** — Available rating values are hidden because the page does not provide per-release rating status for the current user.
- **Automatic Recommendations** (`/recommendations/*`)
- **Labels and individual classifiers** (`/label/*`, `/classifiers/<name>/`) — Scores and rating bars start hidden, with a floating control to reveal them.
- **Profiles, collections, and collection reviews** — Ratings remain visible for your own pages and are hidden on other users' pages.

---

### Hide Reviews

Hides review text on supported release, film, collection, profile, review, and homepage views. Configure the covered pages, whether reviews stay visible after rating a release, and when friends' reviews remain visible. Per-page controls let you reveal reviews when needed.

---

### Hide Comment Boxes

Hides comment boxes on music release and film pages.

---

### Chart Shortcuts

On the chart-builder page (`/charts/`), adds keyboard shortcuts to the genre/descriptor search field so you can build a chart query without touching the mouse - e.g. type a genre, then press a shortcut to include or exclude it, toggle its sub-genres, or require all selected terms to match. A "Show shortcut hints" toggle next to the search field lists every current shortcut and what it does.

The default modifier is Control on macOS and Alt elsewhere - Ctrl+letter (and Ctrl+1-8, which switches tabs in Chrome/Firefox) is heavily claimed by browser/OS shortcuts on Windows/Linux. Every shortcut is fully customizable:

- In the extension popup, click **Customize shortcuts** next to the Chart Shortcuts toggle to open the shortcut editor.
- Click the **+** next to any action to record a new key combo - just press the keys you want. Shortcuts must include Ctrl, Alt, or Cmd, so they don't interfere with typing in the search field.
- Click **×** on an existing combo to remove it. An action can have more than one combo bound to it.
- If a combo is already used by another action, the editor tells you which one, rather than silently overwriting it.
- **Reset all to defaults** restores every shortcut to its original binding.
- Rebinding takes effect immediately on any chart page you already have open - no refresh needed.
- Your custom shortcuts persist across browser restarts.

---

## Development

### Prerequisites

```sh
npm install
```

### Environment Variables

Create a `.env` file in the project root. The following variables are required for Spotify, Tidal, Discgos and YouTube features to work:

```
VITE_SPOTIFY_ID=
VITE_SPOTIFY_SECRET=
VITE_TIDAL_ID=
VITE_TIDAL_SECRET=
VITE_YOUTUBE_KEY=
VITE_DISCOGS_KEY=
VITE_DISCOGS_SECRET=
```

### Manifest Version

The extension supports both Manifest V2 and V3. Set the `MANIFEST_VERSION` environment variable to switch between them (defaults to V3):

```
MANIFEST_VERSION=2
```

For Firefox submissions, build with `MANIFEST_VERSION=2 npm run build`, then run
`npx web-ext lint --source-dir dist` (or `npx addons-linter dist` to run the
underlying validator directly). The build removes Chromium-only offscreen
APIs from the Firefox bundle; Firefox uses its background document instead.

### Commands

### Git Hooks

Husky installs the repository's pre-commit hooks through the `prepare` script.

#### Watch mode (recommended for development)

Rebuilds the extension on every file change. After each rebuild, reload the extension in your browser's extension manager and refresh the page.

```sh
npm run watch
```

#### HMR mode

Applies changes inline without a full rebuild. Only works in Chromium-based browsers and can have issues with CORS.

```sh
npm run dev
```

> Manifest V3 HMR requires Chromium >= 110.0.5480.0.

#### Production build

```sh
npm run build
```

### Loading the Extension in a Browser

Build the extension, then launch it from `dist/` in a browser for testing:

```sh
npm run serve:chrome
```

```sh
npm run serve:firefox
```

### Data Refresh Scripts

The `scripts` directory contains a Python script that refreshes `src/modules/vote-history/data/genres.ts` and `src/modules/vote-history/data/descriptors.ts`. Download the HTML data from [genre history](https://rateyourmusic.com/admin/queue/hq/profile_history?type=h&context=p&showall=1) and [descriptor history](https://rateyourmusic.com/admin/queue/hq/profile_history?type=d&context=p&showall=1), then run:

```sh
npm run refresh-all
```

This updates the TypeScript data files and writes text exports to the ignored `scripts/output/` directory.

### Other commands

```sh
npm run lint     # biome check (format + lint), tsc --noEmit, and ESLint (type-aware TS rules)
npm run format   # Auto-format with Biome
npm test         # Run unit tests with Vitest
```

## Project Structure

```
src/
  manifest.ts              # Extension manifest definition
  shared/                  # Code shared across all modules
    pages.ts               # Page URL patterns, labels, and global page key set (pure data, no I/O)
    page-settings.ts       # Module enablement helpers and runModule orchestrator
    chart-shortcuts/       # Reusable chart shortcut bindings, actions, and settings
    release-data.ts        # Release issue details and supported release paths
    release-title.ts       # Release title and artist extraction
    use-release-info.ts    # useReleaseInfo hook (shared by cover-art and release-submission)
    components/            # Shared Preact components (ServiceLinkForm, ServiceSelector, etc.)
    icons/                 # Generic icons
    services/              # Per-service clients
      applemusic/          # icon.tsx, icon-found.tsx, icon-notfound.tsx co-located here
      bandcamp/
      beatport/
      deezer/
      discogs/
      livemixtapes/
      melon/
      metalarchives/
      qobuz/
      soundcloud/
      spotify/
      tidal/
      youtube/
      index.ts             # SERVICES, SEARCHABLES, RESOLVABLES, EMBEDDABLES arrays
      types.ts             # Service, Searchable, Resolvable, Embeddable types
    utils/                 # DOM helpers, storage, cache, messaging, fetch wrappers, etc.
      messaging.ts         # Background messaging types, codecs, and sendBackgroundMessage (flat file)
    visibility/            # Shared rating and review policies, session state, and bootstrap CSS
  modules/                 # One directory per feature
    background/            # Service worker (message routing, tab icon management)
    popup/                 # Extension popup (feature toggle UI)
    chart-shortcuts/
    cover-art/
    descriptor-links/
    discogs-carousel/
    genre-chart-controls/
    hide-comment-boxes/
    hide-ratings/
    hide-reviews/
    hide-votes/
    image-cropper/
    map/
    reference-links/
    release-submission/
    search-bar/
    stream-link-missing/
    stream-link-submission/
    stream-links/
    switch-genre-descriptor/
    timeline/
    track-time/
    user-collection/
    user-page/
    user-reception/
    vote-history/
```

Most page modules follow this pattern:

- `main.ts` or `main.tsx` - entry point that uses `runModule("key", callback)` from `~/shared/page-settings` to guard execution behind the feature toggle.
- `app.ts` / `app.tsx` or feature-specific files - the logic or root Preact component for the feature.

Service icons are co-located with their service (`services/spotify/icon.tsx`, `icon-found.tsx`, `icon-notfound.tsx`) rather than in a flat shared icons directory. Only generic UI icons (check, loader, x, info) live in `shared/icons/`.

## Credits

Forked from the original [better-rym](https://github.com/jgchk/better-rym) by [jgchk](https://github.com/jgchk). Thanks to all contributors over the years.

Refer to [@samrum/vite-plugin-web-extension](https://github.com/samrum/vite-plugin-web-extension) for build plugin documentation, and [Vite](https://vitejs.dev/config/) for general configuration reference.

## Disclosures

When enabled, suggested links can automatically send the current release’s artist and title to third-party services. Reference searches and release-image lookups may also send artist, title or catalogue number.

This application uses Discogs’ API but is not affiliated with, sponsored or endorsed by Discogs. ‘Discogs’ is a trademark of Zink Media, LLC.

Release lookups and imports can use Deezer data: [Deezer’s developer terms](https://developers.deezer.com/termsofuse)

This application uses YouTube API Services. See the [YouTube Terms of Service](https://www.youtube.com/t/terms) and [Google Privacy Policy](https://policies.google.com/privacy).

The shows map can use OpenStreetMap’s Nominatim service to locate cities. Geocoding data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
