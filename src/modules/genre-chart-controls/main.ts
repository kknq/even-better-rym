import { getModuleEnabled, runModule } from "~/shared/page-settings";
import { mainChart, mainFilmGenre } from "./film-controls";
import { mainMusicGenre } from "./music-genre-controls";

const pathname = globalThis.location.pathname;

if (pathname.startsWith("/charts/")) {
	void runModule("genreChartControls", mainChart);
} else if (pathname.startsWith("/film_genre/")) {
	void runModule("genreChartControls", async () =>
		mainFilmGenre(await getModuleEnabled("chartDateFilter")),
	);
} else {
	void runModule("genreChartControls", async () =>
		mainMusicGenre(await getModuleEnabled("chartDateFilter")),
	);
}
