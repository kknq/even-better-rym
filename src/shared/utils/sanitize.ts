import DOMPurify from "dompurify";

export function sanitizeFragment(html: string): DocumentFragment {
	const fragment = DOMPurify.sanitize(html, { RETURN_DOM_FRAGMENT: true });
	if (!fragment) throw new Error("Could not sanitize HTML into a fragment.");
	return fragment;
}
