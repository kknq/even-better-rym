import { getBackgroundMode, type ReleaseBackgroundMode } from "./settings";

type RGB = [number, number, number];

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

const getRelativeLuminance = ([red, green, blue]: RGB): number => {
	const linearize = (channel: number): number => {
		const value = channel / 255;
		return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
	};
	return (
		0.2126 * linearize(red) +
		0.7152 * linearize(green) +
		0.0722 * linearize(blue)
	);
};

const mix = (base: RGB, accent: RGB, amount: number): RGB => [
	Math.round(base[0] * (1 - amount) + accent[0] * amount),
	Math.round(base[1] * (1 - amount) + accent[1] * amount),
	Math.round(base[2] * (1 - amount) + accent[2] * amount),
];

const contrast = (first: RGB, second: RGB): number => {
	const luminances = [
		getRelativeLuminance(first),
		getRelativeLuminance(second),
	];
	return (Math.max(...luminances) + 0.05) / (Math.min(...luminances) + 0.05);
};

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

const trackTagContrast = 2.5;

const trackTagColors = (
	link: RGB,
	backgrounds: RGB[],
	dark: boolean,
): { genre: RGB; descriptor: RGB } => {
	const foreground: RGB = dark ? [255, 255, 255] : [0, 0, 0];
	const background: RGB = dark ? [0, 0, 0] : [255, 255, 255];
	const readable = (color: RGB) =>
		backgrounds.every((surface) => contrast(color, surface) >= 4.5);
	// Descriptors use the softest readable shade; genres move toward stronger
	// contrast until the two are clearly distinguishable.
	let descriptor = link;
	for (let step = 1; step <= 100; step++) {
		const candidate = mix(link, background, step / 100);
		if (!readable(candidate)) break;
		descriptor = candidate;
	}
	for (let step = 0; step <= 100; step++) {
		const genre = mix(link, foreground, step / 100);
		if (contrast(genre, descriptor) >= trackTagContrast) {
			return { genre, descriptor };
		}
	}
	return { genre: foreground, descriptor };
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

export const createReleasePalette = (accent: RGB): Record<string, string> => {
	const black: RGB = [0, 0, 0];
	const white: RGB = [255, 255, 255];
	const lightSurface = white;
	const lightRaised = mix([238, 240, 239], accent, 0.15);
	const lightCanvas = white;
	const lightIssues = mix([250, 250, 250], accent, 0.025);
	const lightReleaseView = mix([242, 242, 242], accent, 0.04);
	const lightReleaseViewHover = mix([234, 234, 234], accent, 0.05);
	const controlBackground = lightRaised;
	const controlHover = mix([235, 238, 237], accent, 0.2);
	const darkSurface = mix([18, 22, 24], accent, 0.16);
	const darkRaised = mix([33, 38, 40], accent, 0.2);
	const darkCanvas = mix([12, 16, 18], accent, 0.12);
	const lightBackgrounds = [
		lightSurface,
		lightRaised,
		lightCanvas,
		lightIssues,
		lightReleaseView,
		lightReleaseViewHover,
	];
	const darkBackgrounds = [darkSurface, darkRaised, darkCanvas];
	const lightInk = mix(black, accent, 0.2);
	const darkInk = mix(white, accent, 0.16);
	const lightMuted = contrastingColor(
		mix(lightInk, controlBackground, 0.4),
		lightBackgrounds,
		black,
	);
	const darkMuted = contrastingColor(
		mix(darkInk, darkRaised, 0.3),
		darkBackgrounds,
		white,
	);
	const lightLink = contrastingColor(accent, lightBackgrounds, black);
	const darkLink = contrastingColor(accent, darkBackgrounds, white);
	const lightTrackTags = trackTagColors(lightLink, lightBackgrounds, false);
	const darkTrackTags = trackTagColors(darkLink, darkBackgrounds, true);
	const lightFriend = friendBackground(
		accent,
		lightRaised,
		[lightSurface, lightRaised],
		lightInk,
		black,
	);
	const darkFriend = friendBackground(
		accent,
		darkRaised,
		[darkSurface, darkRaised],
		darkInk,
		white,
	);
	const lightFriendText = contrastingColor(
		boostSaturation(accent),
		lightBackgrounds,
		black,
	);
	const darkFriendText = contrastingColor(
		boostSaturation(accent),
		darkBackgrounds,
		white,
	);
	const colors: Record<string, RGB> = {
		accent,
		button: contrastingColor(accent, [white], black),
		"control-background": controlBackground,
		"control-hover": controlHover,
		"light-surface": lightSurface,
		"light-raised": lightRaised,
		"light-canvas": lightCanvas,
		"light-issues": lightIssues,
		"light-release-view": lightReleaseView,
		"light-release-view-hover": lightReleaseViewHover,
		"light-ink": lightInk,
		"light-muted": lightMuted,
		"light-link": lightLink,
		"light-track-genre": lightTrackTags.genre,
		"light-descriptor": lightTrackTags.descriptor,
		"light-friend": lightFriend,
		"light-friend-link": contrastingColor(lightLink, [lightFriend], black),
		"light-friend-muted": contrastingColor(lightMuted, [lightFriend], black),
		"light-friend-text": lightFriendText,
		"dark-surface": darkSurface,
		"dark-raised": darkRaised,
		"dark-canvas": darkCanvas,
		"dark-ink": darkInk,
		"dark-muted": darkMuted,
		"dark-link": darkLink,
		"dark-track-genre": darkTrackTags.genre,
		"dark-descriptor": darkTrackTags.descriptor,
		"dark-friend": darkFriend,
		"dark-friend-link": contrastingColor(darkLink, [darkFriend], white),
		"dark-friend-muted": contrastingColor(darkMuted, [darkFriend], white),
		"dark-friend-text": darkFriendText,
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

const createBackgroundGradient = (colors: RGB[], identity: string): string => {
	const palette = colors.map(boostSaturation);
	const hexColors = palette.map(toHex);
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
	const bloomColors = palette.slice(1);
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
				`radial-gradient(ellipse ${width.toFixed(1)}vw ${height.toFixed(1)}vh at ${position}, ${rgba(0.65)} 0%, ${rgba(0)} 100%)`,
			);
		}
	}
	layers.push(`linear-gradient(to right, ${stops.join(", ")})`);
	return layers.join(", ");
};

export const applyReleaseTheme = (
	doc: Document = document,
	backgroundMode: ReleaseBackgroundMode = "gradient",
): boolean => {
	const colors = getPaletteColors(doc);
	const color = colors[0];
	if (!color) return false;

	const root = doc.documentElement;
	for (const [key, value] of Object.entries(createReleasePalette(color))) {
		root.style.setProperty(`--ebr-release-theme-${key}`, value);
	}
	root.classList.add("ebr-release-theme");
	if (backgroundMode === "gradient") {
		root.style.setProperty(
			"--ebr-release-theme-background-gradient",
			createBackgroundGradient(colors, getReleaseIdentity(doc)),
		);
	} else {
		root.style.removeProperty("--ebr-release-theme-background-gradient");
	}
	root.classList.toggle(
		"ebr-release-theme-background-gradient",
		backgroundMode === "gradient",
	);
	if (backgroundMode === "solid") {
		root.style.setProperty(
			"--ebr-release-theme-background-solid",
			toHex(boostSaturation(color)),
		);
	} else {
		root.style.removeProperty("--ebr-release-theme-background-solid");
	}
	root.classList.toggle(
		"ebr-release-theme-background-solid",
		backgroundMode === "solid",
	);
	return true;
};

export const main = (): void => {
	if (document.documentElement.id !== "page_release") return;

	void getBackgroundMode()
		.then((backgroundMode) => {
			const applyTheme = () => applyReleaseTheme(document, backgroundMode);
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
