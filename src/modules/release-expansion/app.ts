import {
	appendFloatingControl,
	floatingControlOrder,
} from "~/shared/floating-controls";

type Disclosure = {
	controls: readonly HTMLElement[];
	isExpanded: () => boolean;
	setExpanded: (expanded: boolean) => void;
};

const reviewControl = ".review_body .review_supplement_expand";

function getSectionDisclosures(release: Element): Disclosure[] {
	const disclosures: Disclosure[] = [];
	const issueControls = [
		...release.querySelectorAll<HTMLElement>(
			".section_issues [id='expand_button']",
		),
	];
	const issueLists = release.querySelectorAll(".section_issues ul.issues");

	if (issueControls.length && issueLists.length) {
		disclosures.push({
			controls: issueControls,
			isExpanded: () => issueLists[0].classList.contains("expanded"),
			setExpanded: (expanded) => {
				for (const list of issueLists)
					list.classList.toggle("expanded", expanded);
				for (const control of issueControls) {
					const state = expanded ? "compact" : "expand";
					const label = control.parentElement?.querySelector(
						`[id='issue_expand_text_${state}']`,
					)?.textContent;
					if (label) control.textContent = label;
					control.dataset.state = expanded ? "expanded" : "compact";
				}
			},
		});
	}

	for (const id of ["issues", "credits_small"]) {
		const panel = release.querySelector(`#expand_full_${id}`);
		const control = panel?.querySelector<HTMLElement>(
			`#expand_full_header_${id}`,
		);
		if (!panel || !control) continue;
		disclosures.push({
			controls: [control],
			isExpanded: () => panel.classList.contains("expanded"),
			setExpanded: (expanded) => panel.classList.toggle("expanded", expanded),
		});
	}

	for (const suffix of ["", "credits_mobile"]) {
		const panel = release.querySelector<HTMLElement>(
			`#minor_credits_${suffix}`,
		);
		const show = release.querySelector<HTMLElement>(
			`#track_minor_show_${suffix}`,
		);
		const hide = release.querySelector<HTMLElement>(
			`#track_minor_hide_${suffix}`,
		);
		const control = show?.closest<HTMLElement>(".expand_button");
		if (!panel || !show || !hide || !control) continue;
		disclosures.push({
			controls: [control],
			isExpanded: () => panel.style.display !== "none",
			setExpanded: (expanded) => {
				panel.style.display = expanded ? "" : "none";
				show.style.display = expanded ? "none" : "";
				hide.style.display = expanded ? "" : "none";
			},
		});
	}

	for (const id of ["tracks", "tracks_mobile"]) {
		const tracks = release.querySelector(`#${id}`);
		const control = release.querySelector<HTMLElement>(
			`#track_credit_show_link_${id}`,
		);
		if (!tracks || !control) continue;
		disclosures.push({
			controls: [control],
			isExpanded: () => tracks.classList.contains("allcredits"),
			setExpanded: (expanded) => {
				tracks.classList.toggle("allcredits", expanded);
				const action = expanded ? "hide" : "show";
				const label = release.querySelector(
					`#track_credit_${action}_msg_${id}`,
				)?.textContent;
				if (label) control.textContent = label;
			},
		});
	}

	return disclosures;
}

function getReviewDisclosure(control: HTMLElement): Disclosure | undefined {
	const supplement = control.nextElementSibling;
	if (
		!(supplement instanceof HTMLElement) ||
		!supplement.matches(".review_supplement")
	)
		return;
	return {
		controls: [control],
		isExpanded: () => control.style.display === "none",
		setExpanded: (expanded) => {
			supplement.classList.toggle("supplement_hidden", !expanded);
			supplement.style.removeProperty("display");
			control.style.display = expanded ? "none" : "";
		},
	};
}

export function addReleaseExpansion(
	release: Element,
	startExpanded: boolean,
): void {
	const button = document.createElement("button");
	button.type = "button";
	button.className = "ebr-release-expansion";
	const sections = getSectionDisclosures(release);
	const reviews = new Map<HTMLElement, Disclosure>();
	const controls = new WeakMap<HTMLElement, Disclosure>();
	let bulkExpanded = startExpanded ? true : undefined;

	const getDisclosures = () => [...sections, ...reviews.values()];
	const isExpanded = (disclosures: Disclosure[]) =>
		disclosures.every((disclosure) => disclosure.isExpanded());

	const updateButton = () => {
		const disclosures = getDisclosures();
		button.hidden = disclosures.length === 0;
		const label = isExpanded(disclosures) ? "Collapse all" : "Expand all";
		if (button.textContent !== label) button.textContent = label;
	};

	const syncReviews = () => {
		for (const control of reviews.keys()) {
			if (!release.contains(control)) reviews.delete(control);
		}
		for (const control of release.querySelectorAll<HTMLElement>(
			reviewControl,
		)) {
			if (reviews.has(control)) continue;
			const disclosure = getReviewDisclosure(control);
			if (!disclosure) continue;
			reviews.set(control, disclosure);
			controls.set(control, disclosure);
			if (bulkExpanded !== undefined) disclosure.setExpanded(bulkExpanded);
		}
		updateButton();
	};

	for (const section of sections) {
		for (const control of section.controls) controls.set(control, section);
		if (startExpanded) section.setExpanded(true);
	}
	syncReviews();
	appendFloatingControl(button, "page", floatingControlOrder.expansion);

	// RYM shares track-credit state across layouts and only updates one of its
	// duplicate issue buttons. Handle those controls from their actual DOM state.
	release.addEventListener(
		"click",
		(event) => {
			let target = event.target instanceof Element ? event.target : null;
			while (target && target !== release) {
				const disclosure =
					target instanceof HTMLElement && controls.get(target);
				if (disclosure) {
					event.preventDefault();
					event.stopPropagation();
					disclosure.setExpanded(!disclosure.isExpanded());
					updateButton();
					return;
				}
				target = target.parentElement;
			}
		},
		true,
	);

	button.addEventListener("click", () => {
		const disclosures = getDisclosures();
		bulkExpanded = !isExpanded(disclosures);
		for (const disclosure of disclosures) disclosure.setExpanded(bulkExpanded);
		updateButton();
	});

	new MutationObserver((records) => {
		if (
			records.some(({ addedNodes, removedNodes }) =>
				[...addedNodes, ...removedNodes].some(
					(node) =>
						node instanceof Element &&
						(node.matches(".review_supplement_expand") ||
							node.querySelector(".review_supplement_expand")),
				),
			)
		)
			syncReviews();
	}).observe(release, { childList: true, subtree: true });
}
