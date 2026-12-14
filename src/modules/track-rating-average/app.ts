import { waitForDocumentReady } from "~/shared/utils/dom";
import { getUnratedTrackMode, type UnratedTrackMode } from "./settings";

const resultId = "ebr-track-rating-average";
const relevantSelector = "#track_ratings, #my_track_ratings, #my_catalog";
const releaseWidgetSelector =
	'#my_catalog .my_catalog_rating[id^="my_catalog_rating_l_"]';

function parseRating(text: string | null | undefined): number | null {
	const value = text?.trim();
	if (!value || value === "---") return 0;
	const rating = Number(value);
	return Number.isFinite(rating) &&
		rating >= 0 &&
		rating <= 5 &&
		Number.isInteger(rating * 2)
		? rating
		: null;
}

export type TrackRatingAverage = {
	exact: number;
	rounded: number;
	rated: number;
	total: number;
};

/**
 * Averages track ratings, where 0 means unrated. Returns null when any rating
 * is unrecognized. In "ignore" mode, unrated tracks are left out of the
 * average; with no rated tracks the average is 0.
 */
export function averageTrackRatings(
	ratings: readonly (number | null)[],
	mode: UnratedTrackMode,
): TrackRatingAverage | null {
	let sum = 0;
	let rated = 0;
	for (const rating of ratings) {
		if (rating == null) return null;
		sum += rating;
		if (rating) rated++;
	}
	const count = mode === "ignore" ? rated : ratings.length;
	const exact = count ? sum / count : 0;
	return {
		exact,
		rounded: Math.round(exact * 2) / 2,
		rated,
		total: ratings.length,
	};
}

export function describeTrackRatingAverage(
	average: TrackRatingAverage | null,
	mode: UnratedTrackMode,
): string {
	if (!average) return "Track average unavailable: unrecognized track rating.";
	const { exact, rounded, rated, total } = average;
	if (mode === "ignore") {
		return rated
			? `Suggested release rating: ${rounded.toFixed(1)} / 5 (average: ${exact.toFixed(2)}, rated: ${rated}/${total}; unrated tracks ignored)`
			: `Suggested release rating unavailable (rated: 0/${total}; unrated tracks ignored)`;
	}
	return `Suggested release rating: ${rounded.toFixed(1)} / 5 (average: ${exact.toFixed(2)}, rated: ${rated}/${total}; unrated tracks count as 0)`;
}

/**
 * Places a release rating through RYM's own widget so the site saves it as if
 * the user clicked the stars. RYM maps the click offset to a rating with
 * `x <= 12 ? 0 : x > 94 ? 10 : floor(1 + (x - 12) / 9)` (half-star units).
 */
export function placeReleaseRating(widget: Element, rating: number): void {
	const units = Math.round(rating * 2);
	if (units < 1 || units > 10) return;
	const offset = units === 10 ? 98 : 12 + 9 * (units - 1) + 4.5;
	const rect = widget.getBoundingClientRect();
	const clientX = rect.left + offset;
	const clientY = rect.top + rect.height / 2;
	widget.dispatchEvent(
		new MouseEvent("click", {
			bubbles: true,
			cancelable: true,
			clientX,
			clientY,
		}),
	);
}

export async function main(): Promise<() => void> {
	const [, unratedMode] = await Promise.all([
		waitForDocumentReady(),
		getUnratedTrackMode(),
	]);
	const ratings = new WeakMap<Element, number | null>();
	let suggestion: number | null = null;

	// RYM temporarily replaces the number with a preview while hovering.
	const readStable = (widget: Element): number | null => {
		if (!widget.classList.contains("inrate") || !ratings.has(widget)) {
			ratings.set(
				widget,
				parseRating(widget.querySelector(".rating_num")?.textContent),
			);
		}
		return ratings.get(widget) ?? null;
	};

	const build = () => {
		const result = document.createElement("div");
		result.id = resultId;
		result.className = "ebr-track-rating-average";
		const text = document.createElement("span");
		text.className = "ebr-track-rating-average-text";
		text.setAttribute("role", "status");
		text.title =
			unratedMode === "ignore"
				? "Unrated tracks are ignored."
				: "Unrated tracks count as zero.";
		const button = document.createElement("button");
		button.type = "button";
		button.className = "ebr-track-rating-average-apply btn blue_btn btn_small";
		button.addEventListener("click", () => {
			const widget = document.querySelector(releaseWidgetSelector);
			if (widget && suggestion != null) placeReleaseRating(widget, suggestion);
		});
		result.append(text, " ", button);
		return result;
	};

	const readTracks = (tracks: NodeListOf<Element>) =>
		[...tracks].map((track) =>
			readStable(track.querySelector(".my_catalog_rating") ?? track),
		);

	const buttonState = (widget: Element | null) => {
		if (!widget) {
			return {
				label: "Apply release rating",
				title: "Release rating control not found.",
				disabled: true,
			};
		}
		if (suggestion == null) {
			return {
				label: "Apply release rating",
				title: "Rate at least one track to suggest a release rating.",
				disabled: true,
			};
		}
		const title = "Saves the suggested rating as your release rating.";
		if (readStable(widget) === suggestion) {
			return { label: "Release rating applied", title, disabled: true };
		}
		return {
			label: `Set release rating to ${suggestion.toFixed(1)}`,
			title,
			disabled: widget.classList.contains("loading"),
		};
	};

	const updateButton = (button: HTMLButtonElement) => {
		const { label, title, disabled } = buttonState(
			document.querySelector(releaseWidgetSelector),
		);
		if (button.textContent !== label) button.textContent = label;
		button.disabled = disabled;
		button.title = title;
	};

	const render = () => {
		const list = document.querySelector("#track_ratings");
		const tracks = list?.querySelectorAll("li.track");
		let result = document.getElementById(resultId);
		if (!list || !tracks?.length) {
			result?.remove();
			return;
		}

		const average = averageTrackRatings(readTracks(tracks), unratedMode);

		result ??= build();
		if (list.nextElementSibling !== result) list.after(result);
		const textElement = result.querySelector(".ebr-track-rating-average-text")!;
		const button = result.querySelector("button")!;

		suggestion = !average || average.rounded < 0.5 ? null : average.rounded;
		const text = describeTrackRatingAverage(average, unratedMode);
		if (textElement.textContent !== text) textElement.textContent = text;

		updateButton(button);
	};

	const observer = new MutationObserver((mutations) => {
		if (
			mutations.some((mutation) => {
				const target =
					mutation.target instanceof Element
						? mutation.target
						: mutation.target.parentElement;
				if (target?.closest(`#${resultId}`)) return false;
				if (target?.closest(relevantSelector)) return true;
				return [...mutation.addedNodes, ...mutation.removedNodes].some(
					(node) =>
						node instanceof Element &&
						(node.matches(relevantSelector) ||
							node.querySelector(relevantSelector)),
				);
			})
		) {
			render();
		}
	});
	render();
	observer.observe(document.body, {
		childList: true,
		subtree: true,
		characterData: true,
		attributes: true,
		attributeFilter: ["class"],
	});
	return () => observer.disconnect();
}
