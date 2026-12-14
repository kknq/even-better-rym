import browser from "webextension-polyfill";

import filenamify from "~/shared/utils/filenamify";
import type {
	DownloadRequest,
	DownloadResponse,
} from "~/shared/utils/messaging";

const mimeTypes: Record<string, string | undefined> = {
	"image/bmp": "bmp",
	"image/gif": "gif",
	"image/vnd.microsoft.icon": "ico",
	"image/jpeg": "jpg",
	"image/png": "png",
	"image/svg+xml": "svg",
	"image/tiff": "tiff",
	"image/webp": "webp",
};

export const download = async ({
	id,
	data,
}: DownloadRequest): Promise<DownloadResponse> => {
	const errors: string[] = [];
	for (const { url, filename } of data) {
		try {
			const blob = await fetch(url).then((response) => {
				if (response.ok) {
					return response.blob();
				} else {
					throw new Error(`Status code: ${response.status}`);
				}
			});
			const mimeTypeExtension = mimeTypes[blob.type];
			const urlExtension = /\.([a-z\d]+)$/i.exec(new URL(url).pathname)?.[1];

			const urlExtensionPart =
				urlExtension === undefined ? "" : `.${urlExtension}`;
			const extension =
				mimeTypeExtension === undefined
					? urlExtensionPart
					: `.${mimeTypeExtension}`;
			const formattedFilename = filename.slice(0, 100 - extension.length);
			const filenameWithExtension = filenamify(
				`${formattedFilename}${extension}`,
			);

			const downloadId = await browser.downloads.download({
				url,
				filename: filenameWithExtension,
			});
			return { id, type: "download", data: { id: downloadId } };
		} catch (error) {
			// try next URL in the list
			errors.push(
				`${url}: ${error instanceof Error ? error.message : String(error)}`,
			);
		}
	}

	const details = errors.length ? ` (${errors.join("; ")})` : "";
	return {
		id,
		type: "download",
		data: { error: `Cover art could not be downloaded${details}` },
	};
};
