import {
	runScript,
	waitForDocumentReady,
	waitForOptionalElement,
} from "~/shared/utils/dom";
import { mountDateControls } from "./controls";
import { type ChartDateRange, parseDateRange, rangeFromPath } from "./date";

export async function main(): Promise<void> {
	await waitForDocumentReady();
	// RYM initializes its chart in a window DOMContentLoaded listener.
	await new Promise<void>((resolve) => setTimeout(resolve, 0));
	const menu = await waitForOptionalElement<HTMLElement>(
		"#page_chart_query_item_date_select",
	);
	if (!menu) return;

	const currentRange = rangeFromPath(location.pathname);
	if (currentRange) {
		const title = document.getElementById(
			"page_chart_query_item_chart_date_type_title",
		);
		const current = parseDateRange(...currentRange);
		if (title && current) title.textContent = current.label;
	}
	mountDateControls(menu, {
		initialRange: currentRange,
		applyRange: applyChartDate,
	});
}

async function applyChartDate(
	range: ChartDateRange,
	button: HTMLButtonElement,
): Promise<void> {
	button.dataset.ebrResult = "unavailable";
	await runScript(`
				(function () {
					var button = document.querySelector(".ebr-chart-date-apply");
					var chart = window.RYMchart;
					if (!button || !chart || !chart.state ||
						typeof chart.selectDateRange !== "function" ||
						typeof chart._updateFrameClass !== "function") return;
					chart.in_date_selection = false;
					chart.state.chart_date_range_type = "custom_range";
					chart._updateFrameClass();
					chart.selectDateRange(${range.start}, ${range.end});
					var title = document.getElementById("page_chart_query_item_chart_date_type_title");
					if (title) title.textContent = ${JSON.stringify(range.label)};
					if (typeof chart.closeDateSelect === "function") chart.closeDateSelect();
					button.dataset.ebrResult = "ok";
				})();
			`);
	if (button.dataset.ebrResult !== "ok") {
		throw new Error("The chart controls are not ready. Please try again.");
	}
}
