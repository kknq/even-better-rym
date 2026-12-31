import { expect, test } from "vitest";
import { parseVideoCredits } from "./credits";

test("reads named crew roles with common separators and strips trailing links and handles", () => {
	expect(
		parseVideoCredits(
			[
				"Director: Zoë Dupré @zoe",
				"Directed by - Zoë Dupré https://example.com",
				"Director of Photography – Léa Reyes",
				"Editor & Visual Effects by Jay Quinn",
				"Choreography by - Ari Park & Sam Green",
				"Colourist: Téo Lim, Kelly Rae",
			].join("\r\n"),
		),
	).toEqual([
		{ name: "Zoë Dupré", role: "director" },
		{ name: "Léa Reyes", role: "director of photography" },
		{ name: "Jay Quinn", role: "editor" },
		{ name: "Jay Quinn", role: "visual effects" },
		{ name: "Ari Park", role: "choreography" },
		{ name: "Sam Green", role: "choreography" },
		{ name: "Téo Lim", role: "colorist" },
		{ name: "Kelly Rae", role: "colorist" },
	]);
});

test("keeps video production separate from music production outside video credits", () => {
	expect(
		parseVideoCredits(`
Produced by Someone
Directed and produced by Jules Park
Subscribe: https://example.com
Video Producer: Riley Gray
VIDEO CREDITS:
Directed, produced and edited by Alex Ray
Exec. Producer: Terry Hall
Director: @handle-only
Director: https://example.com
Production Company: Example Films

Music credits:
Produced by Jamie Lane
Arranged by Jordan Reyes
Editor: Robin Snow
`),
	).toEqual([
		{ name: "Someone", role: "producer" },
		{ name: "Jules Park", role: "director" },
		{ name: "Jules Park", role: "producer" },
		{ name: "Riley Gray", role: "video producer" },
		{ name: "Alex Ray", role: "director" },
		{ name: "Alex Ray", role: "video producer" },
		{ name: "Alex Ray", role: "editor" },
		{ name: "Terry Hall", role: "executive producer" },
		{ name: "Example Films", role: "production company" },
		{ name: "Jamie Lane", role: "producer" },
		{ name: "Jordan Reyes", role: "arranger" },
		{ name: "Robin Snow", role: "editor" },
	]);
});

test("reads a bulleted crew block with parenthesized links and multiple producers", () => {
	expect(
		parseVideoCredits(`
Production: Unrelated Credit

• Directed & Edited: Remy Park (https://example.com/remy)
• Sound: Sol Lane (https://example.com/sol)
• Production: Riley Gray (https://example.com/riley) & Example Films
• Style: Ari Cole (https://example.com/ari)
• Make-Up: Alex Ray (https://example.com/alex)
• Makeup: Alex Ray

Production: Unrelated Credit
`),
	).toEqual([
		{ name: "Unrelated Credit", role: "producer" },
		{ name: "Remy Park", role: "director" },
		{ name: "Remy Park", role: "editor" },
		{ name: "Sol Lane", role: "sound" },
		{ name: "Riley Gray", role: "video producer" },
		{ name: "Example Films", role: "video producer" },
		{ name: "Ari Cole", role: "styling" },
		{ name: "Alex Ray", role: "make-up" },
	]);
});

test("recognizes Bandcamp-style name-first formats for known video roles", () => {
	expect(
		parseVideoCredits(`
Remy Park — Director & Editor
Kelly Rae: Editing
Video Editing: Riley Gray
Video Editor: Alex Ray
Video Director: Jules Park
Sol Lane (Director of Photography)
Ari Cole: Styling
Stylist: Jamie Lane
Example Studio (Special thanks)
`),
	).toEqual([
		{ name: "Remy Park", role: "director" },
		{ name: "Remy Park", role: "editor" },
		{ name: "Kelly Rae", role: "editing" },
		{ name: "Riley Gray", role: "video editing" },
		{ name: "Alex Ray", role: "video editor" },
		{ name: "Jules Park", role: "video director" },
		{ name: "Sol Lane", role: "director of photography" },
		{ name: "Ari Cole", role: "styling" },
		{ name: "Jamie Lane", role: "stylist" },
	]);
});

test("keeps distinct cinematography, choreography, color, and effects roles", () => {
	expect(
		parseVideoCredits(`
DP & DOP: Sol Lane
Cinematographer & Cinematography: Remy Park
Choreography & Choreographer: Ari Cole
Colorist & Color Grading: Alex Ray
Colour Grading: Alex Ray
VFX & Visual Effects: Jay Quinn
`),
	).toEqual([
		{ name: "Sol Lane", role: "dp" },
		{ name: "Sol Lane", role: "director of photography" },
		{ name: "Remy Park", role: "cinematographer" },
		{ name: "Remy Park", role: "cinematography" },
		{ name: "Ari Cole", role: "choreography" },
		{ name: "Ari Cole", role: "choreographer" },
		{ name: "Alex Ray", role: "colorist" },
		{ name: "Alex Ray", role: "color grading" },
		{ name: "Jay Quinn", role: "vfx" },
		{ name: "Jay Quinn", role: "visual effects" },
	]);
});

test("suggests unmapped roles from the whole description", () => {
	expect(
		parseVideoCredits(`
Art - Album cover
MUSIC VIDEO CREDITS
Director - Remy Park
Associate Director - Ari Cole
Alex Ray: Editor
Assistant Choreographer - Riley Gray
Editorial Associate Producer - Sol Lane
VFX & Graphics Producer - Jay Quinn

Follow us:
News - Tour dates
`),
	).toEqual([
		{ name: "Album cover", role: "artwork" },
		{ name: "Remy Park", role: "director" },
		{ name: "Ari Cole", role: "associate director" },
		{ name: "Alex Ray", role: "editor" },
		{ name: "Riley Gray", role: "assistant choreographer" },
		{ name: "Sol Lane", role: "editorial associate producer" },
		{ name: "Jay Quinn", role: "vfx" },
		{ name: "Jay Quinn", role: "graphics producer" },
		{ name: "Tour dates", role: "news" },
	]);
});

test("skips lyrics sections", () => {
	expect(
		parseVideoCredits(
			"Lyrics:\nShe said: hold on\n\nCredits:\nLighting by Kai Moss",
		),
	).toEqual([{ name: "Kai Moss", role: "lighting" }]);
});
