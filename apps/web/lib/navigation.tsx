import { useEffect, useRef, type ReactNode } from "react";
import type { Data } from "./server";
import { Brand, Icon, type Mark, type Text } from "./marks";
const sections: [string, Mark][] = [
	["workspace", "chart"],
	["campaigns", "ledger"],
	["team", "network"],
	["activity", "pending"],
];
export function Navigation({
	data,
	path,
	t,
	language,
	logout,
	switcher,
}: {
	data: Data;
	path: string;
	t: Text;
	language: ReactNode;
	logout: ReactNode;
	switcher: ReactNode;
}) {
	const drawer = useRef<HTMLDialogElement>(null);
	const tools = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const desktop = window.matchMedia("(min-width: 1024px)");
		function dismiss(event?: Event) {
			const panel =
				tools.current?.querySelector<HTMLDetailsElement>("details[open]");
			if (!panel) return;
			if (event?.target instanceof Node && panel.contains(event.target)) return;
			panel.open = false;
		}
		function handleEscape(event: KeyboardEvent) {
			if (event.key === "Escape") {
				tools.current
					?.querySelector<HTMLElement>("details[open] summary")
					?.focus();
				dismiss();
			}
		}
		function reset() {
			drawer.current?.close();
			dismiss();
		}
		const root = tools.current;
		root?.addEventListener("submit", reset);
		desktop.addEventListener("change", reset);
		document.addEventListener("pointerdown", dismiss);
		document.addEventListener("focusin", dismiss);
		document.addEventListener("keydown", handleEscape);
		return () => {
			root?.removeEventListener("submit", reset);
			desktop.removeEventListener("change", reset);
			document.removeEventListener("pointerdown", dismiss);
			document.removeEventListener("focusin", dismiss);
			document.removeEventListener("keydown", handleEscape);
		};
	}, []);
	const organization = data.session.orgs.find((o) => o.id === data.org)?.name;
	function link(key: string, icon: Mark) {
		return (
			<a
				key={key}
				href={`/${key}`}
				aria-current={path.split("/")[0] === key ? "page" : undefined}
			>
				<Icon name={icon} />
				{t(key)}
			</a>
		);
	}
	const links =
		data.org &&
		sections
			.filter(([key]) => key !== "team" || data.role === "owner")
			.map(([key, icon]) => link(key, icon));
	const profile = (
		<>
			{link("account", "account")}
			{link("onboarding", "building")}
			{logout}
		</>
	);
	const context = (
		<>
			{organization && (
				<strong>
					<bdi>{organization}</bdi>
				</strong>
			)}
			{switcher}
		</>
	);
	return (
		<header className="appHeader">
			<div className="appBar">
				<Brand />
				<nav className="primaryNav" aria-label={t("menu")}>
					{links}
				</nav>
				<div ref={tools} className="navTools">
					{language}
					<details name="workspace-tools">
						<summary
							className="orgTrigger"
							aria-label={`${switcher ? t("switchOrg") : t("onboarding")} ${organization ?? ""}`}
						>
							<Icon name="building" />
							<bdi>{organization || t("onboarding")}</bdi>
							<Icon name="down" size={14} />
						</summary>
						<div className="orgPanel">
							{context}
							{link("onboarding", "building")}
						</div>
					</details>
					<details name="workspace-tools">
						<summary className="avatar" aria-label={t("account")}>
							<Icon name="account" size={21} />
						</summary>
						<div className="profilePanel">{profile}</div>
					</details>
					<button
						className="mobileToggle"
						type="button"
						aria-haspopup="dialog"
						aria-controls="mobileNav"
						aria-label={t("menu")}
						onClick={() => drawer.current?.showModal()}
					>
						<Icon name="menu" />
					</button>
					<dialog id="mobileNav" ref={drawer} aria-label={t("menu")}>
						<button
							type="button"
							aria-label={t("close")}
							onClick={() => drawer.current?.close()}
						>
							<Icon name="close" />
						</button>
						{context}
						<nav aria-label={t("menu")}>{links}</nav>
						{profile}
					</dialog>
				</div>
			</div>
		</header>
	);
}
