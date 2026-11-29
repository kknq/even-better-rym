import { useCallback, useEffect, useState } from "preact/hooks";
import {
	getBackgroundMode,
	isReleaseBackgroundMode,
	type ReleaseBackgroundMode,
	setBackgroundMode,
} from "~/modules/release-theme/settings";

import { styles } from "./styles";

export function ReleaseThemeView({
	onSettingsChange,
}: Readonly<{ onSettingsChange: () => void }>) {
	const [backgroundMode, setBackgroundModeState] =
		useState<ReleaseBackgroundMode | null>(null);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");

	const load = useCallback(async () => {
		setError("");
		try {
			setBackgroundModeState(await getBackgroundMode());
		} catch (error) {
			console.error(
				"EvenBetterRYM: could not load release theme settings",
				error,
			);
			setError("Could not load release theme settings.");
		}
	}, []);

	useEffect(() => {
		void load();
	}, [load]);

	const changeMode = async (mode: ReleaseBackgroundMode) => {
		if (backgroundMode === null || saving || mode === backgroundMode) return;
		setSaving(true);
		setError("");
		try {
			await setBackgroundMode(mode);
			setBackgroundModeState(mode);
			onSettingsChange();
		} catch (error) {
			console.error(
				"EvenBetterRYM: could not save release theme settings",
				error,
			);
			setError("Could not save release theme settings. Please try again.");
		} finally {
			setSaving(false);
		}
	};

	if (backgroundMode === null) {
		return (
			<main style={styles.list}>
				{error ? (
					<>
						<p role="alert">{error}</p>
						<button
							type="button"
							onClick={() => void load()}
							style={styles.resetButton}
						>
							Retry
						</button>
					</>
				) : (
					<div style={styles.loading}>Loading...</div>
				)}
			</main>
		);
	}

	return (
		<main style={styles.list}>
			<p>
				Choose how the cover-based release theme displays the page background.
				The mirrored palette gradient is selected by default.
			</p>
			<div style={styles.card}>
				<label style={styles.selectRow}>
					<span style={styles.label}>Release background</span>
					<select
						aria-label="Release background"
						disabled={saving}
						onChange={(event) => {
							const value = event.currentTarget.value;
							if (isReleaseBackgroundMode(value)) void changeMode(value);
						}}
						style={styles.select}
						value={backgroundMode}
					>
						<option value="original">Original cover background</option>
						<option value="gradient">
							Mirrored palette gradient with album-specific blooms
						</option>
						<option value="solid">Solid color (first palette swatch)</option>
					</select>
				</label>
			</div>
			{error && <p role="alert">{error}</p>}
		</main>
	);
}
