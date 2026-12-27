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
export const metadata = { title: "Antipaying · Every payout accounted for." };
export default async function Layout({
	children,
}: {
	children: React.ReactNode;
}) {
	const value = (await cookies()).get("language")?.value as Locale;
	const lang = locales.includes(value) ? value : "en";
	return (
		<html lang={lang} dir={direction(lang)}>
			<body
				data-report-origin={reportOrigin(
					process.env.REPORT_ORIGIN ?? process.env.APP_ORIGIN,
					process.env.NODE_ENV === "production",
				)}
			>
				{children}
			</body>
		</html>
	);
}
