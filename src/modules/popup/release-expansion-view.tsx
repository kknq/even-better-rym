import { useEffect, useState } from "preact/hooks";
import {
	getStartExpanded,
	setStartExpanded,
} from "~/modules/release-expansion/settings";
import { styles } from "./styles";
import { Toggle } from "./toggle";

export function ReleaseExpansionView({
	onSettingsChange,
}: Readonly<{ onSettingsChange: () => void }>) {
	const [expanded, setExpanded] = useState<boolean | null>(null);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");

	useEffect(() => {
		void getStartExpanded().then(setExpanded, (error: unknown) => {
			console.error(
				"EvenBetterRYM: could not load release expansion settings",
				error,
			);
			setError("Could not load release expansion settings.");
		});
	}, []);

	const toggle = async () => {
		if (expanded === null || saving) return;
		setSaving(true);
		setError("");
		try {
			await setStartExpanded(!expanded);
			setExpanded(!expanded);
			onSettingsChange();
		} catch (error) {
			console.error(
				"EvenBetterRYM: could not save release expansion settings",
				error,
			);
			setError("Could not save release expansion settings. Please try again.");
		} finally {
			setSaving(false);
		}
	};

	return (
		<main style={styles.list}>
			{error && <p role="alert">{error}</p>}
			{expanded === null ? (
				!error && <div style={styles.loading}>Loading...</div>
			) : (
				<div style={styles.card}>
					<label style={styles.row}>
						<span id="release-start-expanded-label" style={styles.label}>
							Start expanded
						</span>
						<Toggle
							checked={expanded}
							disabled={saving}
							labelledBy="release-start-expanded-label"
							onChange={() => void toggle()}
						/>
					</label>
					<p style={styles.row}>
						Leave this off to keep RateYourMusic’s usual layout until you use
						the floating button.
					</p>
				</div>
			)}
		</main>
	);
}
