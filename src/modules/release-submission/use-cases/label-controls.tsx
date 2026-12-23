import { render } from "preact";
import { useCallback } from "preact/hooks";

import { waitForElement } from "~/shared/utils/dom";

import { clearLabel } from "../utils/fillers";
import { goInfobox } from "../utils/page-functions";

export default async function injectLabelControls() {
	const clearButton = await waitForElement("#labeltext ~ input[value='Clear']");
	const container = document.createElement("span");
	clearButton.after(container);
	clearButton.remove();
	render(<Label />, container);
}

function Label() {
	const handleNoLabelClick = useCallback(() => {
		void goInfobox(897);

		const input = document.querySelector<HTMLInputElement>("input#catalog_no");
		if (input) input.value = "n/a";
	}, []);

	return (
		<div style={{ marginTop: "0.25em" }}>
			<input
				type="button"
				className="btn blue_btn"
				value="Clear"
				onClick={clearLabel}
				style={{ fontSize: "14px !important" }}
			/>
			<input
				type="button"
				className="btn"
				value="+ (No Label)"
				onClick={handleNoLabelClick}
				style={{ fontSize: "14px !important" }}
			/>
		</div>
	);
}
