import { MONTHS } from "~/shared/utils/datetime";
import { parseHtml } from "~/shared/utils/parse-html";
import {
	formatChartDate,
	getMaxChartDate,
	MIN_CHART_YEAR,
	parseSelectableDateRange,
} from "./date";

export function mountDateCalendar(
	inputs: readonly HTMLInputElement[],
): () => void {
	const calendar = document.createElement("div");
	calendar.className = "ebr-chart-date-popover";
	calendar.id = "ebr-chart-date-calendar";
	calendar.role = "dialog";
	calendar.hidden = true;
	calendar.append(
		...parseHtml(`
		<div class="ebr-chart-date-calendar-header">
			<button type="button" class="ebr-chart-date-previous" aria-label="Previous month">&lt;</button>
			<select class="ebr-chart-date-month" aria-label="Month">
				${MONTHS.map((month, index) => `<option value="${index}">${month}</option>`).join("")}
			</select>
			<select class="ebr-chart-date-year" aria-label="Year"></select>
			<button type="button" class="ebr-chart-date-next" aria-label="Next month">&gt;</button>
			<button type="button" class="ebr-chart-date-calendar-close" aria-label="Close calendar">
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg>
			</button>
		</div>
		<div class="ebr-chart-date-weekdays" aria-hidden="true">
			${["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => `<span>${day}</span>`).join("")}
		</div>
		<div class="ebr-chart-date-days"></div>
	`).body.childNodes,
	);
	const monthSelect = calendar.querySelector<HTMLSelectElement>(
		".ebr-chart-date-month",
	);
	const yearSelect = calendar.querySelector<HTMLSelectElement>(
		".ebr-chart-date-year",
	);
	const previous = calendar.querySelector<HTMLButtonElement>(
		".ebr-chart-date-previous",
	);
	const next = calendar.querySelector<HTMLButtonElement>(
		".ebr-chart-date-next",
	);
	const closeButton = calendar.querySelector<HTMLButtonElement>(
		".ebr-chart-date-calendar-close",
	);
	const days = calendar.querySelector<HTMLElement>(".ebr-chart-date-days");
	if (
		!monthSelect ||
		!yearSelect ||
		!previous ||
		!next ||
		!closeButton ||
		!days
	) {
		throw new Error("Could not create chart date calendar");
	}

	let activeInput: HTMLInputElement | null = null;
	let year = new Date().getFullYear();
	let month = new Date().getMonth();
	let yearOptionsThrough = 0;

	const close = (returnFocus = false) => {
		const input = activeInput;
		activeInput = null;
		calendar.hidden = true;
		input?.setAttribute("aria-expanded", "false");
		input?.parentElement
			?.querySelector("button")
			?.setAttribute("aria-expanded", "false");
		document.removeEventListener("pointerdown", onOutside, true);
		document.removeEventListener("click", onOutside, true);
		if (returnFocus) input?.focus();
	};
	const onOutside = (event: Event) => {
		if (
			event.target instanceof Node &&
			!activeInput?.parentElement?.contains(event.target)
		) {
			close();
		}
	};
	const position = () => {
		const entry = activeInput?.parentElement;
		if (!entry || calendar.hidden) return;
		calendar.style.maxHeight = "";
		const height = calendar.getBoundingClientRect().height;
		const bounds = entry.getBoundingClientRect();
		const below = window.innerHeight - bounds.bottom - 8;
		const above = bounds.top - 8;
		const openAbove = below < height && above > below;
		calendar.classList.toggle("ebr-chart-date-popover-above", openAbove);
		calendar.style.maxHeight = `${Math.max(0, openAbove ? above : below)}px`;
	};
	const render = () => {
		const latest = getMaxChartDate();
		const latestYear = latest.getFullYear();
		const latestMonth = latest.getMonth();
		if (yearOptionsThrough !== latestYear) {
			yearSelect.replaceChildren(
				...Array.from(
					{ length: latestYear - MIN_CHART_YEAR + 1 },
					(_, index) => new Option(String(MIN_CHART_YEAR + index)),
				),
			);
			yearOptionsThrough = latestYear;
		}
		year = Math.min(year, latestYear);
		if (year === latestYear) month = Math.min(month, latestMonth);
		for (const option of monthSelect.options) {
			option.disabled =
				year === latestYear && Number(option.value) > latestMonth;
		}
		monthSelect.value = String(month);
		yearSelect.value = String(year);
		previous.disabled = year === MIN_CHART_YEAR && month === 0;
		next.disabled = year === latestYear && month === latestMonth;
		const content = document.createDocumentFragment();
		const firstDay = new Date(Date.UTC(year, month, 1)).getUTCDay();
		for (let index = 0; index < firstDay; index++) {
			content.append(document.createElement("span"));
		}
		const dayCount = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
		for (let day = 1; day <= dayCount; day++) {
			const button = document.createElement("button");
			button.type = "button";
			button.textContent = String(day);
			button.dataset.date = formatChartDate(year, month + 1, day);
			button.disabled =
				year === latestYear && month === latestMonth && day > latest.getDate();
			button.setAttribute("aria-label", `${MONTHS[month]} ${day}, ${year}`);
			button.setAttribute(
				"aria-pressed",
				String(button.dataset.date === activeInput?.value.trim()),
			);
			content.append(button);
		}
		days.replaceChildren(content);
		position();
	};
	const open = (input: HTMLInputElement) => {
		close();
		activeInput = input;
		const range = parseSelectableDateRange(input.value, "");
		const latest = getMaxChartDate();
		year = range ? Math.floor(range.start / 10000) : latest.getFullYear();
		month = range
			? Math.max(0, Math.floor((range.start % 10000) / 100) - 1)
			: latest.getMonth();
		input.parentElement?.append(calendar);
		calendar.setAttribute(
			"aria-label",
			`Choose ${input.id.endsWith("start") ? "start" : "end"} date`,
		);
		calendar.hidden = false;
		input.setAttribute("aria-expanded", "true");
		input.parentElement
			?.querySelector("button")
			?.setAttribute("aria-expanded", "true");
		render();
		document.addEventListener("pointerdown", onOutside, true);
		document.addEventListener("click", onOutside, true);
	};
	for (const input of inputs) {
		const icon = input.parentElement?.querySelector<HTMLButtonElement>(
			".ebr-chart-date-calendar-toggle",
		);
		if (!icon) throw new Error("Could not create chart date calendar button");
		for (const control of [input, icon]) {
			control.setAttribute("aria-controls", calendar.id);
			control.setAttribute("aria-haspopup", "dialog");
			control.setAttribute("aria-expanded", "false");
			control.addEventListener("click", () => open(input));
		}
		icon.addEventListener("click", () => input.focus());
		input.addEventListener("input", () => {
			if (activeInput !== input) return;
			const range = parseSelectableDateRange(input.value, "");
			if (range) {
				year = Math.floor(range.start / 10000);
				month = Math.max(0, Math.floor((range.start % 10000) / 100) - 1);
				render();
			}
		});
		input.addEventListener("keydown", (event) => {
			if (event.key === "Enter" || event.key === "Escape") {
				event.preventDefault();
				event.stopPropagation();
				close();
			} else if (event.key === "ArrowDown") {
				event.preventDefault();
				open(input);
				const selected =
					days.querySelector<HTMLButtonElement>('[aria-pressed="true"]') ??
					days.querySelector<HTMLButtonElement>("button");
				selected?.focus();
			}
		});
	}
	previous.addEventListener("click", () => {
		const date = new Date(Date.UTC(year, month - 1, 1));
		year = date.getUTCFullYear();
		month = date.getUTCMonth();
		render();
	});
	next.addEventListener("click", () => {
		const date = new Date(Date.UTC(year, month + 1, 1));
		year = date.getUTCFullYear();
		month = date.getUTCMonth();
		render();
	});
	monthSelect.addEventListener("change", () => {
		month = Number(monthSelect.value);
		render();
	});
	yearSelect.addEventListener("change", () => {
		year = Number(yearSelect.value);
		render();
	});
	days.addEventListener("click", (event) => {
		const button =
			event.target instanceof Element
				? event.target.closest<HTMLButtonElement>("button[data-date]")
				: null;
		if (!button?.dataset.date || button.disabled || !activeInput) return;
		if (!parseSelectableDateRange(button.dataset.date, "")) {
			render();
			return;
		}
		activeInput.value = button.dataset.date;
		activeInput.dispatchEvent(new Event("input", { bubbles: true }));
		close(true);
	});
	closeButton.addEventListener("click", () => close(true));
	calendar.addEventListener("keydown", (event) => {
		if (event.key !== "Escape") return;
		event.preventDefault();
		event.stopPropagation();
		close(true);
	});
	return () => close();
}
