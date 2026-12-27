import { Comparison } from "./comparison";
import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import type { scanView } from "../../../packages/db/src/scan";
import type { Text } from "./marks";
import { money } from "./dashboard";
export function Evidence({
	view,
	id,
	org,
	ledger,
	reviewer,
	t,
}: {
	view: Awaited<ReturnType<typeof scanView>>;
	id: string;
	org: string;
	ledger: number;
	reviewer: boolean;
	t: Text;
}) {
	const { latest, good, rows, page } = view,
		cp = latest?.checkpoint;
	const active = latest?.state === "running" || latest?.state === "queued";
	const router = useRouter();
	const [paused, pause] = useState(false);
	const [busy, setBusy] = useState(false),
		[error, setError] = useState("");
	const request = useRef("");
	// biome-ignore lint/correctness/useExhaustiveDependencies: New jobs and completed pages restart the inactivity timeout.
	useEffect(() => {
		pause(false);
		if (
			!active &&
			(!good?.id || good.blocked || good.id === view.snapshot?.job)
		)
			return;
		// Abandoned demo tabs must not keep a sleeping database awake indefinitely.
		const timer = setInterval(() => {
			if (!document.hidden) router.refresh();
		}, 5000);
		const stop = setTimeout(() => {
			clearInterval(timer);
			pause(true);
		}, 180000);
		return () => {
			clearInterval(timer);
			clearTimeout(stop);
		};
	}, [
		active,
		latest?.id,
		latest?.pages,
		router,
		good?.blocked,
		good?.id,
		view.snapshot?.job,
	]);
	async function start() {
		if (busy) return;
		setBusy(true);
		setError("");
		try {
			const { nonce } = await (
				await fetch("/api/v1", { cache: "no-store" })
			).json();
			const body = new FormData();
			request.current ||= crypto.randomUUID();
			body.set("action", active ? "scan.cancel" : "scan");
			body.set("id", id);
			body.set("org", org);
			body.set("request", active && latest ? latest.id : request.current);
			const response = await fetch("/api/v1", {
				method: "POST",
				headers: { "x-csrf": nonce },
				body,
			});
			if (!response.ok) {
				setError(
					response.status === 429
						? "limited"
						: response.status === 403
							? "denied"
							: "error",
				);
				return;
			}
			window.location.assign(`/campaigns/${id}`);
		} catch {
			setError("error");
		} finally {
			setBusy(false);
		}
	}
	return (
		<section className="paymentScan" aria-label={t("paymentHistory")}>
			<div className="deskHead">
				<h2>{t("paymentHistory")}</h2>
				{reviewer && (!active || latest?.mine) && (
					<button
						type="button"
						className={active ? "" : "primary"}
						disabled={busy}
						onClick={start}
					>
						{t(active ? "cancel" : "scanPayments")}
					</button>
				)}
			</div>
			<output aria-live="polite">
				{error ? t(error) : latest ? t(`scan_${latest.state}`) : t("scanEmpty")}
			</output>
			{paused && (
				<button type="button" onClick={() => router.refresh()}>
					{t("scanRefresh")}
				</button>
			)}
			{good?.blocked && <output>{t("snapshotBlocked")}</output>}
			{cp && (
				<p>
					{t("coverageLabel")}{" "}
					<bdi dir="ltr">
						#{ledger} → #{cp.last.sequence} / #{cp.target.sequence}
					</bdi>{" "}
					·{" "}
					{latest?.state === "complete" &&
						t(cp.final ? "scanFinal" : "scanProvisional")}{" "}
					{active && (
						<progress
							aria-label={t("coverageLabel")}
							value={Math.max(0, cp.last.sequence - ledger)}
							max={Math.max(1, cp.target.sequence - ledger)}
						/>
					)}
				</p>
			)}
			{good && (
				<p>
					<small>{t("storedEvidence")}</small>
					{t("lastScan")}{" "}
					<bdi dir="ltr">
						{new Date(good.finished).toISOString()} · #
						{good.checkpoint.last.sequence}
					</bdi>
				</p>
			)}
			{latest && latest.state !== "complete" && <p>{t("scanCaution")}</p>}
			{latest?.state === "complete" && !rows.length && !page && (
				<p>{t("noOps")}</p>
			)}
			{view.snapshot ? (
				<Comparison
					key={view.snapshot.job}
					snapshot={view.snapshot}
					previous={latest?.id !== view.snapshot.job}
					t={t}
				/>
			) : (
				good && <p>{t("unverified")}</p>
			)}
			{rows.map(({ evidence: e }) => (
				<article key={e.id}>
					<strong dir="ltr">
						{money(e.amountStroops)} {e.asset === "native" ? "XLM" : e.asset}
					</strong>
					{e.unlisted && <span>{t("unlisted")}</span>}
					{e.wrongAsset && <span>{t("otherAsset")}</span>}
					<div dir="ltr">
						{e.source} → {e.destination}
					</div>
					<small dir="ltr">
						ID {e.id} · #{e.ledger} · {e.closedAt}
					</small>
					<a
						dir="ltr"
						href={`https://stellar.expert/explorer/testnet/tx/${e.tx}`}
					>
						{e.tx} ↗
					</a>
				</article>
			))}
			<div className="actions">
				{page > 0 && <a href={`?evidence=${page - 1}`}>{t("scanPrev")}</a>}
				{(rows[0]?.total ?? 0) > (page + 1) * 25 && (
					<a href={`?evidence=${page + 1}`}>{t("scanNext")}</a>
				)}
			</div>
		</section>
	);
}
