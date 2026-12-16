const enabledClass = "ebr-tinted-navigation";

export const applyTintedNavigation = (doc: Document = document): void => {
	doc.documentElement.classList.add(enabledClass);
};
