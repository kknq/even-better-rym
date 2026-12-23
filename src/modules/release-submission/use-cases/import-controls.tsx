import { render } from "preact";
import {
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "preact/hooks";

import { ServiceLinkForm } from "~/shared/components/service-link-form";
import { RESOLVABLES } from "~/shared/services";
import type { Resolvable, Service } from "~/shared/services/types";
import { useReleaseInfo } from "~/shared/use-release-info";
import { getCoverArtFilename } from "~/shared/utils/cover-art-filename";
import { waitForElement } from "~/shared/utils/dom";
import { download } from "~/shared/utils/download";
import { isComplete } from "~/shared/utils/one-shot";

import { getQuickOptionsAtTop } from "../settings";
import type { CapitalizationType } from "../utils/capitalization";
import { CAPITALIZATION_TYPES } from "../utils/capitalization";
import { importRelease } from "../utils/import-release";
import { importRymEdition } from "../utils/import-rym-edition";
import type { ReleaseOptions } from "../utils/types";

export default async function injectImportControls() {
	const siblingElement = await waitForElement(".submit_step_header");
	const app = document.createElement("div");
	app.id = "even-better-rym";
	siblingElement.before(app);
	render(<Import />, app);
}

function Import() {
	const { info, fetchInfo } = useReleaseInfo();
	const [formOptions, setFormOptions] = useState(DEFAULT_FORM_OPTIONS);
	const [importError, setImportError] = useState<string>();
	const [importWarnings, setImportWarnings] = useState<string[]>([]);
	const [source, setSource] = useState<"service" | "rym">("service");
	const [albumId, setAlbumId] = useState("");
	const [busy, setBusy] = useState(false);
	const [editionImported, setEditionImported] = useState(false);
	const [quickOptionsAtTop, setQuickOptionsAtTop] = useState(false);
	const [settingsError, setSettingsError] = useState("");
	const active = useRef(false);

	useEffect(() => {
		let mounted = true;
		void getQuickOptionsAtTop()
			.then((enabled) => {
				if (mounted) setQuickOptionsAtTop(enabled);
			})
			.catch((error: unknown) => {
				console.error("Could not load release submission settings", error);
				if (mounted) setSettingsError("Could not load import layout settings.");
			});
		return () => {
			mounted = false;
		};
	}, []);

	const fetchInfoOuter = useCallback(
		async (url: string, service: Service & Resolvable) => {
			if (active.current) return;
			active.current = true;
			setBusy(true);
			setImportError(undefined);
			setImportWarnings([]);
			try {
				const info = await fetchInfo(url, service);
				if (!isComplete(info)) return;
				await importRelease(info.data, formOptions);
				setImportWarnings(info.data.warnings ?? []);

				if (formOptions.downloadArt && info.data.coverArt) {
					const filename = getCoverArtFilename(info.data);
					try {
						await download(
							info.data.coverArt.map((url) => ({ url, filename })),
						);
					} catch (error) {
						console.error("Could not download cover art", error);
						setImportWarnings((warnings) => [
							...warnings,
							error instanceof Error ? error.message : String(error),
						]);
					}
				}
			} catch (error) {
				console.error("Could not fill imported release", error);
				setImportError(error instanceof Error ? error.message : String(error));
			} finally {
				active.current = false;
				setBusy(false);
			}
		},
		[fetchInfo, formOptions],
	);

	const importEdition = async () => {
		if (active.current) return;
		active.current = true;
		setBusy(true);
		setEditionImported(false);
		setImportError(undefined);
		try {
			await importRymEdition(albumId, formOptions);
			setEditionImported(true);
		} catch (error) {
			console.error("Could not import RYM edition", error);
			setImportError(error instanceof Error ? error.message : String(error));
		} finally {
			active.current = false;
			setBusy(false);
		}
	};

	const selectSource = (next: typeof source) => {
		setSource(next);
		setImportError(undefined);
		setImportWarnings([]);
		setEditionImported(false);
	};

	return (
		<>
			<div className="submit_step_header">
				Step 0: <span className="submit_step_header_title">Import</span>
			</div>
			<div className={"submit_step_box"}>
				<div
					className="ebr-import-source"
					role="radiogroup"
					aria-labelledby="ebr-import-source-label"
				>
					<strong id="ebr-import-source-label">Import from:</strong>
					<label>
						<input
							type="radio"
							name="ebr-import-source"
							checked={source === "service"}
							disabled={busy}
							onChange={() => selectSource("service")}
						/>
						Music service URL
					</label>
					<label>
						<input
							type="radio"
							name="ebr-import-source"
							checked={source === "rym"}
							disabled={busy}
							onChange={() => selectSource("rym")}
						/>
						RYM Album ID
					</label>
				</div>
				{source === "service" ? (
					<ServiceLinkForm
						services={RESOLVABLES}
						submitText="Import"
						autoDetectOnly
						data={info}
						onSubmit={fetchInfoOuter}
					>
						<CapitalizationOption
							options={formOptions}
							onOptionsUpdate={setFormOptions}
						/>
					</ServiceLinkForm>
				) : (
					<form
						className="ebr-import-edition"
						onSubmit={(event) => {
							event.preventDefault();
							event.stopPropagation();
							void importEdition();
						}}
					>
						<div className="ebr-import-edition-fields">
							<input
								type="text"
								aria-label="Album ID"
								placeholder="Album ID or shortcut"
								value={albumId}
								required
								disabled={busy}
								onInput={(event) => {
									setAlbumId(event.currentTarget.value);
									setEditionImported(false);
								}}
							/>
							<p>
								Use the ID from the album page. For reissues only featured,
								guest and remixer credits are copied.
							</p>
							{editionImported && (
								<div role="status" className="ebr-import-edition-success">
									Edition imported.{" "}
									<strong>
										Review the fields and add sources before submitting.
									</strong>
								</div>
							)}
						</div>
						<div className="ebr-service-link-actions">
							<input
								type="submit"
								value={busy ? "Importing..." : "Import"}
								disabled={busy}
							/>
						</div>
					</form>
				)}
				<ImportOptionsForm
					options={formOptions}
					onOptionsUpdate={setFormOptions}
					rym={source === "rym"}
					quickOptionsAtTop={quickOptionsAtTop}
				/>
				{settingsError && <div role="alert">{settingsError}</div>}
				{importError && <div role="alert">{importError}</div>}
				{importWarnings.map((warning) => (
					<div key={warning} role="alert">
						{warning}
					</div>
				))}
			</div>
		</>
	);
}

type ImportOptionsProps = Readonly<{
	options: ImportOptions;
	onOptionsUpdate: (options: ImportOptions) => void;
}>;

function CapitalizationOption({
	options,
	onOptionsUpdate,
}: ImportOptionsProps) {
	return (
		<label className="ebr-import-capitalization">
			<span>Capitalization:</span>
			<select
				value={options.capitalization}
				onChange={(event) =>
					onOptionsUpdate({
						...options,
						capitalization: event.currentTarget.value as CapitalizationType,
					})
				}
			>
				{CAPITALIZATION_TYPES.map((capType) => (
					<option value={capType} key={capType}>
						{CAPITALIZATION_TYPE_MAP[capType]}
					</option>
				))}
			</select>
		</label>
	);
}

function ImportOptionsForm({
	options,
	onOptionsUpdate,
	rym,
	quickOptionsAtTop,
}: ImportOptionsProps & {
	readonly rym: boolean;
	readonly quickOptionsAtTop: boolean;
}) {
	const selectAllRef = useRef<HTMLInputElement>(null);
	const selectedFields = Object.values(options.fillFields).filter(
		Boolean,
	).length;
	const allSelected = selectedFields === Object.keys(FIELDS_MAP).length;
	const partiallySelected = selectedFields > 0 && !allSelected;

	useLayoutEffect(() => {
		if (selectAllRef.current) {
			selectAllRef.current.indeterminate = partiallySelected;
		}
	}, [partiallySelected]);

	return (
		<details className="ebr-import-options">
			<summary className="ebr-import-summary">Advanced Options</summary>
			<div id="brym-release-options">
				{quickOptionsAtTop && (
					<ExtraImportOptions
						options={options}
						onOptionsUpdate={onOptionsUpdate}
						rym={rym}
					/>
				)}
				<table>
					<thead className="ebr-import-table-header">
						<tr>
							<th scope="col">To Import</th>
							<th scope="col">
								<input
									ref={selectAllRef}
									type="checkbox"
									aria-label="Select all fields to import"
									checked={allSelected}
									onChange={(event) =>
										onOptionsUpdate({
											...options,
											fillFields: Object.fromEntries(
												Object.keys(FIELDS_MAP).map((field) => [
													field,
													event.currentTarget.checked,
												]),
											) as ReleaseOptions["fillFields"],
										})
									}
								/>
							</th>
						</tr>
					</thead>
					<tbody>
						{(Object.keys(FIELDS_MAP) as FillField[]).map((field) => (
							<tr key={field}>
								<td>
									<label htmlFor={`brym-${field}`}>{FIELDS_MAP[field]}</label>
								</td>
								<td>
									<input
										id={`brym-${field}`}
										type="checkbox"
										checked={options.fillFields[field]}
										onChange={(event) =>
											onOptionsUpdate({
												...options,
												fillFields: {
													...options.fillFields,
													[field]: event.currentTarget.checked,
												},
											})
										}
									/>
								</td>
							</tr>
						))}
					</tbody>
				</table>
				{!quickOptionsAtTop && (
					<ExtraImportOptions
						options={options}
						onOptionsUpdate={onOptionsUpdate}
						rym={rym}
					/>
				)}
			</div>
		</details>
	);
}

function ExtraImportOptions({
	options,
	onOptionsUpdate,
	rym,
}: ImportOptionsProps & { readonly rym: boolean }) {
	return (
		<div className="ebr-import-extra-options">
			{!rym && (
				<>
					<label>
						<span>Download Cover Art:</span>
						<input
							id="brym-download-cover-art"
							type="checkbox"
							checked={options.downloadArt}
							onChange={(event) =>
								onOptionsUpdate({
									...options,
									downloadArt: event.currentTarget.checked,
								})
							}
						/>
					</label>
					<span aria-hidden="true">|</span>
				</>
			)}
			<label>
				<span>Preserve Track Lengths:</span>
				<input
					id="brym-preserve-track-lengths"
					type="checkbox"
					checked={options.preserveTrackLengths}
					onChange={(event) =>
						onOptionsUpdate({
							...options,
							preserveTrackLengths: event.currentTarget.checked,
						})
					}
				/>
			</label>
		</div>
	);
}

type ImportOptions = ReleaseOptions & { downloadArt: boolean };

const CAPITALIZATION_TYPE_MAP: Record<CapitalizationType, string> = {
	"title-case": "Title Case",
	"sentence-case": "Sentence case",
	"as-is": "Keep as-is",
};

type FillField = keyof ReleaseOptions["fillFields"];

const FIELDS_MAP: Record<FillField, string> = {
	artists: "Artists",
	type: "Release Type",
	date: "Release Date",
	title: "Title",
	format: "Issued Format",
	discSize: "Disc Size",
	label: "Label",
	attributes: "Issue Attributes",
	tracks: "Tracklist",
	countries: "Countries Issued",
	credits: "Credits",
};

const DEFAULT_FORM_OPTIONS: ImportOptions = {
	fillFields: Object.fromEntries(
		Object.keys(FIELDS_MAP).map((field) => [field, true]),
	) as ReleaseOptions["fillFields"],
	capitalization: "title-case",
	downloadArt: false,
	preserveTrackLengths: false,
};
