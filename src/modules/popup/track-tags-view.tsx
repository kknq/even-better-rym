import { useCallback, useEffect, useState } from "preact/hooks";
import {
	getLoadOnDemand,
	setLoadOnDemand,
} from "~/modules/track-tags/settings";
import { styles } from "./styles";
import { Toggle } from "./toggle";

export function TrackTagsView({
	onSettingsChange,
}: Readonly<{ onSettingsChange: () => void }>) {
	const [onDemand, setOnDemand] = useState<boolean | null>(null);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");

	const load = useCallback(async () => {
		setError("");
		try {
			setOnDemand(await getLoadOnDemand());
		} catch (error) {
			console.error("EvenBetterRYM: could not load track tag settings", error);
			setError("Could not load track tag settings.");
		}
	}, []);

	useEffect(() => {
		void load();
	}, [load]);

	const toggle = async () => {
		if (onDemand === null || saving) return;
		setSaving(true);
		setError("");
		try {
			await setLoadOnDemand(!onDemand);
			setOnDemand(!onDemand);
			onSettingsChange();
		} catch (error) {
			console.error("EvenBetterRYM: could not save track tag settings", error);
			setError("Could not save track tag settings. Please try again.");
		} finally {
			setSaving(false);
		}
	};

	const loadingContent = error ? (
		<button
			type="button"
			onClick={() => void load()}
			style={styles.resetButton}
		>
			Retry
		</button>
	) : (
		<div style={styles.loading}>Loading...</div>
	);

	return (
		<main style={styles.list}>
			{error && <p role="alert">{error}</p>}
			{onDemand === null ? (
				loadingContent
			) : (
				<>
					<p>
						Choose when track genres and descriptors load on release and song
						pages.
					</p>
					<div style={styles.card}>
						<label style={styles.row}>
							<span id="track-tags-on-demand-label" style={styles.label}>
								Load only after clicking a button
							</span>
							<Toggle
								checked={onDemand}
								disabled={saving}
								labelledBy="track-tags-on-demand-label"
								onChange={() => void toggle()}
							/>
						</label>
					</div>
				</>
			)}
		</main>
	);
}
