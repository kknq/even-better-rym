import type { DownloadRequest, DownloadResponse } from "./messaging";
import { sendBackgroundMessage } from "./messaging";

export const download = async (
	data: DownloadRequest["data"],
): Promise<number> => {
	const response = await sendBackgroundMessage<
		DownloadRequest,
		DownloadResponse
	>({
		type: "download",
		data,
	});

	if (response.data.error !== undefined) throw new Error(response.data.error);
	return response.data.id;
};
