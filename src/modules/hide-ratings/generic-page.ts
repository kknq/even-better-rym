import {
	appendFloatingControl,
	floatingControlOrder,
} from "~/shared/floating-controls";
import { getModuleEnabled, setModuleEnabled } from "~/shared/page-settings";
import {
	getSessionVisibility,
	setSessionVisibility,
} from "~/shared/visibility/session-state";
import { wireButton } from "./button";
import { fireHide, fireShow } from "./events";

export const setupGenericPage = (
	showButton: boolean,
	preserveVisibility = false,
): void => {
	fireHide();
	const pathname = globalThis.location.pathname;
	const sessionVisibility = preserveVisibility
		? getSessionVisibility("ratings", pathname)
		: null;
	if (sessionVisibility) fireShow();
	if (!showButton) return;

	const button = document.createElement("button");
	button.id = "ebr-show-rating-btn-generic";
	button.type = "button";
	button.classList.add("ebr-rating-toggle-floating");
	wireButton(button, false, (visible) => {
		if (preserveVisibility) {
			setSessionVisibility("ratings", pathname, visible);
		}
	});

	appendFloatingControl(button, "page", floatingControlOrder.ratings);
};

export const insertGlobalRatingButton = (): void => {
	if (document.getElementById("ebr-toggle-hide-ratings-btn")) return;

	const button = document.createElement("button");
	button.id = "ebr-toggle-hide-ratings-btn";
	button.type = "button";
	button.classList.add(
		"ebr-rating-toggle-floating",
		"ebr-rating-module-toggle",
	);

	const update = async () => {
		const enabled = await getModuleEnabled("hideRatings");
		const label = enabled ? "Disable Hide Ratings" : "Enable Hide Ratings";
		const text = document.createElement("span");
		text.textContent = label;
		button.replaceChildren(text);
		button.setAttribute("aria-label", label);
		button.setAttribute("title", label);
	};

	void update();
	const toggle = async () => {
		await setModuleEnabled(
			"hideRatings",
			!(await getModuleEnabled("hideRatings")),
		);
		globalThis.location.reload();
	};
	button.addEventListener("click", () => {
		void toggle().catch((error: unknown) => {
			console.error("[hide-ratings] Failed to toggle module", error);
		});
	});
	appendFloatingControl(button, "module", floatingControlOrder.ratings);
};
