"use client";
import { useRef, useState } from "react";
import {
	direction,
	locales,
	type Locale,
} from "../../../packages/i18n/src/locales";
import type { Plan } from "../../../packages/domain/src/plan";
import type { Row } from "../../../packages/domain/src/validation";
import { Brand, type Text } from "./marks";
import { languages, translate } from "./messages";
import archive from "./guest-history.json";
import {
	addRows,
	amount,
	calculate,
	draftReport,
	example,
	header,
	readSample,
	sampleCsv,
	samples,
	schedule,
	sum,
} from "./guest-engine";
import "./guest.css";
const sections = [
	"workspace",
	"new",
	"approval",
	"previewTitle",
	"reports",
	"team",
] as const;
type Section = (typeof sections)[number];
const roles = ["owner", "distributor", "reviewer"] as const;
const perspective = {
	workspace: "reviewer",
	new: "distributor",
	approval: "owner",
	previewTitle: "reviewer",
	reports: "reviewer",
	team: "owner",
} as const;
const explorer = "https://stellar.expert/explorer/testnet/";
function Findings({
	plan,
	historical,
	t,
}: {
	plan: Plan;
	historical: boolean;
	t: Text;
}) {
	const [exceptions, filter] = useState(false);
	const { rows, totals, unlistedPayments } = calculate(plan);
	const percent =
		Number((BigInt(totals.credited) * 10000n) / BigInt(totals.approved)) / 100;
	return (
		<>
			<div className="liveTotals">
				{Object.entries(totals).map(([key, value]) => (
					<div key={key}>
						<small>
							{t(
								key === "approved" ? "budget" : key === "sent" ? "sentX" : key,
							)}
						</small>
						<bdi dir="ltr">{amount(value)} XLM</bdi>
					</div>
				))}
			</div>
			<label>
				{t("credited")} · {percent}%<progress max="100" value={percent} />
			</label>
			<p>{t("creditRule")}</p>
			<div className="gLine">
				<h2>{t("paymentHistory")}</h2>
				<label>
					<input
						type="checkbox"
						checked={exceptions}
						onChange={(e) => filter(e.target.checked)}
					/>{" "}
					{t("exceptions")}
				</label>
			</div>
			<section
				className="gScroll"
				// biome-ignore lint/a11y/noNoninteractiveTabindex: allow keyboard scrolling of wide financial tables
				tabIndex={0}
				aria-label={t("previewTitle")}
			>
				<table>
					<thead>
						<tr>
							{[
								"recipient",
								"budget",
								"received",
								"credited",
								"outstanding",
								"excess",
								"status",
							].map((key) => (
								<th key={key}>{t(key)}</th>
							))}
						</tr>
					</thead>
					<tbody>
						{rows
							.filter((r) => !exceptions || r.status !== "matched")
							.map((r) => (
								<tr key={r.id}>
									<th scope="row">
										<details>
											<summary>{r.id}</summary>
											{historical ? (
												archive.operations
													.filter((o) => samples[o.index]?.id === r.id)
													.map((o) => (
														<a
															key={o.id}
															target="_blank"
															rel="noreferrer"
															href={`${explorer}tx/${o.tx}`}
															title={o.tx}
														>
															<bdi>
																#{o.id} · L{o.ledger} · {o.closedAt} ·{" "}
																{amount(o.amountStroops)} XLM
															</bdi>
														</a>
													))
											) : (
												<bdi>{r.destination}</bdi>
											)}
											{r.received === "0" && t("noOps")}
										</details>
									</th>
									{[
										r.amountStroops,
										r.received,
										r.credited,
										r.outstanding,
										r.excess,
									].map((n, i) => (
										<td key={["due", "in", "credit", "gap", "extra"][i]}>
											{amount(n)}
										</td>
									))}
									<td>
										<strong data-status={r.status}>{t(r.status)}</strong>
									</td>
								</tr>
							))}
					</tbody>
				</table>
			</section>
			{unlistedPayments.map((o) => (
				<p key={o.destination}>
					{t("unlisted")} ·{" "}
					<bdi>
						{o.destination} · {amount(o.amountStroops)} XLM
					</bdi>
				</p>
			))}
			{historical && (
				<details>
					<summary>
						{t("coverageLabel")} · {archive.approval.sequence} –{" "}
						{archive.cutoff.sequence}
					</summary>
					<p>
						{t("contractLabel")} ·{" "}
						<a
							rel="noreferrer"
							target="_blank"
							href={`${explorer}contract/${archive.contract}`}
						>
							{archive.contract}
						</a>
					</p>
					<p>
						{t("approval")} ·{" "}
						<a
							rel="noreferrer"
							target="_blank"
							href={`${explorer}tx/${archive.transaction}`}
						>
							{archive.transaction}
						</a>
					</p>
					<p>
						{t("planHash")} · {archive.digest}
					</p>
				</details>
			)}
		</>
	);
}
function Team({ t }: { t: Text }) {
	const [members, set] = useState([
		{ id: 1, role: "distributor" },
		{ id: 2, role: "reviewer" },
	]);
	const next = useRef(3);
	return (
		<>
			<h2>{t("members")}</h2>
			{members.map((m) => (
				<div className="gLine" key={m.id}>
					#{m.id}
					<select
						aria-label={`${t("memberRole")} ${m.id}`}
						value={m.role}
						onChange={(e) =>
							set(
								members.map((x) =>
									x === m ? { ...m, role: e.target.value } : x,
								),
							)
						}
					>
						{roles.map((r) => (
							<option value={r} key={r}>
								{t(r)}
							</option>
						))}
					</select>
					<button
						type="button"
						onClick={() => set(members.filter((x) => x !== m))}
					>
						{t("guestRemove")} #{m.id}
					</button>
				</div>
			))}
			<button
				type="button"
				className="btn"
				disabled={members.length >= 10}
				onClick={() =>
					set([...members, { id: next.current++, role: "reviewer" }])
				}
			>
				{t("guestAdd")}
			</button>
		</>
	);
}
function Session({ t, reset }: { t: Text; reset: () => void }) {
	const [section, set] = useState<Section>("workspace"),
		[guided, guide] = useState(true),
		[rows, update] = useState<readonly Row[]>(samples),
		[budget, allocate] = useState(amount(example.totalStroops)),
		[name, rename] = useState("AP–01"),
		[plan, prepare] = useState<Plan>(),
		[locked, lock] = useState(false),
		[error, fail] = useState(""),
		[busy, load] = useState(false),
		[report, write] = useState<string>(),
		[result, check] = useState("");
	const title = useRef<HTMLHeadingElement>(null);
	const role = perspective[section];
	const history = section === "workspace";
	function go(s: Section) {
		set(s);
		fail("");
		requestAnimationFrame(() => title.current?.focus());
	}
	function action(label: string, run: () => void) {
		return (
			<button className="btn" disabled={busy} type="button" onClick={run}>
				{t(label)}
			</button>
		);
	}
	function change(list: readonly Row[]) {
		update(list);
		prepare(undefined);
		fail("");
	}
	const editing = section === "new" && !locked;
	return (
		<main className="guest">
			<div className="gLine">
				<label>
					{t("memberRole")}{" "}
					<select
						value={role}
						onChange={(e) =>
							go(
								e.target.value === "owner"
									? "approval"
									: e.target.value === "distributor"
										? "new"
										: locked
											? "previewTitle"
											: "workspace",
							)
						}
					>
						{roles.map((r) => (
							<option key={r} value={r}>
								{t(r)}
							</option>
						))}
					</select>
				</label>
				<button
					type="button"
					title={t("guestTour")}
					onClick={() => guide(!guided)}
				>
					{t(guided ? "guestFree" : "guestTour")}
				</button>
				<button type="button" onClick={reset}>
					{t("clear")}
				</button>
			</div>
			<nav>
				{sections.map((s) => (
					<button
						key={s}
						type="button"
						aria-current={section === s ? "page" : undefined}
						onClick={() => go(s)}
					>
						{t(s)}
					</button>
				))}
			</nav>
			<h1 tabIndex={-1} ref={title}>
				{history
					? "Antipaying Innovation Grants"
					: `${t("simulation")} · ${t(section)}`}
			</h1>
			{guided && (
				<aside>
					<strong>
						{t("guestTour")} · {sections.indexOf(section) + 1}/6 · {t(role)}
					</strong>
					<p>
						{t(
							role === "owner"
								? "guestOwner"
								: role === "distributor"
									? "guestDistributor"
									: history
										? "guestArchive"
										: "guestReviewer",
						)}
					</p>
					{history && action("new", () => go("new"))}
				</aside>
			)}
			{history ? (
				<>
					{!guided && <p>{t("guestArchive")}</p>}
					<strong>
						{t("scanProvisional")} · {archive.cutoff.closedAt}
					</strong>
					<Findings historical plan={example} t={t} />
					<a href="/demo">{t("demo")}</a>
				</>
			) : (
				<>
					{section !== "team" && (
						<p>
							{t("sampleWarning")} · {t("planName")} <bdi>{name}</bdi>
						</p>
					)}
					{editing && (
						<fieldset disabled={busy}>
							<div className="gLine">
								<label>
									{t("planName")}
									<input
										maxLength={70}
										value={name}
										onChange={(e) => {
											rename(e.target.value);
											change(rows);
										}}
									/>
								</label>
								<label>
									{t("budget")} · XLM
									<input
										maxLength={20}
										inputMode="decimal"
										value={budget}
										onChange={(e) => {
											allocate(e.target.value);
											change(rows);
										}}
									/>
								</label>
								<button
									type="button"
									onClick={() => {
										change([]);
										rename("");
										allocate("");
									}}
								>
									{t("guestBlank")}
								</button>
							</div>
							<p>
								{t("guestLimit")} · <bdi>{header}</bdi>
							</p>
							<div className="gLine">
								<a
									download="sample.csv"
									href={`data:text/csv;charset=utf-8,${encodeURIComponent(sampleCsv)}`}
								>
									{t("sampleDownload")}
								</a>
								<label>
									{t("chooseCsv")}
									<input
										type="file"
										accept=".csv"
										onChange={async (e) => {
											const file = e.target.files?.[0];
											if (!file) return;
											e.target.value = "";
											load(true);
											prepare(undefined);
											try {
												change(await readSample(file));
											} catch {
												fail("invalid");
											} finally {
												load(false);
											}
										}}
									/>
								</label>
							</div>
							<form
								method="dialog"
								onSubmit={(e) => {
									e.preventDefault();
									const form = e.currentTarget;
									const data = new FormData(form);
									try {
										change(
											addRows(rows, [
												[
													data.get("id"),
													data.get("wallet"),
													data.get("value"),
												].join(","),
											]),
										);
										form.reset();
									} catch {
										fail("invalid");
									}
								}}
							>
								<div className="gLine">
									{["recipient", "wallet", "paymentAmount"].map((k, i) => (
										<label key={k}>
											{t(k)}
											<input
												name={["id", "wallet", "value"][i]}
												maxLength={64}
												autoComplete="off"
												dir="ltr"
												required
											/>
										</label>
									))}
									<button type="submit">{t("addRecipient")}</button>
								</div>
							</form>
						</fieldset>
					)}
					{(section === "new" || (section === "approval" && plan)) && (
						<>
							<h2>
								{t("scheduled")} · {rows.length} · {t("allocatedXlm")}{" "}
								<bdi>
									{amount(String(sum(rows)))} / {budget} XLM
								</bdi>
							</h2>
							{rows.map((r) => (
								<div className="gLine" key={r.id}>
									<strong>{r.id}</strong>
									<bdi>{r.destination}</bdi>
									<bdi>{amount(r.amountStroops)} XLM</bdi>
									{editing && (
										<button
											type="button"
											disabled={busy}
											onClick={() => change(rows.filter((x) => x !== r))}
										>
											{t("removeRecipient")} {r.id}
										</button>
									)}
								</div>
							))}
						</>
					)}
					{error && (
						<p role="alert">
							{t(error)} {t("reviewRows")}
						</p>
					)}
					{editing &&
						action("preview", () => {
							try {
								if (!name.trim()) throw Error();
								prepare(schedule(rows, budget));
								go("approval");
							} catch {
								fail("invalid");
							}
						})}
					{section === "approval" && !plan && action("new", () => go("new"))}
					{section === "approval" &&
						plan &&
						!locked &&
						action("guestApprove", () => {
							lock(true);
							go("previewTitle");
						})}
					{locked &&
						(section === "approval" || section === "new") &&
						action("previewTitle", () => go("previewTitle"))}
					{(section === "previewTitle" || section === "reports") &&
						(!locked || !plan ? (
							action(plan ? "approval" : "new", () =>
								go(plan ? "approval" : "new"),
							)
						) : (
							<>
								{section === "previewTitle" && (
									<>
										{!guided && <p>{t("guestReviewer")}</p>}
										<Findings historical={false} plan={plan} t={t} />
									</>
								)}
								{action("issueReport", () => {
									write(draftReport(plan, name));
									check("");
									go("reports");
								})}
								{section === "reports" && report !== undefined && (
									<>
										<p>{t("guestCheck")}</p>
										<label>
											{t("simulation")} · JSON
											<textarea
												dir="ltr"
												rows={12}
												maxLength={32000}
												value={report}
												onChange={(e) => {
													write(e.target.value);
													check("");
												}}
											/>
										</label>
										{action("reportCheck", () =>
											check(
												report === draftReport(plan, name)
													? "guestMatch"
													: "guestChanged",
											),
										)}
										<output>{t(result)}</output>
										<a href="/verify">{t("reportCheck")} · Stellar</a>
										{guided && action("manageTeam", () => go("team"))}
									</>
								)}
							</>
						))}
				</>
			)}
			<div hidden={section !== "team"}>
				<Team t={t} />
			</div>
		</main>
	);
}
export default function Guest({ initial }: { initial: Locale }) {
	const [lang, select] = useState(initial),
		[session, restart] = useState(0);
	const t = translate(lang);
	return (
		<>
			<header className="guest">
				<div className="bar">
					<Brand />
					<strong>{t("guestMode")}</strong>
					<select
						aria-label={t("language")}
						value={lang}
						onChange={(e) => {
							const l = e.target.value as Locale;
							select(l);
							document.documentElement.lang = l;
							document.documentElement.dir = direction(l);
						}}
					>
						{locales.map((l, i) => (
							<option key={l} value={l}>
								{languages[i]}
							</option>
						))}
					</select>
					<a href="/" className="btn">
						{t("guestExit")}
					</a>
				</div>
			</header>
			<Session key={session} t={t} reset={() => restart(session + 1)} />
		</>
	);
}
