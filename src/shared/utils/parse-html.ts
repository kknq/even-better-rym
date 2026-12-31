export const parseHtml = (html: string): Document =>
	new DOMParser().parseFromString(html, "text/html");
