import { SEARCHABLES } from "~/shared/services";
import {
	defaultStreamLinkColors,
	type StreamLinkSettings,
	themeColoredServices,
} from "~/shared/stream-links/settings";

import { styles } from "./styles";
import { Toggle } from "./toggle";

// Shown in Suggested Streaming Links and Extension Streaming Icons, both edit the same settings.
export function StreamLinkColorSettings({
	settings,
	onChange,
}: Readonly<{
	settings: StreamLinkSettings;
	onChange: (next: StreamLinkSettings) => void;
}>) {
	const setColor = (id: string, color: string | undefined) => {
		const colors = { ...settings.colors };
		if (color === undefined) delete colors[id as keyof typeof colors];
		else colors[id as keyof typeof colors] = color;
		onChange({ ...settings, colors });
	};

	return (
		<div style={styles.card}>
			<div style={styles.groupHeader}>Icon colors</div>
			<label style={styles.row}>
				<span id="stream-links-service-colors" style={styles.label}>
					Use service branding colors
				</span>
				<Toggle
					checked={settings.useServiceColors}
					labelledBy="stream-links-service-colors"
					onChange={() =>
						onChange({
							...settings,
							useServiceColors: !settings.useServiceColors,
						})
					}
				/>
			</label>
			{settings.useServiceColors && (
				<>
					{SEARCHABLES.map((service) => {
						const color = settings.colors[service.id];
						const followsTheme =
							themeColoredServices.includes(service.id) && !color;
						return (
							<label key={service.id} style={styles.row}>
								<span style={styles.label}>
									{service.name}
									{followsTheme &&
										" (Matches the site theme if left at default)"}
								</span>
								{themeColoredServices.includes(service.id) && color && (
									<button
										type="button"
										onClick={() => setColor(service.id, undefined)}
										style={styles.customizeButton}
									>
										Match theme
									</button>
								)}
								<input
									type="color"
									aria-label={`${service.name} icon color`}
									value={color ?? "#808080"}
									onChange={(event) =>
										setColor(service.id, event.currentTarget.value)
									}
									style={styles.colorInput}
								/>
							</label>
						);
					})}
					<div style={styles.resetRow}>
						<button
							type="button"
							onClick={() =>
								onChange({
									...settings,
									colors: { ...defaultStreamLinkColors },
								})
							}
							style={styles.resetButton}
						>
							Reset to branding colors
						</button>
					</div>
				</>
			)}
		</div>
	);
}
