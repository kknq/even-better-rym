import { withCache } from "~/shared/utils/cache";

import type { Resolvable, Searchable, Service } from "../types";
import { isAvailable } from "./catalog";
import QobuzIcon from "./icon";
import QobuzFoundIcon from "./icon-found";
import QobuzNotFoundIcon from "./icon-notfound";
import { QOBUZ_ALBUM_REGEX } from "./regex";
import { resolve } from "./resolve";
import { searchUsStore, withLocalCatalog } from "./search";

export const Qobuz: Service & Searchable & Resolvable = {
	id: "qobuz",
	name: "Qobuz",
	regex: QOBUZ_ALBUM_REGEX,
	icon: QobuzIcon,
	foundIcon: QobuzFoundIcon,
	notFoundIcon: QobuzNotFoundIcon,
	search: withLocalCatalog(withCache("qobuz-store-search", searchUsStore)),
	isAvailable,
	resolve: withCache("qobuz-resolve-v3", resolve),
};
