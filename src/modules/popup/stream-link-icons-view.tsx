import { useEffect, useState } from "preact/hooks";

import {
	getStreamLinkSettings,
	type StreamLinkSettings,
	setStreamLinkSettings,
} from "~/shared/stream-links/settings";

import { StreamLinkColorSettings } from "./stream-link-color-settings";
import { styles } from "./styles";

export function StreamLinkIconsView({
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
			<StreamLinkColorSettings
				settings={settings}
				onChange={(next) => void update(next)}
			/>
		</main>
	);
}
