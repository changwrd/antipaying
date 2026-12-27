import { useState, Fragment } from "react";
import type { scanView } from "../../../packages/db/src/scan";
import type { Text } from "./marks";
import { money } from "./dashboard";
type Snapshot = NonNullable<Awaited<ReturnType<typeof scanView>>["snapshot"]>;
const columns = ["expected", "received", "credited", "outstanding", "excess"];
export function Comparison({
	snapshot,
	previous,
	t,
}: {
	snapshot: Snapshot;
	previous: boolean;
	t: Text;
}) {
	const [query, search] = useState(""),
		[filter, select] = useState("all"),
		[only, exceptions] = useState(false),
		[open, expand] = useState("");
	const { report, operations } = snapshot,
		{ totals } = report;
	const points = Number(
		(BigInt(totals.credited) * 10000n) / BigInt(totals.approved),
	);
	const groups = new Map<string, typeof operations>();
	for (const op of operations) {
		const group = groups.get(op.destination) ?? [];
		group.push(op);
		groups.set(op.destination, group);
	}
	const scheduled = new Set(report.rows.map((r) => r.destination));
	const extra = new Map(
		report.unlistedPayments.map((r) => [r.destination, r.amountStroops]),
	);
	const rows = [
		...report.rows,
		...Array.from(groups, ([destination, ops]) => ({
			destination,
			id: t("unlisted"),
			amountStroops: "0",
			received: extra.get(destination) ?? "0",
			credited: "0",
			outstanding: "0",
			excess: "0",
			status: "unlisted",
			wrongAsset: ops.some((o) => o.asset !== "native"),
		})).filter((r) => !scheduled.has(r.destination)),
	];
	const visible = rows.filter(
		(r) =>
			(!only || r.status !== "matched" || r.wrongAsset) &&
			(filter === "all" ||
				filter === r.status ||
				(filter === "wrong" && r.wrongAsset)) &&
			`${r.id} ${r.destination}`
				.toLowerCase()
				.includes(query.trim().toLowerCase()),
	);
	return (
		<section className="comparison">
			<div className="deskHead">
				<h2>{t("previewTitle")}</h2>
				<strong>
					{t(report.status === "final" ? "scanFinal" : "scanProvisional")} ·{" "}
					<bdi>#{snapshot.cutoff}</bdi>
				</strong>
			</div>
			{previous && <output>{t("earlierResult")}</output>}
			<div className="liveTotals">
				{Object.entries(totals).map(([key, value]) => (
					<div key={key}>
						<small>
							{t(
								key === "approved" ? "budget" : key === "sent" ? "sentX" : key,
							)}
						</small>
						<bdi dir="ltr">
							{money(value)} <small>XLM</small>
						</bdi>
					</div>
				))}
			</div>
			<label>
				{t("coverage")} <bdi dir="ltr">{points / 100}%</bdi>
				<progress max={10000} value={points} />
			</label>
			<p>{t("creditRule")}</p>
			<div className="liveFilters">
				<label>
					{t("search")}
					<input
						type="search"
						value={query}
						onChange={(e) => search(e.target.value)}
					/>
				</label>
				<label>
					{t("status")}
					<select value={filter} onChange={(e) => select(e.target.value)}>
						{["all", ...new Set(rows.map((r) => r.status)), "wrong"].map(
							(k) => (
								<option key={k} value={k}>
									{t(k)}
								</option>
							),
						)}
					</select>
				</label>
				<label>
					<input
						type="checkbox"
						checked={only}
						onChange={(e) => exceptions(e.target.checked)}
					/>
					{t("exceptions")}
				</label>
			</div>
			<table>
				<caption>
					{t("recipient")} · XLM ({visible.length})
				</caption>
				<thead>
					<tr>
						{["recipient", ...columns, "status"].map((k) => (
							<th scope="col" key={k}>
								{t(k)}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{visible.map((r) => {
						const address = r.destination,
							ops = groups.get(address) ?? [],
							expanded = address === open;
						return (
							<Fragment key={address}>
								<tr>
									<th scope="row">
										<button
											type="button"
											aria-expanded={expanded}
											onClick={() => expand(expanded ? "" : address)}
										>
											{expanded ? "−" : "+"} <bdi>{r.id}</bdi>
											<small dir="ltr">
												{address.slice(0, 5)}…{address.slice(-5)}
											</small>
										</button>
									</th>
									{[
										r.amountStroops,
										r.received,
										r.credited,
										r.outstanding,
										r.excess,
									].map((val, i) => (
										<td key={columns[i]} data-label={t(columns[i] ?? "")}>
											<bdi dir="ltr">{money(val)}</bdi>
										</td>
									))}
									<td
										data-label={t("status")}
										data-finding={r.wrongAsset ? "wrong" : r.status}
									>
										<strong
											className={
												r.status === "matched" && !r.wrongAsset ? "" : "flag"
											}
										>
											{t(r.status)}
											{r.wrongAsset && ` · ${t("wrong")}`}
										</strong>
									</td>
								</tr>
								{expanded && (
									<tr>
										<td colSpan={7}>
											<bdi dir="ltr">{address}</bdi>
											{!ops.length && <p>{t("noOps")}</p>}
											{ops.map((o) => (
												<div key={o.id}>
													<strong dir="ltr">
														{money(o.amountStroops)}{" "}
														{o.asset === "native" ? "XLM" : o.asset}
													</strong>{" "}
													·{" "}
													<bdi dir="ltr">
														ID {o.id} · #{o.ledger} · {o.closedAt}
													</bdi>
													<a
														dir="ltr"
														href={`https://stellar.expert/explorer/testnet/tx/${o.tx}`}
													>
														{o.tx} ↗
													</a>
												</div>
											))}
										</td>
									</tr>
								)}
							</Fragment>
						);
					})}
				</tbody>
			</table>
			{!visible.length && <p>{t("empty")}</p>}
		</section>
	);
}
