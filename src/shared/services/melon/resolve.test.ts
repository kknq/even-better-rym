// @vitest-environment jsdom

import { afterEach, expect, test, vi } from "vitest";
import { fetch } from "~/shared/utils/fetch";
import { resolveSongCredits } from "./credits";
import { resolve } from "./resolve";

vi.mock("~/shared/utils/fetch", () => ({ fetch: vi.fn() }));

afterEach(() => {
	vi.resetAllMocks();
});

const person = (name: string, type: string) => `
	<li>
		<div class="ellipsis artist"><a class="artist_name">${name}</a></div>
		<div class="meta"><span class="type">${type}</span></div>
	</li>`;

test("reads song page credits, keeping unknown roles as written", async () => {
	vi.mocked(fetch).mockResolvedValue(`
		<div class="section_prdcr"><ul class="list_person">
			${person("잔나비 최정훈", "작사")}
			${person("잔나비 최정훈", "작곡")}
			${person("유영현", "편곡")}
			${person("Someone", "기타")}
		</ul></div>
	`);

	expect(
		await resolveSongCredits(
			"https://www.melon.com/song/detail.htm?songId=31666411",
		),
	).toEqual([
		{ name: "잔나비 최정훈", role: "lyrics" },
		{ name: "잔나비 최정훈", role: "composer" },
		{ name: "유영현", role: "arranger" },
		{ name: "Someone", role: "기타" },
	]);
	expect(fetch).toHaveBeenCalledWith({
		url: "https://www.melon.com/song/detail.htm?songId=31666411",
	});
	await expect(
		resolveSongCredits("https://www.melon.com/album/detail.htm?albumId=1"),
	).rejects.toThrow("Unsupported Melon song credits URL");
});

test("links tracks to their song pages and reads each track's artists", async () => {
	vi.mocked(fetch).mockResolvedValue(`
		<table class="d_song_list"><tbody>
			<tr>
				<td><input type="checkbox" name="input_check" value="31666410"></td>
				<td><span class="rank">1</span></td>
				<td>
					<div class="ellipsis"><span><a>투게더!</a></span></div>
					<div class="ellipsis rank02">
						<a>잔나비</a>, <a>IU</a><span class="checkEllipsis"><a>잔나비</a>, <a>IU</a></span>
					</div>
				</td>
			</tr>
		</tbody></table>
	`);

	const { tracks } = await resolve(
		"https://www.melon.com/album/detail.htm?albumId=10260858",
	);
	expect(tracks).toEqual([
		{
			position: "1",
			title: "투게더!",
			artists: ["잔나비", "IU"],
			creditsUrl: "https://www.melon.com/song/detail.htm?songId=31666410",
		},
	]);
});
