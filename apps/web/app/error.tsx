"use client";
import { useEffect, useState } from "react";
import { translate } from "../lib/messages";
export default function Failure({ reset }: { reset: () => void }) {
	const [lang, setLang] = useState("en");
	useEffect(() => setLang(document.documentElement.lang), []);
	const t = translate(lang);
	return (
		<main>
			<h1>{t("error")}</h1>
			<button type="button" onClick={reset}>
				{t("retry")}
			</button>
		</main>
	);
}
