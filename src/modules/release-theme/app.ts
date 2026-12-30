import {
	type CoverAccent,
	contrast,
	createDarkReleasePalette,
	createLightReleasePalette,
	extractCoverAccent,
	needsCoverAccent,
	type RGB,
	softenLightBackground,
} from "./palette";
import { getBackgroundMode, type ReleaseBackgroundMode } from "./settings";

const parseColor = (value: string): RGB | undefined => {
	const hexMatch = /^#([0-9a-f]{6})$/i.exec(value);
	if (hexMatch) {
		const hex = hexMatch[1];
		return [
			Number.parseInt(hex.slice(0, 2), 16),
			Number.parseInt(hex.slice(2, 4), 16),
			Number.parseInt(hex.slice(4, 6), 16),
		];
	}

	const rgbMatch =
		/^rgba?\(\s*(\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3})(?:\s*,\s*[\d.]+)?\s*\)$/i.exec(
			value,
		);
	if (!rgbMatch) return undefined;
	const channels: RGB = [
		Number(rgbMatch[1]),
		Number(rgbMatch[2]),
		Number(rgbMatch[3]),
	];
	return channels.every((channel) => channel >= 0 && channel <= 255)
		? channels
		: undefined;
};

const toHex = ([red, green, blue]: RGB): string =>
	`#${[red, green, blue]
		.map((channel) => Math.round(channel).toString(16).padStart(2, "0"))
		.join("")}`;

const boostSaturation = ([red, green, blue]: RGB): RGB => {
	const max = Math.max(red, green, blue);
	const min = Math.min(red, green, blue);
	if (max === min) return [red, green, blue];

	const lightness = (max + min) / 2;
	const saturation = (max - min) / (255 - Math.abs(2 * lightness - 255));
	const scale = Math.min(1.2, 1 / saturation);
	const boost = (channel: number): number =>
		Math.round(lightness + (channel - lightness) * scale);
	return [boost(red), boost(green), boost(blue)];
};

const mix = (base: RGB, accent: RGB, amount: number): RGB => [
	Math.round(base[0] * (1 - amount) + accent[0] * amount),
	Math.round(base[1] * (1 - amount) + accent[1] * amount),
	Math.round(base[2] * (1 - amount) + accent[2] * amount),
];

const contrastingColor = (color: RGB, backgrounds: RGB[], toward: RGB): RGB => {
	for (let step = 0; step <= 100; step++) {
		const candidate = mix(color, toward, step / 100);
		if (
			backgrounds.every((background) => contrast(candidate, background) >= 4.5)
		) {
			return candidate;
		}
	}
	return toward;
};

const colorDistance = (first: RGB, second: RGB): number =>
	Math.hypot(first[0] - second[0], first[1] - second[1], first[2] - second[2]);

const minimumFriendSeparation = 50;

// Friend highlights deepen the accent-tinted row color so they stay on-theme
// while remaining distinguishable from rows of other users.
const friendBackground = (
	accent: RGB,
	base: RGB,
	rows: RGB[],
	ink: RGB,
	toward: RGB,
): RGB => {
	const tint = contrastingColor(boostSaturation(accent), [base], toward);
	let fallback = base;
	for (let step = 15; step <= 70; step++) {
		const candidate = mix(base, tint, step / 100);
		if (contrast(ink, candidate) < 4.5) break;
		fallback = candidate;
		if (
			rows.every(
				(row) => colorDistance(candidate, row) >= minimumFriendSeparation,
			)
		) {
			return candidate;
		}
	}
	return fallback;
};

export const createReleasePalette = (
	accent: RGB,
	dark = createDarkReleasePalette([accent]),
	light = createLightReleasePalette([accent]),
): Record<string, string> => {
	const white: RGB = [255, 255, 255];
	const footerAccent = light.accent;
	const footerSurface = mix([18, 22, 24], footerAccent, 0.16);
	const footerRaised = mix([33, 38, 40], footerAccent, 0.2);
	const footerCanvas = mix([12, 16, 18], footerAccent, 0.12);
	const footerBackgrounds = [footerSurface, footerRaised, footerCanvas];
	const darkBackgrounds = [dark.surface, dark.raised, dark.canvas];
	const footerInk = mix(white, footerAccent, 0.16);
	const footerMuted = contrastingColor(
		mix(footerInk, footerRaised, 0.3),
		footerBackgrounds,
		white,
	);
	const darkFriend = friendBackground(
		dark.surfaceIsAccent ? dark.link : dark.muted,
		dark.raised,
		[dark.surface, dark.raised],
		dark.ink,
		white,
	);
	const colors: Record<string, RGB> = {
		accent: light.accent,
		button: light.button,
		"control-background": light.control,
		"control-hover": light.controlHover,
		"light-surface": white,
		"light-raised": light.raised,
		"light-canvas": white,
		"light-issues": light.issues,
		"light-release-view": light.releaseView,
		"light-release-view-hover": light.releaseViewHover,
		"light-ink": light.ink,
		"light-muted": light.muted,
		"light-link": light.link,
		"light-track-genre": light.genre,
		"light-descriptor": light.descriptor,
		"light-friend": light.friend,
		"light-friend-link": light.friendLink,
		"light-friend-muted": light.friendMuted,
		"light-friend-text": light.friendText,
		"light-footer-surface": footerSurface,
		"light-footer-raised": footerRaised,
		"light-footer-ink": footerInk,
		"light-footer-muted": footerMuted,
		"light-footer-link": contrastingColor(
			footerAccent,
			footerBackgrounds,
			white,
		),
		"dark-surface": dark.surface,
		"dark-raised": dark.raised,
		"dark-canvas": dark.canvas,
		"dark-ink": dark.ink,
		"dark-muted": dark.muted,
		"dark-link": dark.link,
		"dark-track-genre": dark.genre,
		"dark-descriptor": dark.descriptor,
		"dark-button": dark.button,
		"dark-control-background": dark.control,
		"dark-control-hover": dark.controlHover,
		"dark-friend": darkFriend,
		"dark-friend-link": contrastingColor(dark.link, [darkFriend], white),
		"dark-friend-muted": contrastingColor(dark.muted, [darkFriend], white),
		"dark-friend-text": contrastingColor(
			boostSaturation(dark.link),
			darkBackgrounds,
			white,
		),
	};
	return Object.fromEntries(
		Object.entries(colors).map(([key, color]) => [key, toHex(color)]),
	);
};

const getPaletteColors = (doc: Document): RGB[] => {
	const tables = doc.querySelectorAll<HTMLTableElement>(
		"#page_release .release_page table.color_bar",
	);
	for (const table of tables) {
		const colors = [...table.querySelectorAll<HTMLTableCellElement>("td")]
			.map((cell) => parseColor(cell.style.backgroundColor))
			.filter((color): color is RGB => color !== undefined);
		if (colors.length > 0) return colors;
	}
	return [];
};

const getReleaseIdentity = (doc: Document): string => {
	const title =
		doc
			.querySelector<HTMLMetaElement>(
				"#page_release .release_page meta[itemprop='name']",
			)
			?.content.trim() ?? doc.title.trim();
	const artists = [
		...doc.querySelectorAll<HTMLAnchorElement>(
			"#page_release .release_page .album_title a.artist",
		),
	]
		.map((artist) => artist.textContent?.trim().toLowerCase())
		.filter((artist): artist is string => Boolean(artist));
	const artistIdentity =
		artists.length > 0 ? artists.join("|") : doc.title.toLowerCase();
	return `${title.toLowerCase()}|${artistIdentity}`;
};

const createSeededRandom = (value: string): (() => number) => {
	let state = 2166136261;
	for (let index = 0; index < value.length; index++) {
		state = Math.imul(state ^ value.charCodeAt(index), 16777619);
	}
	if (state === 0) state = 0x9e3779b9;

	return () => {
		state ^= state << 13;
		state ^= state >>> 17;
		state ^= state << 5;
		return (state >>> 0) / 4294967296;
	};
};

// Mirrored color band with seeded blooms near the edges, so each release keeps
// the same layout in both light and dark mode.
const createBackgroundGradient = (
	bandColors: RGB[],
	bloomColors: RGB[],
	identity: string,
	bloomAlpha: number,
): string => {
	const hexColors = bandColors.map(toHex);
	const lastIndex = Math.max(hexColors.length - 1, 1);
	const stops = [
		...hexColors.map((color, index) => `${color} ${(index / lastIndex) * 50}%`),
		...hexColors
			.slice(0, -1)
			.reverse()
			.map(
				(color, index) => `${color} ${50 + ((index + 1) / lastIndex) * 50}%`,
			),
	];
	const layers: string[] = [];
	if (bloomColors.length > 0) {
		const dropsPerSide = 6;
		const random = createSeededRandom(identity);
		for (let index = 0; index < dropsPerSide * 2; index++) {
			const color = bloomColors[Math.floor(random() * bloomColors.length)];
			const [red, green, blue] = color;
			const side = index % 2 === 0;
			const x = side ? 2 + random() * 12 : 86 + random() * 12;
			const verticalBand = Math.floor(index / 2);
			const y = 4 + ((verticalBand + random()) / dropsPerSide) * 92;
			const width = 15 + random() * 13;
			const height = 18 + random() * 24;
			const position = `${x.toFixed(1)}% ${y.toFixed(1)}%`;
			const rgba = (alpha: number): string =>
				`rgba(${red}, ${green}, ${blue}, ${alpha})`;
			layers.push(
				`radial-gradient(ellipse ${width.toFixed(1)}vw ${height.toFixed(1)}vh at ${position}, ${rgba(bloomAlpha)} 0%, ${rgba(0)} 100%)`,
			);
		}
	}
	layers.push(`linear-gradient(to right, ${stops.join(", ")})`);
	return layers.join(", ");
};

export const applyReleaseTheme = (
	doc: Document = document,
	backgroundMode: ReleaseBackgroundMode = "gradient",
	coverAccent?: CoverAccent,
): boolean => {
	const colors = getPaletteColors(doc);
	const color = colors[0];
	if (!color) return false;

	const root = doc.documentElement;
	const dark = createDarkReleasePalette(colors, coverAccent);
	const light = createLightReleasePalette(colors, coverAccent);
	for (const [key, value] of Object.entries(
		createReleasePalette(color, dark, light),
	)) {
		root.style.setProperty(`--ebr-release-theme-${key}`, value);
	}
	root.classList.add("ebr-release-theme");
	if (backgroundMode === "gradient") {
		const identity = getReleaseIdentity(doc);
		const lightColors = light.gradient.map(boostSaturation);
		root.style.setProperty(
			"--ebr-release-theme-background-gradient",
			createBackgroundGradient(
				light.gradientStops,
				lightColors.slice(1).map((rgb) => softenLightBackground(rgb, 0.86)),
				identity,
				0.55,
			),
		);
		root.style.setProperty(
			"--ebr-release-theme-dark-background-gradient",
			createBackgroundGradient(
				dark.gradientStops,
				dark.gradientBlooms,
				identity,
				0.55,
			),
		);
	} else {
		root.style.removeProperty("--ebr-release-theme-background-gradient");
		root.style.removeProperty("--ebr-release-theme-dark-background-gradient");
	}
	root.classList.toggle(
		"ebr-release-theme-background-gradient",
		backgroundMode === "gradient",
	);
	if (backgroundMode === "solid") {
		root.style.setProperty(
			"--ebr-release-theme-background-solid",
			toHex(softenLightBackground(boostSaturation(light.gradient[0]))),
		);
		root.style.setProperty(
			"--ebr-release-theme-dark-background-solid",
			toHex(dark.solid),
		);
	} else {
		root.style.removeProperty("--ebr-release-theme-background-solid");
		root.style.removeProperty("--ebr-release-theme-dark-background-solid");
	}
	root.classList.toggle(
		"ebr-release-theme-background-solid",
		backgroundMode === "solid",
	);
	return true;
};

const readCoverAccent = async (doc: Document) => {
	const cover = doc.querySelector<HTMLImageElement>(
		"#page_release .release_page [class^='coverart_'] img",
	);
	if (!cover || (!cover.currentSrc && !cover.getAttribute("src")))
		return undefined;
	const url = new URL(cover.currentSrc || cover.src);
	let image = cover;
	if (url.origin !== doc.location?.origin) {
		if (url.origin !== "https://cdn.sonemic.net") return undefined;
		image = doc.createElement("img");
		image.crossOrigin = "anonymous";
		image.src = url.href;
	}
	await image.decode();
	const canvas = doc.createElement("canvas");
	canvas.width = 64;
	canvas.height = 64;
	const context = canvas.getContext("2d");
	if (!context) return undefined;
	context.drawImage(image, 0, 0, canvas.width, canvas.height);
	return extractCoverAccent(
		context.getImageData(0, 0, canvas.width, canvas.height).data,
	);
};

const enhanceWithCoverAccent = (doc: Document, mode: ReleaseBackgroundMode) => {
	if (!needsCoverAccent(getPaletteColors(doc))) return;
	const sample = () => {
		void readCoverAccent(doc)
			.then((accent) => {
				if (accent && needsCoverAccent(getPaletteColors(doc))) {
					applyReleaseTheme(doc, mode, accent);
				}
			})
			.catch((error: unknown) => {
				console.warn(
					"EvenBetterRYM: could not sample release cover colors",
					error,
				);
			});
	};
	if (doc.readyState === "loading") {
		doc.addEventListener("DOMContentLoaded", sample, { once: true });
	} else {
		sample();
	}
};

export const main = (): void => {
	if (document.documentElement.id !== "page_release") return;

	void getBackgroundMode()
		.then((backgroundMode) => {
			const applyTheme = () => {
				if (!applyReleaseTheme(document, backgroundMode)) return false;
				enhanceWithCoverAccent(document, backgroundMode);
				return true;
			};
			const observer = new MutationObserver(() => {
				if (applyTheme()) observer.disconnect();
			});
			observer.observe(document.documentElement, {
				attributes: true,
				attributeFilter: ["style"],
				childList: true,
				subtree: true,
			});
			if (applyTheme()) {
				observer.disconnect();
				return;
			}

			if (document.readyState === "complete") observer.disconnect();
			else
				window.addEventListener("load", () => observer.disconnect(), {
					once: true,
				});
		})
		.catch((error: unknown) => {
			console.error(
				"EvenBetterRYM: could not load release theme settings",
				error,
			);
		});
};
