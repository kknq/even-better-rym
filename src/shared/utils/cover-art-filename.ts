import type { ResolveData } from "../services/types";

export function getCoverArtFilename({ title, artists }: ResolveData): string {
	let filename = "";
	if (artists && artists.length > 0) filename += artists.join(", ");
	if (title) {
		if (artists && artists.length > 0) filename += " - ";
		filename += title;
	}
	return filename.length === 0 ? "cover" : filename;
}
