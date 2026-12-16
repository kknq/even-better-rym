// @vitest-environment jsdom

import { beforeEach, expect, test } from "vitest";

import { applyTintedNavigation } from "./app";

beforeEach(() => {
	document.documentElement.className = "";
});

test("enables the scoped tinted navigation styles", () => {
	applyTintedNavigation();

	expect(document.documentElement.classList).toContain("ebr-tinted-navigation");
});

test("can apply the feature to an explicit document", () => {
	const doc = document.implementation.createHTMLDocument();

	applyTintedNavigation(doc);

	expect(doc.documentElement.classList).toContain("ebr-tinted-navigation");
	expect(document.documentElement.classList).not.toContain(
		"ebr-tinted-navigation",
	);
});
