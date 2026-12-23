export const QUICK_LANGUAGES = [
	"English",
	"Spanish",
	"Portuguese",
	"French",
	"German",
	"Italian",
	"Japanese",
	"Korean",
	"Russian",
] as const;

export function addLanguage(value: string, language: string): string {
	const languages = value
		.split(",")
		.map((entry) => entry.trim())
		.filter(Boolean);
	const exists = languages.some(
		(entry) => entry.toLowerCase() === language.toLowerCase(),
	);
	return (exists ? languages : [...languages, language]).join(", ");
}
