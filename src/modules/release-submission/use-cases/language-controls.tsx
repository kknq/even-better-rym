import { render } from "preact";

import { waitForElement } from "~/shared/utils/dom";

import { addLanguage, QUICK_LANGUAGES } from "../utils/languages";

export default async function injectLanguageControls() {
	const input = await waitForElement<HTMLInputElement>("input#languages");
	const container = document.createElement("span");
	container.className = "ebr-language-shortcuts";
	input.after(container);
	render(<LanguageShortcuts input={input} />, container);
}

function LanguageShortcuts({ input }: { input: HTMLInputElement }) {
	return (
		<>
			{QUICK_LANGUAGES.map((language) => (
				<input
					key={language}
					type="button"
					className="btn"
					value={`+ ${language}`}
					onClick={() => {
						input.value = addLanguage(input.value, language);
						input.dispatchEvent(new Event("input", { bubbles: true }));
						input.dispatchEvent(new Event("change", { bubbles: true }));
					}}
					style={{ fontSize: "14px !important" }}
				/>
			))}
		</>
	);
}
