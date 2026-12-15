import type { VNode } from "preact";
import { useEffect, useState } from "preact/hooks";

import { getMatchingService } from "../services";
import type { Service } from "../services/types";
import type { OneShot } from "../utils/one-shot";
import { fold } from "../utils/one-shot";
import { pipe } from "../utils/pipe";
import { Complete } from "./complete";
import { Failed } from "./failed";
import { Loader } from "./loader";
import { ServiceSelector } from "./service-selector";

export function ServiceLinkForm<E extends Error, T, S extends Service>({
	data,
	services,
	onSubmit,
	submitText = "Submit",
	children,
	autoDetectOnly = false,
}: {
	readonly data: OneShot<E, T>;
	readonly services: S[];
	readonly onSubmit: (url: string, service: S) => void | Promise<void>;
	readonly submitText?: string;
	readonly children?: VNode;
	readonly autoDetectOnly?: boolean;
}): VNode {
	return (
		<div
			style={{
				display: "flex",
				gap: 8,
				alignItems: "center",
				maxWidth: "100%",
			}}
		>
			<ServiceLinkInput
				services={services}
				submitText={submitText}
				autoDetectOnly={autoDetectOnly}
				onSubmit={(url, service) => void onSubmit(url, service)}
				status={pipe(
					data,
					fold(
						() => null,
						() => <Loader />,
						(error) => <Failed error={error} />,
						() => <Complete />,
					),
				)}
			>
				{children}
			</ServiceLinkInput>
		</div>
	);
}

function ServiceLinkInput<S extends Service>({
	services,
	submitText,
	onSubmit,
	children,
	autoDetectOnly,
	status,
}: {
	readonly services: S[];
	readonly submitText: string;
	readonly onSubmit: (url: string, service: S) => void;
	readonly children?: VNode;
	readonly autoDetectOnly: boolean;
	readonly status: VNode | null;
}): VNode {
	const [url, setUrl] = useState("");
	const [selectedService, setSelectedService] = useState<S | undefined>(
		undefined,
	);
	const [showMissingServiceError, setShowMissingServiceError] = useState(false);
	const matchingService = autoDetectOnly
		? getMatchingService(services)(url)
		: undefined;
	const activeService = autoDetectOnly ? matchingService : selectedService;

	useEffect(() => {
		if (autoDetectOnly) return;
		const service = getMatchingService(services)(url);
		if (service !== undefined) {
			setSelectedService(service);
		}
	}, [autoDetectOnly, services, url]);

	useEffect(() => {
		if (activeService !== undefined) setShowMissingServiceError(false);
	}, [activeService]);

	return (
		<form
			style={{
				display: "flex",
				gap: 8,
				maxWidth: "100%",
			}}
			onSubmit={(event) => {
				event.preventDefault();
				if (activeService === undefined) {
					setShowMissingServiceError(true);
				} else {
					onSubmit(url, activeService);
				}
			}}
		>
			<div
				style={{
					display: "flex",
					flexDirection: "column",
					gap: 4,
					alignItems: "center",
					width: Math.max(384, services.length * 36 - 4),
					minWidth: 0,
				}}
			>
				<input
					type="url"
					value={url}
					required
					onInput={(event) => setUrl((event.target as HTMLInputElement).value)}
					style={{ width: "100%", boxSizing: "border-box" }}
				/>
				<ServiceSelector
					services={services}
					selected={activeService}
					onSelect={autoDetectOnly ? undefined : setSelectedService}
				/>
				{showMissingServiceError && (
					<div style={{ color: "var(--gen-text-red)" }}>
						{autoDetectOnly
							? "Enter a supported import URL"
							: "Select an import source"}
					</div>
				)}
				{children}
			</div>
			<div
				className="ebr-service-link-actions"
				style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}
			>
				<input
					type="submit"
					value={submitText}
					style={{
						cursor: "pointer",
						alignSelf: "stretch",
					}}
				/>
				{status}
			</div>
		</form>
	);
}
