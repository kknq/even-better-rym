// @vitest-environment jsdom

import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, expect, test, vi } from "vitest";
import { sendBackgroundMessage } from "~/shared/utils/messaging";
import { main as showStreamLinks } from "../stream-links/app";
import { preloadImages } from "./preload-images";

vi.mock("~/shared/page-settings", () => ({
	runModule: (_key: string, callback: () => void) => callback(),
}));
vi.mock("~/shared/release-data", () => ({
	isSupportedReleasePagePath: () => true,
	findReleaseIssue: () => ({
		catalogNumber: "CAT-1",
		country: "",
		format: "CD",
		label: "Example Label",
		artist: "Example Artist",
		title: "Example Album",
		year: 2020,
	}),
}));
vi.mock("~/shared/utils/messaging", () => ({
	sendBackgroundMessage: vi.fn(),
}));
vi.mock("~/shared/stream-links/app-link-settings", () => ({
	getEnabledAppLinkServices: vi.fn().mockResolvedValue(new Set()),
}));
vi.mock("~/shared/stream-links/settings", () => ({
	getStreamLinkSettings: vi.fn().mockResolvedValue({}),
}));
vi.mock("../stream-links/stream-links", () => ({
	StreamLinks: () => null,
}));
vi.mock("./preload-images", () => ({ preloadImages: vi.fn() }));

afterEach(async () => {
	const container = document.getElementById("even-better-rym-discogs-carousel");
	if (container) await act(() => render(null, container));
	const streamLinks = document.getElementById("even-better-rym");
	if (streamLinks) await act(() => render(null, streamLinks));
	document.body.replaceChildren();
	vi.unstubAllEnvs();
	vi.resetAllMocks();
});

test("attributes matched release images outside the existing cover link", async () => {
	vi.stubEnv("VITE_DISCOGS_KEY", "test-key");
	vi.stubEnv("VITE_DISCOGS_SECRET", "test-secret");
	document.body.innerHTML = `
		<div class="page_release_art_frame">
			<div class="hide-for-small">
				<a id="original-cover-link" href="/original-cover">
					<div class="coverart_example">
						<img alt="Cover art" src="https://example.com/rym.jpg">
					</div>
				</a>
			</div>
			<div id="media_link_button_container_top"></div>
		</div>
	`;
	const result = (body: unknown) => ({
		id: "request",
		type: "fetch" as const,
		data: { body: JSON.stringify(body), status: 200, statusText: "OK" },
	});
	vi.mocked(sendBackgroundMessage)
		.mockResolvedValueOnce(
			result({
				results: [
					{
						catno: "CAT-1",
						label: ["Example Label"],
						title: "Example Artist - Example Album",
						resource_url: "https://api.discogs.com/releases/123",
					},
				],
			}),
		)
		.mockResolvedValueOnce(
			result({
				images: [
					{ type: "primary", uri: "https://example.com/primary.jpg" },
					{ type: "secondary", uri: "https://example.com/secondary.jpg" },
				],
			}),
		);
	const secondary = document.createElement("img");
	secondary.src = "https://example.com/secondary.jpg";
	vi.mocked(preloadImages).mockResolvedValue([secondary]);

	await act(() => showStreamLinks());
	const originalStreamLinks = document.querySelector(".ebr-stream-links")!;
	const coverLink = document.querySelector<HTMLAnchorElement>(
		"#original-cover-link",
	)!;
	expect(originalStreamLinks.nextElementSibling).toBe(coverLink);

	await act(async () => {
		await import("./main");
	});
	const frame = document.querySelector<HTMLElement>(".page_release_art_frame")!;
	expect(coverLink.nextElementSibling?.nextElementSibling).toBe(
		originalStreamLinks,
	);
	const button = frame.querySelector<HTMLButtonElement>(
		"#even-better-rym-discogs-carousel-button",
	)!;
	expect(button).not.toBeNull();
	expect(frame.querySelector(".ebr-discogs-carousel-attribution")).toBeNull();

	await act(async () => {
		button.click();
		await Promise.resolve();
	});
	await vi.waitFor(() => {
		expect(preloadImages).toHaveBeenCalledWith([
			"https://example.com/secondary.jpg",
		]);
		expect(
			frame.querySelector(".ebr-discogs-carousel-attribution a"),
		).not.toBeNull();
	});
	const attribution = frame.querySelector<HTMLAnchorElement>(
		".ebr-discogs-carousel-attribution a",
	)!;
	expect(attribution.href).toBe("https://www.discogs.com/release/123");
	expect(attribution.textContent?.trim()).toBe("Data provided by Discogs.");
	expect(coverLink.contains(attribution)).toBe(false);
	expect(coverLink.nextElementSibling?.contains(attribution)).toBe(true);
	expect(attribution.rel.split(/\s+/)).not.toContain("nofollow");

	await act(() => render(null, originalStreamLinks));
	originalStreamLinks.remove();
	coverLink.setAttribute("href", "buy/");
	await act(() => showStreamLinks());
	const streamLinks = document.getElementById("even-better-rym");
	expect(streamLinks).not.toBeNull();
	expect(coverLink.nextElementSibling?.contains(attribution)).toBe(true);
	expect(coverLink.nextElementSibling?.nextElementSibling).toBe(streamLinks);

	const coverClick = vi.fn();
	coverLink.addEventListener("click", coverClick);
	let wasPrevented = true;
	frame.addEventListener(
		"click",
		(event) => {
			wasPrevented = event.defaultPrevented;
			event.preventDefault();
		},
		{ once: true },
	);
	attribution.dispatchEvent(
		new MouseEvent("click", { bubbles: true, cancelable: true }),
	);
	expect(wasPrevented).toBe(false);
	expect(coverClick).not.toHaveBeenCalled();

	await act(() =>
		frame
			.querySelector<HTMLButtonElement>(
				'[aria-label="Previous Discogs image"]',
			)!
			.click(),
	);
	expect(frame.querySelector(".ebr-discogs-carousel-attribution")).toBeNull();
	await act(() =>
		frame
			.querySelector<HTMLButtonElement>('[aria-label="Next Discogs image"]')!
			.click(),
	);
	expect(
		frame.querySelector<HTMLAnchorElement>(
			".ebr-discogs-carousel-attribution a",
		)?.href,
	).toBe("https://www.discogs.com/release/123");

	await act(() =>
		frame
			.querySelector<HTMLButtonElement>('[aria-label="Close Discogs images"]')!
			.click(),
	);
	expect(frame.querySelector(".ebr-discogs-carousel-attribution")).toBeNull();
	await act(() => button.click());
	expect(
		frame.querySelector<HTMLAnchorElement>(
			".ebr-discogs-carousel-attribution a",
		)?.href,
	).toBe("https://www.discogs.com/release/123");
	expect(sendBackgroundMessage).toHaveBeenCalledTimes(2);
});
