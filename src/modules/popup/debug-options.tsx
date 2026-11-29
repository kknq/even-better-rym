import { useEffect, useState } from "preact/hooks";
import browser from "webextension-polyfill";
import {
	getExtensiveLogging,
	setExtensiveLogging,
} from "~/shared/debug-settings";
import { getSpotifyFailures } from "~/shared/spotify-diagnostics";
import { Toggle } from "./app";
import { styles } from "./styles";

export function DebugOptions() {
	const [enabled, setEnabled] = useState<boolean | null>(null);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");
	const [logError, setLogError] = useState("");
	const [logStatus, setLogStatus] = useState("");
	const [working, setWorking] = useState(false);

	const load = async () => {
		setError("");
		try {
			setEnabled(await getExtensiveLogging());
		} catch (error) {
			console.error("EvenBetterRYM: could not load debug settings", error);
			setError("Could not load debug settings.");
		}
	};

	useEffect(() => {
		void load();
	}, []);

	const toggle = async () => {
		if (enabled === null || saving) return;
		setSaving(true);
		setError("");
		try {
			await setExtensiveLogging(!enabled);
			setEnabled(!enabled);
		} catch (error) {
			console.error("EvenBetterRYM: could not save debug settings", error);
			setError("Could not save debug settings.");
		} finally {
			setSaving(false);
		}
	};

	const exportLogs = async () => {
		if (working) return;
		setWorking(true);
		setLogError("");
		setLogStatus("");
		try {
			const failures = await getSpotifyFailures();
			if (failures.length === 0) {
				setLogStatus("No Spotify logs to export.");
				return;
			}
			const text = `${JSON.stringify(failures, null, 2)}\n`;
			await browser.downloads.download({
				url: `data:text/plain;charset=utf-8,${encodeURIComponent(text)}`,
				filename: "even-better-rym-spotify-logs.txt",
			});
			setLogStatus("Spotify log download started.");
		} catch (error) {
			console.error("EvenBetterRYM: could not export Spotify logs", error);
			setLogError("Could not export Spotify logs.");
		} finally {
			setWorking(false);
		}
	};

	const clearLogs = async () => {
		if (working) return;
		setWorking(true);
		setLogError("");
		setLogStatus("");
		try {
			const response: unknown = await browser.runtime.sendMessage({
				type: "clearSpotifySearchFailures",
			});
			if (
				typeof response !== "object" ||
				response === null ||
				!("ok" in response) ||
				response.ok !== true
			)
				throw new Error("Background could not clear Spotify logs");
			setLogStatus("Spotify logs cleared.");
		} catch (error) {
			console.error("EvenBetterRYM: could not clear Spotify logs", error);
			setLogError("Could not clear Spotify logs.");
		} finally {
			setWorking(false);
		}
	};

	const loadingContent = error ? (
		<button type="button" onClick={() => void load()}>
			Retry
		</button>
	) : (
		<div style={styles.loading}>Loading settings...</div>
	);

	return (
		<>
			{error && <p role="alert">{error}</p>}
			{enabled === null ? (
				loadingContent
			) : (
				<label style={styles.row}>
					<span id="extensive-logging-label" style={styles.label}>
						Extensive logging{" "}
						<span class="ebr-hint">
							Save Spotify failure diagnostics and enable additional console
							logging.
						</span>
					</span>
					<Toggle
						checked={enabled}
						disabled={saving}
						labelledBy="extensive-logging-label"
						onChange={() => void toggle()}
					/>
				</label>
			)}
			<div style={styles.row}>
				<button
					type="button"
					style={styles.customizeButton}
					disabled={working}
					onClick={() => void exportLogs()}
				>
					Export Spotify logs
				</button>
				<button
					type="button"
					style={styles.customizeButton}
					disabled={working}
					onClick={() => void clearLogs()}
				>
					Clear Spotify logs
				</button>
			</div>
			{logStatus && (
				<output style={{ ...styles.row, justifyContent: "flex-start" }}>
					{logStatus}
				</output>
			)}
			{logError && (
				<div
					role="alert"
					style={{ ...styles.row, justifyContent: "flex-start" }}
				>
					{logError}
				</div>
			)}
		</>
	);
}
