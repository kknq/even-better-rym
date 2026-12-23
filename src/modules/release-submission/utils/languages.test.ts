import { expect, test } from "vitest";

import { addLanguage } from "./languages";

test.each([
	["", "English", "English"],
	["English", "Spanish", "English, Spanish"],
	["English, ", "Spanish", "English, Spanish"],
])("addLanguage(%j, %j) -> %j", (value, language, expected) => {
	expect(addLanguage(value, language)).toBe(expected);
});
