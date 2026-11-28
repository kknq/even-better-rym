export function descriptorChartUrl(descriptor: string): string {
	const slug = descriptor.trim().replaceAll(/\s+/g, "-");
	return `https://rateyourmusic.com/charts/top/album/all-time/d:${slug}`;
}
