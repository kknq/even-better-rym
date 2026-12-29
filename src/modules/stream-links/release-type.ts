import type { ReleaseType } from "~/shared/services/types";

export const getReleaseTypeFromPath = (
	pathname: string,
): ReleaseType | undefined => {
	const type = pathname.split("/")[2];
	switch (type) {
		case "album":
		case "ep":
		case "single":
			return type;
		case "musicvideo":
			return "music video";
		case "additional":
			return "additional releases";
		default:
			return undefined;
	}
};
