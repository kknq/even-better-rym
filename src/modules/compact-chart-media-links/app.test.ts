// @vitest-environment jsdom

import { beforeEach, describe, expect, test } from "vitest";

import { main, mountCompactChartMediaLinks } from "./app";

beforeEach(() => {
	document.body.className = "setting_view_mode_desktop__compact";
	document.body.innerHTML = `
		<div class="page_charts_section_charts_items show_media_links">
			<div class="page_charts_section_charts_item_stats_media">
				<div class="page_charts_section_charts_item_media_links">
					<div class="media_link_container">
						<div class="ui_media_links_container">
							<div class="ui_media_links">
								<a class="ui_media_link_btn ui_media_link_btn_spotify" href="https://open.spotify.com/track/example"></a>
								<a class="ui_media_link_btn ui_media_link_btn_youtube" href="https://www.youtube.com/watch?v=example"></a>
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>`;
});

describe("compact chart media links", () => {
	test("enables the compact chart media-link stylesheet", () => {
		mountCompactChartMediaLinks();

		expect(document.body.classList).toContain("ebr-compact-chart-media-links");
		expect(document.querySelectorAll(".ui_media_link_btn")).toHaveLength(2);
	});

	test("mounts immediately when the body is available", () => {
		main();

		expect(document.body.classList).toContain("ebr-compact-chart-media-links");
	});
});
