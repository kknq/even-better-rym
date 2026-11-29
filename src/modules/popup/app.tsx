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
import { ReleaseThemeView } from "./release-theme-view";
import { ShortcutView } from "./shortcut-view";
import { StreamLinksView } from "./stream-links-view";
import { styles } from "./styles";
import { Toggle } from "./toggle";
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
	| "streamLinks"
	| "trackTags"
	| "discographyProgress"
	| "discographyOrder"
	| "userCollection"
	| "filmCollection";

const viewTitles: Record<View, string> = {
	features: "EvenBetterRYM",
	chartShortcuts: "Chart Shortcuts",
	hideRatings: "Hide Ratings",
	hideReviews: "Hide Reviews",
	hideVotes: "Hide Votes",
	referenceLinks: "External Reference Links",
	releaseTheme: "Cover-Based Release Themes (beta)",
	streamLinks: "Suggested Streaming Links",
	trackTags: "Track Genres and Descriptors (beta)",
	discographyProgress: "Discography Progress",
	discographyOrder: "Discography Section Order",
	userCollection: "Music Collection",
	filmCollection: "Film Collection",
};

const viewSubtitles: Record<View, string> = {
	features: "RateYourMusic Enhancements",
	chartShortcuts: "Customize keyboard shortcuts",
	hideRatings: "Configure visibility",
	hideReviews: "Configure visibility",
	hideVotes: "Configure visibility",
	referenceLinks: "Customize button colors",
	releaseTheme: "Customize release page backgrounds",
	streamLinks: "Customize streaming icon colors",
	trackTags: "Choose when to load",
	discographyProgress: "Choose overall coverage release types",
	discographyOrder: "Arrange artist page sections",
	userCollection: "Customize filters and columns",
	filmCollection: "Customize filters and columns",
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
			<nav aria-label="External links" style={styles.externalLinks}>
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
		case "releaseTheme":
			return <ReleaseThemeView onSettingsChange={onSettingsChange} />;
		case "trackTags":
			return <TrackTagsView onSettingsChange={onSettingsChange} />;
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
	if (features === null) {
		return (
			<main style={styles.list}>
				<LoadingIndicator />
			</main>
		);
	}

	return (
		<main style={styles.list}>
			{featureGroups.map(([label, keys]) => {
				const expanded = expandedGroups.has(label);
				return (
					<div key={label} style={styles.card}>
						<button
							type="button"
							aria-expanded={expanded}
							onClick={() => onToggleGroup(label)}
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
										key === "releaseTheme" ||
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
