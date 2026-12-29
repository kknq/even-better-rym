import type { FetchRequest, FetchResponse } from "~/shared/utils/messaging";
import { sendBackgroundMessage } from "~/shared/utils/messaging";

type Claim = { mainsnak?: { datavalue?: { value?: unknown } } };
type Entity = {
	labels?: Record<string, { value: string }>;
	aliases?: Record<string, { value: string }[]>;
	claims?: Record<string, Claim[]>;
};

const normalize = (value: string) =>
	value.normalize("NFKC").trim().toLocaleLowerCase();
const values = (entity: Entity, property: string): unknown[] =>
	(entity.claims?.[property] ?? []).map(
		(claim) => claim.mainsnak?.datavalue?.value,
	);

const entityIds = (entity: Entity, property: string): string[] =>
	values(entity, property).flatMap((value) =>
		typeof value === "object" &&
		value !== null &&
		"id" in value &&
		typeof value.id === "string" &&
		/^Q\d+$/.test(value.id)
			? [value.id]
			: [],
	);

export function isFilmType(
	id: string,
	classes: Record<string, Entity>,
	visited = new Set<string>(),
): boolean {
	if (id === "Q11424") return true;
	if (visited.has(id) || !classes[id]) return false;
	visited.add(id);
	return entityIds(classes[id], "P279").some((parent) =>
		isFilmType(parent, classes, visited),
	);
}

export function selectFilmImdbId(
	entities: Entity[],
	titles: string[],
	year: string,
	directors: string[][] = [],
	people: Record<string, Entity> = {},
	classes: Record<string, Entity> = {},
): string | undefined {
	const matches = entities.flatMap((entity) => {
		const names = [
			...Object.values(entity.labels ?? {}),
			...Object.values(entity.aliases ?? {}).flat(),
		];
		if (
			!names.some((name) =>
				titles.some((title) => normalize(name.value) === normalize(title)),
			)
		)
			return [];
		if (!entityIds(entity, "P31").some((id) => isFilmType(id, classes)))
			return [];
		const years = values(entity, "P577").flatMap((value) =>
			typeof value === "object" &&
			value !== null &&
			"time" in value &&
			typeof value.time === "string"
				? [Number(value.time.slice(1, 5))]
				: [],
		);
		const directorIds = values(entity, "P57").flatMap((value) =>
			typeof value === "object" &&
			value !== null &&
			"id" in value &&
			typeof value.id === "string"
				? [value.id]
				: [],
		);
		const directorNames = directorIds.flatMap((id) =>
			[
				...Object.values(people[id]?.labels ?? {}),
				...Object.values(people[id]?.aliases ?? {}).flat(),
			].map((v) => normalize(v.value)),
		);
		const matched = directors.filter((variants) =>
			variants.some((name) => directorNames.includes(normalize(name))),
		).length;
		if (directors.length && directorNames.length && !matched) return [];
		const distance =
			years.length && /^\d{4}$/.test(year)
				? Math.min(...years.map((y) => Math.abs(y - Number(year))))
				: Infinity;
		if (!matched && distance > 1) return [];
		return values(entity, "P345")
			.filter(
				(value): value is string =>
					typeof value === "string" && /^tt\d+$/.test(value),
			)
			.map((id) => ({ id, score: (distance === 0 ? 1 : 0) + matched * 2 }));
	});
	const bestScore = Math.max(...matches.map((match) => match.score));
	const unique = [
		...new Set(
			matches
				.filter((match) => match.score === bestScore)
				.map((match) => match.id),
		),
	];
	return unique.length === 1 ? unique[0] : undefined;
}

export async function findWikidataFilmId(
	titles: string[],
	year: string,
	directors: string[][] = [],
): Promise<string | undefined> {
	const request = async (parameters: Record<string, string>) => {
		const response = await sendBackgroundMessage<FetchRequest, FetchResponse>({
			type: "fetch",
			data: {
				url: "https://www.wikidata.org/w/api.php",
				urlParameters: { format: "json", origin: "*", ...parameters },
				timeoutMs: 8000,
				minIntervalMs: 200,
			},
		});
		if (response.data.error || response.data.status !== 200)
			throw new Error("Wikidata lookup failed");
		return JSON.parse(response.data.body);
	};
	const searches = await Promise.all(
		[...new Set(titles)].slice(0, 2).map(
			async (title) =>
				(await request({
					action: "wbsearchentities",
					search: title,
					language: /[\u3040-\u30ff\u4e00-\u9fff]/u.test(title) ? "ja" : "en",
					limit: "10",
					type: "item",
				})) as { search?: { id: string }[] },
		),
	);
	const englishDirectors = [
		...new Set(
			directors.flatMap((variants) => {
				const name = variants.find((variant) =>
					/\p{Script=Latin}/u.test(variant),
				);
				return name ? [name] : [];
			}),
		),
	].slice(0, 5);
	const contextualIds: string[] = [];
	for (const englishDirector of englishDirectors) {
		if (!titles[0]) break;
		try {
			const contextual = (await request({
				action: "query",
				list: "search",
				srsearch: `${titles[0]} ${englishDirector}`,
				srnamespace: "0",
				srlimit: "10",
			})) as { query?: { search?: { title: string }[] } };
			contextualIds.push(
				...(contextual.query?.search ?? []).map((item) => item.title),
			);
		} catch {
			/* The ordinary title search remains available. */
		}
	}
	const ids = [
		...new Set(
			[
				...searches
					.flatMap((search) => search.search ?? [])
					.map((item) => item.id),
				...contextualIds,
			].filter((id) => /^Q\d+$/.test(id)),
		),
	];
	if (!ids.length) return undefined;
	const entities: Entity[] = [];
	for (let i = 0; i < ids.length; i += 50) {
		const result = (await request({
			action: "wbgetentities",
			ids: ids.slice(i, i + 50).join("|"),
			props: "labels|aliases|claims",
		})) as { entities?: Record<string, Entity> };
		entities.push(...Object.values(result.entities ?? {}));
	}
	const classes: Record<string, Entity> = {};
	let pending = [
		...new Set(entities.flatMap((entity) => entityIds(entity, "P31"))),
	].filter((id) => id !== "Q11424");
	const visited = new Set<string>();
	for (let depth = 0; depth < 5 && pending.length; depth++) {
		const batch = pending.filter((id) => !visited.has(id)).slice(0, 50);
		if (!batch.length) break;
		for (const id of batch) visited.add(id);
		const result = (await request({
			action: "wbgetentities",
			ids: batch.join("|"),
			props: "claims",
		})) as { entities?: Record<string, Entity> };
		Object.assign(classes, result.entities ?? {});
		pending = [
			...new Set([
				...pending.filter((id) => !visited.has(id)),
				...Object.values(result.entities ?? {}).flatMap((entity) =>
					entityIds(entity, "P279"),
				),
			]),
		].filter((id) => id !== "Q11424" && !visited.has(id));
	}
	const directorIds = [
		...new Set(
			entities.flatMap((entity) =>
				values(entity, "P57").flatMap((value) =>
					typeof value === "object" &&
					value !== null &&
					"id" in value &&
					typeof value.id === "string" &&
					/^Q\d+$/.test(value.id)
						? [value.id]
						: [],
				),
			),
		),
	].slice(0, 50);
	let people: Record<string, Entity> = {};
	if (directorIds.length && directors.length) {
		const response = (await request({
			action: "wbgetentities",
			ids: directorIds.join("|"),
			props: "labels|aliases",
		})) as { entities?: Record<string, Entity> };
		people = response.entities ?? {};
	}
	return selectFilmImdbId(entities, titles, year, directors, people, classes);
}
