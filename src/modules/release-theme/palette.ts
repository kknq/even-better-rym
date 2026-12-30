export type RGB = [number, number, number];

type Hue = { chroma: number; hue: number };
export type CoverAccent = Hue & { share: number };

const linearize = (value: number): number =>
	value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;

export const contrast = (first: RGB, second: RGB): number => {
	const luminance = (rgb: RGB) =>
		rgb
			.map((channel) => linearize(channel / 255))
			.reduce(
				(sum, channel, index) =>
					sum + channel * [0.2126, 0.7152, 0.0722][index],
				0,
			);
	const values = [luminance(first), luminance(second)];
	return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
};

const toOklab = ([red, green, blue]: RGB): RGB => {
	const r = linearize(red / 255);
	const g = linearize(green / 255);
	const b = linearize(blue / 255);
	const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
	const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
	const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
	return [
		0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
		1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
		0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
	];
};

const polar = (a: number, b: number): Hue => ({
	chroma: Math.hypot(a, b),
	hue: Math.atan2(b, a),
});

const toOklch = (rgb: RGB) => {
	const [lightness, a, b] = toOklab(rgb);
	return { lightness, ...polar(a, b) };
};

const tone = (lightness: number, { chroma, hue }: Hue): RGB => {
	const encode = (channel: number) =>
		Math.round(
			255 *
				(channel <= 0.0031308
					? 12.92 * channel
					: 1.055 * channel ** (1 / 2.4) - 0.055),
		);
	// Reduce chroma rather than clipping channels, which can shift the hue.
	for (let step = 50; step >= 0; step--) {
		const a = ((chroma * step) / 50) * Math.cos(hue);
		const b = ((chroma * step) / 50) * Math.sin(hue);
		const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
		const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
		const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
		const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
		const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
		const blue = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
		if ([r, g, blue].every((value) => value >= 0 && value <= 1)) {
			return [encode(r), encode(g), encode(blue)];
		}
	}
	const gray = encode(lightness ** 3);
	return [gray, gray, gray];
};

const isUsable = (color: ReturnType<typeof toOklch>, minChroma: number) =>
	color.lightness >= 0.22 &&
	color.lightness <= 0.94 &&
	color.chroma >= minChroma;

const isColorfulSwatch = (color: ReturnType<typeof toOklch>) =>
	isUsable(color, 0.065);

export const needsCoverAccent = (swatches: RGB[]): boolean =>
	swatches.length > 0 &&
	!swatches.some((color) => isColorfulSwatch(toOklch(color)));

export const extractCoverAccent = (
	pixels: Uint8ClampedArray,
): CoverAccent | undefined => {
	const buckets = (minimumChroma: number, coverage: number) => {
		const bins = Array.from({ length: 12 }, () => ({ count: 0, a: 0, b: 0 }));
		for (let index = 0; index < pixels.length; index += 4) {
			if (pixels[index + 3] < 200) continue;
			const [lightness, a, b] = toOklab([
				pixels[index],
				pixels[index + 1],
				pixels[index + 2],
			]);
			const color = polar(a, b);
			if (!isUsable({ lightness, ...color }, minimumChroma)) continue;
			const bin = bins[(Math.round((color.hue * 6) / Math.PI) + 12) % 12];
			bin.count++;
			bin.a += a;
			bin.b += b;
		}
		let best: (CoverAccent & { score: number }) | undefined;
		const total = pixels.length / 4;
		for (let index = 0; index < bins.length; index++) {
			const left = bins[(index + 11) % 12];
			const center = bins[index];
			const right = bins[(index + 1) % 12];
			const count = left.count + center.count + right.count;
			if (count === 0 || count < total * coverage) continue;
			const a = left.a + center.a + right.a;
			const b = left.b + center.b + right.b;
			const score = Math.hypot(a, b);
			if (!best || score > best.score)
				best = {
					...polar(a / count, b / count),
					share: count / total,
					score,
				};
		}
		return best;
	};
	// A small saturated detail can be representative; a faint tint needs more area.
	return buckets(0.055, 0.05) ?? buckets(0.03, 0.2);
};

// Cover colors from small details (e.g. a red logo on a black-and-white cover)
// color only links, buttons, and controls; page surfaces stay neutral.
const minimumSurfaceShare = 0.2;
// A weak accent picked from a later swatch (e.g. a dusty pink averaged from a
// red detail) leaves surfaces to a muted but colored first swatch.
const strongAccentChroma = 0.1;
const minimumFirstSwatchChroma = 0.02;

type Accent = Hue & { lightness?: number };
const neutral: Hue = { chroma: 0, hue: 0 };

// Gray swatches look blue next to warm colors, so on tinted pages they take a
// faint version of the surface hue. Pages left neutral on purpose stay gray.
const neutralSwatchChroma = 0.03;
const tintNeutralSwatches = (colors: RGB[], surface: Hue): RGB[] =>
	surface.chroma === 0
		? colors
		: colors.map((rgb) => {
				const { lightness, chroma } = toOklch(rgb);
				if (chroma >= neutralSwatchChroma) return rgb;
				return tone(lightness, {
					hue: surface.hue,
					chroma: Math.min(Math.max(surface.chroma * 0.6, 0.02), 0.035),
				});
			});

const selectAccent = (swatches: RGB[], cover?: CoverAccent) => {
	const selected = selectAccentSwatches(swatches, cover);
	return {
		...selected,
		gradient: tintNeutralSwatches(selected.gradient, selected.surface),
	};
};

const selectAccentSwatches = (swatches: RGB[], cover?: CoverAccent) => {
	const colors = swatches.map(toOklch);
	const index = colors.findIndex(isColorfulSwatch);
	if (index >= 0) {
		const accent: Accent = colors[index];
		const first = colors[0];
		const useFirst =
			index > 0 &&
			accent.chroma < strongAccentChroma &&
			first.chroma >= minimumFirstSwatchChroma;
		return {
			accent,
			rgb: swatches[index],
			surface: useFirst ? first : accent,
			control: useFirst ? first : accent,
			surfaceIsAccent: !useFirst,
			gradient: useFirst
				? swatches
				: [swatches[index], ...swatches.filter((_, i) => i !== index)],
		};
	}
	if (cover) {
		const rgb = tone(0.6, {
			hue: cover.hue,
			chroma: Math.min(cover.chroma, 0.13),
		});
		const tint = cover.share >= minimumSurfaceShare;
		return {
			accent: cover as Accent,
			rgb,
			surface: tint ? cover : neutral,
			control: cover as Hue,
			surfaceIsAccent: tint,
			gradient: tint ? [rgb, ...swatches] : swatches,
		};
	}
	return {
		accent: neutral as Accent,
		rgb: swatches[0] ?? ([128, 128, 128] as RGB),
		surface: neutral,
		control: neutral,
		surfaceIsAccent: true,
		gradient: swatches,
	};
};

const hueGap = (first: number, second: number): number => {
	const gap = Math.abs(first - second) % 360;
	return Math.min(gap, 360 - gap);
};

// Every swatch would otherwise become a narrow, evenly spaced segment, and
// neighbors that alternate between gray and saturated or between distant hues
// read as vertical stripes. The band therefore uses at most three distinct,
// hue-ordered colors at one lightness, blended in Oklab.
const createBand = (
	swatches: RGB[],
	base: Hue,
	anchor: (color: Hue) => RGB,
): RGB[] => {
	const candidates = swatches.map(toOklch);
	const colorful = candidates.filter(({ chroma }) => chroma >= 0.03);
	const keys: Hue[] = [{ hue: base.hue, chroma: base.chroma }];
	let pool = colorful.filter(({ hue }) => hueGap(hue, base.hue) >= 25);
	while (keys.length < 3 && pool.length > 0) {
		const previous = keys[keys.length - 1].hue;
		pool.sort((a, b) => hueGap(a.hue, previous) - hueGap(b.hue, previous));
		const [next] = pool;
		keys.push({ hue: next.hue, chroma: next.chroma });
		pool = pool.filter(({ hue }) => hueGap(hue, next.hue) >= 25);
	}
	const anchors = keys.map(anchor);
	if (anchors.length === 1) return [anchors[0], anchors[0]];
	const band: RGB[] = [];
	const steps = 4;
	for (let index = 0; index < anchors.length - 1; index++) {
		for (let step = 0; step < steps; step++) {
			band.push(mixOklab(anchors[index], anchors[index + 1], step / steps));
		}
	}
	band.push(anchors[anchors.length - 1]);
	return band;
};

export const createDarkReleasePalette = (
	swatches: RGB[],
	coverAccent?: CoverAccent,
) => {
	const selected = selectAccent(swatches, coverAccent);
	const { accent } = selected;
	const color = (
		lightness: number,
		scale: number,
		cap: number,
		source: Hue = accent,
	) =>
		tone(lightness, {
			hue: source.hue,
			chroma: Math.min(source.chroma * scale, cap),
		});
	const surface = (lightness: number, scale: number, cap: number) =>
		color(lightness, scale, cap, selected.surface);
	const control = (lightness: number, scale: number, cap: number) =>
		color(lightness, scale, cap, selected.control);
	return {
		surfaceIsAccent: selected.surfaceIsAccent,
		surface: surface(0.235, 0.38, 0.041),
		raised: surface(0.294, 0.45, 0.05),
		canvas: surface(0.198, 0.35, 0.035),
		ink: surface(0.92, 0.13, 0.022),
		muted: surface(0.72, 0.32, 0.036),
		link: color(0.76, 1.1, 0.14),
		genre: color(0.96, 0.5, 0.044),
		descriptor: color(0.675, 0.55, 0.064),
		button: color(0.435, 1, 0.1),
		control: control(0.316, 0.55, 0.055),
		controlHover: control(0.37, 0.62, 0.066),
		solid: surface(0.24, 0.65, 0.058),
		gradientStops: createBand(
			selected.gradient,
			selected.surface,
			({ hue, chroma }) =>
				tone(0.25, { hue, chroma: Math.min(chroma * 0.7, 0.065) }),
		),
		gradientBlooms: selected.gradient.slice(1).map((rgb) => {
			const { chroma, hue } = toOklch(rgb);
			return tone(0.34, { hue, chroma: Math.min(chroma * 0.9, 0.095) });
		}),
	};
};

// Lifts a background color part of the way toward a light tone while keeping
// most of its chroma, so deep colors such as red do not turn pastel pink.
// Interpolates in Oklab so blended gradient stops keep a perceptually even ramp.
export const mixOklab = (from: RGB, to: RGB, amount: number): RGB => {
	const [l1, a1, b1] = toOklab(from);
	const [l2, a2, b2] = toOklab(to);
	const lightness = l1 + (l2 - l1) * amount;
	const a = a1 + (a2 - a1) * amount;
	const b = b1 + (b2 - b1) * amount;
	return tone(lightness, polar(a, b));
};

export const softenLightBackground = (rgb: RGB, target = 0.9): RGB => {
	const color = toOklch(rgb);
	return tone(color.lightness + (target - color.lightness) * 0.3, {
		hue: color.hue,
		chroma: Math.min(color.chroma * 0.85, 0.16),
	});
};

const colorDistance = (first: RGB, second: RGB): number =>
	Math.hypot(first[0] - second[0], first[1] - second[1], first[2] - second[2]);

export const createLightReleasePalette = (
	swatches: RGB[],
	coverAccent?: CoverAccent,
) => {
	const selected = selectAccent(swatches, coverAccent);
	const { accent } = selected;
	const surfaceSource = selected.surface;
	const white: RGB = [255, 255, 255];
	const shade =
		(source: Hue) => (lightness: number, scale: number, cap: number) =>
			tone(lightness, {
				hue: source.hue,
				chroma: Math.min(source.chroma * scale, cap),
			});
	const surface = shade(surfaceSource);
	// Darkens from the starting lightness until the color is readable on every background.
	const readable = (
		source: Hue,
		lightness: number,
		scale: number,
		cap: number,
		backgrounds: RGB[],
		minimum = 4.5,
	): RGB => {
		for (let value = lightness; value > 0; value -= 0.005) {
			const candidate = shade(source)(value, scale, cap);
			if (
				backgrounds.every(
					(background) => contrast(candidate, background) >= minimum,
				)
			) {
				return candidate;
			}
		}
		return [0, 0, 0];
	};
	const raised = surface(0.955, 0.3, 0.026);
	const issues = surface(0.982, 0.12, 0.01);
	const releaseView = surface(0.95, 0.3, 0.026);
	const releaseViewHover = surface(0.925, 0.36, 0.032);
	const backgrounds = [white, raised, issues, releaseView, releaseViewHover];
	// Friend rows use the lightest tint that is still clearly distinct from other rows.
	let friend = surface(0.9, 0.5, 0.045);
	for (let value = 0.9; value > 0.6; value -= 0.005) {
		friend = surface(value, 0.5, 0.045);
		if ([white, raised].every((row) => colorDistance(friend, row) >= 50)) {
			break;
		}
	}
	const descriptor = readable(accent, 0.58, 0.6, 0.085, backgrounds);
	const accentLightness = accent.lightness ?? 0.56;
	const bandLightness = toOklch(
		softenLightBackground(selected.gradient[0] ?? white),
	).lightness;
	return {
		accent: selected.rgb,
		gradient: selected.gradient,
		gradientStops: createBand(
			selected.gradient,
			selected.surface,
			({ hue, chroma }) =>
				tone(bandLightness, { hue, chroma: Math.min(chroma * 0.7, 0.085) }),
		),
		raised,
		issues,
		releaseView,
		releaseViewHover,
		control: shade(selected.control)(0.93, 0.5, 0.042),
		controlHover: shade(selected.control)(0.895, 0.56, 0.05),
		ink: surface(0.24, 0.22, 0.025),
		muted: readable(surfaceSource, 0.52, 0.3, 0.04, backgrounds),
		link: readable(
			accent,
			Math.min(accentLightness, 0.6),
			1,
			0.25,
			backgrounds,
		),
		descriptor,
		genre: readable(accent, 0.42, 0.9, 0.12, [descriptor, ...backgrounds], 2.5),
		button: readable(accent, Math.min(accentLightness, 0.62), 1, 0.25, [white]),
		friend,
		friendLink: readable(accent, 0.5, 1.1, 0.17, [friend]),
		friendMuted: readable(surfaceSource, 0.45, 0.3, 0.04, [friend]),
		friendText: readable(accent, 0.55, 1.2, 0.18, backgrounds),
	};
};
