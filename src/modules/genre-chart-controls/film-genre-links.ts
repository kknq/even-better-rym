const filmGenrePath = (pathname: string): string => {
	const genre = pathname.split("/")[2]?.toLowerCase() ?? "";
	return genre.replace("-1", "").replaceAll("-", "+");
};

export function rewriteFilmGenreLinks(doc: Document = document): void {
	doc.querySelectorAll<HTMLAnchorElement>("a.genre").forEach((link) => {
		link.href = `/film_genre/${filmGenrePath(link.pathname)}`;
		link.classList.replace("genre", "film_genre");
	});
}
