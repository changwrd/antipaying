import { reportOrigin } from "../lib/report-origin";
import "./styles.css";
import "./public.css";
import "./reports.css";
import "./workspace.css";
import "./theme.css";
import { cookies } from "next/headers";
import {
	direction,
	locales,
	type Locale,
} from "../../../packages/i18n/src/locales";
import { translate } from "../lib/messages";

export async function generateMetadata() {
	const t = translate((await cookies()).get("language")?.value ?? "en");
	return {
		title: `Antipaying · ${t("subject")} ${t("promise")}`,
		description: t("hLead"),
	};
}
export default async function Layout({
	children,
}: {
	children: React.ReactNode;
}) {
	const origin = reportOrigin(
		process.env.REPORT_ORIGIN ?? process.env.APP_ORIGIN,
		process.env.NODE_ENV === "production",
	);
	if (
		process.env.VERCEL === "1" &&
		(!origin || !reportOrigin(process.env.APP_ORIGIN, true))
	)
		throw Error("Canonical HTTPS origins required");
	const value = (await cookies()).get("language")?.value as Locale;
	const lang = locales.includes(value) ? value : "en";
	return (
		<html lang={lang} dir={direction(lang)}>
			<body data-report-origin={origin}>{children}</body>
		</html>
	);
}
