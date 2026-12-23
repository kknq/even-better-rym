// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { describe, expect, test, vi } from "vitest";
import { applyReleaseTheme, createReleasePalette } from "./app";

vi.mock("./settings", () => ({ getBackgroundMode: vi.fn() }));

const luminance = (hex: string): number => {
	const channels = [1, 3, 5].map((index) => {
		const value = Number.parseInt(hex.slice(index, index + 2), 16) / 255;
		return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
};

const distance = (first: string, second: string): number =>
	Math.hypot(
		...[1, 3, 5].map(
			(index) =>
				Number.parseInt(first.slice(index, index + 2), 16) -
				Number.parseInt(second.slice(index, index + 2), 16),
		),
	);

const contrast = (first: string, second: string): number => {
	const values = [luminance(first), luminance(second)];
	return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
};

describe("release theme descriptor colors", () => {
	test.each([
		[0, 0, 0],
		[255, 255, 255],
		[100, 100, 100],
		[220, 30, 30],
		[20, 80, 220],
		[113, 101, 80],
		[245, 220, 30],
	] as [
		number,
		number,
		number,
	][])("produces distinct and readable descriptor colors for %s", (...accent) => {
		const palette = createReleasePalette(accent);
		for (const theme of ["light", "dark"]) {
			const color = palette[`${theme}-descriptor`];
			const genre = palette[`${theme}-track-genre`];
			expect(contrast(color, genre)).toBeGreaterThanOrEqual(
				theme === "light" ? 2.5 : 1.75,
			);
			const surfaces = ["surface", "raised", "canvas"];
			if (theme === "light") {
				surfaces.push("issues", "release-view", "release-view-hover");
			}
			for (const surface of surfaces) {
				expect(
					contrast(color, palette[`${theme}-${surface}`]),
				).toBeGreaterThanOrEqual(4.5);
				expect(
					contrast(genre, palette[`${theme}-${surface}`]),
				).toBeGreaterThanOrEqual(4.5);
			}
		}
	});

	test("applies the first swatch and replaces stale colors on reapplication", () => {
		const doc = document.implementation.createHTMLDocument();
		doc.documentElement.id = "page_release";
		doc.body.innerHTML = `<div class="release_page"><table class="color_bar"><tr>
			<td style="background-color: rgb(220, 30, 30)"></td>
			<td style="background-color: rgb(20, 80, 220)"></td>
		</tr></table></div>`;
		expect(applyReleaseTheme(doc, "original")).toBe(true);
		const root = doc.documentElement;
		const expected = createReleasePalette([220, 30, 30]);
		expect(
			root.style.getPropertyValue("--ebr-release-theme-light-descriptor"),
		).toBe(expected["light-descriptor"]);
		doc.querySelector("td")!.style.backgroundColor = "rgb(20, 80, 220)";
		applyReleaseTheme(doc, "original");
		expect(
			root.style.getPropertyValue("--ebr-release-theme-light-descriptor"),
		).toBe(createReleasePalette([20, 80, 220])["light-descriptor"]);
	});

	test("maintains contrast across a range of palette colors", () => {
		for (const red of [0, 64, 128, 192, 255]) {
			for (const green of [0, 64, 128, 192, 255]) {
				for (const blue of [0, 64, 128, 192, 255]) {
					const palette = createReleasePalette([red, green, blue]);
					for (const theme of ["light", "dark"]) {
						const genre = palette[`${theme}-track-genre`];
						const descriptor = palette[`${theme}-descriptor`];
						expect(contrast(genre, descriptor)).toBeGreaterThanOrEqual(
							theme === "light" ? 2.5 : 1.75,
						);
						for (const surface of ["surface", "raised", "canvas"]) {
							expect(
								contrast(descriptor, palette[`${theme}-${surface}`]),
							).toBeGreaterThanOrEqual(4.5);
						}
					}
				}
			}
		}
	});

	test("excludes the visibility control from themed button rules", () => {
		const doc = document.implementation.createHTMLDocument();
		doc.documentElement.id = "page_release";
		doc.documentElement.classList.add("ebr-release-theme");
		doc.body.innerHTML = `<div class="release_page">
			<button class="ebr-track-tags-visibility">Hide genres</button>
			<button class="btn">Other button</button>
			<ul id="tracks"><li class="track"><div class="ebr-track-tags"><div class="ebr-track-tags-descriptors"><a>Warm</a></div></div></li></ul>
		</div>`;
		const style = document.createElement("style");
		style.textContent = readFileSync(
			"src/modules/release-theme/release-theme.css",
			"utf8",
		);

		document.head.append(style);
		const rules = [...style.sheet!.cssRules].filter(
			(rule): rule is CSSStyleRule => rule instanceof CSSStyleRule,
		);
		const buttonRules = rules.filter(
			(rule) =>
				rule.selectorText.includes("button") &&
				rule.selectorText.includes(":not(:disabled, .disabled"),
		);
		expect(buttonRules).toHaveLength(2);
		for (const rule of buttonRules) {
			const selector = rule.selectorText.replace(":hover", "");
			expect(
				doc.querySelector(".ebr-track-tags-visibility")?.matches(selector),
			).toBe(false);
			expect(doc.querySelector(".btn")?.matches(selector)).toBe(true);
		}
		const descriptor = doc.querySelector(".ebr-track-tags-descriptors a");
		expect(
			rules.some(
				(rule) =>
					rule.style.color === "var(--ebr-theme-descriptor)" &&
					descriptor?.matches(rule.selectorText),
			),
		).toBe(true);
		style.remove();
	});

	test("keeps friend highlights as distinct, readable accent tones", () => {
		for (const red of [0, 128, 255]) {
			for (const green of [0, 128, 255]) {
				for (const blue of [0, 128, 255]) {
					const accent: [number, number, number] = [red, green, blue];
					const palette = createReleasePalette(accent);
					expect(luminance(palette["light-friend"])).toBeLessThan(
						luminance(palette["light-raised"]),
					);
					for (const theme of ["light", "dark"]) {
						const friend = palette[`${theme}-friend`];
						for (const row of ["surface", "raised"]) {
							expect(
								distance(friend, palette[`${theme}-${row}`]),
							).toBeGreaterThanOrEqual(50);
						}
						for (const text of ["ink", "friend-link", "friend-muted"]) {
							expect(
								contrast(palette[`${theme}-${text}`], friend),
							).toBeGreaterThanOrEqual(4.5);
						}
						for (const surface of ["surface", "raised", "canvas"]) {
							expect(
								contrast(
									palette[`${theme}-friend-text`],
									palette[`${theme}-${surface}`],
								),
							).toBeGreaterThanOrEqual(4.5);
						}
					}
				}
			}
		}
	});

	test("highlights collection and friend rows without an outline", () => {
		const doc = document.implementation.createHTMLDocument();
		doc.documentElement.id = "page_release";
		doc.documentElement.classList.add("ebr-release-theme");
		doc.body.innerHTML = `<div class="release_page">
			<div class="catalog_btn catalog_o">In collection</div>
			<div class="format_btn">Vinyl</div>
			<div class="catalog_header friend"></div>
			<div class="review_header friend"></div>
		</div>`;
		const style = document.createElement("style");
		style.textContent = readFileSync(
			"src/modules/release-theme/release-theme.css",
			"utf8",
		);
		document.head.append(style);
		const rules = [...style.sheet!.cssRules].filter(
			(rule): rule is CSSStyleRule => rule instanceof CSSStyleRule,
		);
		const matching = (selector: string) =>
			rules.filter((rule) =>
				doc.querySelector(selector)?.matches(rule.selectorText),
			);
		for (const selector of [".catalog_o", ".format_btn"]) {
			const matched = matching(selector);
			expect(matched.some((rule) => rule.style.boxShadow)).toBe(false);
			expect(matched.at(-1)?.style.backgroundColor).toBe(
				"var(--ebr-release-theme-light-friend)",
			);
		}
		for (const selector of [".catalog_header", ".review_header"]) {
			expect(
				matching(selector).some(
					(rule) => rule.style.background === "var(--ebr-theme-friend)",
				),
			).toBe(true);
		}
		style.remove();
	});
});
