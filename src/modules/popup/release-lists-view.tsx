import { useEffect, useRef, useState } from "preact/hooks";
import {
	getInitialListCount,
	isInitialListCount,
	maxInitialListCount,
	setInitialListCount,
} from "~/modules/release-lists/settings";
import { styles } from "./styles";

const errorStyle = {
	margin: 0,
	padding: "0 12px",
	fontSize: 12,
	color: "#c0392b",
};

export function ReleaseListsView({
	onSettingsChange,
}: Readonly<{ onSettingsChange: () => void }>) {
	const [count, setCount] = useState<string | null>(null);
	const [error, setError] = useState("");
	const [loadError, setLoadError] = useState("");
	const saved = useRef<number | null>(null);

	useEffect(() => {
		void getInitialListCount().then(
			(value) => {
				saved.current = value;
				setCount(String(value));
			},
			(error: unknown) => {
				console.error(
					"EvenBetterRYM: could not load release list settings",
					error,
				);
				setLoadError("Could not load release list settings.");
			},
		);
	}, []);

	const save = async (input: string) => {
		const value = Number(input);
		if (!input.trim() || !isInitialListCount(value)) {
			setError(`Enter a whole number from 0 to ${maxInitialListCount}.`);
			return;
		}
		setError("");
		if (value === saved.current) return;
		const previous = saved.current;
		saved.current = value;
		try {
			await setInitialListCount(value);
			onSettingsChange();
		} catch (error) {
			saved.current = previous;
			console.error(
				"EvenBetterRYM: could not save release list settings",
				error,
			);
			setError("Could not save release list settings. Please try again.");
		}
	};

	return (
		<main style={styles.list}>
			{loadError && <p role="alert">{loadError}</p>}
			{count === null ? (
				!loadError && <div style={styles.loading}>Loading...</div>
			) : (
				<div style={styles.card}>
					<label style={styles.row}>
						<span style={styles.label}>
							Lists shown on release pages (0–{maxInitialListCount})
						</span>
						<input
							type="number"
							min="0"
							max={maxInitialListCount}
							step="1"
							value={count}
							aria-invalid={error ? true : undefined}
							onInput={(event) => setCount(event.currentTarget.value)}
							onBlur={(event) => void save(event.currentTarget.value)}
							onKeyDown={(event) => {
								if (event.key !== "Enter") return;
								event.preventDefault();
								void save(event.currentTarget.value);
							}}
							style={{ width: "8ch" }}
						/>
					</label>
					{error && (
						<p role="alert" style={errorStyle}>
							{error}
						</p>
					)}
					<p style={styles.row}>
						RYM shows 16. Above that, extra lists load from the release's Lists
						page, only when the release has more. Changes save when you press
						Enter or leave the field.
					</p>
				</div>
			)}
		</main>
	);
}
