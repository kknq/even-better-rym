// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { describe, expect, test, vi } from "vitest";
import { applyReleaseTheme, createReleasePalette } from "./app";
import { extractCoverAccent } from "./palette";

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

const releaseDocument = (...swatches: string[]): Document => {
	const doc = document.implementation.createHTMLDocument();
	doc.documentElement.id = "page_release";
	doc.body.innerHTML = `<div class="release_page"><table class="color_bar"><tr>${swatches
		.map((swatch) => `<td style="background-color: ${swatch}"></td>`)
		.join("")}</tr></table></div>`;
	return doc;
};

const token = (doc: Document, key: string): string =>
	doc.documentElement.style.getPropertyValue(`--ebr-release-theme-${key}`);

describe("release theme rating charts and reception", () => {
	test.each([
		"theme_day",
		"theme_night",
		"theme_eve",
		"theme_darkgray",
	])("themes chart paints in %s while preserving reception status colors", (theme) => {
		const doc = releaseDocument("#be241d");
		doc.documentElement.classList.add(theme);
		applyReleaseTheme(doc);
		// Google Charts and User Reception can render after the theme is applied.
		doc.querySelector(".release_page")!.insertAdjacentHTML(
			"beforeend",
			`<div id="chart_div"><svg>
					<defs><clipPath><rect id="clip" width="160" height="60"/></clipPath></defs>
					<rect id="plot" fill="#ffffff" fill-opacity="0"/>
					<rect id="grid" fill="#cccccc"/>
					<rect id="baseline" fill="#aaaaaa"/>
					<rect id="bar" x="30" y="20" width="10" height="60" fill="#336fc6" stroke="none"/>
					<text id="axis" fill="#999999">5.0</text>
				</svg></div>
				<div id="chart_div2"><svg>
					<path id="trend" d="M30,20L60,40" fill="none" stroke="#677DD6"/>
					<circle id="point" cx="30" cy="20" r="2.5" fill="#677dd6" stroke="none"/>
				</svg></div>
				<svg><rect id="unrelated" fill="#336fc6"/></svg>
				${[
					"acclaim",
					"very-positive",
					"positive",
					"mixed",
					"negative",
					"panned",
				]
					.map(
						(
							level,
						) => `<div class="ebr-user-reception-meter ebr-user-reception-meter--${level}">
							<div class="ebr-user-reception-meter__track">
								<div class="ebr-user-reception-meter__fill" style="width: 65%"></div>
							</div>
						</div>`,
					)
					.join("")}`,
		);
		const style = document.createElement("style");
		style.textContent = readFileSync(
			"src/modules/release-theme/release-theme.css",
			"utf8",
		);
		document.head.append(style);
		const rules = [...style.sheet!.cssRules].filter(
			(rule): rule is CSSStyleRule => rule instanceof CSSStyleRule,
		);
		const declarations = (element: Element, property: string) =>
			rules
				.filter((rule) => element.matches(rule.selectorText))
				.map((rule) => rule.style.getPropertyValue(property))
				.filter(Boolean);
		const paints = (id: string, property: string) =>
			declarations(doc.getElementById(id)!, property);
		expect(paints("bar", "fill")).toEqual(["var(--ebr-theme-link)"]);
		expect(paints("point", "fill")).toEqual(["var(--ebr-theme-link)"]);
		expect(paints("trend", "stroke")).toEqual(["var(--ebr-theme-link)"]);
		expect(paints("trend", "fill")).toEqual([]);
		expect(paints("bar", "stroke")).toEqual([]);
		expect(paints("clip", "fill")).toEqual([]);
		expect(paints("plot", "fill")).toEqual([]);
		expect(paints("unrelated", "fill")).toEqual([]);
		expect(paints("grid", "fill")).toEqual(["var(--mono-d)"]);
		expect(paints("baseline", "fill")).toEqual(["var(--mono-d)"]);
		expect(paints("axis", "fill")).toEqual(["var(--ebr-theme-muted)"]);
		for (const meter of doc.querySelectorAll(".ebr-user-reception-meter")) {
			expect(declarations(meter, "background")).toEqual([]);
			expect(declarations(meter, "color")).toEqual([]);
		}
		const track = doc.querySelector(".ebr-user-reception-meter__track")!;
		const fill = doc.querySelector<HTMLElement>(
			".ebr-user-reception-meter__fill",
		)!;
		expect(declarations(track, "background")).toEqual([]);
		expect(declarations(fill, "background")).toEqual([]);
		expect(fill.style.width).toBe("65%");
		expect(doc.getElementById("bar")!.getAttribute("height")).toBe("60");
		expect(doc.getElementById("trend")!.getAttribute("d")).toBe("M30,20L60,40");
		doc.documentElement.classList.remove("ebr-release-theme");
		expect(paints("bar", "fill")).toEqual([]);
		expect(paints("trend", "stroke")).toEqual([]);
		expect(declarations(track, "background")).toEqual([]);
		expect(declarations(fill, "background")).toEqual([]);
		style.remove();
	});
});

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
			expect(contrast(color, genre)).toBeGreaterThanOrEqual(2.5);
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
						expect(contrast(genre, descriptor)).toBeGreaterThanOrEqual(2.5);
						for (const surface of ["surface", "raised", "canvas"]) {
							expect(
								contrast(descriptor, palette[`${theme}-${surface}`]),
							).toBeGreaterThanOrEqual(4.5);
						}
					}
					for (const surface of ["surface", "raised", "canvas"]) {
						for (const foreground of ["ink", "muted", "link", "track-genre"]) {
							expect(
								contrast(
									palette[`dark-${foreground}`],
									palette[`dark-${surface}`],
								),
							).toBeGreaterThanOrEqual(4.5);
						}
					}
					expect(
						contrast("#ffffff", palette["dark-button"]),
					).toBeGreaterThanOrEqual(4.5);
					for (const control of ["background", "hover"]) {
						expect(
							contrast(palette["dark-ink"], palette[`dark-control-${control}`]),
						).toBeGreaterThanOrEqual(4.5);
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
				"var(--ebr-theme-friend)",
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

describe("dark release palettes", () => {
	test("uses the first colorful swatch in both modes", () => {
		const doc = releaseDocument("#c0bfba", "#c05878", "#ff7700");
		applyReleaseTheme(doc, "solid");

		expect(token(doc, "light-link")).toBe(
			createReleasePalette([192, 88, 120])["light-link"],
		);
		expect(token(doc, "dark-link")).toBe(
			createReleasePalette([192, 88, 120])["dark-link"],
		);
		expect(luminance(token(doc, "background-solid"))).toBeGreaterThan(0.25);
		expect(luminance(token(doc, "dark-background-solid"))).toBeLessThan(0.035);
	});

	test("uses cover accents only as a fallback and keeps the original backdrop available", () => {
		const cover = extractCoverAccent(
			new Uint8ClampedArray([20, 100, 220, 255]),
		);
		const doc = releaseDocument("#7a7a7a", "#cccccc");
		applyReleaseTheme(doc);
		const lightGradient = token(doc, "background-gradient");
		const neutral = token(doc, "dark-link");
		applyReleaseTheme(doc, "gradient", cover);
		expect(token(doc, "dark-link")).not.toBe(neutral);
		expect(token(doc, "background-gradient")).not.toBe(lightGradient);
		const backdrop = token(doc, "dark-background-gradient");
		const backdropColors = [
			...(backdrop.match(/#[0-9a-f]{6}/g) ?? []),
			...[...backdrop.matchAll(/rgba\((\d+), (\d+), (\d+), 0\.55\)/g)].map(
				(match) =>
					`#${match
						.slice(1, 4)
						.map((channel) => Number(channel).toString(16).padStart(2, "0"))
						.join("")}`,
			),
		];
		expect(backdrop).toContain("linear-gradient(to right");
		expect(backdropColors.length).toBeGreaterThan(4);
		expect(Math.max(...backdropColors.map(luminance))).toBeLessThan(0.07);
		doc.querySelector("td")!.style.backgroundColor = "#cb1b21";
		applyReleaseTheme(doc, "original", cover);
		expect(token(doc, "dark-link")).toBe(
			createReleasePalette([203, 27, 33])["dark-link"],
		);
		expect(token(doc, "dark-background-gradient")).toBe("");
		expect(
			doc.documentElement.classList.contains(
				"ebr-release-theme-background-gradient",
			),
		).toBe(false);
	});

	test("keeps surfaces neutral in both modes when the cover color covers only small details", () => {
		const pixels = (share: number) =>
			new Uint8ClampedArray(
				Array.from({ length: 100 }, (_, index) =>
					index < share ? [200, 30, 30, 255] : [20, 20, 20, 255],
				).flat(),
			);
		const isGray = (hex: string) =>
			new Set(hex.slice(1).match(/../g)).size === 1;
		const doc = releaseDocument("#7a7a7a", "#cccccc");
		applyReleaseTheme(doc, "gradient", extractCoverAccent(pixels(8)));
		expect(isGray(token(doc, "light-raised"))).toBe(true);
		expect(isGray(token(doc, "light-link"))).toBe(false);
		expect(isGray(token(doc, "button"))).toBe(false);
		expect(isGray(token(doc, "control-background"))).toBe(false);
		expect(isGray(token(doc, "dark-control-background"))).toBe(false);
		for (const key of ["dark-surface", "dark-raised", "dark-friend"]) {
			expect(isGray(token(doc, key))).toBe(true);
		}
		expect(isGray(token(doc, "dark-link"))).toBe(false);
		expect(isGray(token(doc, "dark-button"))).toBe(false);
		expect(token(doc, "dark-background-gradient")).not.toMatch(
			/#(?!([0-9a-f]{2})\1\1)[0-9a-f]{6}/,
		);
		applyReleaseTheme(doc, "gradient", extractCoverAccent(pixels(40)));
		expect(isGray(token(doc, "light-raised"))).toBe(false);
		expect(isGray(token(doc, "dark-surface"))).toBe(false);
	});

	test("tints surfaces with a muted first swatch when a later accent is weak", () => {
		const channels = (key: string) =>
			token(doc, key)
				.slice(1)
				.match(/../g)!
				.map((channel) => Number.parseInt(channel, 16));
		// Beige first swatch, dusty pink third swatch (as on Платина's Король).
		const doc = releaseDocument("#b9a493", "#827f80", "#c98a90");
		applyReleaseTheme(doc);
		const [linkRed, linkGreen, linkBlue] = channels("light-link");
		// The link keeps the dusty pink accent: blue sits above green.
		expect(linkRed).toBeGreaterThan(linkBlue);
		expect(linkBlue).toBeGreaterThan(linkGreen);
		for (const key of [
			"light-raised",
			"control-background",
			"light-friend",
			"dark-surface",
		]) {
			const [red, green, blue] = channels(key);
			// Beige: green sits between red and blue rather than below blue (pink).
			expect(red).toBeGreaterThan(green);
			expect(green).toBeGreaterThan(blue);
		}
	});

	test("removes RYM's tinted backdrop overlay only behind dark theme backdrops", () => {
		const doc = document.implementation.createHTMLDocument();
		doc.documentElement.id = "page_release";
		doc.body.id = "page_body";
		doc.body.className = "has_background_image";
		doc.body.innerHTML = '<div id="content_wrapper_outer"></div>';
		const style = document.createElement("style");
		style.textContent = readFileSync(
			"src/modules/release-theme/release-theme.css",
			"utf8",
		);
		document.head.append(style);
		const overlayRules = [...style.sheet!.cssRules].filter(
			(rule): rule is CSSStyleRule =>
				rule instanceof CSSStyleRule &&
				rule.selectorText.includes("#content_wrapper_outer"),
		);
		const cleared = (classes: string) => {
			doc.documentElement.className = classes;
			const overlay = doc.getElementById("content_wrapper_outer")!;
			return overlayRules.some(
				(rule) =>
					overlay.matches(rule.selectorText) &&
					rule.style.background === "transparent",
			);
		};
		expect(
			cleared(
				"ebr-release-theme ebr-release-theme-background-gradient theme_eve",
			),
		).toBe(true);
		expect(
			cleared(
				"ebr-release-theme ebr-release-theme-background-solid theme_night",
			),
		).toBe(true);
		expect(cleared("ebr-release-theme theme_eve")).toBe(false);
		expect(
			cleared(
				"ebr-release-theme ebr-release-theme-background-gradient theme_day",
			),
		).toBe(false);
		style.remove();
	});

	test("tints gray backdrop swatches only on tinted pages", () => {
		const bandColors = (key: string) => {
			const value = token(doc, key);
			return (
				value.slice(value.indexOf("linear-gradient")).match(/#[0-9a-f]{6}/g) ??
				[]
			);
		};
		const isGray = (hex: string) =>
			new Set(hex.slice(1).match(/../g)).size === 1;
		const doc = releaseDocument("#be4f1d", "#848484", "#747474");
		applyReleaseTheme(doc, "gradient");
		for (const key of ["dark-background-gradient", "background-gradient"]) {
			const colors = bandColors(key);
			expect(colors.length).toBeGreaterThan(0);
			expect(colors.some(isGray)).toBe(false);
		}
		const neutral = releaseDocument("#7a7a7a", "#cccccc");
		applyReleaseTheme(neutral, "gradient");
		const value = neutral.documentElement.style.getPropertyValue(
			"--ebr-release-theme-dark-background-gradient",
		);
		expect(
			(
				value.slice(value.indexOf("linear-gradient")).match(/#[0-9a-f]{6}/g) ??
				[]
			).every(isGray),
		).toBe(true);
	});

	test.each([
		"dark-background-gradient",
		"background-gradient",
	])("blends the %s band without stripes between contrasting swatches", (key) => {
		const doc = releaseDocument(
			"#8e1a12",
			"#6f6a66",
			"#3d0a08",
			"#c2a42a",
			"#5c1010",
			"#2f6a3a",
		);
		applyReleaseTheme(doc, "gradient");
		const value = token(doc, key);
		const colors =
			value.slice(value.indexOf("linear-gradient")).match(/#[0-9a-f]{6}/g) ??
			[];
		expect(colors.length).toBeGreaterThan(2);
		for (let index = 1; index < colors.length; index++) {
			expect(distance(colors[index - 1], colors[index])).toBeLessThan(16);
		}
		const levels = colors.map(luminance);
		expect(Math.max(...levels) - Math.min(...levels)).toBeLessThan(0.01);
	});

	test("finds broad muted cover colors but ignores isolated color and transparent pixels", () => {
		const sample = (...groups: [number, number[]][]) =>
			extractCoverAccent(
				new Uint8ClampedArray(
					groups.flatMap(([count, rgba]) =>
						Array.from({ length: count }, () => rgba).flat(),
					),
				),
			);
		const gray = [122, 122, 122, 255];
		const blue = [102, 127, 141, 255];
		expect(sample([30, blue], [70, gray])).toBeDefined();
		expect(sample([10, blue], [90, gray])).toBeUndefined();
		expect(
			sample([1, [255, 0, 0, 255]], [20, [0, 0, 255, 0]], [79, gray]),
		).toBeUndefined();
	});
});
