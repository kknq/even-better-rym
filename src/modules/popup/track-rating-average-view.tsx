import { useCallback, useEffect, useState } from "preact/hooks";
import {
	getUnratedTrackMode,
	isUnratedTrackMode,
	setUnratedTrackMode,
	type UnratedTrackMode,
} from "~/modules/track-rating-average/settings";

import { styles } from "./styles";

export function TrackRatingAverageView({
	onSettingsChange,
}: Readonly<{ onSettingsChange: () => void }>) {
	const [mode, setMode] = useState<UnratedTrackMode | null>(null);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");

	const load = useCallback(async () => {
		setError("");
		try {
			setMode(await getUnratedTrackMode());
		} catch (error) {
			console.error(
				"EvenBetterRYM: could not load track rating average settings",
				error,
			);
			setError("Could not load track rating average settings.");
		}
	}, []);

	useEffect(() => {
		void load();
	}, [load]);

	const changeMode = async (value: UnratedTrackMode) => {
		if (mode === null || saving || value === mode) return;
		setSaving(true);
		setError("");
		try {
			await setUnratedTrackMode(value);
			setMode(value);
			onSettingsChange();
		} catch (error) {
			console.error(
				"EvenBetterRYM: could not save track rating average settings",
				error,
			);
			setError(
				"Could not save track rating average settings. Please try again.",
			);
		} finally {
			setSaving(false);
		}
	};

	if (mode === null) {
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
				Choose whether unrated tracks lower the average or are left out of it,
				for example to skip interludes or bonus content.
			</p>
			<div style={styles.card}>
				<label style={styles.selectRow}>
					<span style={styles.label}>Unrated tracks</span>
					<select
						aria-label="Unrated tracks"
						disabled={saving}
						onChange={(event) => {
							const value = event.currentTarget.value;
							if (isUnratedTrackMode(value)) void changeMode(value);
						}}
						style={styles.select}
						value={mode}
					>
						<option value="zero">Count as zero</option>
						<option value="ignore">Ignore</option>
					</select>
				</label>
			</div>
			{error && <p role="alert">{error}</p>}
		</main>
	);
}
