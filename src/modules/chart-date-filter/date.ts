type ChartDate = {
	text: string;
	first: number;
	last: number;
};

export const MIN_CHART_YEAR = 1880;

export type ChartDateRange = {
	start: number;
	end: number;
	label: string;
};

export function getMaxChartDate(): Date {
	return new Date();
}

export function formatChartDate(
	year: number,
	month: number,
	day: number,
): string {
	return `${year}.${String(month).padStart(2, "0")}.${String(day).padStart(2, "0")}`;
}

function parseDate(value: string): ChartDate | null {
	const text = value.trim();
	const match = /^(\d{4})(?:\.(\d{2})(?:\.(\d{2}))?)?$/.exec(text);
	if (!match) return null;

	const year = Number(match[1]);
	const month = match[2] ? Number(match[2]) : null;
	const day = match[3] ? Number(match[3]) : null;
	if (year < MIN_CHART_YEAR || year > getMaxChartDate().getFullYear()) {
		return null;
	}
	if (month !== null && (month < 1 || month > 12)) return null;
	if (day !== null && month !== null) {
		const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
		if (day < 1 || day > daysInMonth) return null;
	}

	const base = year * 10000 + (month ?? 0) * 100;
	return {
		text,
		first: base + (day ?? 0),
		last: base + (day ?? (month === null ? 9999 : 99)),
	};
}

function parseRange(
	startValue: string,
	endValue: string,
	latestDate?: number,
): ChartDateRange | null {
	const start = parseDate(startValue);
	const end = endValue.trim() ? parseDate(endValue) : start;
	// A current month or year remains a full period.
	if (
		!start ||
		!end ||
		start.first > end.last ||
		(latestDate !== undefined &&
			(start.first > latestDate || end.first > latestDate))
	) {
		return null;
	}
	return {
		start: start.first,
		end: end.last,
		label: start.text === end.text ? start.text : `${start.text} - ${end.text}`,
	};
}

export function parseDateRange(
	startValue: string,
	endValue: string,
): ChartDateRange | null {
	return parseRange(startValue, endValue);
}

export function parseSelectableDateRange(
	startValue: string,
	endValue: string,
): ChartDateRange | null {
	const latest = getMaxChartDate();
	const latestDate =
		latest.getFullYear() * 10000 +
		(latest.getMonth() + 1) * 100 +
		latest.getDate();
	return parseRange(startValue, endValue, latestDate);
}

export function dateRangePath(range: ChartDateRange): string {
	const parts = range.label.split(" - ");
	return parts.length === 2 ? `${parts[0]}-${parts[1]}` : parts[0];
}

export function datePathFromBounds(start: number, end: number): string {
	const startYear = Math.floor(start / 10000);
	const endYear = Math.floor(end / 10000);
	if (start % 10000 === 0 && end % 10000 === 9999) {
		if (startYear === endYear) return String(startYear);
		if (startYear % 10 === 0 && endYear === startYear + 9) {
			return `${startYear}s`;
		}
		return `${startYear}-${endYear}`;
	}
	const format = (value: number, isEnd: boolean) => {
		const year = Math.floor(value / 10000);
		const month = Math.floor((value % 10000) / 100);
		const day = value % 100;
		const sentinel = isEnd ? 99 : 0;
		if (month === sentinel) return String(year);
		const result = `${year}.${String(month).padStart(2, "0")}`;
		return day === sentinel
			? result
			: `${result}.${String(day).padStart(2, "0")}`;
	};
	const first = format(start, false);
	const last = format(end, true);
	return first === last ? first : `${first}-${last}`;
}

export function rangeFromPath(pathname: string): [string, string] | null {
	const match = /^\/charts\/(?:daily\/|weekly\/)?[^/]+\/[^/]+\/([^/]+)/.exec(
		pathname,
	);
	if (!match) return null;
	const parts = match[1].split("-");
	if (
		parts.length > 2 ||
		(!parts[0].includes(".") && !parts[1]?.includes("."))
	) {
		return null;
	}
	const start = parts[0];
	const end = parts[1] ?? "";
	return parseDateRange(start, end) ? [start, end] : null;
}
