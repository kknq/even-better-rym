import { createPortal } from "preact/compat";
import { useState } from "preact/hooks";
import type { LoadedImages } from "./image-loader";

type Props = {
	initialImage?: string;
	loadImages: () => Promise<LoadedImages<HTMLImageElement> | undefined>;
	controlsTarget: HTMLElement;
	attributionTarget: HTMLElement;
};

export function DiscogsCarousel({
	initialImage,
	loadImages,
	controlsTarget,
	attributionTarget,
}: Props) {
	const [secondaryImages, setSecondaryImages] =
		useState<LoadedImages<HTMLImageElement>>();
	const [index, setIndex] = useState(0);
	const [isOpen, setIsOpen] = useState(false);
	const [loading, setLoading] = useState(false);
	const [message, setMessage] = useState("");

	const requestImages = () => {
		if (loading) return;
		setLoading(true);
		setMessage("");
		void loadImages()
			.then((result) => {
				if (!result?.images.length) {
					setMessage(
						initialImage
							? "No secondary Discogs images found."
							: "No Discogs images found.",
					);
					return;
				}
				setSecondaryImages(result);
				setIndex(initialImage ? 1 : 0);
				setIsOpen(true);
			})
			.catch((error: unknown) => {
				setMessage(
					error instanceof Error
						? error.message
						: "Could not load Discogs images.",
				);
			})
			.finally(() => setLoading(false));
	};

	const images = secondaryImages
		? [
				...(initialImage ? [initialImage] : []),
				...secondaryImages.images.map((image) => image.src),
			]
		: undefined;
	const canOpen = Boolean(secondaryImages?.images.length);

	const navigate = (direction: -1 | 1) => {
		if (!images) return;
		setIndex(
			(current) => (current + direction + images.length) % images.length,
		);
	};

	return (
		<>
			{createPortal(
				<>
					<button
						id="even-better-rym-discogs-carousel-button"
						type="button"
						disabled={loading}
						onClick={(event) => {
							event.preventDefault();
							event.stopPropagation();
							if (canOpen) {
								setIsOpen(true);
								return;
							}
							requestImages();
						}}
					>
						{loading ? "Looking for Discogs images…" : "View Discogs images"}
					</button>
					{isOpen && images && (
						<div className="ebr-discogs-carousel-controls">
							<button
								type="button"
								onClick={(event) => {
									event.preventDefault();
									event.stopPropagation();
									setIsOpen(false);
								}}
								aria-label="Close Discogs images"
							>
								Close
							</button>
							<button
								type="button"
								onClick={(event) => {
									event.preventDefault();
									event.stopPropagation();
									navigate(-1);
								}}
								aria-label="Previous Discogs image"
							>
								Previous
							</button>
							<span>
								{index + 1} / {images.length}
							</span>
							<button
								type="button"
								onClick={(event) => {
									event.preventDefault();
									event.stopPropagation();
									navigate(1);
								}}
								aria-label="Next Discogs image"
							>
								Next
							</button>
						</div>
					)}
					{message && (
						<output className="ebr-discogs-carousel-status">{message}</output>
					)}
				</>,
				controlsTarget,
			)}
			{isOpen &&
				secondaryImages &&
				(!initialImage || index > 0) &&
				createPortal(
					<div className="ebr-discogs-carousel-attribution">
						<a href={secondaryImages.sourceUrl} target="_blank" rel="noopener">
							Data provided by Discogs.
						</a>
					</div>,
					attributionTarget,
				)}
			{isOpen && images && (
				<section
					className="ebr-discogs-carousel"
					aria-label="Discogs release images"
				>
					<div className="ebr-discogs-carousel-viewport">
						<img
							src={images[index]}
							alt={`Discogs release ${index + 1} of ${images.length}`}
						/>
					</div>
				</section>
			)}
		</>
	);
}
