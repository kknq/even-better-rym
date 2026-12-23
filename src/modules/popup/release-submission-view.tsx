import { useCallback, useEffect, useState } from "preact/hooks";
import {
	getQuickOptionsAtTop,
	setQuickOptionsAtTop,
} from "~/modules/release-submission/settings";
import { styles } from "./styles";
import { Toggle } from "./toggle";

export function ReleaseSubmissionView({
	onSettingsChange,
}: Readonly<{ onSettingsChange: () => void }>) {
	const [enabled, setEnabled] = useState<boolean | null>(null);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");

	const load = useCallback(async () => {
		setError("");
		try {
			setEnabled(await getQuickOptionsAtTop());
		} catch (error) {
			console.error("Could not load release submission settings", error);
			setError("Could not load release submission settings.");
		}
	}, []);

	useEffect(() => {
		void load();
	}, [load]);

	const save = async (value: boolean) => {
		if (saving) return;
		setSaving(true);
		setError("");
		try {
			await setQuickOptionsAtTop(value);
			setEnabled(value);
			onSettingsChange();
		} catch (error) {
			console.error("Could not save release submission settings", error);
			setError("Could not save release submission settings. Please try again.");
		} finally {
			setSaving(false);
		}
	};

	if (enabled === null) {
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
			<div style={styles.card}>
				<div style={styles.row}>
					<span id="ebr-quick-options-setting" style={styles.label}>
						Show cover art and track length options above the advanced options
						table
					</span>
					<Toggle
						labelledBy="ebr-quick-options-setting"
						checked={enabled}
						disabled={saving}
						onChange={() => void save(!enabled)}
					/>
				</div>
			</div>
			{error && <p role="alert">{error}</p>}
		</main>
	);
}
