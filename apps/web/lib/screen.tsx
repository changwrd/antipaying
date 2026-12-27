"use client";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
	locales,
	direction,
	type Locale,
} from "../../../packages/i18n/src/locales";
import { Dashboard, Timeline, money, eventLabels } from "./dashboard";
import type { Data } from "./server";
import { languages, translate } from "./messages";
import { Recipients, CopyAddress, share } from "./recipients";
import { Reports, Verify } from "./reports";
import { WalletPanel } from "./wallet-panel";
import { Evidence } from "./evidence";
import { Approval } from "./approval";
import { Access } from "./access";
import { Navigation } from "./navigation";
import { Brand, Icon } from "./marks";
import { Sample } from "./sample";
const authPaths: Record<string, string> = {
	"sign-in": "login",
	register: "register",
	"auth/verify": "verify",
	recover: "recover",
	reset: "reset",
	enroll: "enroll",
};
export function Screen({
	path,
	initial,
	data,
	status,
	query,
}: {
	path: string;
	initial: string;
	data: Data | undefined;
	status: number;
	query: Record<string, string>;
}) {
	useEffect(() => {
		const restore = (event: PageTransitionEvent) => {
			if (event.persisted && data) window.location.reload();
		};
		window.addEventListener("pageshow", restore);
		return () => window.removeEventListener("pageshow", restore);
	}, [data]);
	useEffect(() => {
		const close = () => setMenu(false);
		const closeOnEscape = (event: KeyboardEvent) => {
			if (event.key === "Escape") close();
		};
		window.addEventListener("hashchange", close);
		window.addEventListener("keydown", closeOnEscape);
		return () => {
			window.removeEventListener("hashchange", close);
			window.removeEventListener("keydown", closeOnEscape);
		};
	}, []);
	const [lang, changeLang] = useState(initial);
	const [notice, setNotice] = useState("");
	const [saved, showSaved] = useState(false);
	useEffect(() => {
		try {
			const destination = sessionStorage.getItem("ap-saved");
			sessionStorage.removeItem("ap-saved");
			showSaved(destination === location.pathname + location.hash);
		} catch {
			/* Storage may be disabled. */
		}
	}, []);
	const [busy, setBusy] = useState(false);
	const [menu, setMenu] = useState(false);

	const [budget, setBudget] = useState<string>();
	const [sender, setSender] = useState<string>();
	const [invite, setInvite] = useState("");
	const [editing, setEditing] = useState(false);
	const [preview, setPreview] = useState(false);
	const t = translate(lang);
	const role = data?.role;
	const detail = data && "detail" in data ? data.detail : undefined;
	const org = data?.session.orgs.find((o) => o.id === data.org);
	const v = detail?.version;
	const current = v && detail?.history[0]?.revision === v.revision;
	const canEdit =
		role === "distributor" &&
		current &&
		v?.state === "draft" &&
		v.author === data?.session.id;
	const login = authPaths[path];
	const go = (href: string) => window.location.assign(href);
	async function post(e: FormEvent<HTMLFormElement>) {
		e.preventDefault();
		if (busy) return;
		const form = e.currentTarget;
		const body = new FormData(form);
		const action = String(body.get("action"));
		if (action === "assign" && body.get("role") === body.get("previous")) {
			setNotice(t("sameRole"));
			return;
		}
		if (action === "draft") {
			const csv = String(body.get("schedule"));
			if (!csv) {
				setNotice(t("reviewRows"));
				return;
			}
			body.delete("schedule");
			body.set("csv", new File([csv], "schedule.csv", { type: "text/csv" }));
		}
		if (action === "draft")
			body.set("deadline", `${String(body.get("deadline"))}:00.000Z`);
		if (action === "create" && !preview) {
			setPreview(true);
			return;
		}
		if (
			[
				"revoke",
				"assign",
				"review",
				"cancel",
				"endSession",
				"profile",
				"invite",
				"investigation",
			].includes(action) &&
			!window.confirm(
				[
					`${form.getAttribute("aria-label")}?`,
					org?.name,
					form.closest(".member")?.querySelector("bdi,time")?.textContent,
					body.get("email"),
					body.get("name"),
					body.has("role") ? t(String(body.get("role"))) : "",
					body.get("destination"),
					body.has("stage") ? t(String(body.get("stage"))) : "",
				]
					.filter(Boolean)
					.join("\n"),
			)
		)
			return;
		showSaved(false);
		setBusy(true);
		setNotice("");
		setInvite("");
		try {
			const { nonce } = await (
				await fetch("/api/v1", { cache: "no-store" })
			).json();
			const res = await fetch("/api/v1", {
				method: "POST",
				body,
				headers: { "x-csrf": nonce },
			});
			const out = await res.json();
			if (!res.ok) {
				const key =
					action === "review" && res.status === 409
						? "sourceRequired"
						: action === "join" && [401, 403, 409, 422].includes(res.status)
							? "joinFailed"
							: action === "invite" && res.status === 409
								? "checkMember"
								: [401, 403, 404].includes(res.status)
									? "denied"
									: res.status === 503
										? "error"
										: "invalid";
				setNotice(
					[
						res.status,
						t(key),
						out.row ? `CSV #${out.row}` : "",
						out.field
							? t(
									(
										{
											sender: "sender",
											budget: "budget",
											deadline: "deadline",
											destination: "wallet",
											rows: "rows",
											amount: "paymentAmount",
											obligation_id: "ID",
										} as Record<string, string>
									)[out.field] ?? "csvFile",
								)
							: "",
						out.reason === "must be in the future"
							? t("futureDate")
							: out.reason === "expected obligation_id,destination,amount"
								? "obligation_id,destination,amount"
								: out.reason === "check UTF-8, quoting and column count"
									? t("csvError")
									: out.reason ===
											"use a positive decimal with at most seven places"
										? t("decimalError")
										: out.reason === "total mismatch"
											? t("budgetHelp")
											: out.reason === "invalid Stellar address"
												? t("addressError")
												: out.reason?.startsWith("duplicate")
													? t("duplicateError")
													: out.reason ===
															"use 1-64 ASCII letters, digits, _ or -"
														? "1–64 · A–Z a–z 0–9 _ -"
														: out.field === "rows"
															? `1–500 ${t("rows")}`
															: out.reason === "overflow" ||
																	out.reason === "outside positive int64 range"
																? t("rangeError")
																: out.reason && lang === "en"
																	? out.reason
																	: "",
					]
						.filter(Boolean)
						.join(" · "),
				);
				return;
			}
			if (out.path) {
				if (
					[
						"profile",
						"investigation",
						"personal",
						"endSession",
						"cancel",
						"assign",
						"revoke",
					].includes(action)
				) {
					try {
						sessionStorage.setItem("ap-saved", out.path);
					} catch {
						/* A blocked storage preference must not interrupt navigation. */
					}
				}
				go(out.path);
				return;
			}
			if (out.invite) {
				setInvite(out.invite);
			}

			setNotice(
				t(["setup", "sent"].includes(out.message) ? out.message : "done"),
			);
		} catch {
			setNotice(t("error"));
		} finally {
			setBusy(false);
		}
	}
	function hidden(name: string, value: string | number) {
		return <input name={name} type="hidden" value={value} />;
	}
	function input(
		name: string,
		type = "text",
		value = "",
		required = true,
		label = name,
	) {
		return (
			<label>
				{t(label)}
				<input
					placeholder={
						name === "email"
							? "name@example.org"
							: name === "budget"
								? "1000.00"
								: name === "sender"
									? "G…"
									: name === "kind"
										? t("kindHint")
										: name === "deadline"
											? undefined
											: t(label)
					}
					maxLength={name === "email" ? 254 : 100}
					inputMode={name === "budget" ? "decimal" : undefined}
					dir={
						[
							"sender",
							"budget",
							"email",
							"code",
							"invite",
							"deadline",
						].includes(name)
							? "ltr"
							: "auto"
					}
					name={name}
					type={type}
					defaultValue={value}
					onChange={
						name === "budget"
							? (e) => setBudget(e.target.value)
							: name === "sender"
								? (e) => setSender(e.target.value)
								: undefined
					}
					required={required}
					readOnly={preview}
					autoComplete={
						name === "display"
							? "name"
							: label === "orgName"
								? "organization"
								: name === "email"
									? "email"
									: undefined
					}
				/>
				{["sender", "deadline", "budget", "invite", "display"].includes(
					name,
				) && <small>{t(`${name}Help`)}</small>}
			</label>
		);
	}
	function form(
		action: string,
		content?: ReactNode,
		label = action,
		compact = false,
	) {
		return (
			<form
				method="post"
				className={compact ? "compact" : "fields"}
				onSubmit={post}
				aria-label={t(label)}
			>
				{hidden("action", action)}
				{hidden("org", data?.org || "")}
				{content}
				<button disabled={busy} type="submit">
					{busy ? t("working") : t(label)}
				</button>
			</form>
		);
	}
	const roles = (value = "reviewer") => (
		<label>
			{t("memberRole")}
			<select name="role" defaultValue={value}>
				{["reviewer", "distributor", "owner"].map((r) => (
					<option key={r} value={r}>
						{t(r)}
					</option>
				))}
			</select>
		</label>
	);
	const draft = form(
		"draft",
		<>
			{v && hidden("id", v.id)}
			{hidden("revision", v?.revision || 0)}
			{input("name", "text", v?.name, true, "planName")}
			{input("sender", "text", v?.sender)}
			<small>{t("sourceRequired")}</small>
			<div className="grid gap-4 sm:grid-cols-2">
				{input("budget", "text", v ? money(v.budget) : "")}
				{input(
					"deadline",
					"datetime-local",
					v ? new Date(v.deadline).toISOString().slice(0, 16) : "",
					true,
					"deadline",
				)}
			</div>
			<Recipients
				t={t}
				initial={detail?.rows ?? []}
				budget={budget ?? (v ? money(v.budget) : "")}
				sender={sender ?? v?.sender ?? ""}
			/>
		</>,
		"preview",
	);
	function view() {
		if (path === "verify") return <Verify t={t} />;
		if (path === "reports" && data && "reports" in data && data.reports)
			return (
				<Reports
					standalone
					key={data.org}
					organization={org?.name}
					records={data.reports}
					org={data.org}
					owner={role === "owner"}
					t={t}
				/>
			);
		if (!path || path === "demo")
			return <Sample demo={path === "demo"} t={t} lang={lang} />;
		if (login) return <Access t={t} action={login} />;
		if (status || !data)
			return (
				<section className="narrow">
					<h1>
						{status === 401
							? t("sessionExpired")
							: status === 503
								? t("error")
								: t("denied")}
					</h1>
					<a className="primary" href="/sign-in">
						{t("login")}
					</a>
				</section>
			);
		if (path === "account" && "settings" in data && data.settings)
			return (
				<>
					<h1>{t("account")}</h1>
					<div className="columns">
						<section>
							<h2>{t("fullName")}</h2>
							<bdi>{data.settings.email}</bdi>
							{form(
								"personal",
								input(
									"display",
									"text",
									data.settings.display,
									true,
									"fullName",
								),
							)}
							<p>{t("language")}</p>
							{language}
						</section>
						<section className="accountBox">
							<h2>{t("challenge")}</h2>
							<p>{t(data.session.mfa ? "mfaSession" : "basicSession")}</p>
							<div className="actions">
								<a
									className="primary"
									href={data.session.mfa ? "/sign-in" : "/enroll"}
								>
									{t(data.session.mfa ? "login" : "enroll")}
								</a>
								<a href="/recover">{t("changeViaEmail")}</a>
							</div>
							{form("logout", null, "logout", true)}
						</section>
					</div>
					<h2>{t("sessionsTitle")}</h2>
					<p>
						{t("sessionStep")}{" "}
						<a href={data.session.mfa ? "/sign-in" : "/enroll"}>
							{t(data.session.mfa ? "login" : "enroll")}
						</a>
					</p>
					{data.settings.sessions.map((s) => (
						<div key={s.id} className="member">
							<time dateTime={s.touched}>
								{new Date(s.touched).toLocaleString(lang, { timeZone: "UTC" })}
							</time>
							<span>{t(s.mfa ? "withFactor" : "withoutFactor")}</span>
							{s.current ? (
								<strong>{t("thisSession")}</strong>
							) : (
								data.session.mfa &&
								data.session.fresh &&
								form("endSession", hidden("target", s.id), "endSession", true)
							)}
						</div>
					))}
					{role && (
						<>
							<h2>{t("wallet")}</h2>
							<WalletPanel
								org={data.org}
								linked={data.wallet}
								trusted={data.trusted}
								t={t}
							/>
						</>
					)}
				</>
			);
		if ("overview" in data && role)
			return (
				<Dashboard
					org={data.org}
					linked={data.linked}
					overview={data.overview}
					t={t}
					lang={lang}
					role={role}
				/>
			);
		if (path === "onboarding" || !role)
			return (
				<>
					<h1>{t("onboarding")}</h1>
					{data.session.orgs.map((o) => (
						<div key={o.id} className="member">
							<strong>{o.name}</strong>
							{t(o.role)}
							{form("switch", hidden("target", o.id), "openOrg", true)}
						</div>
					))}
					<div className="columns">
						<section>
							<h2>{t("create")}</h2>
							{data.session.mfa ? (
								<>
									{form(
										"create",
										<>
											{input("display", "text", "", true, "fullName")}
											{input("name", "text", "", true, "orgName")}
											{input("kind")}
										</>,
										preview ? "create" : "reviewOrg",
									)}
									{preview && (
										<button type="button" onClick={() => setPreview(false)}>
											{t("editDetails")}
										</button>
									)}
								</>
							) : (
								<a href="/enroll">{t("enroll")} · MFA</a>
							)}
						</section>
						<section>
							<h2>{t("join")}</h2>
							<p>{t("joinPolicy")}</p>
							{form("join", input("invite", "text", "", true, "token"))}
						</section>
					</div>
				</>
			);
		if (path === "campaigns/new")
			return (
				<>
					<h1>{t("new")}</h1>
					{draft}
				</>
			);
		if (detail && v)
			return (
				<>
					<div className="eyebrow">
						{t(v.state)} · v{v.revision}
					</div>
					{path.endsWith("/approval") && (
						<h2 className="ownerReview">{t("approval")}</h2>
					)}
					<h1>{v.name}</h1>
					{(!path.endsWith("/approval") || v.tx_hash) && (
						<p>
							{t(
								v.tx_hash
									? "confirmed"
									: v.pending_hash
										? "unresolved"
										: "unsigned",
							)}{" "}
							· Stellar Testnet
						</p>
					)}
					{v.tx_hash && (
						<a
							style={{ overflowWrap: "anywhere" }}
							href={`https://stellar.expert/explorer/testnet/tx/${v.tx_hash}`}
							dir="ltr"
						>
							{v.closed_at && (
								<time dateTime={new Date(v.closed_at).toISOString()} dir="ltr">
									{new Date(v.closed_at).toISOString()} ·{" "}
								</time>
							)}
							#{v.ledger} · {v.tx_hash}
						</a>
					)}
					<div className="summary">
						{[
							[t("budget"), `${money(v.budget)} XLM`],
							[t("rows"), detail.rows.length],
							[
								t("deadline"),
								`${new Date(v.deadline).toLocaleString(lang, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC`,
							],
						].map(([label, value]) => (
							<div key={label}>
								<small>{label}</small>
								<bdi dir="ltr">{value}</bdi>
							</div>
						))}
					</div>
					<dl>
						{[
							["ID", v.id],
							[t("sender"), v.sender],
							[t("owner"), v.owner_key],
							[t("contractLabel"), v.contract],
							["SHA-256", v.digest],
						].map(
							([title, value]) =>
								value && (
									<div key={title}>
										<dt>{title}</dt>
										<dd dir="ltr">
											{value}
											{(title === t("owner") || title === t("sender")) && (
												<CopyAddress value={String(value)} t={t} />
											)}
										</dd>
									</div>
								),
						)}
					</dl>
					<h2>{t("rows")}</h2>
					<table>
						<thead>
							<tr>
								<th>ID</th>
								<th>{t("wallet")}</th>
								<th>XLM</th>
							</tr>
						</thead>
						<tbody>
							{detail.rows.map((r) => (
								<tr key={r.id}>
									<td dir="ltr">{r.id}</td>
									<td className="wallet" dir="ltr">
										{r.destination}
										<CopyAddress value={r.destination} t={t} />
									</td>
									<td dir="ltr">
										{money(r.amountStroops)}
										<br />
										<small>
											{share(BigInt(r.amountStroops), BigInt(v.budget))}
										</small>
									</td>
								</tr>
							))}
						</tbody>
					</table>
					{canEdit && (
						<div className="actions">
							<button
								type="button"
								onClick={() => {
									setBudget(undefined);
									setSender(undefined);
									setEditing(!editing);
								}}
							>
								{editing ? t("cancel") : t("editDraft")}
							</button>
							{!editing &&
								form(
									"review",
									<>
										{hidden("id", v.id)}
										{hidden("revision", v.revision)}
									</>,
									"submit",
									true,
								)}
						</div>
					)}
					{v.tx_hash &&
						"scan" in data &&
						data.scan?.snapshot &&
						role !== "distributor" && (
							<a className="primary" href="#cases">
								{t("investigation")}
							</a>
						)}
					{v.tx_hash && "scan" in data && data.scan && (
						<>
							<Evidence
								key={`${data.org}:${v.id}`}
								view={data.scan}
								id={v.id}
								org={data.org}
								ledger={Number(v.ledger)}
								reviewer={role === "reviewer"}
								t={t}
							/>
							{role !== "distributor" && data.scan.snapshot && (
								<section id="cases">
									<h2>{t("investigation")}</h2>
									<p>{t("caseInfo")}</p>
									{role === "reviewer" &&
										(() => {
											const snapshot = data.scan.snapshot;
											const rows = snapshot.report.rows;
											const scheduled = new Set(rows.map((r) => r.destination));
											const issues = rows
												.filter((r) => r.status !== "matched" || r.wrongAsset)
												.map((r) => ({
													key: r.destination,
													label: `${r.id} · ${t(r.status)} ${r.wrongAsset ? t("wrong") : ""}`,
												}));
											for (const key of new Set(
												snapshot.operations.map((o) => o.destination),
											))
												if (!scheduled.has(key))
													issues.push({ key, label: t("unlisted") });
											return issues.length ? (
												form(
													"investigation",
													<>
														{hidden("snapshot", snapshot.id)}
														<label>
															{t("wallet")}
															<select
																name="destination"
																defaultValue={query.issue}
															>
																{issues.map(({ key, label }) => (
																	<option key={key} value={key}>
																		{label} · {key}
																	</option>
																))}
															</select>
														</label>
														<label>
															{t("status")}
															<select name="stage">
																{["investigating", "reviewed", "openCase"].map(
																	(stage) => (
																		<option key={stage} value={stage}>
																			{t(stage)}
																		</option>
																	),
																)}
															</select>
														</label>
														<label>
															{t("caseNote")}
															<textarea
																dir="auto"
																required
																rows={4}
																name="note"
																maxLength={2000}
															/>
														</label>
													</>,
													"appendNote",
												)
											) : (
												<p>{t("empty")}</p>
											);
										})()}
									{data.notes.map((n) => (
										<article key={n.id}>
											<strong>{t(n.stage)}</strong> · #{n.cutoff} ·{" "}
											{new Date(n.written).toLocaleString(lang, {
												timeZone: "UTC",
											})}{" "}
											UTC{" "}
											<small>
												<bdi>{n.actor}</bdi>
											</small>
											<div>
												<bdi>{n.issue}</bdi>
											</div>
											<p dir="auto">{n.body}</p>
										</article>
									))}
								</section>
							)}
						</>
					)}
					{"reports" in data && data.reports && data.reports.length > 0 && (
						<Reports
							key={`${data.org}-${v.id}`}
							organization={org?.name}
							records={data.reports}
							org={data.org}
							owner={role === "owner"}
							t={t}
						/>
					)}
					{editing && draft}
					{path.endsWith("/approval") && !v.tx_hash && (
						<Approval key={v.id} detail={detail} org={data.org} t={t} />
					)}
					{role === "owner" &&
						v.digest &&
						!v.tx_hash &&
						v.author !== data.session.id &&
						!path.endsWith("approval") && (
							<a
								className="primary ownerReview"
								href={`/campaigns/${v.id}/approval`}
							>
								{t("approval")}
							</a>
						)}
					<h2>{t("history")}</h2>
					<div className="links">
						{detail.history.map((h) => (
							<a key={h.revision} href={`/campaigns/${v.id}?rev=${h.revision}`}>
								v{h.revision} ·{" "}
								{new Date(h.created).toLocaleDateString(lang, {
									timeZone: "UTC",
								})}
							</a>
						))}
					</div>
				</>
			);
		if ("team" in data)
			return (
				<>
					<h1>{t("team")}</h1>
					<p>
						{t("stepHelp")} <a href="/sign-in">{t("login")}</a>
					</p>
					<div className="columns">
						<section>
							<h2>{t("invite")}</h2>
							{form(
								"invite",
								<>
									{input("email", "email", "", true, "address")}
									{roles()}
								</>,
								"makeInvite",
							)}
							{invite && (
								<output>
									{t("token")} · {t("inviteLife")}
									<bdi dir="ltr">{invite}</bdi>
									<a href="/team">{t("viewAll")}</a>
								</output>
							)}
						</section>
						<section>
							<h2>{t("profile")}</h2>
							{form(
								"profile",
								<>
									{input("name", "text", org?.name, true, "orgName")}
									{input("kind", "text", data.team.kind)}
								</>,
								"saveOrg",
							)}
						</section>
					</div>
					<h2>{t("members")}</h2>
					{data.team.members.map((m) => (
						<div className="member" key={m.person}>
							<bdi>{m.email}</bdi>
							{m.role === "owner" &&
							data.team.members.filter((member) => member.role === "owner")
								.length === 1 ? (
								<strong>{t("lastOwner")}</strong>
							) : (
								<>
									{form(
										"assign",
										<>
											{hidden("target", m.person)}
											{roles(m.role)}
											{hidden("previous", m.role)}
										</>,
										"assign",
										true,
									)}
									{form("revoke", hidden("target", m.person), "revoke", true)}
								</>
							)}
						</div>
					))}
					<h2>{t("inviteList")}</h2>
					{!data.team.invites.length && !invite && <p>{t("empty")}</p>}
					{data.team.invites.map((i) => (
						<div className="member" key={i.id}>
							<bdi>{i.email}</bdi>
							{t(i.role)} · {t(i.expired ? "expiredInvite" : "expiresInvite")} ·{" "}
							{new Date(i.expires).toLocaleString(lang, { timeZone: "UTC" })}{" "}
							UTC
							{!i.expired &&
								form("cancel", hidden("target", i.id), "cancelInvite", true)}
						</div>
					))}
				</>
			);
		if ("cases" in data)
			return (
				<>
					<h1>{t("investigation")}</h1>
					<p>{t("caseInfo")}</p>
					{!data.cases.length && <p>{t("empty")}</p>}
					{data.cases.map((c) => (
						<article className="member" key={`${c.campaign}:${c.issue}`}>
							<a
								href={`/campaigns/${c.campaign}?issue=${encodeURIComponent(c.issue)}#cases`}
							>
								{c.name} · #{c.cutoff}
							</a>
							<strong>
								{t(c.status)} · {t(c.stage)}
							</strong>
							<bdi>{c.issue}</bdi>
							{c.actor && (
								<small>
									<bdi>{c.actor}</bdi>
								</small>
							)}
						</article>
					))}
					<div className="links">
						{data.page > 0 && (
							<a href={`?page=${data.page - 1}`}>{t("prevPage")}</a>
						)}
						{data.more && (
							<a href={`?page=${data.page + 1}`}>{t("nextPage")}</a>
						)}
					</div>
				</>
			);
		if ("events" in data)
			return (
				<>
					<h1>{t("activity")}</h1>
					<form className="filters">
						<label>
							{t("lookup")}
							<input
								type="search"
								name="search"
								maxLength={100}
								defaultValue={query.search}
							/>
						</label>
						<label>
							{t("eventType")}
							<select name="event" defaultValue={query.event}>
								<option value="">{t("all")}</option>
								{data.actions.map(({ action }) => (
									<option key={action} value={action}>
										{t(eventLabels[action] ?? action)}
									</option>
								))}
							</select>
						</label>
						<label>
							{t("eventDay")} (UTC)
							<input type="date" name="day" defaultValue={query.day} />
						</label>
						<button type="submit">{t("search")}</button>
						<a href="/activity">{t("all")}</a>
					</form>
					<div className="links">
						{[data.page - 1, data.page + 1].map(
							(n) =>
								n >= 0 &&
								(n < data.page || data.more) && (
									<a
										key={n}
										href={`/activity?${new URLSearchParams({ ...query, page: String(n) })}`}
									>
										{t(n < data.page ? "prevPage" : "nextPage")}
									</a>
								),
						)}
					</div>
					<Timeline events={data.events} t={t} lang={lang} full />
				</>
			);
		if ("list" in data) {
			const page = Number(query.page || 0);
			const link = (n: number) =>
				`?${new URLSearchParams({ ...query, page: String(n) })}`;
			return (
				<>
					<div className="deskHead">
						<h1>{t(path)}</h1>
						{role === "distributor" && (
							<a className="primary" href="/campaigns/new">
								+ {t("new")}
							</a>
						)}
					</div>
					{path === "campaigns" && (
						<form className="filters">
							<label>
								{t("search")}
								<input
									name="search"
									defaultValue={query.search}
									placeholder={`${t("planName")} / ID`}
									maxLength={100}
								/>
							</label>
							<label>
								{t("status")}
								<select name="state" defaultValue={query.state}>
									<option value="">{t("all")}</option>
									<option value="draft">{t("draft")}</option>
									<option value="confirmed">{t("confirmed")}</option>
									<option value="review">{t("review")}</option>
								</select>
							</label>
							<label>
								{t("deadline")} (UTC)
								<input type="date" name="until" defaultValue={query.until} />
							</label>
							<label>
								{t("sortBy")}
								<select name="sort" defaultValue={query.sort}>
									<option value="new">{t("newest")}</option>
									<option value="old">{t("oldest")}</option>
								</select>
							</label>
							<button type="submit">{t("search")}</button>
						</form>
					)}
					{!data.list.length ? (
						<div className="firstPlan">
							<h2>{t("empty")}</h2>
							<p>{t(`${role}Help`)}</p>
							<a href="/campaigns">{t("all")}</a>
						</div>
					) : (
						<table>
							<thead>
								<tr>
									<th>{t("planName")}</th>
									<th>{t("deadline")}</th>
									<th>{t("budget")}</th>
								</tr>
							</thead>
							<tbody>
								{data.list.map((c) => (
									<tr key={c.id}>
										<td>
											<a href={`/campaigns/${c.id}`}>{c.name}</a>
											<small>
												{t(c.state)} · v{c.revision}
											</small>
										</td>
										<td dir="ltr">
											{new Date(c.deadline).toISOString().slice(0, 10)}
										</td>
										<td dir="ltr">{money(c.budget)} XLM</td>
									</tr>
								))}
							</tbody>
						</table>
					)}
					<div className="links">
						{page > 0 && <a href={link(page - 1)}>{t("prevPage")}</a>}
						{(data.list[0]?.total || 0) > (page + 1) * 20 && (
							<a href={link(page + 1)}>{t("nextPage")}</a>
						)}
					</div>
				</>
			);
		}
		return null;
	}
	const language = (
		<div className="language">
			<Icon name="globe" />
			<span>{languages[locales.indexOf(lang as Locale)]}</span>
			<Icon name="down" size={14} />
			<select
				aria-label={t("language")}
				value={lang}
				onChange={(e) => {
					const value = e.target.value as Locale;
					changeLang(value);
					document.documentElement.lang = value;
					document.documentElement.dir = direction(value);
					// biome-ignore lint/suspicious/noDocumentCookie: non-sensitive locale preference for server rendering
					document.cookie = `language=${value};Path=/;SameSite=Lax;Max-Age=31536000`;
				}}
			>
				{locales.map((l, i) => (
					<option key={l} value={l}>
						{languages[i]}
					</option>
				))}
			</select>
		</div>
	);
	return (
		<>
			<a className="skipMain" href="#main">
				{t("skipMain")}
			</a>
			{data ? (
				<Navigation
					data={data}
					path={path}
					t={t}
					language={language}
					logout={form("logout", null, "logout", true)}
					switcher={
						data.session.orgs.length > 1
							? form(
									"switch",
									<label>
										{t("orgName")}
										<select
											name="target"
											defaultValue={data.org || data.session.orgs[0]?.id}
										>
											{data.session.orgs.map((o) => (
												<option value={o.id} key={o.id}>
													{o.name} · {t(o.role)}
												</option>
											))}
										</select>
									</label>,
									"switchOrg",
									true,
								)
							: null
					}
				/>
			) : (
				<header className="mast">
					<div className="bar">
						<Brand />
						{!login && !data && (
							<div className="menuLinks" id="navigation" data-open={menu}>
								<a href="/#how">{t("how")}</a>
								<a href="/#features">{t("hFeatures")}</a>
								<a href="/#uses">{t("uses")}</a>
								{path && <a href="/demo">{t("navDemo")}</a>}
								<a href="/verify">{t("reportCheck")}</a>
								<a className="phoneOnly" href="/sign-in">
									{t("login")}
								</a>
								<a className="btn phoneOnly" href="/register">
									{t("start")}
								</a>
							</div>
						)}
						{language}
						{!login && (
							<>
								<a className="desk" href="/sign-in">
									{t("login")}
								</a>
								<a className="btn desk" href="/register">
									{t("start")}
								</a>
								<button
									className="phoneOnly menuToggle"
									aria-controls="navigation"
									aria-expanded={menu}
									aria-label={t("menu")}
									onClick={() => setMenu(!menu)}
									type="button"
								>
									<Icon name={menu ? "close" : "menu"} size={22} />
								</button>
							</>
						)}
					</div>
				</header>
			)}
			<div className={data ? "workShell" : undefined}>
				<main
					id="main"
					tabIndex={-1}
					className={
						login
							? "accessPage"
							: path === "demo"
								? "auditPage"
								: !path
									? "landing"
									: ""
					}
				>
					{org && (
						<div className="orgLine">
							<bdi>{org.name}</bdi>
							<span>{t(org.role)}</span>
						</div>
					)}
					{notice && (
						<div
							className="notice"
							data-success={notice === t("done")}
							role="alert"
						>
							{notice}
						</div>
					)}
					{busy && <progress aria-label="Antipaying" />}
					{saved && data && !notice && <output>{t("done")}</output>}
					{view()}
				</main>
			</div>
		</>
	);
}
