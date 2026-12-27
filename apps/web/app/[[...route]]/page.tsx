import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { cookieName, load, type Data } from "../../lib/server";
import { Denied } from "../../../../packages/db/src/service";
import { Screen } from "../../lib/screen";
export default async function Page({
	params,
	searchParams,
}: {
	params: Promise<{ route?: string[] }>;
	searchParams: Promise<Record<string, string>>;
}) {
	const path = (await params).route?.join("/") || "";
	const query = await searchParams;
	let data: Data | undefined;
	let status = 0;
	if (
		![
			"",
			"demo",
			"sign-in",
			"register",
			"auth/verify",
			"verify",
			"recover",
			"reset",
			"enroll",
		].includes(path)
	) {
		if (
			!/^(workspace|exceptions|reports|campaigns|campaigns\/(new|[a-f0-9-]{36}(\/approval)?)|team|activity|account|onboarding)$/.test(
				path,
			)
		)
			notFound();
		try {
			data = await load(path, query);
		} catch (e) {
			status = e instanceof Denied ? e.status : 503;
			if (status === 401 && !(await cookies()).has(cookieName)) status = 403;
		}
	}
	return (
		<Screen
			path={path}
			initial={(await cookies()).get("language")?.value || "en"}
			status={status}
			data={data}
			query={query}
		/>
	);
}
