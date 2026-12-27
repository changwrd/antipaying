const paths = {
	purse: "M20 8H5a2 2 0 0 1 0-4h13v4M3 6v12a2 2 0 0 0 2 2h15V8m0 4h-5v4h5",
	copy: "M8 8h12v13H8zM4 16V3h12",
	building: "M3 21h18M5 21V3h10v18m0-12h4v12M9 7h2m-2 4h2m-2 10v-5h2v5",
	pending: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2",
	arrow: "M4 12h16m-7-7 7 7-7 7",
	back: "M20 12H4m7 7-7-7 7-7",
	down: "m6 9 6 6 6-6",
	next: "m9 5 7 7-7 7",
	globe:
		"M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2c6 5 6 15 0 20-6-5-6-15 0-20",
	menu: "M3 6h18M3 12h18M3 18h18",
	close: "m5 5 14 14M5 19 19 5",
	plus: "M4 12h16M12 4v16",
	ledger: "M4 4a2 2 0 0 1 2-2h12v20H6a2 2 0 0 1-2-2zM4 18h14M8 7h6m-6 4h4",
	file: "M5 2h9l5 5v15H5zM14 2v6h5M8 12h8m-8 4h6",
	shield: "M12 2 3 6v5c0 6 5 9 9 11 4-2 9-5 9-11V6zM8 12l3 3 5-6",
	network:
		"M9 5a3 3 0 1 0 6 0 3 3 0 0 0-6 0M2 18a3 3 0 1 0 6 0 3 3 0 0 0-6 0m12 0a3 3 0 1 0 6 0 3 3 0 0 0-6 0M10 8l-4 7m8-7 4 7M8 18h8",
	matched: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0m-15 0 3.5 3.5L17 9",
	partial: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 2v10h10",
	overpaid: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 17V7m-4 4 4-4 4 4",
	missing: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M8 12h8",
	wrong: "M12 2 1 21h22zM12 9v5m0 3v.2",
	export: "M12 2v13m-5-5 5 5 5-5M3 15v6h18v-6",
	upload: "M12 16V3m-5 5 5-5 5 5M3 15v6h18v-6",
	reset: "M3 4v6h6M3 10a9 9 0 1 1 1 7",
	search: "M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0m-2 6 6 6",
	filter: "M3 7h6m4 0h8M3 17h10m4 0h4M9 5h4v4H9zM13 15h4v4h-4z",
	eye: "M2 12Q12-4 22 12 12 28 2 12M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
	hide: "M3 3l18 18M6 7q-2 1-4 5 6 10 14 7M10 5q7-1 12 7l-3 4",
	mail: "M2 5h20v14H2zM2 6l10 7L22 6",
	lock: "M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 5v2",
	account: "M12 12a5 5 0 1 0 0-10 5 5 0 1 0 0 10M3 22a9 7 0 0 1 18 0",
	play: "M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0M10 8l6 4-6 4z",
	chart: "M4 20V8m6 12V4m6 16v-9m5 9H2",
};
export type Mark = keyof typeof paths;
export function Icon({ name, size = 18 }: { name: Mark; size?: number }) {
	return (
		<svg
			className={`icon ${name}`}
			width={size}
			height={size}
			viewBox="0 0 24 24"
			stroke="currentColor"
			strokeWidth="1.7"
			strokeLinecap="round"
			strokeLinejoin="round"
			fill="none"
			aria-hidden="true"
		>
			<path d={paths[name]} />
		</svg>
	);
}
export function Brand() {
	return (
		<a className="brand" href="/">
			<svg width="42" height="30" viewBox="0 0 47 32" aria-hidden="true">
				<path fill="var(--ink)" d="M0 29 17 2H23L31 15H23L20 10 8 29Z" />
				<path fill="var(--action)" d="M14 19H22L26 25 39 4H47L30 31H23Z" />
			</svg>
			Antipaying
		</a>
	);
}
export type Text = (key: string) => string;
