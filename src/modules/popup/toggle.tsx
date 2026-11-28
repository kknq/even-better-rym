import { styles } from "./styles";

export function Toggle({
	checked,
	onChange,
	labelledBy,
	disabled = false,
}: Readonly<{
	checked: boolean;
	onChange: () => void;
	labelledBy?: string;
	disabled?: boolean;
}>) {
	return (
		<button
			type="button"
			role="switch"
			aria-labelledby={labelledBy}
			aria-checked={checked}
			disabled={disabled}
			onClick={onChange}
			style={{
				...styles.toggle,
				background: checked ? "#4286c4" : "#d0d0d0",
			}}
		>
			<span
				style={{
					...styles.thumb,
					transform: checked ? "translateX(18px)" : "translateX(2px)",
				}}
			/>
		</button>
	);
}
