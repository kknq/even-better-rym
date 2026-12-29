const songShortcutPattern = /^\[Song\d+]$/;
const controlClass = "ebr-song-id-copy";

type CopyText = (text: string) => Promise<void>;

const copyWithClipboard: CopyText = async (text) => {
	if (!navigator.clipboard?.writeText) {
		throw new Error("Clipboard API is unavailable");
	}
	await navigator.clipboard.writeText(text);
};

export const renderSongIdCopy = (
	doc: Document = document,
	copyText: CopyText = copyWithClipboard,
): boolean => {
	if (doc.querySelector(`.${controlClass}`)) return true;

	const shortcut = Array.from(
		doc.querySelectorAll<HTMLInputElement>(
			'input[readonly][aria-label="RYM Shortcut"]',
		),
	).find((input) => songShortcutPattern.test(input.value.trim()));
	const host = doc.querySelector<HTMLElement>(
		".page_song_breadcrumb_share_breadcrumb_share .page_section_share_box_frame",
	);
	if (!shortcut || !host) return false;

	const songId = shortcut.value.trim();
	const container = doc.createElement("div");
	container.className = "ebr-song-id-container";

	const button = doc.createElement("button");
	button.type = "button";
	button.className = controlClass;
	const icon = doc.createElement("i");
	icon.className = "far fa-copy";
	icon.setAttribute("aria-hidden", "true");
	button.append(icon, doc.createTextNode(` ${songId}`));
	button.title = "Click to copy Song ID";
	button.setAttribute("aria-label", `Copy ${songId} to clipboard`);

	const status = doc.createElement("span");
	status.className = "ebr-song-id-copy-status";
	status.setAttribute("role", "status");
	status.setAttribute("aria-live", "polite");

	let statusTimeout: number | undefined;
	const showStatus = (message: string) => {
		status.textContent = message;
		if (statusTimeout !== undefined) window.clearTimeout(statusTimeout);
		statusTimeout = window.setTimeout(() => {
			status.textContent = "";
			statusTimeout = undefined;
		}, 2200);
	};

	button.addEventListener("click", () => {
		void copyText(songId).then(
			() => showStatus("ID copied!"),
			() => showStatus("Unable to copy Song ID"),
		);
	});

	container.append(button, status);
	host.parentElement?.classList.add("ebr-song-id-share-layout");
	host.after(container);
	return true;
};

export const main = (doc: Document = document): (() => void) => {
	if (renderSongIdCopy(doc)) return () => undefined;

	const observer = new MutationObserver(() => {
		if (renderSongIdCopy(doc)) observer.disconnect();
	});
	observer.observe(doc.documentElement, { childList: true, subtree: true });
	return () => observer.disconnect();
};
