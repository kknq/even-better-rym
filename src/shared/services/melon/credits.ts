import { fetch } from "~/shared/utils/fetch";
import type { TrackCredit } from "../types";

const ROLES = new Map([
	["작사", "lyrics"],
	["작곡", "composer"],
	["편곡", "arranger"],
]);

// Reads the credits on a Melon song page, keeping unknown roles as written.
export function readSongCredits(document_: Document): TrackCredit[] {
	return [
		...document_.querySelectorAll(".section_prdcr .list_person > li"),
	].flatMap((person) => {
		const name = person.querySelector(".artist_name")?.textContent?.trim();
		if (!name) return [];
		return (person.querySelector(".meta .type")?.textContent ?? "")
			.split(/\s*[,/]\s*/)
			.flatMap((type) => {
				const role = ROLES.get(type.trim()) ?? type.trim();
				return role ? [{ name, role }] : [];
			});
	});
}

export async function resolveSongCredits(url: string): Promise<TrackCredit[]> {
	const parsed = new URL(url);
	const songId = parsed.searchParams.get("songId");
	if (
		parsed.protocol !== "https:" ||
		parsed.hostname !== "www.melon.com" ||
		parsed.pathname !== "/song/detail.htm" ||
		!songId ||
		!/^\d+$/.test(songId)
	) {
		throw new Error("Unsupported Melon song credits URL");
	}
	const html = await fetch({
		url: `https://www.melon.com/song/detail.htm?songId=${songId}`,
	});
	return readSongCredits(new DOMParser().parseFromString(html, "text/html"));
}
