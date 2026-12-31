const dialog = document.querySelector(".preview-dialog");
const preview = document.querySelector(".preview-image");
const closeButton = document.querySelector(".preview-close");

if (
	!(dialog instanceof HTMLDialogElement) ||
	!(preview instanceof HTMLImageElement) ||
	!(closeButton instanceof HTMLButtonElement)
) {
	throw new Error("Changelog image preview controls are missing.");
}

/**
 * @param {string} className
 * @param {string} label
 * @param {string} text
 */
const createButton = (className, label, text) => {
	const button = document.createElement("button");
	button.type = "button";
	button.className = className;
	button.setAttribute("aria-label", label);
	button.textContent = text;
	return button;
};

const previousButton = createButton("preview-previous", "Previous image", "‹");
const nextButton = createButton("preview-next", "Next image", "›");
const counter = document.createElement("p");
counter.className = "preview-counter";
counter.setAttribute("aria-live", "polite");
dialog.append(previousButton, nextButton, counter);

/** @type {HTMLImageElement[]} */
let images = [];
let index = 0;

/** @param {number} position */
const show = (position) => {
	index = (position + images.length) % images.length;
	preview.src = images[index].src;
	preview.alt = images[index].alt;
	counter.textContent = `${index + 1} / ${images.length}`;
};

for (const image of document.querySelectorAll(".change-preview")) {
	const link = image.closest("a");
	if (!(image instanceof HTMLImageElement) || !link) continue;
	const gallery = image.closest(".change-gallery");
	link.setAttribute("aria-haspopup", "dialog");
	link.addEventListener("click", (event) => {
		event.preventDefault();
		images = gallery
			? [
					.../** @type {NodeListOf<HTMLImageElement>} */ (
						gallery.querySelectorAll(".change-preview")
					),
				]
			: [image];
		dialog.classList.toggle("has-gallery", images.length > 1);
		show(images.indexOf(image));
		dialog.showModal();
	});
}

for (const gallery of document.querySelectorAll(".change-gallery")) {
	const count = gallery.querySelectorAll(".change-preview").length;
	if (count > 1) gallery.setAttribute("data-count", `${count} images`);
}

previousButton.addEventListener("click", () => show(index - 1));
nextButton.addEventListener("click", () => show(index + 1));
dialog.addEventListener("keydown", (event) => {
	if (images.length < 2) return;
	if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
	event.preventDefault();
	show(index + (event.key === "ArrowLeft" ? -1 : 1));
});

closeButton.addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
	if (event.target !== dialog) return;
	const bounds = dialog.getBoundingClientRect();
	if (
		event.clientX < bounds.left ||
		event.clientX > bounds.right ||
		event.clientY < bounds.top ||
		event.clientY > bounds.bottom
	) {
		dialog.close();
	}
});
