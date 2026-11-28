import { fetch as backgroundFetch } from "~/shared/utils/fetch";
import * as storage from "~/shared/utils/storage";
import offlineGeoCsv from "./cities.csv?raw";
import type { CityPoint } from "./types";

// Simple Nominatim geocode helper with extension storage caching and basic rate-limiting.
// Notes: Nominatim is free and reliable for light use but rate-limited for heavy traffic.

const CACHE_KEY = "rymmt_geocode_cache_v1";
const getCacheKey = (city: string) =>
	`${CACHE_KEY}:${city.trim().toLowerCase()}`;
let lastRequestAt = 0;
const MIN_DELAY = 1100; // 1.1s between requests to be polite to Nominatim

const offlineLocationsById = new Map<string, CityPoint>();
const offlineLocationsByName = new Map<string, CityPoint>();
let offlineLocationsLoaded = false;

// Scale factors to convert large-map lon/lat to the small-map SVG cx/cy system.
// Derived to match example mapping for loc_3780 (Juazeiro):
// lat=-9.421298, lon=-40.501518 -> cx=-56.25210833333333, cy=13.144504061613896
// lonScale = cx / lon = 1.388888888888889
// latScale = -cy / lat = 1.3951903508002714
const SMALL_MAP_LON_SCALE = 1.388888888888889;
const SMALL_MAP_LAT_SCALE = 1.3951903508002714;

type NominatimResult = {
	lat: string;
	lon: string;
};

async function delay(ms: number) {
	return new Promise((r) => setTimeout(r, ms));
}

function normalizeLocationKey(value: string) {
	return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function loadOfflineLocations() {
	if (offlineLocationsLoaded) return;

	for (const line of offlineGeoCsv.split(/\r?\n/)) {
		if (!line.trim() || line.startsWith("loc_id")) continue;
		const parts = line.split(",");
		if (parts.length < 4) continue;

		const id = parts[0].trim();
		const lon = Number(parts.pop());
		const lat = Number(parts.pop());
		const name = parts.slice(1).join(",").trim();
		if ((!id && !name) || !isValidCoordinates(lat, lon)) continue;

		const point: CityPoint = { name, lat, lon };
		if (id) offlineLocationsById.set(id.toLowerCase(), point);
		if (name) offlineLocationsByName.set(normalizeLocationKey(name), point);
	}
	offlineLocationsLoaded = true;
}

export function getOfflineLocationById(id: string): CityPoint | null {
	if (!id) return null;
	loadOfflineLocations();
	return offlineLocationsById.get(id.trim().toLowerCase()) ?? null;
}

export function getOfflineLocationByName(name: string): CityPoint | null {
	if (!name) return null;
	loadOfflineLocations();
	return offlineLocationsByName.get(normalizeLocationKey(name)) ?? null;
}

export function findOfflineLocation(query: string): CityPoint | null {
	if (!query) return null;
	const idMatch = /loc_\d+/i.exec(query.trim());
	if (idMatch) return getOfflineLocationById(idMatch[0]);
	return getOfflineLocationByName(query);
}

export function latLonToSmallMapCoords(lat: number, lon: number) {
	return {
		cx: lon * SMALL_MAP_LON_SCALE,
		cy: -lat * SMALL_MAP_LAT_SCALE - 5,
	};
}

function isValidCoordinates(lat: number, lon: number): boolean {
	return (
		Number.isFinite(lat) &&
		Number.isFinite(lon) &&
		lat >= -90 &&
		lat <= 90 &&
		lon >= -180 &&
		lon <= 180
	);
}

function isValidPoint(point: CityPoint | undefined): point is CityPoint {
	return (
		!!point &&
		typeof point.name === "string" &&
		typeof point.lat === "number" &&
		typeof point.lon === "number" &&
		isValidCoordinates(point.lat, point.lon)
	);
}

export async function geocodeCity(city: string): Promise<CityPoint | null> {
	const key = city.trim().toLowerCase();
	if (!key) return null;

	const cached = await storage.get<CityPoint>(getCacheKey(city));
	if (isValidPoint(cached)) return cached;

	const offline = findOfflineLocation(city);
	if (offline) {
		await storage.set(getCacheKey(city), offline);
		return offline;
	}

	// TODO: Add request de-duplication/queueing so simultaneous uncached cities
	// do not trigger overlapping Nominatim requests.
	const since = Date.now() - lastRequestAt;
	if (since < MIN_DELAY) await delay(MIN_DELAY - since);

	let point: CityPoint;
	try {
		const body = await backgroundFetch({
			url: "https://nominatim.openstreetmap.org/search",
			urlParameters: { q: city, format: "json", limit: "1" },
			headers: { "Accept-Language": "en-US,en;q=0.9" },
		});
		const arr = JSON.parse(body) as NominatimResult[];
		if (!arr.length) return null;
		const first = arr[0];
		if (
			typeof first?.lat !== "string" ||
			!first.lat.trim() ||
			typeof first.lon !== "string" ||
			!first.lon.trim()
		) {
			throw new Error(`Invalid geocoding response for ${city}`);
		}
		point = {
			name: city,
			lat: Number(first.lat),
			lon: Number(first.lon),
		};
		if (!isValidPoint(point)) {
			throw new Error(`Invalid geocoding coordinates for ${city}`);
		}
	} catch (e) {
		console.warn("geocodeCity error", e);
		return null;
	} finally {
		lastRequestAt = Date.now();
	}
	await storage.set(getCacheKey(city), point);
	return point;
}

export async function seedLocalGeocode(list: CityPoint[]): Promise<void> {
	await Promise.all(
		list.map((point) => storage.set(getCacheKey(point.name), point)),
	);
}

export async function getCachedCity(city: string): Promise<CityPoint | null> {
	const cached = await storage.get<CityPoint>(getCacheKey(city));
	return isValidPoint(cached) ? cached : findOfflineLocation(city);
}
