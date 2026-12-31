import { useEffect, useState } from "preact/hooks";
import browser from "webextension-polyfill";

import { getAllModulesEnabled, setModuleEnabled } from "~/shared/page-settings";
import type { PageKey } from "~/shared/pages";
import { featureGroups, pageHints, pageLabels } from "~/shared/pages";

import { CollectionView } from "./collection-view";
import { DebugOptions } from "./debug-options";
import { DiscographyOrderView } from "./discography-order-view";
import { DiscographyProgressView } from "./discography-progress-view";
import { ReferenceLinksView } from "./reference-links-view";
import { ReleaseSubmissionView } from "./release-submission-view";
import { ReleaseThemeView } from "./release-theme-view";
import { ShortcutView } from "./shortcut-view";
import { StreamAppLinksView } from "./stream-app-links-view";
import { StreamLinkIconsView } from "./stream-link-icons-view";
import { StreamLinksView } from "./stream-links-view";
import { styles } from "./styles";
import { Toggle } from "./toggle";
import { TrackRatingAverageView } from "./track-rating-average-view";
import { TrackTagsView } from "./track-tags-view";
import { RatingVisibilityView, ReviewVisibilityView } from "./visibility-view";
import { VoteVisibilityView } from "./vote-visibility-view";

type FeatureState = Record<PageKey, boolean>;
type View =
	| "features"
	| "chartShortcuts"
	| "hideRatings"
	| "hideReviews"
	| "hideVotes"
	| "referenceLinks"
	| "releaseTheme"
	| "releaseSubmission"
	| "streamLinks"
	| "streamAppLinks"
	| "streamLinkIcons"
	| "trackRatingAverage"
	| "trackTags"
	| "discographyProgress"
	| "discographyOrder"
	| "userCollection"
	| "filmCollection"
	| "disclosures";

const viewTitles: Record<View, string> = {
	features: "EvenBetterRYM",
	chartShortcuts: "Chart Shortcuts",
	hideRatings: "Hide Ratings",
	hideReviews: "Hide Reviews",
	hideVotes: "Hide Votes",
	referenceLinks: "External Reference Links",
	releaseTheme: "Cover-Based Release Themes (beta)",
	releaseSubmission: "Release Submission Helper",
	streamLinks: "Suggested Streaming Links",
	streamAppLinks: "Open Streaming Links in Apps",
	streamLinkIcons: "Extension Streaming Icons",
	trackRatingAverage: "Suggested Rating Based on Track Average",
	trackTags: "Track Genres and Descriptors (beta)",
	discographyProgress: "Discography Progress",
	discographyOrder: "Discography Section Order",
	userCollection: "Music Collection",
	filmCollection: "Film Collection",
	disclosures: "Disclosures",
};

const viewSubtitles: Record<View, string> = {
	features: "RateYourMusic Enhancements",
	chartShortcuts: "Customize keyboard shortcuts",
	hideRatings: "Configure visibility",
	hideReviews: "Configure visibility",
	hideVotes: "Configure visibility",
	referenceLinks: "Customize button colors",
	releaseTheme: "Customize release page backgrounds",
	releaseSubmission: "Customize import options",
	streamLinks: "Customize streaming icon colors",
	streamAppLinks: "Choose services to open in their apps",
	streamLinkIcons: "Customize streaming icon colors",
	trackRatingAverage: "Choose how unrated tracks count",
	trackTags: "Choose when to load",
	discographyProgress: "Choose overall coverage release types",
	discographyOrder: "Arrange artist page sections",
	userCollection: "Customize filters and columns",
	filmCollection: "Customize filters and columns",
	disclosures: "Third-party notices",
};

export function App() {
	const [view, setView] = useState<View>("features");
	const [features, setFeatures] = useState<FeatureState | null>(null);
	const [expandedGroups, setExpandedGroups] = useState<Set<string>>(
		() => new Set(),
	);
	const [needsReload, setNeedsReload] = useState(false);

	useEffect(() => {
		void getAllModulesEnabled().then(setFeatures);
	}, []);

	const toggle = async (key: PageKey) => {
		if (!features) return;
		const next = !features[key];
		await setModuleEnabled(key, next);
		setFeatures((prev) => prev && { ...prev, [key]: next });
		setNeedsReload(true);
	};

	const toggleGroup = (label: string) => {
		setExpandedGroups((current) => {
			const next = new Set(current);
			if (next.has(label)) next.delete(label);
			else next.add(label);
			return next;
		});
	};

	return (
		<div style={styles.root}>
			<header style={styles.header}>
				{view !== "features" ? (
					<button
						type="button"
						onClick={() => setView("features")}
						style={styles.backButton}
						aria-label="Back"
						title="Back"
					>
						←
					</button>
				) : (
					<img
						src={browser.runtime.getURL("icons/sonemic-48.png")}
						width={28}
						height={28}
						alt=""
						style={styles.logo}
					/>
				)}
				<div>
					<div style={styles.title}>{viewTitles[view]}</div>
					<div style={styles.subtitle}>{viewSubtitles[view]}</div>
				</div>
			</header>
			{needsReload && (
				<div style={styles.reloadNotice}>
					<span>
						Reload the current page if this change does not apply immediately.
					</span>
					<button
						type="button"
						onClick={() => setNeedsReload(false)}
						aria-label="Dismiss reload notice"
						style={styles.reloadNoticeDismiss}
					>
						×
					</button>
				</div>
			)}
			<SettingsContent
				view={view}
				features={features}
				expandedGroups={expandedGroups}
				onSettingsChange={() => setNeedsReload(true)}
				onToggleGroup={toggleGroup}
				onToggleFeature={toggle}
				onChangeView={setView}
			/>
			<footer style={styles.externalLinks}>
				<nav aria-label="External links" style={styles.externalLinkGroup}>
					<a
						href="https://github.com/kknq/even-better-rym"
						target="_blank"
						rel="noreferrer"
						style={styles.externalLink}
					>
						<ExternalLinkIcon kind="github" />
						GitHub
					</a>
					<span aria-hidden="true">|</span>
					<a
						href="https://rateyourmusic.com/list/kknq/evenbetterrym-browser-extension/"
						target="_blank"
						rel="noreferrer"
						style={styles.externalLink}
					>
						<ExternalLinkIcon kind="rym" />
						RYM List
					</a>
					<span aria-hidden="true">|</span>
					<a
						href="https://ko-fi.com/kknqqq"
						target="_blank"
						rel="noreferrer"
						style={styles.externalLink}
					>
						<ExternalLinkIcon kind="kofi" />
						Donate
					</a>
				</nav>
				<span aria-hidden="true">|</span>
				<button
					type="button"
					onClick={() => setView("disclosures")}
					style={styles.disclosuresButton}
				>
					<svg
						aria-hidden="true"
						focusable="false"
						width={14}
						height={14}
						viewBox="0 0 16 16"
						fill="none"
						stroke="currentColor"
						strokeWidth="1.25"
						strokeLinecap="round"
						strokeLinejoin="round"
						style={styles.externalLinkIcon}
					>
						<path d="M3 1.5h6l4 4v9H3z" />
						<path d="M9 1.5v4h4" />
						<path d="M5.5 8h5M5.5 10.5h5" />
					</svg>
					Disclosures
				</button>
			</footer>
		</div>
	);
}

function ExternalLinkIcon({
	kind,
}: Readonly<{ kind: "github" | "rym" | "kofi" }>) {
	return (
		<img
			src={browser.runtime.getURL(
				kind === "rym" ? "icons/sonemic-16.png" : `icons/${kind}.svg`,
			)}
			width={14}
			height={14}
			alt=""
			style={styles.externalLinkIcon}
		/>
	);
}

function SettingsContent({
	view,
	features,
	expandedGroups,
	onSettingsChange,
	onToggleGroup,
	onToggleFeature,
	onChangeView,
}: Readonly<{
	view: View;
	features: FeatureState | null;
	expandedGroups: Set<string>;
	onSettingsChange: () => void;
	onToggleGroup: (label: string) => void;
	onToggleFeature: (key: PageKey) => Promise<void>;
	onChangeView: (view: View) => void;
}>) {
	switch (view) {
		case "disclosures":
			return <DisclosuresView />;
		case "discographyProgress":
			return <DiscographyProgressView />;
		case "discographyOrder":
			return <DiscographyOrderView />;
		case "userCollection":
		case "filmCollection":
			return (
				<CollectionView
					kind={view === "userCollection" ? "music" : "film"}
					onSettingsChange={onSettingsChange}
				/>
			);
		case "chartShortcuts":
			return <ShortcutView onSettingsChange={onSettingsChange} />;
		case "referenceLinks":
			return <ReferenceLinksView onSettingsChange={onSettingsChange} />;
		case "streamLinks":
			return <StreamLinksView onSettingsChange={onSettingsChange} />;
		case "streamAppLinks":
			return <StreamAppLinksView onSettingsChange={onSettingsChange} />;
		case "streamLinkIcons":
			return <StreamLinkIconsView onSettingsChange={onSettingsChange} />;
		case "releaseTheme":
			return <ReleaseThemeView onSettingsChange={onSettingsChange} />;
		case "releaseSubmission":
			return <ReleaseSubmissionView onSettingsChange={onSettingsChange} />;
		case "trackTags":
			return <TrackTagsView onSettingsChange={onSettingsChange} />;
		case "trackRatingAverage":
			return <TrackRatingAverageView onSettingsChange={onSettingsChange} />;
		case "hideRatings":
			return <RatingVisibilityView onSettingsChange={onSettingsChange} />;
		case "hideReviews":
			return <ReviewVisibilityView onSettingsChange={onSettingsChange} />;
		case "hideVotes":
			return <VoteVisibilityView onSettingsChange={onSettingsChange} />;
		default:
			return (
				<FeatureList
					features={features}
					expandedGroups={expandedGroups}
					onToggleGroup={onToggleGroup}
					onToggleFeature={onToggleFeature}
					onChangeView={onChangeView}
				/>
			);
	}
}

function DisclosuresView() {
	return (
		<main style={styles.list}>
			<section style={styles.card}>
				<h2 style={styles.disclosureHeading}>External lookups</h2>
				<p style={styles.disclosureText}>
					When enabled, suggested links can automatically send the current
					release’s artist and title to third-party services. Reference searches
					and release-image lookups may also send artist, title or catalogue
					number.
				</p>
			</section>
			<section style={styles.card}>
				<h2 style={styles.disclosureHeading}>Discogs</h2>
				<p style={styles.disclosureText}>
					This application uses Discogs’ API but is not affiliated with,
					sponsored or endorsed by Discogs. ‘Discogs’ is a trademark of Zink
					Media, LLC.
				</p>
			</section>
			<section style={styles.card}>
				<h2 style={styles.disclosureHeading}>Deezer</h2>
				<p style={styles.disclosureText}>
					Release lookups and imports can use Deezer data:{" "}
					<a
						href="https://developers.deezer.com/termsofuse"
						target="_blank"
						rel="noreferrer"
						style={styles.disclosureLink}
					>
						Deezer’s developer terms
					</a>{" "}
				</p>
			</section>
			<section style={styles.card}>
				<h2 style={styles.disclosureHeading}>YouTube</h2>
				<p style={styles.disclosureText}>
					This application uses YouTube API Services. See the{" "}
					<a
						href="https://www.youtube.com/t/terms"
						target="_blank"
						rel="noreferrer"
						style={styles.disclosureLink}
					>
						YouTube Terms of Service
					</a>{" "}
					and{" "}
					<a
						href="https://policies.google.com/privacy"
						target="_blank"
						rel="noreferrer"
						style={styles.disclosureLink}
					>
						Google Privacy Policy
					</a>
					.
				</p>
			</section>
			<section style={styles.card}>
				<h2 style={styles.disclosureHeading}>OpenStreetMap</h2>
				<p style={styles.disclosureText}>
					The shows map can use OpenStreetMap’s Nominatim service to locate
					cities. Geocoding data ©{" "}
					<a
						href="https://www.openstreetmap.org/copyright"
						target="_blank"
						rel="noreferrer"
						style={styles.disclosureLink}
					>
						OpenStreetMap contributors
					</a>
					.
				</p>
			</section>
		</main>
	);
}

function FeatureList({
	features,
	expandedGroups,
	onToggleGroup,
	onToggleFeature,
	onChangeView,
}: Readonly<{
	features: FeatureState | null;
	expandedGroups: Set<string>;
	onToggleGroup: (label: string) => void;
	onToggleFeature: (key: PageKey) => Promise<void>;
	onChangeView: (view: View) => void;
}>) {
	const [search, setSearch] = useState("");
	const query = search.trim().toLocaleLowerCase();
	const groups = featureGroups
		.map(
			([label, keys]) =>
				[
					label,
					keys.filter((key) =>
						`${pageLabels[key]} ${pageHints[key]}`
							.toLocaleLowerCase()
							.includes(query),
					),
				] as const,
		)
		.filter(([, keys]) => keys.length > 0);
	if (features === null) {
		return (
			<main style={styles.list}>
				<LoadingIndicator />
			</main>
		);
	}

	return (
		<main style={styles.list}>
			<input
				type="search"
				aria-label="Search settings"
				placeholder="Search settings"
				value={search}
				onInput={(event) => setSearch(event.currentTarget.value)}
				style={{
					boxSizing: "border-box",
					width: "100%",
					padding: "8px",
					marginBottom: "8px",
				}}
			/>
			{query && groups.length === 0 && <p role="status">No settings found.</p>}
			{groups.map(([label, keys]) => {
				const expanded = !!query || expandedGroups.has(label);
				return (
					<div key={label} style={styles.card}>
						<button
							type="button"
							aria-expanded={expanded}
							onClick={() => {
								if (!query) onToggleGroup(label);
							}}
							style={styles.groupHeader}
						>
							<span>{label}</span>
							<span aria-hidden="true">{expanded ? "⌄" : "›"}</span>
						</button>
						{expanded &&
							keys.map((key, i) => (
								<label
									key={key}
									style={{
										...styles.row,
										...(i < keys.length - 1 ? styles.rowDivider : {}),
									}}
								>
									<span style={styles.label}>
										{pageLabels[key]}
										<span class="ebr-hint">{pageHints[key]}</span>
									</span>
									{key === "chartShortcuts" && (
										<button
											type="button"
											onClick={() => onChangeView("chartShortcuts")}
											style={styles.customizeButton}
										>
											Customize shortcuts
										</button>
									)}
									{(key === "hideRatings" ||
										key === "hideReviews" ||
										key === "hideVotes" ||
										key === "whoSampled" ||
										key === "wikipedia" ||
										key === "discogsSearch" ||
										key === "streamLinks" ||
										key === "streamAppLinks" ||
										key === "streamLinkIcons" ||
										key === "releaseTheme" ||
										key === "releaseSubmission" ||
										key === "trackRatingAverage" ||
										key === "trackTags" ||
										key === "discographyProgress" ||
										key === "discographyOrder" ||
										key === "userCollection" ||
										key === "filmCollection") && (
										<button
											type="button"
											onClick={() =>
												onChangeView(
													key === "whoSampled" ||
														key === "wikipedia" ||
														key === "discogsSearch"
														? "referenceLinks"
														: key,
												)
											}
											style={styles.customizeButton}
										>
											Configure
										</button>
									)}
									{key !== "discographyOrder" && (
										<Toggle
											checked={features[key]}
											onChange={() => void onToggleFeature(key)}
										/>
									)}
								</label>
							))}
					</div>
				);
			})}
			{!query && (
				<div style={styles.card}>
					<button
						type="button"
						aria-expanded={expandedGroups.has("Debug Options")}
						onClick={() => onToggleGroup("Debug Options")}
						style={styles.groupHeader}
					>
						<span>Debug Options</span>
						<span aria-hidden="true">
							{expandedGroups.has("Debug Options") ? "⌄" : "›"}
						</span>
					</button>
					{expandedGroups.has("Debug Options") && <DebugOptions />}
				</div>
			)}
		</main>
	);
}

function LoadingIndicator() {
	return (
		<output style={styles.loading}>
			<span aria-hidden="true">⏳</span>
			<span>Loading settings…</span>
		</output>
	);
}

export { Toggle } from "./toggle";
