// @vitest-environment jsdom

import { describe, expect, test } from "vitest";

import { insertAfterCover, insertStreamLinks } from "./placement";

describe("insertStreamLinks", () => {
	test("keeps suggested links below the Discogs cover when there is no RYM artwork", () => {
		const container = document.createElement("div");
		container.innerHTML =
			'<div class="ebr-discogs-cover-placeholder"></div><div>Existing links</div>';
		const app = document.createElement("div");
		insertStreamLinks(container, app);
		expect(container.firstElementChild?.className).toBe(
			"ebr-discogs-cover-placeholder",
		);
		expect(container.children[1]).toBe(app);
	});

	test("places stream links below a video preview", () => {
		const container = document.createElement("div");
		container.innerHTML = `
			<a href="https://youtu.be/example"><div class="coverart_yt"></div></a>
			<div id="media_link_button_container_top"></div>
		`;
		const app = document.createElement("div");

		insertStreamLinks(container, app);

		expect(container.children[1]).toBe(app);
	});

	test("prepends stream links when there is no video preview", () => {
		const container = document.createElement("div");
		container.innerHTML = "<div>Existing content</div>";
		const app = document.createElement("div");

		insertStreamLinks(container, app);

		expect(container.firstElementChild).toBe(app);
	});

	test("places stream links after attribution for artwork without a buy or preview link", () => {
		const container = document.createElement("div");
		container.innerHTML = `
			<a href="/cover"><div class="coverart_example"></div></a>
			<div class="ebr-discogs-carousel-attribution-target"></div>
		`;
		const attribution = container.lastElementChild!;
		const app = document.createElement("div");

		insertStreamLinks(container, app);

		expect(attribution.nextElementSibling).toBe(app);
	});

	test("keeps attribution above stream links when other content follows the cover", () => {
		const container = document.createElement("div");
		container.innerHTML = `
			<a href="buy/"></a>
			<div>Other content</div>
			<div class="ebr-discogs-carousel-attribution-target"></div>
		`;
		const cover = container.firstElementChild!;
		const attribution = container.lastElementChild!;
		const app = document.createElement("div");

		insertAfterCover(cover, app);

		expect(attribution.nextElementSibling).toBe(app);
	});

	test("places stream links after attribution when a preview precedes the artwork", () => {
		const container = document.createElement("div");
		container.innerHTML = `
			<a href="https://youtu.be/example"><div class="coverart_yt"></div></a>
			<a href="/cover"><div class="coverart_example"></div></a>
			<div class="ebr-discogs-carousel-attribution-target"></div>
		`;
		const attribution = container.lastElementChild!;
		const app = document.createElement("div");

		insertStreamLinks(container, app);

		expect(attribution.nextElementSibling).toBe(app);
	});

	test("keeps stream links after a preview that follows the attribution", () => {
		const container = document.createElement("div");
		container.innerHTML = `
			<div class="ebr-discogs-cover-placeholder"></div>
			<div class="ebr-discogs-carousel-attribution-target"></div>
			<a href="https://youtu.be/example"><div class="coverart_yt"></div></a>
		`;
		const preview = container.lastElementChild!;
		const app = document.createElement("div");

		insertStreamLinks(container, app);

		expect(preview.nextElementSibling).toBe(app);
	});

	test.each([
		"before",
		"after",
	] as const)("keeps attribution above stream links when they load %s the carousel", (order) => {
		const container = document.createElement("div");
		const cover = document.createElement("a");
		const attribution = document.createElement("div");
		attribution.className = "ebr-discogs-carousel-attribution-target";
		const app = document.createElement("div");
		container.append(cover);

		if (order === "before") {
			insertAfterCover(cover, app);
			cover.after(attribution);
		} else {
			cover.after(attribution);
			insertAfterCover(cover, app);
		}

		expect([...container.children]).toEqual([cover, attribution, app]);
	});

	test.each([
		[
			"Discogs placeholder",
			'<div class="ebr-discogs-cover-placeholder"></div>',
		],
		[
			"video preview",
			'<a href="https://youtu.be/example"><div class="coverart_yt"></div></a>',
		],
	])("keeps attribution above stream links after a %s in either load order", (_name, html) => {
		for (const order of ["before", "after"]) {
			const container = document.createElement("div");
			container.innerHTML = html;
			const cover = container.firstElementChild!;
			const attribution = document.createElement("div");
			attribution.className = "ebr-discogs-carousel-attribution-target";
			const app = document.createElement("div");

			if (order === "before") insertStreamLinks(container, app);
			cover.after(attribution);
			if (order === "after") insertStreamLinks(container, app);

			expect([...container.children]).toEqual([cover, attribution, app]);
		}
	});

	test.each([
		"before",
		"after",
	] as const)("keeps attribution above stream links without RYM artwork when they load %s the carousel", (order) => {
		const container = document.createElement("div");
		const placeholder = document.createElement("div");
		placeholder.className = "ebr-discogs-cover-placeholder";
		const attribution = document.createElement("div");
		attribution.className = "ebr-discogs-carousel-attribution-target";
		const app = document.createElement("div");

		if (order === "before") insertStreamLinks(container, app);
		container.prepend(placeholder);
		placeholder.after(attribution);
		if (order === "after") insertStreamLinks(container, app);

		expect([...container.children]).toEqual([placeholder, attribution, app]);
	});
});
