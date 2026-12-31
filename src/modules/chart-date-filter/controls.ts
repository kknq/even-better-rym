import { parseHtml } from "~/shared/utils/parse-html";

import { mountDateCalendar } from "./calendar";
import {
	type ChartDateRange,
	formatChartDate,
	getMaxChartDate,
	MIN_CHART_YEAR,
	parseSelectableDateRange,
} from "./date";

type DateControlsOptions = {
	initialRange?: [string, string] | null;
	film?: boolean;
	applyRange: (
		range: ChartDateRange,
		button: HTMLButtonElement,
	) => void | Promise<void>;
};

export function mountDateControls(
	menu: HTMLElement,
	{ initialRange, film = false, applyRange }: DateControlsOptions,
): void {
	if (menu.querySelector(".ebr-chart-date-option")) return;
	const option = document.createElement("button");
	option.type = "button";
	option.className = `${film ? "ebr-film-chart-option" : "page_chart_query_item_option"} ebr-chart-date-option`;
	option.setAttribute("aria-expanded", "false");
	option.setAttribute("aria-controls", "ebr-chart-date-fields");
	const prefix = film
		? "ebr-film-chart-option"
		: "page_chart_query_item_option";
	option.append(
		...parseHtml(`
		<span class="${prefix}_icon" aria-hidden="true">
			<i class="fa fa-circle"></i><i class="far fa-circle"></i>
		</span>
		<span class="${prefix}_label">Month, day, or date range</span>
		<span class="${prefix}_description">Ex. 1991.09 or 1991.09.24</span>
	`).body.childNodes,
	);
	if (film) {
		option
			.querySelector(`.${prefix}_icon`)
			?.classList.add("ebr-film-chart-option-icon");
		option
			.querySelector(`.${prefix}_label`)
			?.classList.add("ebr-film-chart-option-title");
		option
			.querySelector(`.${prefix}_description`)
			?.classList.add("ebr-film-chart-option-description");
	}

	const fields = document.createElement("div");
	fields.id = "ebr-chart-date-fields";
	fields.className = "ebr-chart-date-fields";
	fields.hidden = true;
	fields.append(
		...parseHtml(`
		<p>Enter YYYY, YYYY.MM or YYYY.MM.DD. Leave the end empty for a single period.</p>
		${(["start", "end"] as const)
			.map(
				(bound) => `
			<div class="ebr-chart-date-row">
				<label for="ebr-chart-date-${bound}">${bound === "start" ? "Start" : "End (optional)"}</label>
				<div class="ebr-chart-date-entry">
					<input id="ebr-chart-date-${bound}" type="text" inputmode="decimal" placeholder="${bound === "start" ? "1991.09.24" : "2001.09.11"}" maxlength="10" autocomplete="off">
					<button type="button" class="ebr-chart-date-calendar-toggle" aria-label="Choose ${bound} date" title="Choose ${bound} date">
						<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 11h18M8 3v4m8-4v4"/></svg>
					</button>
				</div>
			</div>
		`,
			)
			.join("")}
		<p class="ebr-chart-date-error" role="alert"></p>
		<button type="button" class="btn blue_btn ebr-chart-date-apply">Set date</button>
	`).body.childNodes,
	);
	const [start, end] =
		fields.querySelectorAll<HTMLInputElement>('input[type="text"]');
	const apply = fields.querySelector<HTMLButtonElement>(
		".ebr-chart-date-apply",
	);
	const error = fields.querySelector<HTMLElement>(".ebr-chart-date-error");
	if (!start || !end || !apply || !error) {
		throw new Error("Could not create chart date controls");
	}
	if (initialRange) [start.value, end.value] = initialRange;
	const closeCalendar = mountDateCalendar([start, end]);

	const nativeRange = menu.querySelector(
		film
			? '[data-date-mode="year_range"]'
			: ".page_chart_query_item_option_date_type_year_range",
	);
	if (nativeRange) nativeRange.after(option, fields);
	else menu.prepend(option, fields);

	const setOpen = (open: boolean) => {
		if (!open) closeCalendar();
		fields.hidden = !open;
		menu.classList.toggle("ebr-chart-date-editing", open);
		option.setAttribute("aria-expanded", String(open));
	};
	option.addEventListener("click", () => {
		setOpen(true);
		start.focus();
	});
	menu
		.querySelectorAll(
			".page_chart_query_item_option[data-value], [data-date-mode]",
		)
		.forEach((nativeOption) => {
			nativeOption.addEventListener("click", () => setOpen(false));
		});
	const applyDate = async () => {
		const range = parseSelectableDateRange(start.value, end.value);
		if (!range) {
			const latest = getMaxChartDate();
			const maxDate = formatChartDate(
				latest.getFullYear(),
				latest.getMonth() + 1,
				latest.getDate(),
			);
			error.textContent = `Enter valid dates from ${MIN_CHART_YEAR} to ${maxDate}, with the start no later than the end.`;
			return;
		}
		error.textContent = "";
		apply.disabled = true;
		try {
			await applyRange(range, apply);
			setOpen(false);
		} catch (cause) {
			console.error("Even Better RYM: Could not set chart date", cause);
			error.textContent =
				cause instanceof Error
					? cause.message
					: "Could not set the chart date. Please try again.";
		} finally {
			apply.disabled = false;
		}
	};
	apply.addEventListener("click", () => {
		void applyDate();
	});
}
