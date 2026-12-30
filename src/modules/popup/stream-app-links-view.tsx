import { useEffect, useState } from "preact/hooks";

import { SERVICES } from "~/shared/services";
import {
	type AppLinkSettings,
	getAppLinkSettings,
	setAppLinkSettings,
} from "~/shared/stream-links/app-link-settings";
import { APP_LINK_SERVICE_IDS } from "~/shared/stream-links/app-links";

import { styles } from "./styles";
import { Toggle } from "./toggle";

export function StreamAppLinksView({
	onSettingsChange,
}: Readonly<{ onSettingsChange: () => void }>) {
	const [settings, setSettings] = useState<AppLinkSettings | null>(null);

	useEffect(() => {
		void getAppLinkSettings().then(setSettings);
	}, []);

	if (!settings) return <div style={styles.loading}>Loading...</div>;

	const toggle = async (id: keyof AppLinkSettings) => {
		const next = { ...settings, [id]: !settings[id] };
		await setAppLinkSettings(next);
		setSettings(next);
		onSettingsChange();
	};

	return (
		<main style={styles.list}>
			<div style={styles.card}>
				<div style={styles.groupHeader}>Open in app</div>
				{APP_LINK_SERVICE_IDS.map((id) => {
					const labelId = `stream-app-links-${id}`;
					return (
						<label key={id} style={styles.row}>
							<span id={labelId} style={styles.label}>
								{SERVICES.find((service) => service.id === id)?.name ?? id}
							</span>
							<Toggle
								checked={settings[id]}
								labelledBy={labelId}
								onChange={() => void toggle(id)}
							/>
						</label>
					);
				})}
			</div>
		</main>
	);
}
