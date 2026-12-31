// @vitest-environment jsdom

import { expect, test, vi } from "vitest";

import { mountDateControls } from "./controls";

test("opens the calendar and applies a selected date without assigning raw HTML", async () => {
	const htmlSetter = vi
		.spyOn(Element.prototype, "innerHTML", "set")
		.mockImplementation(() => {
			throw new Error("Unexpected HTML assignment");
		});
	const menu = document.createElement("div");
	document.body.append(menu);
	const applyRange = vi.fn();
	const find = <T extends HTMLElement>(selector: string): T => {
		const element = menu.querySelector<T>(selector);
		if (!element) throw new Error(`Missing date control: ${selector}`);
		return element;
	};
	try {
		mountDateControls(menu, {
			initialRange: ["1991.09", ""],
			applyRange,
		});
		find(".ebr-chart-date-option").click();
		find('[aria-label="Choose start date"]').click();
		expect(find<HTMLSelectElement>(".ebr-chart-date-year").value).toBe("1991");
		find('[data-date="1991.09.24"]').click();
		const apply = find<HTMLButtonElement>(".ebr-chart-date-apply");
		apply.click();

		expect(applyRange).toHaveBeenCalledExactlyOnceWith(
			{ start: 19910924, end: 19910924, label: "1991.09.24" },
			apply,
		);
		await Promise.resolve();
		expect(find(".ebr-chart-date-fields").hidden).toBe(true);
		expect(htmlSetter).not.toHaveBeenCalled();
	} finally {
		menu.remove();
		htmlSetter.mockRestore();
	}
});
