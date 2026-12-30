import { beforeEach, expect, test, vi } from "vitest";

vi.mock("webextension-polyfill", () => ({
	default: { runtime: { getManifest: () => ({ manifest_version: 3 }) } },
}));
vi.mock("~/shared/utils/cache", () => ({
	withCache: (_key: string, operation: unknown) => operation,
}));
vi.mock("./applemusic/search", () => ({ search: vi.fn() }));
vi.mock("./bandcamp/search", () => ({ search: vi.fn() }));
vi.mock("./deezer/search", () => ({ search: vi.fn() }));
vi.mock("./qobuz/search", () => ({
	searchUsStore: vi.fn(),
	withLocalCatalog: (search: unknown) => search,
}));
vi.mock("./soundcloud/search", () => ({ search: vi.fn() }));
vi.mock("./spotify/search", () => ({ search: vi.fn() }));
vi.mock("./tidal/search", () => ({ search: vi.fn() }));
vi.mock("./youtube/search", () => ({ search: vi.fn() }));

import { MEDIA_LINK_ORDER } from "./icons";
import { SEARCHABLES, SERVICES } from "./index";
import { isSearchable } from "./types";

beforeEach(() => vi.resetAllMocks());

test.each(
	SEARCHABLES,
)("uses the shared artist-alias fallback for $name", async (service) => {
	const original = SERVICES.filter(isSearchable).find(
		({ id }) => id === service.id,
	);
	if (!original) throw new Error(`Missing service: ${service.id}`);
	const search = vi.mocked(original.search);
	const url = `https://example.com/${service.id}/album`;
	search.mockResolvedValueOnce(undefined).mockResolvedValueOnce(url);
	const metadata = {
		artist: "7Б",
		artistAlias: "7B",
		title: "Солнцу решать",
	};
	await expect(service.search(metadata)).resolves.toBe(url);
	expect(search).toHaveBeenNthCalledWith(1, metadata);
	expect(search).toHaveBeenNthCalledWith(2, {
		...metadata,
		artist: "7B",
		artistAlias: "7Б",
	});
	expect(search).toHaveBeenCalledTimes(2);
});

test.each(
	SEARCHABLES,
)("uses simplified Latin spelling fallback for $name", async (service) => {
	const original = SERVICES.filter(isSearchable).find(
		({ id }) => id === service.id,
	);
	if (!original) throw new Error(`Missing service: ${service.id}`);
	const search = vi.mocked(original.search);
	const url = `https://example.com/${service.id}/album`;
	search.mockResolvedValueOnce(undefined).mockResolvedValueOnce(url);
	const metadata = { artist: "Svartidauði", title: "Flesh Cathedral" };
	await expect(service.search(metadata)).resolves.toBe(url);
	expect(search).toHaveBeenNthCalledWith(1, metadata);
	expect(search).toHaveBeenNthCalledWith(2, {
		...metadata,
		artist: "svartidaudi",
		artistAlias: "Svartidauði",
	});
	expect(search).toHaveBeenCalledTimes(2);
});

test.each(
	SEARCHABLES,
)("retries the localized title for $name", async (service) => {
	const original = SERVICES.filter(isSearchable).find(
		({ id }) => id === service.id,
	);
	if (!original) throw new Error(`Missing service: ${service.id}`);
	const search = vi.mocked(original.search);
	const url = `https://example.com/${service.id}/album`;
	search.mockResolvedValueOnce(undefined).mockResolvedValueOnce(url);
	const metadata = {
		artist: "Auction",
		title: "Сокровище",
		titleAlias: "Sokrovishe",
	};
	await expect(service.search(metadata)).resolves.toBe(url);
	expect(search).toHaveBeenCalledTimes(2);
	expect(search).toHaveBeenLastCalledWith({
		...metadata,
		title: "Sokrovishe",
		titleAlias: "Сокровище",
	});
});

test("replaced RYM icons use the suggested links' order", () => {
	expect(MEDIA_LINK_ORDER).toEqual(SEARCHABLES.map(({ id }) => id));
});
