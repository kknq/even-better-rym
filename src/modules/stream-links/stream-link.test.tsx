// @vitest-environment jsdom

import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import type { Searchable, Service } from "~/shared/services/types";
import { complete } from "~/shared/utils/one-shot";

import { StreamLink } from "./stream-link";
import { getStreamLinkState } from "./stream-link-state";
import type { PageData } from "./use-page-data";

vi.mock("./stream-link-state", () => ({ getStreamLinkState: vi.fn() }));

const Icon = () => <svg />;
const spotify = {
	id: "spotify",
	name: "Spotify",
	regex: /spotify/,
	icon: Icon,
	foundIcon: Icon,
	notFoundIcon: Icon,
	search: vi.fn(),
} satisfies Service & Searchable;
const webUrl = "https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy";
const pageData = complete({} as PageData);

let container: HTMLDivElement;

beforeEach(() => {
	vi.mocked(getStreamLinkState).mockResolvedValue(
		complete({ _tag: "found", url: webUrl }),
	);
	container = document.createElement("div");
	document.body.append(container);
});

afterEach(async () => {
	await act(() => render(null, container));
	container.remove();
});

const renderLink = async (appLinkServices?: ReadonlySet<"spotify">) => {
	await act(() =>
		render(
			<StreamLink
				service={spotify}
				pageData={pageData}
				appLinkServices={appLinkServices}
			/>,
			container,
		),
	);
	await vi.waitFor(() => expect(container.querySelector("a")).not.toBeNull());
	return container.querySelector("a")!;
};

describe("StreamLink", () => {
	test("opens the web link in a new tab by default", async () => {
		const link = await renderLink();
		expect(link.getAttribute("href")).toBe(webUrl);
		expect(link.target).toBe("_blank");
	});

	test("opens the app when enabled for the service", async () => {
		const link = await renderLink(new Set(["spotify"]));
		expect(link.getAttribute("href")).toBe(
			"spotify:album:4aawyAB9vmqN3uQ7FjRGTy",
		);
		expect(link.hasAttribute("target")).toBe(false);
	});
});
