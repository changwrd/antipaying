import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import type { reportList } from "../../../packages/db/src/reports";
import type { verify } from "../../../packages/stellar/src/replay";
import {
	csv,
	readBundle,
	type Bundle,
} from "../../../packages/stellar/src/report";
import { money } from "./dashboard";
import { Brand, type Text } from "./marks";

async function request(action: string, fields: Record<string, string>) {
	const { nonce } = await (
		await fetch("/api/v1", { cache: "no-store" })
	).json();
	const body = new FormData();
	body.set("action", `report.${action}`);
	for (const [k, v] of Object.entries(fields)) body.set(k, v);
	const r = await fetch("/api/v1", {
		method: "POST",
		headers: { "x-csrf": nonce },
		body,
		cache: "no-store",
	});
	if (r.status === 409 && (await r.json()).reason === "historicalEvidence")
		throw Error("historicalEvidence");
	if (!r.ok)
		throw Error(
			r.status === 401 || r.status === 403
				? "denied"
				: r.status === 404
					? "linkGone"
					: "verifyOffline",
		);
	return r.json();
}
function download(text: BlobPart, name: string, type: string) {
	const href = URL.createObjectURL(new Blob([text], { type }));
	const a = document.createElement("a");
	a.href = href;
	a.download = name;
	a.click();
	setTimeout(() => URL.revokeObjectURL(href), 5000);
}
function originForReports() {
	return document.body.dataset.reportOrigin || "";
}
function Document({
	organization,
	bundle,
	t,
	link,
}: {
	bundle: Bundle;
	t: Text;
	link: string;
	organization?: string | undefined;
}) {
	const { body: b, hash } = bundle,
		h = b.header,
		totals = h.totals;
	const base = `Antipaying-${h.id}`;
	const origin = originForReports(),
		url = origin ? link || `${origin}/verify#file=${hash}` : "";
	const local =
		!!origin &&
		["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname);
	const qr = useRef<SVGSVGElement>(null),
		[saving, save] = useState(false),
		[failed, fail] = useState(false);
	async function exportPdf() {
		if (!qr.current || !url || saving) return;
		save(true);
		fail(false);
		try {
			const { auditPdf } = await import("./audit-pdf");
			const pdf = await auditPdf(
				bundle,
				organization,
				t,
				url,
				local,
				qr.current,
			);
			const title =
				b.scope === "private"
					? b.campaign
							.replace(/[^\p{L}\p{N}]+/gu, "-")
							.replace(/^-|-$/g, "")
							.slice(0, 100)
					: "";
			download(
				new Uint8Array(pdf),
				`${title || base}-Audit-v${h.version}.pdf`,
				"application/pdf",
			);
		} catch {
			fail(true);
		} finally {
			save(false);
		}
	}
	const tx = (id: string) => (
		<a dir="ltr" href={`https://stellar.expert/explorer/testnet/tx/${id}`}>
			{id} ↗
		</a>
	);
	return (
		<article className="reportPaper">
			<div className="reportTop">
				<Brand />
				<strong>Stellar Testnet · v{h.version}</strong>
			</div>
			<h2>{b.scope === "private" ? b.campaign : t("redacted")}</h2>
			<small>{t("storedEvidence")}</small>
			<strong>
				{t(h.status === "final" ? "scanFinal" : "scanProvisional")} ·{" "}
				{t("coverage")}{" "}
				<bdi>
					{Number(
						(BigInt(totals.credited) * 10000n) / BigInt(totals.approved),
					) / 100}
					%
				</bdi>
			</strong>
			<div className="liveTotals">
				{(
					[
						"approved",
						"sent",
						"credited",
						"outstanding",
						"excess",
						"unlisted",
					] as const
				).map((k) => (
					<div key={k}>
						<small>
							{t(k === "approved" ? "budget" : k === "sent" ? "sentX" : k)}
						</small>
						<bdi dir="ltr">
							{money(totals[k])} <small>XLM</small>
						</bdi>
					</div>
				))}
			</div>
			<p>{t("creditRule")}</p>
			<dl>
				{b.scope === "private" && (
					<>
						<dt>{t("organizations")}</dt>
						<dd>
							<bdi>{organization || b.organization}</bdi>
						</dd>
					</>
				)}
				<dt>{t("reports")} · ID</dt>
				<dd dir="ltr">{h.id}</dd>
				<dt>{t("reportCreated")}</dt>
				<dd dir="ltr">{h.generated}</dd>
				<dt>{t("campaigns")} · ID</dt>
				<dd dir="ltr">{h.campaignId}</dd>
				<dt>{t("deadline")}</dt>
				<dd dir="ltr">{h.deadline}</dd>
				<dt>{t("lastScan")}</dt>
				<dd dir="ltr">
					{h.started} → {h.finished}
				</dd>
				<dt>{t("coverageLabel")}</dt>
				<dd dir="ltr">
					#{h.approval.sequence} → #{h.cutoff.sequence} · {h.cutoff.closedAt} ·{" "}
					{h.cutoff.hash}
				</dd>
				<dt>{t("owner")}</dt>
				<dd dir="ltr">{h.owner}</dd>
				<dt>{t("contractLabel")}</dt>
				<dd>
					<a
						dir="ltr"
						href={`https://stellar.expert/explorer/testnet/contract/${h.contractId}`}
					>
						{h.contractId} ↗
					</a>
				</dd>
				<dt>{t("confirmed")} · Testnet</dt>
				<dd>{tx(h.transaction)}</dd>
				<dt>{t("planHash")}</dt>
				<dd dir="ltr">{h.digest}</dd>
				<dt>{t("reports")} · SHA-256</dt>
				<dd dir="ltr">{hash}</dd>
			</dl>
			{b.scope === "private" ? (
				<>
					<h3>{t("previewTitle")} · XLM</h3>
					{b.result.rows.map((r) => (
						<section key={r.id}>
							<strong>
								<bdi>{r.id}</bdi> · {t(r.status)} {r.wrongAsset && t("wrong")}
							</strong>
							<div dir="ltr">{r.destination}</div>
							{(
								[
									"amountStroops",
									"received",
									"credited",
									"outstanding",
									"excess",
								] as const
							).map((k) => (
								<span key={k}>
									{t(k === "amountStroops" ? "expected" : k)}{" "}
									<bdi>{money(r[k])}</bdi>{" "}
								</span>
							))}
						</section>
					))}
					<h3>{t("paymentHistory")}</h3>
					{b.operations.map((o) => (
						<section key={o.id}>
							<strong dir="ltr">
								{money(o.amountStroops)}{" "}
								{o.asset === "native" ? "XLM" : o.asset}
							</strong>{" "}
							{o.unlisted && t("unlisted")} {o.wrongAsset && t("wrong")}
							<div dir="ltr">
								{o.destination} · ID {o.id} · #{o.ledger} · {o.closedAt}
							</div>
							{tx(o.tx)}
						</section>
					))}
				</>
			) : (
				<p>{t("summaryLimit")}</p>
			)}
			{url ? (
				<div className="reportSeal">
					<QRCodeSVG
						ref={qr}
						value={url}
						size={154}
						marginSize={4}
						title={t("reportCheck")}
					/>
					<p>
						{local && (
							<strong>
								{t("localPdf")}
								<br />
							</strong>
						)}
						{t(link ? "reportShared" : "fileHelp")}
						<br />
						<a href={url}>{t("reportCheck")}</a>
					</p>
				</div>
			) : (
				<p role="alert">{t("originError")}</p>
			)}
			<p>{t("reportLimit")}</p>
			<div className="actions noPrint">
				{failed && <span role="alert">{t("error")}</span>}
				<button type="button" disabled={saving || !url} onClick={exportPdf}>
					{t("printReport")}
				</button>
				<button
					type="button"
					onClick={() =>
						download(JSON.stringify(bundle), `${base}.json`, "application/json")
					}
				>
					JSON ↓
				</button>
				{b.scope === "private" && (
					<button
						type="button"
						onClick={() =>
							download(csv(b), `${base}.csv`, "text/csv;charset=utf-8")
						}
					>
						CSV ↓
					</button>
				)}
			</div>
		</article>
	);
}
export function Reports({
	standalone = false,
	organization,
	records,
	owner,
	org,
	t,
}: {
	organization: string | undefined;
	standalone?: boolean;
	records: Awaited<ReturnType<typeof reportList>>;
	owner: boolean;
	org: string;
	t: Text;
}) {
	const router = useRouter();
	const [bundle, set] = useState<Bundle>(),
		[link, share] = useState(""),
		[busy, wait] = useState(false),
		[error, fail] = useState("");
	async function run(snapshot: string, action: string) {
		if (action === "share" && !originForReports()) {
			fail("originError");
			return;
		}
		if (busy || (action === "share" && !window.confirm(t("shareWarning"))))
			return;
		wait(true);
		fail("");
		share("");
		set(undefined);
		try {
			const out = await request(action, { org, snapshot });
			const doc = await readBundle(JSON.stringify(out.bundle));
			set(doc);
			if (out.token)
				share(`${originForReports()}/verify#${out.token}.${doc.hash}`);
			router.refresh();
		} catch (e) {
			fail(
				e instanceof Error &&
					["denied", "historicalEvidence"].includes(e.message)
					? e.message
					: "error",
			);
		} finally {
			wait(false);
		}
	}
	return (
		<section className="reportArea">
			{standalone ? <h1>{t("reports")}</h1> : <h2>{t("reports")}</h2>}
			<p>{t(owner ? "shareWarning" : "fileHelp")}</p>
			{!records.length && <p>{t("empty")}</p>}
			{records.map((r) => (
				<div className="reportEntry" key={r.snapshot}>
					<div>
						<strong>{r.name}</strong> · <bdi>#{r.cutoff}</bdi> ·{" "}
						{t(r.final ? "scanFinal" : "scanProvisional")}{" "}
						{r.generated && (
							<small dir="ltr">{new Date(r.generated).toISOString()}</small>
						)}
						{r.expires && (
							<p>
								{t("expiresAt")} <bdi>{new Date(r.expires).toISOString()}</bdi>
							</p>
						)}
					</div>
					<div className="actions">
						{!r.id && owner ? (
							<small>{t("awaitReviewer")}</small>
						) : (
							<button
								type="button"
								className="primary"
								disabled={busy}
								onClick={() => run(r.snapshot, r.id ? "open" : "issue")}
							>
								{t(r.id ? "details" : "issueReport")}
							</button>
						)}
						{owner && r.id && (
							<button
								type="button"
								disabled={busy}
								onClick={() => run(r.snapshot, r.expires ? "revoke" : "share")}
							>
								{t(r.expires ? "stopShare" : "shareReport")}
							</button>
						)}
					</div>
				</div>
			))}
			<output>{busy ? t("working") : error ? t(error) : ""}</output>
			{link && (
				<label>
					{t("reportShared")}
					<input
						readOnly
						dir="ltr"
						value={link}
						onFocus={(e) => e.target.select()}
					/>
				</label>
			)}
			{bundle && (
				<Document
					organization={
						bundle.body.scope === "private" && bundle.body.organization === org
							? organization
							: undefined
					}
					bundle={bundle}
					t={t}
					link={link}
				/>
			)}
		</section>
	);
}

type Originals = {
	org: string;
	organization: string;
	records: { id: string; snapshot: string; name: string; cutoff: string }[];
};
// Render only an authenticated record. Never interpret the supplied PDF or follow embedded URLs.
async function comparePdf(
	file: File,
	list: Originals,
	record: Originals["records"][number],
	t: Text,
) {
	const origin = originForReports();
	if (!origin) throw Error("originError");
	const out = await request("open", {
		org: list.org,
		snapshot: record.snapshot,
	});
	const bundle = await readBundle(JSON.stringify(out.bundle));
	if (
		bundle.body.header.id !== record.id ||
		(bundle.body.scope === "private" && bundle.body.organization !== list.org)
	)
		throw Error("denied");
	const url = `${origin}/verify#file=${bundle.hash}`;
	const container = document.createElement("div"),
		root = createRoot(container);
	try {
		flushSync(() =>
			root.render(<QRCodeSVG value={url} size={154} marginSize={4} />),
		);
		const qr = container.querySelector("svg");
		if (!qr) throw Error("QR");
		const { auditPdf } = await import("./audit-pdf");
		let bytes: Uint8Array | undefined;
		for (const legacy of [false, true]) {
			const original = await auditPdf(
				bundle,
				bundle.body.scope === "private" ? list.organization : undefined,
				t,
				url,
				["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname),
				qr,
				legacy,
			);
			if (original.length !== file.size) continue;
			const candidate: Uint8Array =
				bytes ?? new Uint8Array(await file.arrayBuffer());
			bytes = candidate;
			if (original.every((byte, i) => candidate[i] === byte)) return true;
		}
		return false;
	} finally {
		root.unmount();
	}
}
type Checks = Awaited<ReturnType<typeof verify>>;
export function Verify({ t }: { t: Text }) {
	const [fragment, change] = useState("");
	useEffect(() => {
		const read = () => change(location.hash.slice(1));
		read();
		window.addEventListener("hashchange", read);
		return () => window.removeEventListener("hashchange", read);
	}, []);
	return <Verification key={fragment} fragment={fragment} t={t} />;
}
function Verification({ fragment, t }: { fragment: string; t: Text }) {
	const pinned = fragment.startsWith("file=");
	const [code, input] = useState(pinned ? "" : fragment),
		[expected, pin] = useState(pinned ? fragment.slice(5) : ""),
		[busy, wait] = useState(false),
		[status, show] = useState(""),
		[result, set] = useState<Checks>(),
		[ledger, progress] = useState(0),
		[file, select] = useState<File>(),
		[pdf, isPdf] = useState(false),
		[list, load] = useState<Originals>(),
		[drag, hover] = useState(false),
		[chosen, choose] = useState("");
	function reset() {
		select(undefined);
		isPdf(false);
		load(undefined);
		choose("");
		set(undefined);
		show("");
		progress(0);
	}
	async function compare(record?: Originals["records"][number]) {
		if (!file || busy) return;
		wait(true);
		show("");
		choose(record?.id ?? "");
		try {
			if (!list || !record) {
				const data: Originals = await request("originals", {});
				if (data.records.length) load(data);
				else show("noOriginal");
				return;
			}
			show(
				(await comparePdf(file, list, record, t)) ? "pdfSame" : "pdfDifferent",
			);
		} catch (e) {
			show(
				e instanceof Error && e.message === "denied"
					? "pdfAccess"
					: "verifyOffline",
			);
		} finally {
			wait(false);
		}
	}
	async function check(f?: File) {
		if (busy) return;
		reset();
		wait(true);
		try {
			let text: string, hash: string | undefined;
			if (f) {
				select(f);
				if (!f.size || f.size > 32 * 1024 * 1024)
					throw Error("unsupportedFile");
				if (
					/\.pdf$/i.test(f.name) &&
					(await f.slice(0, 5).text()) === "%PDF-"
				) {
					isPdf(true);
					return;
				}
				if (!/\.json$/i.test(f.name)) throw Error("unsupportedFile");
				text = await f.text();
				let candidate: { body?: { header?: { version?: unknown } } } | null;
				try {
					candidate = JSON.parse(text);
				} catch {
					throw Error("unsupportedFile");
				}
				if (!candidate?.body?.header || candidate.body.header.version !== 1)
					throw Error("unsupportedFile");
				hash = expected.trim() || undefined;
				if (hash && !/^[a-f0-9]{64}$/.test(hash)) throw Error("expectedHash");
			} else {
				const value = code.trim().split("#").pop() ?? "";
				if (!/^[a-f0-9]{64}(\.[a-f0-9]{64})?$/.test(value))
					throw Error("linkGone");
				const [token, seal] = value.split(".");
				hash = seal;
				text = JSON.stringify(await request("public", { code: token ?? "" }));
			}
			const { verify } = await import("../../../packages/stellar/src/replay");
			const checked = await verify(text, hash, progress);
			set(checked);
			show(checked.status);
		} catch (e) {
			show(
				e instanceof Error &&
					[
						"linkGone",
						"invalidReport",
						"unsupportedFile",
						"expectedHash",
					].includes(e.message)
					? e.message
					: "verifyOffline",
			);
		} finally {
			wait(false);
		}
	}
	return (
		<section className="reportArea verifyPage">
			<h1>{t("reportCheck")}</h1>
			<p>{t("formatGuide")}</p>
			<div className="verifyPanels">
				<form
					onSubmit={(e) => {
						e.preventDefault();
						void check();
					}}
				>
					<label>
						{t("linkId")}
						<input
							required
							disabled={busy}
							dir="ltr"
							autoComplete="off"
							value={code}
							onChange={(e) => {
								reset();
								input(e.target.value);
							}}
						/>
					</label>
					<small>{t("summaryLimit")}</small>
					<button type="submit" disabled={busy} className="primary">
						{t("reportCheck")}
					</button>
				</form>
				<div>
					<label
						className="fileCheck"
						data-drag={drag}
						onDragOver={(e) => {
							e.preventDefault();
							hover(true);
						}}
						onDragLeave={() => hover(false)}
						onDrop={(e) => {
							e.preventDefault();
							hover(false);
							if (busy) return;
							const files = e.dataTransfer.files;
							if (files.length !== 1) {
								reset();
								show("unsupportedFile");
							} else void check(files[0]);
						}}
					>
						{t("dropHere")}
						<span>{t("browseFiles")}</span>
						<input
							type="file"
							accept=".json,.pdf"
							disabled={busy}
							onChange={(e) => {
								const f = e.target.files?.[0];
								e.target.value = "";
								if (f) void check(f);
							}}
						/>
					</label>
					{file && (
						<div className="selectedReport">
							<bdi>{file.name}</bdi>
							<button type="button" disabled={busy} onClick={reset}>
								{t("removeFile")}
							</button>
						</div>
					)}
					{!pdf && (
						<label>
							{t("expectedHash")}
							<input
								dir="ltr"
								disabled={busy}
								value={expected}
								onChange={(e) => {
									pin(e.target.value);
									set(undefined);
									show("");
								}}
							/>
						</label>
					)}
					{file && !pdf && (
						<button
							type="button"
							disabled={busy}
							onClick={() => void check(file)}
						>
							{t("localFile")}
						</button>
					)}
				</div>
			</div>
			{pdf && (
				<div className="pdfCompare">
					<h2>{t("pdfCompare")}</h2>
					<p>{t("pdfAccess")}</p>
					{!list ? (
						<button
							className="primary"
							type="button"
							disabled={busy}
							onClick={() => void compare()}
						>
							{t("findOriginal")}
						</button>
					) : (
						<>
							<strong>
								<bdi>{list.organization}</bdi>
							</strong>
							{list.records.map((r) => (
								<button
									type="button"
									key={r.id}
									disabled={busy}
									onClick={() => void compare(r)}
								>
									{t("pdfCompare")} · <bdi>{r.name}</bdi> · <bdi>{r.id}</bdi>
								</button>
							))}
						</>
					)}
				</div>
			)}
			<output
				data-result={busy ? "" : status}
				aria-live="polite"
				aria-atomic="true"
			>
				{busy
					? `${t("working")} ${ledger ? `#${ledger}` : ""}`
					: status && (
							<>
								<span aria-hidden="true">
									{["verifiedReport", "pdfSame"].includes(status) ? "✓ " : "ⓘ "}
								</span>
								<strong>{t(status)}</strong>
								{chosen && <small dir="ltr">{chosen}</small>}
							</>
						)}
			</output>
			{result && (
				<dl>
					{(["integrity", "chain", "complete", "calculated"] as const).map(
						(k) => (
							<div key={k}>
								<dt>{t(`check_${k}`)}</dt>
								<dd>
									<span aria-hidden="true">{result[k] ? "✓ " : "— "}</span>
									{t(result[k] ? "checked" : "unverified")}
								</dd>
							</div>
						),
					)}
				</dl>
			)}
			<p>{t("phaseGuide")}</p>
			<p>{pdf ? t("pdfLimits") : t("fileHelp")}</p>
			<p>{t("reportLimit")}</p>
			{result?.bundle && status !== "invalidReport" && (
				<Document bundle={result.bundle} t={t} link="" />
			)}
		</section>
	);
}
