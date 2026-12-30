// @vitest-environment jsdom

import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import {
	defaultStreamLinkColors,
	type StreamLinkSettings,
} from "~/shared/stream-links/settings";

import { StreamLinkColorSettings } from "./stream-link-color-settings";

vi.mock("webextension-polyfill", () => ({ default: {} }));
vi.mock("~/shared/utils/storage", () => ({}));

const onChange = vi.fn();
let container: HTMLDivElement;

const settings: StreamLinkSettings = {
	useServiceColors: true,
	colors: { ...defaultStreamLinkColors },
	searchDownvotedLinks: true,
};

const renderCard = (next: StreamLinkSettings) =>
	act(() =>
		render(
			<StreamLinkColorSettings settings={next} onChange={onChange} />,
			container,
		),
	);

const tidalRow = () => {
	const row = container
		.querySelector('[aria-label="Tidal icon color"]')
		?.closest("label");
	if (!row) throw new Error("Missing Tidal row");
	return row;
};

beforeEach(() => {
	onChange.mockReset();
	container = document.createElement("div");
	document.body.append(container);
});

afterEach(async () => {
	await act(() => render(null, container));
	container.remove();
});

describe("StreamLinkColorSettings", () => {
	test("shows Tidal following the site theme and saves a picked color", async () => {
		await renderCard(settings);
		expect(tidalRow().textContent).toContain(
			"(Matches the site theme if left at default)",
		);

		const input = tidalRow().querySelector("input")!;
		input.value = "#33ffee";
		await act(() => {
			input.dispatchEvent(new Event("change"));
		});
		expect(onChange).toHaveBeenCalledWith({
			...settings,
			colors: { ...settings.colors, tidal: "#33ffee" },
		});
	});

	test("returns a custom Tidal color to the site theme", async () => {
		await renderCard({
			...settings,
			colors: { ...settings.colors, tidal: "#33ffee" },
		});
		expect(tidalRow().textContent).not.toContain(
			"(Matches the site theme if left at default)",
		);

		await act(() => tidalRow().querySelector("button")!.click());
		expect(onChange).toHaveBeenCalledWith(settings);
	});
});
