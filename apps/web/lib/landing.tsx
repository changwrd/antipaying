import { Brand, Icon, type Text } from "./marks";
import type { ReactNode } from "react";
function Rails() {
	return (
		<svg
			className="rails"
			viewBox="0 0 1440 400"
			preserveAspectRatio="none"
			aria-hidden="true"
			fill="none"
		>
			<title>Antipaying</title>
			{[0, 1].map((i) => (
				<g
					key={i}
					transform={i ? "translate(1440 0) scale(-1 1)" : ""}
					stroke="var(--line)"
					strokeWidth="1.4"
				>
					<path d="M0 60h92q20 0 20 20v28q0 16 16 16h36m-164 68h74q20 0 20 20v58q0 20 20 20h104q20 0 20 20v90M0 335h134q20 0 20 20v45" />
					<path
						d="M0 248h43q18 0 18 18v4q0 20 20 20h74"
						stroke="var(--action)"
						strokeDasharray="3 5"
					/>
					<circle cx="164" cy="124" r="5" fill="white" />
					<circle cx="94" cy="229" r="5" fill="white" />
					<circle cx="155" cy="290" r="13" fill="var(--accent)" stroke="none" />
					<path
						transform={i ? "translate(310 0) scale(-1 1)" : undefined}
						d="m149 290 4 4 8-9"
						stroke="var(--ink)"
						strokeWidth="2"
					/>
				</g>
			))}
		</svg>
	);
}
export function Landing({ t, children }: { t: Text; children: ReactNode }) {
	return (
		<>
			<section className="intro">
				<Rails />
				<h1>
					{t("subject")} <em>{t("promise")}</em>
				</h1>
				<p>{t("lead")}</p>
				<div className="buttons">
					<a className="btn" href="/register">
						{t("start")} <Icon name="arrow" />
					</a>
					<a className="btn plain" href="/demo/workspace">
						<Icon name="play" />
						{t("guestExplore")}
					</a>
				</div>
				<small>{t("scope")}</small>
			</section>
			{children}
			<section className="section" id="how">
				<h2>{t("how")}</h2>
				<div className="stages">
					{(["file", "ledger", "shield"] as const).map((icon, i) => (
						<article key={icon}>
							<div className="step">
								<Icon name={icon} size={24} />
								<span>0{i + 1}</span>
							</div>
							<h3>{t(`s${i}`)}</h3>
							<p>{t(`p${i}`)}</p>
						</article>
					))}
				</div>
			</section>
			<section className="feature">
				<div>
					<small className="cap">{t("tools")}</small>
					<h2>{t("gap")}</h2>
					<p>{t("why")}</p>
					<a href="/demo">
						{t("explore")} <Icon name="arrow" />
					</a>
				</div>
				<div className="math">
					{[
						["sentX", "885"],
						["excess", "−100"],
						["unlisted", "−25"],
						["credited", "760"],
					].map(([key = "", n]) => (
						<div key={key}>
							{t(key)}
							<bdi dir="ltr">{n} XLM</bdi>
						</div>
					))}
				</div>
			</section>
			<section className="section split" id="uses">
				<h2>{t("uses")}</h2>
				<div>
					{["grant", "prizes", "partners"].map((key) => (
						<article key={key}>
							<h3>{t(key)}</h3>
							<p>{t(`${key}Body`)}</p>
						</article>
					))}
				</div>
			</section>
			<section className="stellar">
				<div className="orbit" aria-hidden="true">
					<Icon name="network" size={44} />
				</div>
				<div>
					<small className="cap">{t("planned")}</small>
					<h2>{t("stellar")}</h2>
					<p>{t("chain")}</p>
				</div>
			</section>
			<section className="section split" id="faq">
				<h2>{t("faq")}</h2>
				<div>
					{[0, 1, 2, 3].map((i) => (
						<details key={i}>
							<summary>
								{t(`q${i}`)}
								<Icon name="plus" size={21} />
							</summary>
							<p>{t(`a${i}`)}</p>
						</details>
					))}
				</div>
			</section>
			<section className="closing">
				<h2>{t("cta")}</h2>
				<div className="buttons">
					<a className="btn" href="/register">
						{t("start")}
						<Icon name="arrow" />
					</a>
					<a href="/demo">{t("explore")}</a>
				</div>
			</section>
			<footer>
				<Brand />
				<a href="#how">{t("how")}</a>
				<a href="#uses">{t("uses")}</a>
				<a href="#faq">{t("faq")}</a>
				<a href="/demo">{t("navDemo")}</a>
				<a href="/sign-in">{t("login")}</a>
				<small dir="ltr">© 2026 Antipaying</small>
			</footer>
		</>
	);
}
