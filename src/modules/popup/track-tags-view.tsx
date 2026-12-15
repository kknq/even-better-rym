import { useCallback, useEffect, useState } from "preact/hooks";
import {
	getDisplayScenesAndMovements,
	getLoadOnDemand,
	getTrackTagContent,
	isTrackTagContent,
	setDisplayScenesAndMovements,
	setLoadOnDemand,
	setTrackTagContent,
	type TrackTagContent,
} from "~/modules/track-tags/settings";
import { styles } from "./styles";
import { Toggle } from "./toggle";

export function TrackTagsView({
	onSettingsChange,
}: Readonly<{ onSettingsChange: () => void }>) {
	const [onDemand, setOnDemand] = useState<boolean | null>(null);
	const [content, setContent] = useState<TrackTagContent>("both");
	const [displayScenes, setDisplayScenes] = useState(false);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");

	const load = useCallback(async () => {
		setError("");
		try {
			const [demand, selectedContent, scenes] = await Promise.all([
				getLoadOnDemand(),
				getTrackTagContent(),
				getDisplayScenesAndMovements(),
			]);
			setContent(selectedContent);
			setDisplayScenes(scenes);
			setOnDemand(demand);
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

	const changeContent = async (value: string) => {
		if (!isTrackTagContent(value) || saving) return;
		setSaving(true);
		setError("");
		try {
			await setTrackTagContent(value);
			setContent(value);
			onSettingsChange();
		} catch (error) {
			console.error("EvenBetterRYM: could not save track tag settings", error);
			setError("Could not save track tag settings. Please try again.");
		} finally {
			setSaving(false);
		}
	};

	const toggleScenes = async () => {
		if (saving) return;
		setSaving(true);
		setError("");
		try {
			await setDisplayScenesAndMovements(!displayScenes);
			setDisplayScenes(!displayScenes);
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
					<p>Choose what to load and when on release and song pages.</p>
					<div style={styles.card}>
						<label style={{ ...styles.selectRow, ...styles.rowDivider }}>
							<span style={styles.label}>Track metadata</span>
							<select
								style={styles.select}
								value={content}
								disabled={saving}
								onChange={(event) =>
									void changeContent(event.currentTarget.value)
								}
							>
								<option value="both">Genres and descriptors</option>
								<option value="genres">Genres only</option>
								<option value="descriptors">Descriptors only</option>
							</select>
						</label>
						<label style={{ ...styles.row, ...styles.rowDivider }}>
							<span id="track-tags-scenes-label" style={styles.label}>
								Display scenes and movements
							</span>
							<Toggle
								checked={displayScenes}
								disabled={saving || content === "descriptors"}
								labelledBy="track-tags-scenes-label"
								onChange={() => void toggleScenes()}
							/>
						</label>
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
