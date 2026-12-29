import { describe, expect, test } from "vitest";

import { getReleaseTypeFromPath } from "./release-type";

describe("getReleaseTypeFromPath", () => {
	test("recognizes album, EP, single and music video routes", () => {
		expect(getReleaseTypeFromPath("/release/album/artist/title")).toBe("album");
		expect(getReleaseTypeFromPath("/release/ep/artist/title")).toBe("ep");
		expect(getReleaseTypeFromPath("/artist/single/title")).toBe("single");
		expect(getReleaseTypeFromPath("/artist/musicvideo/title")).toBe(
			"music video",
		);
		expect(
			getReleaseTypeFromPath("/release/additional/whiteweek/whiteweek/"),
		).toBe("additional releases");
	});

	test("returns undefined for other or incomplete routes", () => {
		expect(getReleaseTypeFromPath("/artist/compilation/title")).toBeUndefined();
		expect(getReleaseTypeFromPath("/artist")).toBeUndefined();
	});
});
