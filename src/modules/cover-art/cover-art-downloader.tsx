import { useEffect, useState } from "preact/hooks";

import { ServiceLinkForm } from "~/shared/components/service-link-form";
import { RESOLVABLES } from "~/shared/services";
import type { ResolveData } from "~/shared/services/types";
import { useReleaseInfo } from "~/shared/use-release-info";
import { getCoverArtFilename } from "~/shared/utils/cover-art-filename";
import { download } from "~/shared/utils/download";
import type { OneShot } from "~/shared/utils/one-shot";
import {
	complete,
	failed,
	fold,
	initial,
	loading,
} from "~/shared/utils/one-shot";
import { pipe } from "~/shared/utils/pipe";

export function CoverArtDownloader() {
	const { info, fetchInfo } = useReleaseInfo();
	const [state, setState] = useState<OneShot<Error, ResolveData>>(initial);

	useEffect(() => {
		const handleDownload = async (data: ResolveData) => {
			const { coverArt, url } = data;
			if (coverArt?.length) {
				const filename = getCoverArtFilename(data);
				try {
					await download(coverArt.map((url) => ({ url, filename })));
				} catch (error) {
					setState(
						failed(error instanceof Error ? error : new Error(String(error))),
					);
					return;
				}

				if (url) {
					const sourceInput = document.getElementById(
						"source",
					) as HTMLTextAreaElement | null;
					if (sourceInput !== null && sourceInput.value.length === 0)
						sourceInput.value = url;
				}

				setState(complete(data));
			} else {
				setState(failed(new Error("no cover art found")));
			}
		};

		setState(
			pipe(
				info,
				fold<Error, ResolveData, OneShot<Error, ResolveData>>(
					() => initial,
					() => loading,
					(error) => failed(error),
					(data) => {
						void handleDownload(data);
						return loading;
					},
				),
			),
		);
	}, [info]);

	return (
		<>
			<h4>Download Cover Art</h4>
			<div
				style={{
					marginBottom: 16,
					padding: 8,
					background: "var(--mono-f4)",
					border: "1px solid var(--mono-e8)",
				}}
			>
				<ServiceLinkForm
					services={RESOLVABLES}
					submitText="Download"
					autoDetectOnly
					data={state}
					onSubmit={(url, service) => void fetchInfo(url, service)}
				/>
			</div>
		</>
	);
}
