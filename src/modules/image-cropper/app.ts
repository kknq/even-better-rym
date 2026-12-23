import { runScript, waitForElement } from "~/shared/utils/dom";

type CropDirection = "left" | "right" | "top" | "bottom";

type CropControl = {
	direction: CropDirection;
	adjustment: number;
	label: string;
	anchorIndex: number;
};

const controls: readonly CropControl[] = [
	{ direction: "left", adjustment: 50, label: "-50", anchorIndex: 0 },
	{ direction: "left", adjustment: 10, label: "-10", anchorIndex: 0 },
	{ direction: "left", adjustment: -10, label: "+10", anchorIndex: 1 },
	{ direction: "left", adjustment: -50, label: "+50", anchorIndex: 1 },
	{ direction: "right", adjustment: 50, label: "-50", anchorIndex: 3 },
	{ direction: "right", adjustment: 10, label: "-10", anchorIndex: 3 },
	{ direction: "right", adjustment: -10, label: "+10", anchorIndex: 4 },
	{ direction: "right", adjustment: -50, label: "+50", anchorIndex: 4 },
	{ direction: "top", adjustment: 50, label: "-50", anchorIndex: 6 },
	{ direction: "top", adjustment: 10, label: "-10", anchorIndex: 6 },
	{ direction: "top", adjustment: -10, label: "+10", anchorIndex: 7 },
	{ direction: "top", adjustment: -50, label: "+50", anchorIndex: 7 },
	{ direction: "bottom", adjustment: 50, label: "-50", anchorIndex: 9 },
	{ direction: "bottom", adjustment: 10, label: "-10", anchorIndex: 9 },
	{ direction: "bottom", adjustment: -10, label: "+10", anchorIndex: 10 },
	{ direction: "bottom", adjustment: -50, label: "+50", anchorIndex: 10 },
];

const pageFunctions: Record<CropDirection, string> = {
	left: "trimLeft",
	right: "trimRight",
	top: "trimTop",
	bottom: "trimBottom",
};

type Movement = { arrow: string; label: string };

const movements: Record<
	CropDirection,
	{ inward: Movement; outward: Movement }
> = {
	left: {
		inward: { arrow: "\u2192", label: "right" },
		outward: { arrow: "\u2190", label: "left" },
	},
	right: {
		inward: { arrow: "\u2190", label: "left" },
		outward: { arrow: "\u2192", label: "right" },
	},
	top: {
		inward: { arrow: "\u2193", label: "down" },
		outward: { arrow: "\u2191", label: "up" },
	},
	bottom: {
		inward: { arrow: "\u2191", label: "up" },
		outward: { arrow: "\u2193", label: "down" },
	},
};

export async function main(): Promise<void> {
	const [topBar, bottomBar] = await Promise.all([
		waitForElement<HTMLElement>("#controlbara"),
		waitForElement<HTMLElement>("#controlbarb"),
	]);

	addControls(topBar);
	addControls(bottomBar);
}

function addControls(bar: HTMLElement): void {
	if (bar.dataset.ebrImageCropper === "true") return;

	bar.style.display = "flex";
	bar.style.flexWrap = "wrap";
	bar.style.alignItems = "center";
	bar.style.columnGap = "3px";
	bar.style.rowGap = "3px";

	const inputs = [...bar.querySelectorAll<HTMLInputElement>("input")];
	const anchors = new Map<number, HTMLElement>();

	for (const control of controls) {
		const anchor = inputs[control.anchorIndex];
		if (!anchor) {
			throw new Error(
				`Could not find crop control ${control.anchorIndex} in #${bar.id}`,
			);
		}
		anchors.set(control.anchorIndex, anchor);
	}

	for (const control of controls) {
		const anchor = anchors.get(control.anchorIndex);
		if (!anchor) {
			throw new Error(
				`Could not find crop control ${control.anchorIndex} in #${bar.id}`,
			);
		}

		const button = createControl(control);
		anchor.after(button);
		anchors.set(control.anchorIndex, button);
	}

	bar.dataset.ebrImageCropper = "true";
}

function createControl({
	direction,
	adjustment,
	label,
}: CropControl): HTMLButtonElement {
	const movement = movements[direction][adjustment > 0 ? "inward" : "outward"];
	const button = document.createElement("button");
	button.type = "button";
	button.textContent = `${movement.arrow} ${label}`;
	button.title = `Move ${direction} edge ${movement.label} by ${Math.abs(adjustment)} pixels`;
	button.setAttribute("aria-label", button.title);
	button.addEventListener("click", () => {
		void runScript(`${pageFunctions[direction]}(${adjustment})`);
	});

	return button;
}
