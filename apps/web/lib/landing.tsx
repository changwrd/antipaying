import { Brand, Icon, type Text } from "./marks";
import { useState, useEffect, useRef } from "react";
import { calculate, example, amount } from "./guest-engine";
import history from "./guest-history.json";
import "./home.css";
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
const { rows, totals } = calculate(example);
const pct =
	Number((BigInt(totals.credited) * 10000n) / BigInt(totals.approved)) / 100;
const money = (value: string) =>
	`${amount(value).replace(/\B(?=(\d{3})+$)/g, ",")} XLM`;
const base = "https://stellar.expert/explorer/testnet/";
const steps = [
	"s0",
	"hApprove",
	"hExternal",
	"scanPayments",
	"hReconcile",
	"reportCheck",
];
const explanations = {
	matched: "hMatch",
	partial: "hPartial",
	overpaid: "hExtra",
	pending: "hPending",
	missing: "missing",
};
const cases = rows.filter(
	(r, i) => rows.findIndex((x) => x.status === r.status) === i,
);
const roles = ["owner", "distributor", "reviewer"] as const;
function Choices({
	labels,
	index,
	onChange,
	t,
	label,
}: {
	labels: readonly string[];
	index: number;
	onChange: (i: number) => void;
	t: Text;
	label: string;
}) {
	return (
		<div className="hChoices" role="tablist" aria-label={t(label)}>
			{labels.map((key, i) => (
				<button
					type="button"
					key={key}
					id={`${label}-${i}`}
					role="tab"
					tabIndex={i === index ? 0 : -1}
					aria-controls={label}
					aria-selected={i === index}
					onClick={() => onChange(i)}
					onKeyDown={(e) => {
						const step = document.dir === "rtl" ? -1 : 1;
						const next =
							e.key === "Home"
								? 0
								: e.key === "End"
									? labels.length - 1
									: e.key === "ArrowRight"
										? i + step
										: e.key === "ArrowLeft"
											? i - step
											: null;
						if (next === null) return;
						e.preventDefault();
						const n = (next + labels.length) % labels.length;
						onChange(n);
						document.getElementById(`${label}-${n}`)?.focus();
					}}
				>
					{t(key)}
				</button>
			))}
		</div>
	);
}
function Workflow({ t }: { t: Text }) {
	return (
		<section className="hBand tint" id="how">
			<h2>{t("how")}</h2>
			<ol className="hFlow">
				{steps.map((key, i) => (
					<li key={key}>
						<svg
							viewBox="0 0 128 56"
							aria-hidden="true"
							fill="none"
							stroke="currentColor"
							strokeWidth="1.8"
							strokeLinecap="round"
							strokeLinejoin="round"
						>
							<title>{t(key)}</title>
							{i < 5 && (
								<path d="M53 28H127m-6-5 6 5-6 5" strokeDasharray="4 3" />
							)}
							<circle cx="26" cy="28" r="24" fill="white" />
							<path
								d={
									[
										"M17 16h18v24H17zM21 22h10m-10 6h10m-10 6h6",
										"M15 28l8 8 15-17",
										"M14 22h21v16H14zM23 30l15-15m-9 0h9v9",
										"M33 25a9 9 0 1 1-18 0 9 9 0 1 1 18 0m-3 7 8 8",
										"M14 21h24M14 34h24M20 17v8m12 5v8",
										"M26 15l11 5v7q0 9-11 14-11-5-11-14v-7zM20 27l5 5 8-9",
									][i]
								}
							/>
						</svg>
						<small>0{i + 1}</small>
						{t(key)}
					</li>
				))}
			</ol>
		</section>
	);
}
function Metrics({
	t,
	keys,
}: {
	t: Text;
	keys: readonly (keyof typeof totals)[];
}) {
	return (
		<dl className="hNumbers">
			{keys.map((key) => (
				<div key={key}>
					<dt>
						{t(key === "approved" ? "budget" : key === "sent" ? "sentX" : key)}
					</dt>
					<dd>
						<bdi dir="ltr">{money(totals[key])}</bdi>
					</dd>
				</div>
			))}
		</dl>
	);
}
function Preview({ t }: { t: Text }) {
	const [open, select] = useState("");
	return (
		<section className="preview hPreview">
			<div className="between">
				<h2>Antipaying Innovation Grants</h2>
				<a href="#case">
					{t("hPast")} · {history.cutoff.closedAt.slice(0, 10)}{" "}
					<Icon name="down" />
				</a>
			</div>
			<Metrics t={t} keys={["approved", "sent", "credited", "outstanding"]} />
			<label className="coverage">
				{t("coverage")} · {pct}%<progress max={100} value={pct} />
			</label>
			<table>
				<thead>
					<tr>
						{["recipient", "budget", "received", "status"].map((k) => (
							<th key={k}>{t(k)}</th>
						))}
					</tr>
				</thead>
				<tbody>
					{cases.slice(0, 3).map((r) => (
						<tr key={r.id}>
							<th scope="row">{r.id}</th>
							<td>{money(r.amountStroops)}</td>
							<td>{money(r.received)}</td>
							<td>
								<button
									type="button"
									aria-expanded={open === r.id}
									onClick={() => select(open === r.id ? "" : r.id)}
								>
									<span className={`badge ${r.status}`}>{t(r.status)}</span>
									<Icon name={open === r.id ? "close" : "plus"} />
								</button>
								{open === r.id && (
									<p>
										{t(explanations[r.status])} <bdi>{money(r.credited)}</bdi> ·{" "}
										{t("credited")}
									</p>
								)}
							</td>
						</tr>
					))}
				</tbody>
			</table>
			<div className="between">
				<span>
					{t("scanProvisional")} · {t("scheduled")} {rows.length}
				</span>
				<a href="/demo/workspace">
					{t("viewAll")} <Icon name="arrow" />
				</a>
			</div>
		</section>
	);
}
function Compare({ t }: { t: Text }) {
	const [index, set] = useState(1);
	const r = cases[index];
	if (!r) return null;
	const width = (n: string) =>
		Number(
			(BigInt(n) * 360n) /
				BigInt(
					BigInt(r.received) > BigInt(r.amountStroops)
						? r.received
						: r.amountStroops,
				),
		);
	return (
		<section className="hBand tint hPair">
			<div>
				<small className="cap">{t("hPast")}</small>
				<h2>{t("hShort")}</h2>
				<Choices
					t={t}
					labels={cases.map((x) => x.status)}
					index={index}
					onChange={set}
					label="details"
				/>
			</div>
			<div
				className="hChart"
				role="tabpanel"
				id="details"
				aria-labelledby={`details-${index}`}
			>
				<strong>
					{r.id} · {t(r.status)}
				</strong>
				{(
					[
						["budget", r.amountStroops],
						["received", r.received],
					] as const
				).map(([k, n]) => (
					<div key={k}>
						{t(k)} <bdi>{money(n)}</bdi>
						<svg viewBox="0 0 360 12" aria-hidden="true">
							<title>{t(k)}</title>
							<rect width="360" height="12" fill="var(--line)" />
							<rect
								width={width(n)}
								height="12"
								fill={k === "budget" ? "var(--ink)" : "var(--action)"}
							/>
						</svg>
					</div>
				))}
				<p>{t(explanations[r.status])}</p>
			</div>
		</section>
	);
}
function Roles({ t }: { t: Text }) {
	const [i, set] = useState(0);
	return (
		<section className="hBand hPair">
			<div>
				<h2>{t("hRoles")}</h2>
				<Choices
					t={t}
					label="memberRole"
					labels={roles}
					index={i}
					onChange={set}
				/>
				<p>{t(["hOwner", "p0", "hReviewText"][i] ?? "")}</p>
			</div>
			<div
				role="tabpanel"
				id="memberRole"
				aria-labelledby={`memberRole-${i}`}
				className="hSlip"
			>
				<small className="cap">
					{t("hPast")} · {t(roles[i] ?? "")}
				</small>
				<h3>{t(["approval", "s0", "previewTitle"][i] ?? "")}</h3>
				{i === 0 ? (
					<>
						<Metrics t={t} keys={["approved"]} />
						<p>
							{t("planHash")} · <code>{history.digest.slice(0, 16)}…</code>
						</p>
					</>
				) : i === 1 ? (
					rows.map((r) => (
						<div className="between" key={r.id}>
							{r.id}
							<bdi>{money(r.amountStroops)}</bdi>
						</div>
					))
				) : (
					<Metrics
						t={t}
						keys={["credited", "outstanding", "excess", "unlisted"]}
					/>
				)}
			</div>
		</section>
	);
}
function Archive({ t }: { t: Text }) {
	return (
		<section className="hBand tint" id="case">
			<div className="hPair">
				<div>
					<small className="cap">
						{t("hCase")} · {t("hPast")}
					</small>
					<h2>Antipaying Innovation Grants</h2>
					<p>{t("guestArchive")}</p>
					<p>
						{t("coverageLabel")}
						<br />
						<bdi>
							{history.approval.sequence} – {history.cutoff.sequence}
						</bdi>
						<br />
						<bdi>{history.cutoff.closedAt}</bdi>
					</p>
				</div>
				<div>
					<div className="hRing">
						<svg viewBox="0 0 100 100" aria-hidden="true">
							<title>{t("coverage")}</title>
							<circle
								cx="50"
								cy="50"
								r="42"
								fill="white"
								stroke="var(--line)"
								strokeWidth="9"
							/>
							<circle
								cx="50"
								cy="50"
								r="42"
								fill="none"
								stroke="var(--action)"
								strokeWidth="9"
								pathLength="100"
								strokeDasharray={`${pct} 100`}
								transform="rotate(-90 50 50)"
							/>
						</svg>
						<strong>{pct}%</strong>
					</div>
					<div className="hCenter">
						{t("coverage")} · {t("scanProvisional")}
					</div>
				</div>
			</div>
			<Metrics
				t={t}
				keys={[
					"approved",
					"sent",
					"credited",
					"outstanding",
					"excess",
					"unlisted",
				]}
			/>
		</section>
	);
}
export function Landing({ t }: { t: Text }) {
	const root = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (
			!root.current ||
			!window.IntersectionObserver ||
			matchMedia("(prefers-reduced-motion: reduce)").matches
		)
			return;
		const observer = new IntersectionObserver((entries) => {
			for (const e of entries)
				if (e.isIntersecting) {
					e.target.classList.add("hReveal");
					observer.unobserve(e.target);
				}
		});
		for (const el of root.current.querySelectorAll(".hBand h2"))
			observer.observe(el);
		return () => observer.disconnect();
	}, []);
	const actions = (
		<div className="buttons">
			<a className="btn" href="/demo/workspace">
				<Icon name="play" />
				{t("guestExplore")}
			</a>
			<a className="btn plain" href="/verify">
				{t("hVerify")}
				<Icon name="arrow" />
			</a>
		</div>
	);
	return (
		<div ref={root} className="homeStory">
			<section className="intro">
				<Rails />
				<h1>
					{t("subject")} <em>{t("promise")}</em>
				</h1>
				<p>{t("hLead")}</p>
				{actions}
				<small>{t("hFree")}</small>
			</section>
			<Preview t={t} />
			<section className="hBand hPair">
				<h2>{t("hProblem")}</h2>
				<p>{t("hProblemText")}</p>
			</section>
			<Workflow t={t} />
			<section className="hBand" id="features">
				<h2>{t("hFeatures")}</h2>
				<div className="hIndex">
					{(
						[
							["shield", "hLock", "hImmutable"],
							["network", "paymentHistory", "hDiscover"],
							["ledger", "previewTitle", "hAdd"],
							["partial", "hShort", "creditRule"],
							["file", "reports", "hPublicText"],
							["building", "hRoles", "partnersBody"],
						] as const
					).map(([icon, title, body]) => (
						<article key={title}>
							<Icon name={icon} size={26} />
							<h3>{t(title)}</h3>
							<p>{t(body)}</p>
						</article>
					))}
				</div>
			</section>
			<Compare t={t} />
			<section className="hBand hPair deep" id="stellar">
				<div>
					<small className="cap">Soroban · Testnet</small>
					<h2>{t("hBuilt")}</h2>
					<p>{t("hSign")}</p>
					<p>{t("hFind")}</p>
				</div>
				<div>
					{[
						["contractLabel", "contract", history.contract],
						["check_chain", "tx", history.transaction],
						...Array.from(
							new Set(history.operations.map((x) => x.tx)),
							(hash) => ["paymentHistory", "tx", hash],
						),
					].map(([label = "", kind, id]) => (
						<a
							className="hRef"
							key={id}
							href={`${base}${kind}/${id}`}
							target="_blank"
							rel="noreferrer"
						>
							{t(label)} <Icon name="arrow" />
							<code dir="ltr">{id}</code>
						</a>
					))}
				</div>
			</section>
			<Roles t={t} />
			<Archive t={t} />
			<section className="section split" id="uses">
				<h2>{t("uses")}</h2>
				<div>
					{[
						["prizes", "prizesBody"],
						["grant", "grantBody"],
						["hNgo", "hNgoText"],
						["hDao", "hDaoText"],
						["hReviewers", "hReviewText"],
					].map(([k = "", v = ""]) => (
						<article key={k}>
							<h3>{t(k)}</h3>
							<p>{t(v)}</p>
						</article>
					))}
				</div>
			</section>
			<section className="hBand deep hPair">
				<div>
					<Icon name="shield" size={42} />
					<h2>{t("hPrivacy")}</h2>
				</div>
				<div>
					<p>{t("hCustody")}</p>
					<p>{t("partnersBody")}</p>
					<p>{t("hPrivate")}</p>
				</div>
			</section>
			<section className="hBand hPair" id="verification">
				<div>
					<h2>{t("hVerify")}</h2>
					<p>{t("hVerifyText")}</p>
					<div className="buttons">
						<a className="btn" href="/verify">
							{t("reportCheck")}
						</a>
						<a href="/demo/workspace">{t("guestExplore")}</a>
					</div>
				</div>
				<ol className="hChecks">
					{["integrity", "chain", "complete", "calculated"].map((k, i) => (
						<li key={k}>
							<bdi>0{i + 1}</bdi>
							{t(`check_${k}`)}
						</li>
					))}
				</ol>
			</section>
			<section className="section split tint" id="faq">
				<h2>{t("faq")}</h2>
				<div>
					{[
						["hStellarQ", "hSign"],
						["q0", "a0"],
						["q1", "hFree"],
						["q2", "a2"],
						["hOwed", "reportLimit"],
						["hFees", "hFeeText"],
						["hPrivateQ", "hPrivate"],
						["hPublic", "hPublicText"],
						["hLimits", "hLimitText"],
					].map(([q = "", a = ""]) => (
						<details key={q}>
							<summary>
								{t(q)}
								<Icon name="plus" />
							</summary>
							<p>{t(a)}</p>
						</details>
					))}
				</div>
			</section>
			<section className="closing">
				<h2>{t("cta")}</h2>
				{actions}
			</section>
			<footer>
				<Brand />
				{[
					["#how", "how"],
					["#features", "hFeatures"],
					["#case", "hCase"],
					["#faq", "faq"],
					["/demo", "demo"],
					["/verify", "reportCheck"],
					["/sign-in", "login"],
				].map(([url = "", k = ""]) => (
					<a key={k} href={url}>
						{t(k)}
					</a>
				))}
				<small dir="ltr">© 2026 Antipaying</small>
			</footer>
		</div>
	);
}
