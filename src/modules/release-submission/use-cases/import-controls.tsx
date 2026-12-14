import { render } from "preact";
import { useCallback, useLayoutEffect, useRef, useState } from "preact/hooks";

import { ServiceLinkForm } from "~/shared/components/service-link-form";
import { RESOLVABLES } from "~/shared/services";
import type { Resolvable, Service } from "~/shared/services/types";
import { useReleaseInfo } from "~/shared/use-release-info";
import { getCoverArtFilename } from "~/shared/utils/cover-art-filename";
import { waitForElement } from "~/shared/utils/dom";
import { download } from "~/shared/utils/download";
import { isComplete } from "~/shared/utils/one-shot";

import type { CapitalizationType } from "../utils/capitalization";
import { CAPITALIZATION_TYPES } from "../utils/capitalization";
import { importRelease } from "../utils/import-release";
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

	const fetchInfoOuter = useCallback(
		async (url: string, service: Service & Resolvable) => {
			setImportWarnings([]);
			const info = await fetchInfo(url, service);
			if (isComplete(info)) {
				setImportError(undefined);
				try {
					await importRelease(info.data, formOptions);
				} catch (error) {
					console.error("Could not fill imported release", error);
					setImportError(
						error instanceof Error ? error.message : String(error),
					);
					return;
				}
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
			}
		},
		[fetchInfo, formOptions],
	);

	return (
		<>
			<div className="submit_step_header">
				Step 0: <span className="submit_step_header_title">Import</span>
			</div>
			<div className={"submit_step_box"}>
				<ServiceLinkForm
					services={RESOLVABLES}
					submitText="Import"
					autoDetectOnly
					data={info}
					onSubmit={fetchInfoOuter}
				>
					<ImportOptionsForm onOptionsUpdate={setFormOptions} />
				</ServiceLinkForm>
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

export function ImportOptionsForm({
	onOptionsUpdate,
}: Readonly<{
	onOptionsUpdate?: (options: ImportOptions) => void;
}>) {
	const [options, setOptions_] = useState(DEFAULT_FORM_OPTIONS);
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

	const setOptions = (newOptions: ImportOptions) => {
		setOptions_(newOptions);
		if (onOptionsUpdate !== undefined) {
			onOptionsUpdate(newOptions);
		}
	};

	return (
		<>
			<label htmlFor="brym-capitalize" className="ebr-import-capitalization">
				<span>Capitalization:</span>
				<select
					value={options.capitalization}
					onChange={(event) =>
						setOptions({
							...options,
							capitalization: (event.target as HTMLSelectElement)
								.value as CapitalizationType,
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
			<details>
				<summary className="ebr-import-summary">Advanced Options</summary>
				<div id="brym-release-options">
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
											setOptions({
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
												setOptions({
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
					<div className="ebr-import-extra-options">
						<label>
							<span>Download Cover Art:</span>
							<input
								type="checkbox"
								checked={options.downloadArt}
								onChange={(event) =>
									setOptions({
										...options,
										downloadArt: event.currentTarget.checked,
									})
								}
							/>
						</label>
						<span aria-hidden="true">|</span>
						<label>
							<span>Preserve Track Lengths:</span>
							<input
								id="brym-preserve-track-lengths"
								type="checkbox"
								checked={options.preserveTrackLengths}
								onChange={(event) =>
									setOptions({
										...options,
										preserveTrackLengths: event.currentTarget.checked,
									})
								}
							/>
						</label>
					</div>
				</div>
			</details>
		</>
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
