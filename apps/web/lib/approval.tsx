import { useEffect, useRef, useState } from "react";
import { freezePlan, TESTNET } from "../../../packages/domain/src/plan";
import {
	bounded,
	checkWallet,
	WalletError,
} from "../../../packages/stellar/src/freighter";
import { money } from "./dashboard";
import type { Text } from "./marks";
import type { Data } from "./server";

type Detail = Extract<Data, { detail: unknown }>["detail"];
type Prepared = {
	hash: string;
	envelope: string;
	end: number;
	fee: string;
	salt: string;
	limit: string;
};
export function Approval({
	detail,
	org,
	t,
}: {
	detail: Detail;
	org: string;
	t: Text;
}) {
	const v = detail.version;
	const [quote, setQuote] = useState<{ fee: string; limit: string }>();
	const [ready, setReady] = useState<Prepared>();
	useEffect(() => {
		if (!ready) return;
		const expiry = setTimeout(
			() => {
				setReady(undefined);
				setNotice("staleQuote");
			},
			Math.max(0, ready.end * 1000 - Date.now()),
		);
		return () => clearTimeout(expiry);
	}, [ready]);
	const active = useRef(false);
	const [until, setUntil] = useState(v.pending_end ?? 0);
	const [now, setNow] = useState(0);
	useEffect(() => {
		if (!until) return;
		const tick = () => setNow(Math.floor(Date.now() / 1000));
		tick();
		const timer = setInterval(tick, 1000);
		return () => clearInterval(timer);
	}, [until]);
	const [busy, setBusy] = useState(false);
	const [notice, setNotice] = useState("");
	const [pending, setPending] = useState(v.pending_hash || "");
	const [held, setHeld] = useState<Omit<Prepared, "salt" | "envelope">>();
	useEffect(() => {
		if (!held) return;
		const timer = setTimeout(
			() => {
				setHeld(undefined);
				setRetry("");
				setNotice("checkLedger");
			},
			Math.max(0, held.end * 1000 - Date.now()),
		);
		return () => clearTimeout(timer);
	}, [held]);
	const [retry, setRetry] = useState("");
	async function post(action: string, hash = "", envelope = "") {
		const signal = AbortSignal.timeout(55000);
		const { nonce } = await (
			await fetch("/api/v1", { signal, cache: "no-store" })
		).json();
		const body = new FormData();
		for (const [k, val] of Object.entries({
			org,
			id: v.id,
			envelope,
			action: `approval.${action}`,
			hash,
		}))
			body.set(k, val);
		if (action === "submit") body.set("confirmation", `submit:${hash}`);
		const res = await fetch("/api/v1", {
			method: "POST",
			headers: { "x-csrf": nonce },
			body,
			signal,
		});
		if (!res.ok) {
			const problem = await res.json().catch(() => null);
			const known = [
				"approvalMfa",
				"approvalWallet",
				"approvalTrust",
				"approvalLock",
				"approvalSchedule",
				"historicalEvidence",
				"approvalRpc",
				"staleQuote",
			];
			throw new WalletError(
				res.status === 401
					? "sessionExpired"
					: res.status === 429
						? "limited"
						: known.includes(problem?.reason)
							? problem.reason
							: "approvalError",
			);
		}
		return res.json();
	}
	async function validate(p: Prepared, signed?: string) {
		const { inspect, signingLimit } = await import(
			"../../../packages/stellar/src/envelope"
		);
		const plan = freezePlan({
			version: 2,
			asset: "native",
			networkPassphrase: TESTNET,
			owner: v.owner_key,
			contractId: v.contract,
			sender: v.sender,
			campaignId: v.id,
			totalStroops: v.budget,
			deadline: new Date(v.deadline).toISOString(),
			rows: detail.rows,
			salt: p.salt,
		});
		const result = await inspect(
			plan,
			v.digest ?? "",
			signed ?? p.envelope,
			!!signed,
		);
		if (
			String(signingLimit(plan)) !== p.limit ||
			result.hash !== p.hash ||
			result.end !== p.end ||
			result.fee !== p.fee
		)
			throw Error();
	}
	function settle(p: { state: string }) {
		if (p.state === "confirmed") {
			window.location.reload();
			return true;
		}
		if (p.state !== "expired" && p.state !== "failed") return false;
		setRetry("");
		setHeld(undefined);
		setPending("");
		setNotice(p.state === "expired" ? "expiredApproval" : "approvalFailed");
		return true;
	}
	async function run(action: string) {
		if (busy || active.current || !v.owner_key) return;
		active.current = true;
		setBusy(true);
		setNotice("");
		try {
			if (action === "prepare") {
				setQuote(undefined);
				const p = await post(action);
				if (p.state === "feeLimit") {
					setQuote({ fee: p.fee, limit: p.limit });
					return;
				}
				if (p.state === "confirmed") return window.location.reload();
				if (p.state === "unknown") {
					setPending(p.hash);
					return;
				}
				await validate(p);
				setUntil(p.end);
				setReady(p);
				return;
			}
			if (action === "submit" && held && held.hash === pending && !retry) {
				if (Date.now() >= held.end * 1000) throw new WalletError("staleQuote");
				if (
					!window.confirm(
						[
							`${t("submitCommit")}?`,
							v.name,
							v.digest,
							pending,
							`${t("estimatedFee")} · ${money(held.fee)} XLM`,
							`${t("signingLimit")} · ${money(held.limit)} XLM`,
						].join("\n"),
					)
				)
					return;
				const api = (await import("@stellar/varial-sdk")).default;
				await checkWallet(api, v.owner_key);
				setHeld(undefined);
				const result = await post("submit", pending);
				if (settle(result)) return;
				if (result.status === "ERROR" || result.status === "TRY_AGAIN_LATER") {
					setNotice("rpcRejected");
					return;
				}
				setNotice(result.state === "pending" ? "ledgerPending" : "unresolved");
				// Poll reads only. The signed envelope is never sent a second time.
				for (const ms of [5000, 8000, 12000]) {
					await new Promise((resolve) => setTimeout(resolve, ms));
					if (settle(await post("check", pending))) return;
				}
				setNotice("unresolved");
				return;
			}
			if (action === "check") {
				const p = await post(action, pending);
				if (settle(p)) return;
				if (p.state === "held" && p.hash === pending) {
					setUntil(p.end);
					setHeld(p);
					setRetry("");
					setNotice("localOnly");
				} else {
					setHeld(undefined);
					setNotice("unresolved");
				}
				return;
			}
			if (action === "retry" && retry && pending) {
				if ((await post("signed", pending, retry)).state !== "held")
					throw Error();
				setRetry("");
				setNotice("localOnly");
				return;
			}
			if (!ready) return;
			if (action === "cancel") {
				await post(action, ready.hash);
				setReady(undefined);
				return;
			}
			if (action !== "sign") return;
			await validate(ready);
			if (
				!window.confirm(
					[
						t("feeConsent"),
						`Stellar Testnet · ${money(ready.fee)} XLM`,
						`${t("signingLimit")} · ${money(ready.limit)} XLM`,
					].join("\n"),
				)
			)
				return;
			const api = (await import("@stellar/varial-sdk")).default;
			await checkWallet(api, v.owner_key);
			await validate(ready);
			// Lock before handing a signable transaction to the wallet, even if the reply is lost.
			setPending(ready.hash);
			setReady(undefined);
			if (
				(await post("validate", ready.hash, ready.envelope)).state !== "pending"
			)
				throw Error();
			await checkWallet(api, v.owner_key);
			await validate(ready);
			const response = await bounded(
				api.signTransaction(ready.envelope, {
					address: v.owner_key,
					networkPassphrase: TESTNET,
				}),
				110000,
			);
			if (response.error || !response.signedTxXdr) {
				setReady(undefined);
				throw new WalletError("walletRejected");
			}
			if (response.signerAddress !== v.owner_key)
				throw new WalletError("walletChanged");
			await checkWallet(api, v.owner_key);
			await validate(ready, response.signedTxXdr);
			setHeld(ready);
			setRetry(response.signedTxXdr);
			if (
				(await post("signed", ready.hash, response.signedTxXdr)).state !==
				"held"
			)
				throw Error();
			setRetry("");
			setNotice("localOnly");
		} catch (e) {
			if (
				ready &&
				!pending &&
				action !== "sign" &&
				Date.now() >= ready.end * 1000
			) {
				setReady(undefined);
				setNotice("staleQuote");
				return;
			}
			setNotice(e instanceof WalletError ? e.message : "approvalError");
		} finally {
			active.current = false;
			setBusy(false);
		}
	}
	return (
		<section aria-busy={busy}>
			<h2>{t("simulateCommit")} · Stellar Testnet</h2>
			{(pending || ready) && until > 0 && now > 0 && (
				<p>
					{t("expiresAt")} <bdi dir="ltr">{Math.max(0, until - now)} s</bdi>
				</p>
			)}
			{pending && pending === v.pending_hash && !held && !notice && (
				<p>
					{t(
						v.pending_state === "pending"
							? "releaseUnsigned"
							: v.pending_state === "dispatched"
								? "ledgerPending"
								: v.pending_state === "blocked"
									? "blockedSignature"
									: "unresolved",
					)}
				</p>
			)}
			{!pending && !busy && !notice && <p>{t("unsigned")}</p>}
			<p>{t("dryRun")}</p>
			{quote && (
				<div aria-live="polite">
					<strong>{t("approvalFee")}</strong>
					<dl>
						<div>
							<dt>{t("estimatedFee")}</dt>
							<dd dir="ltr">{money(quote.fee)} XLM</dd>
						</div>
						<div>
							<dt>{t("signingLimit")}</dt>
							<dd dir="ltr">{money(quote.limit)} XLM</dd>
						</div>
					</dl>
				</div>
			)}
			{ready && (
				<dl>
					<div>
						<dt>{t("estimatedFee")}</dt>
						<dd dir="ltr">{money(ready.fee)} XLM</dd>
					</div>
					<div>
						<dt>{t("signingLimit")}</dt>
						<dd dir="ltr">{money(ready.limit)} XLM</dd>
					</div>
					<div>
						<dt>{t("expiresAt")}</dt>
						<dd dir="ltr">{new Date(ready.end * 1000).toISOString()}</dd>
					</div>
				</dl>
			)}
			{pending && (
				<p>
					{held && (
						<>
							{t("expiresAt")}{" "}
							<bdi dir="ltr">{new Date(held.end * 1000).toISOString()}</bdi>
							<br />
						</>
					)}
					{pending !== v.pending_hash &&
						!held &&
						!notice &&
						!busy &&
						t("unresolved")}{" "}
					<bdi dir="ltr" style={{ overflowWrap: "anywhere" }}>
						{pending}
					</bdi>
				</p>
			)}
			<div className="actions">
				{held && pending && !retry && (
					<button
						type="button"
						className="primary"
						disabled={busy}
						onClick={() => run("submit")}
					>
						{t("submitCommit")} · {money(held.fee)} XLM
					</button>
				)}
				{retry && (
					<button type="button" disabled={busy} onClick={() => run("retry")}>
						{t("retry")}
					</button>
				)}
				{(!held || retry) && (
					<button
						type="button"
						className="primary"
						disabled={busy}
						onClick={() => run(pending ? "check" : ready ? "sign" : "prepare")}
					>
						{t(
							pending ? "checkLedger" : ready ? "signLocal" : "simulateCommit",
						)}
					</button>
				)}
				{ready && (
					<button type="button" disabled={busy} onClick={() => run("cancel")}>
						{t("cancel")}
					</button>
				)}
			</div>
			<output>{notice && t(notice)}</output>
			{(notice === "sessionExpired" || notice === "approvalMfa") && (
				<a href="/sign-in">{t("login")}</a>
			)}
		</section>
	);
}
