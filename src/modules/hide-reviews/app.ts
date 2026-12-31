import {
	appendFloatingControl,
	floatingControlOrder,
} from "~/shared/floating-controls";
import { eyeIcon } from "~/shared/icons/eye";
import { getModuleEnabled, setModuleEnabled } from "~/shared/page-settings";
import { waitForDocumentReady } from "~/shared/utils/dom";
import { isOwnProfile, isOwnUserPage } from "~/shared/utils/user";
import { prepareCollectionRows } from "~/shared/visibility/collection";
import {
	getReleaseVisibilityControls,
	setupReleaseVisibilityLayout,
} from "~/shared/visibility/release-controls";
import {
	hasOwnReleaseRating,
	observeOwnReleaseRating,
} from "~/shared/visibility/release-rating";
import {
	getSessionVisibility,
	setReleaseReviewListVisibility,
	setSessionVisibility,
} from "~/shared/visibility/session-state";
import {
	getReleaseControlLayout,
	getReviewSettings,
	type ReviewVisibilityPage,
} from "~/shared/visibility/settings";

import {
	getRatingsPageType,
	isReleaseListsPage,
	isReleaseReviewList,
	preservesListVisibility,
} from "../hide-ratings/page-type";
import { injectHideReviewStyles } from "./styles";

const REVIEW_PAGES = new Set<string>([
	"home",
	"release",
	"film",
	"collection",
	"profile",
	"review",
]);

export const isReviewPage = (page: string): page is ReviewVisibilityPage =>
	REVIEW_PAGES.has(page);

const isReleaseOrFilmPage = (page: ReviewVisibilityPage): boolean =>
	page === "release" || page === "film";

export const main = async (): Promise<void> => {
	const settings = await getReviewSettings();
	const page = getRatingsPageType(globalThis.location.pathname);
	if (
		!page ||
		!isReviewPage(page) ||
		!settings.pages[page] ||
		isReleaseListsPage(globalThis.location.pathname)
	)
		return;

	await waitForDocumentReady();
	if (page === "profile" && isOwnProfile()) return;
	if (page === "collection" && isOwnUserPage()) return;
	if (page === "collection") prepareCollectionRows();

	const applyReleaseRatingPolicy = (hasReleaseRating: boolean) => {
		const shouldHide =
			settings.reviews === "always" ||
			!isReleaseOrFilmPage(page) ||
			!hasReleaseRating;
		document.body.classList.toggle("ebr-hide-reviews", shouldHide);
		document.body.classList.toggle(
			"ebr-show-friend-reviews",
			shouldHide &&
				isReleaseOrFilmPage(page) &&
				(settings.friends === "always" ||
					(settings.friends === "after-release-rated" && hasReleaseRating)),
		);
	};
	const hasReleaseRating = hasOwnReleaseRating();
	applyReleaseRatingPolicy(hasReleaseRating);
	const preserveVisibility = preservesListVisibility(
		page,
		globalThis.location.pathname,
	);
	const sessionVisibility = preserveVisibility
		? getSessionVisibility("reviews", globalThis.location.pathname)
		: null;
	if (sessionVisibility !== null) {
		document.body.classList.toggle("ebr-hide-reviews", !sessionVisibility);
	}
	injectHideReviewStyles();
	if (
		isReleaseOrFilmPage(page) &&
		!isReleaseReviewList(globalThis.location.pathname)
	) {
		setupReleaseVisibilityLayout(await getReleaseControlLayout());
		observeOwnReleaseRating(applyReleaseRatingPolicy);
	}
	if (settings.globalButton) {
		insertGlobalReviewButton();
	}
	if (settings.buttons) {
		if (
			isReleaseOrFilmPage(page) &&
			!isReleaseReviewList(globalThis.location.pathname)
		) {
			insertReleaseReviewButton();
		} else {
			insertReviewButton(false, preserveVisibility);
		}
	}
};

const insertReleaseReviewButton = (): void => {
	if (document.getElementById("ebr-show-review-btn-release")) return;
	const controls = getReleaseVisibilityControls();
	if (!controls) return;

	const wrapper = document.createElement("div");
	wrapper.id = "ebr-show-review-btn-release-wrapper";
	wrapper.classList.add("ebr-release-toggle-wrapper");

	const button = document.createElement("div");
	button.id = "ebr-show-review-btn-release";
	button.tabIndex = 0;
	button.setAttribute("role", "button");
	button.classList.add("review_btn", "ebr-release-review-toggle");
	wireReviewButton(button, false, (visible) => {
		setReleaseReviewListVisibility(
			"reviews",
			globalThis.location.pathname,
			visible,
		);
	});
	wrapper.appendChild(button);

	controls.appendChild(wrapper);
};

const insertReviewButton = (
	global: boolean,
	preserveVisibility = false,
): void => {
	const id = global
		? "ebr-toggle-hide-reviews-btn"
		: "ebr-show-review-btn-generic";
	if (document.getElementById(id)) return;

	const button = document.createElement("button");
	button.id = id;
	button.type = "button";
	button.classList.add("ebr-review-toggle-floating");
	if (global) {
		button.classList.add("ebr-review-module-toggle");
		wireGlobalReviewButton(button);
	} else {
		wireReviewButton(button, false, (visible) => {
			if (preserveVisibility) {
				setSessionVisibility("reviews", globalThis.location.pathname, visible);
			}
		});
	}
	appendFloatingControl(
		button,
		global ? "module" : "page",
		floatingControlOrder.reviews,
	);
};

export const insertGlobalReviewButton = (): void => insertReviewButton(true);

const wireGlobalReviewButton = (button: HTMLElement): void => {
	const update = async () => {
		const enabled = await getModuleEnabled("hideReviews");
		const label = enabled ? "Disable Hide Reviews" : "Enable Hide Reviews";
		const text = document.createElement("span");
		text.textContent = label;
		button.replaceChildren(text);
		button.setAttribute("aria-label", label);
	};

	void update();
	const toggleModule = async (): Promise<void> => {
		await setModuleEnabled(
			"hideReviews",
			!(await getModuleEnabled("hideReviews")),
		);
		globalThis.location.reload();
	};
	button.addEventListener("click", () => {
		void toggleModule();
	});
};

const wireReviewButton = (
	button: HTMLElement,
	global: boolean,
	onVisibilityChange?: (visible: boolean) => void,
): void => {
	const update = (hidden: boolean) => {
		button.dataset.hiding = String(hidden);
		let label: string;
		if (global) {
			label = hidden ? "Disable Hide Reviews" : "Enable Hide Reviews";
		} else {
			label = hidden ? "Show Reviews" : "Hide Reviews";
		}
		const text = document.createElement("span");
		text.textContent = label;
		button.replaceChildren(eyeIcon(hidden), text);
		button.setAttribute("aria-label", label);
	};

	const toggle = () => {
		const hidden = button.dataset.hiding === "true";
		document.body.classList.toggle("ebr-hide-reviews", !hidden);
		onVisibilityChange?.(hidden);
		update(!hidden);
	};

	update(document.body.classList.contains("ebr-hide-reviews"));
	button.addEventListener("click", toggle);
	if (button.getAttribute("role") === "button") {
		button.addEventListener("keydown", (event) => {
			if (event.key !== "Enter" && event.key !== " ") return;

			event.preventDefault();
			toggle();
		});
	}
};
