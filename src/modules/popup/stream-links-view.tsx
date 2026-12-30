import { useEffect, useState } from "preact/hooks";

import {
	getStreamLinkSettings,
	type StreamLinkSettings,
	setStreamLinkSettings,
} from "~/shared/stream-links/settings";

import { StreamLinkColorSettings } from "./stream-link-color-settings";
import { styles } from "./styles";
import { Toggle } from "./toggle";

export function StreamLinksView({
	onSettingsChange,
}: Readonly<{ onSettingsChange: () => void }>) {
	const [settings, setSettings] = useState<StreamLinkSettings | null>(null);

	useEffect(() => {
		void getStreamLinkSettings().then(setSettings);
	}, []);

	const update = async (next: StreamLinkSettings) => {
		await setStreamLinkSettings(next);
		setSettings(next);
		onSettingsChange();
	};

	if (!settings) return <div style={styles.loading}>Loading...</div>;

	return (
		<main style={styles.list}>
			<div style={styles.card}>
				<div style={styles.groupHeader}>Link checks</div>
				<label style={styles.row}>
					<span id="stream-links-search-downvoted" style={styles.label}>
						Search again when RYM's link is voted down in your region
					</span>
					<Toggle
						checked={settings.searchDownvotedLinks}
						labelledBy="stream-links-search-downvoted"
						onChange={() =>
							void update({
								...settings,
								searchDownvotedLinks: !settings.searchDownvotedLinks,
							})
						}
					/>
				</label>
			</div>
			<StreamLinkColorSettings
				settings={settings}
				onChange={(next) => void update(next)}
			/>
		</main>
	);
}
