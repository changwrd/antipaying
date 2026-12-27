import { cookies } from "next/headers";
import Guest from "../../../lib/guest";
import { locales, type Locale } from "../../../../../packages/i18n/src/locales";
export default async function Workspace() {
	const lang = (await cookies()).get("language")?.value as Locale;
	return <Guest initial={locales.includes(lang) ? lang : "en"} />;
}
