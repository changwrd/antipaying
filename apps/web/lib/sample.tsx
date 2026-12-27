"use client";
import { Landing } from "./landing";
import { Icon, type Text } from "./marks";
import { useState, useRef } from "react";
import fixture from "../../../tests/fixtures/v2-ten.json";
import four from "../../../tests/fixtures/v2.json";
import { freezePlan, TESTNET } from "../../../packages/domain/src/plan";
import {
	reconcile,
	type Operation,
} from "../../../packages/domain/src/reconcile";
import { xlm } from "../../../packages/domain/src/validation";
const { wallets } = four;
const plan = freezePlan(fixture.plan);
const payments = [1, 2, 3, 4, 5, 6, 7, 8, 8, 10, 11].map((to, i) => ({
	network: TESTNET,
	source: plan.sender,
	destination: wallets[to - 1] || "",
	kind: "payment",
	ledger: 2,
	id: String(i + 1),
	successful: true,
	asset: to === 10 ? `USD:${wallets[13]}` : "native",
	amountStroops: String((to === 7 ? 60n : to === 11 ? 25n : 100n) * 10000000n),
})) satisfies Operation[];
// Explicitly synthetic boundaries. These values never leave the sample view as evidence.
function simulation() {
	const result = reconcile(plan, payments, {
		network: TESTNET,
		history: "complete",
		approval: {
			sequence: 1,
			closedAt: "2030-01-01T00:00:00.000Z",
			hash: "1".repeat(64),
		},
		cutoff: { sequence: 2, closedAt: plan.deadline, hash: "2".repeat(64) },
	});
	if (result.status !== "final") throw Error("Invalid sample");
	return result;
}
const { rows, totals, unlistedPayments } = simulation();
const format = (s: string) => xlm(BigInt(s)).replace(/\.0+$/, "");
const csv = `${[
	"obligation_id,approved,received,credited,outstanding,excess,wrong_asset",
	...rows.map((r) =>
		[
			r.id,
			format(r.amountStroops),
			format(r.received),
			format(r.credited),
			format(r.outstanding),
			format(r.excess),
			String(r.wrongAsset),
		].join(","),
	),
].join("\r\n")}\r\n`;
export function Sample({
	demo,
	t,
	lang,
}: {
	demo: boolean;
	t: Text;
	lang: string;
}) {
	const [filter, setFilter] = useState("");
	const [search, setSearch] = useState("");
	const [exceptions, only] = useState(false);
	const [comparison, compare] = useState("");
	const [selected, select] = useState<(typeof rows)[number]>();
	const dialog = useRef<HTMLDialogElement>(null);
	const file = useRef<HTMLInputElement>(null);
	const attempt = useRef(0);
	const number = new Intl.NumberFormat(lang, { maximumFractionDigits: 7 });
	const amount = (n: string) => number.format(BigInt(n) / 10000000n);
	const pct = Number(
		(BigInt(totals.credited) * 100n) / BigInt(totals.approved),
	);
	const state = (r: (typeof rows)[number]) =>
		r.wrongAsset ? "wrong" : r.status;
	const outside = unlistedPayments.filter((p) =>
		p.destination.toLowerCase().includes(search.trim().toLowerCase()),
	);
	const visible = demo
		? rows.filter(
				(r) =>
					(!filter || state(r) === filter) &&
					(!exceptions || state(r) !== "matched") &&
					[r.id, r.destination].some((val) =>
						val.toLowerCase().includes(search.trim().toLowerCase()),
					),
			)
		: rows.filter((_, i) => [0, 6, 7].includes(i));
	function reset() {
		setFilter("");
		setSearch("");
		only(false);
		compare("");
		attempt.current++;
		if (file.current) file.current.value = "";
	}
	async function check(f?: File) {
		const id = ++attempt.current;
		compare("");
		if (!f) return;
		try {
			const same = f.size <= 102400 && (await f.text()) === csv;
			if (id === attempt.current) compare(same ? "equal" : "different");
		} catch {
			if (id === attempt.current) compare("invalid");
		}
	}
	const summary = (
		<div className="metrics">
			{(
				[
					["budget", totals.approved],
					["sentX", totals.sent],
					["credited", totals.credited],
					["outstanding", totals.outstanding],
				] as const
			).map(([key, val]) => (
				<div key={key}>
					<span>{t(key)}</span>
					<bdi dir="ltr">
						{amount(val)} <small>XLM</small>
					</bdi>
				</div>
			))}
		</div>
	);
	const status = (r: (typeof rows)[number]) => (
		<span className={`badge ${state(r)}`}>
			<Icon name={state(r)} size={15} />
			{t(state(r))}
		</span>
	);
	const ledger = (
		<>
			<table className="auditTable">
				<thead>
					<tr>
						<th>{t("recipient")}</th>
						<th>{t("expected")}</th>
						<th>{t("received")}</th>
						{demo && <th>{t("credited")}</th>}
						<th>{t("status")}</th>
						<th aria-label={t("details")} />
					</tr>
				</thead>
				<tbody>
					{visible.map((r) => (
						<tr key={r.id}>
							<td>
								<button
									type="button"
									onClick={() => {
										select(r);
										dialog.current?.showModal();
									}}
									aria-haspopup="dialog"
									aria-label={`${t("details")} ${r.id}`}
								>
									<bdi>{r.id}</bdi>
									<bdi dir="ltr">
										{r.destination.slice(0, 6)}…{r.destination.slice(-5)}
									</bdi>
								</button>
							</td>
							<td data-label={t("expected")}>
								<bdi dir="ltr">{amount(r.amountStroops)} XLM</bdi>
							</td>
							<td data-label={t("received")}>
								<bdi dir="ltr">{amount(r.received)} XLM</bdi>
							</td>
							{demo && (
								<td data-label={t("credited")}>
									<bdi dir="ltr">{amount(r.credited)} XLM</bdi>
								</td>
							)}
							<td>{status(r)}</td>
							<td>
								<Icon name="next" size={16} />
							</td>
						</tr>
					))}
				</tbody>
			</table>
			{!visible.length && (
				<p className="noRows" aria-live="polite">
					{t("empty")}
				</p>
			)}
			<dialog className="drawer" ref={dialog} aria-labelledby="detailTitle">
				<div className="between">
					<h2 id="detailTitle">{t("details")}</h2>
					<button
						type="button"
						aria-label={t("close")}
						onClick={() => dialog.current?.close()}
					>
						<Icon name="close" />
					</button>
				</div>
				{selected && (
					<>
						<div className="between">
							<bdi>{selected.id}</bdi>
							{status(selected)}
						</div>
						<p dir="ltr">{selected.destination}</p>
						{(
							[
								["expected", selected.amountStroops],
								["received", selected.received],
								["credited", selected.credited],
								["outstanding", selected.outstanding],
								["excess", selected.excess],
							] as const
						).map(([k, n]) => (
							<div key={k} className="line">
								{t(k)}
								<bdi dir="ltr">{amount(n)} XLM</bdi>
							</div>
						))}
						<h3>{t("evidence")}</h3>
						{payments
							.filter((p) => p.destination === selected.destination)
							.map((p) => (
								<div key={p.id}>
									<div className="line">
										<bdi>#{p.id}</bdi>
										<bdi dir="ltr">
											{amount(p.amountStroops)}{" "}
											{p.asset === "native" ? "XLM" : p.asset.split(":")[0]}
										</bdi>
									</div>
									{p.asset.includes(":") && (
										<p>
											{t("assetIssuer")}{" "}
											<bdi dir="ltr">{p.asset.split(":")[1]}</bdi>
										</p>
									)}
								</div>
							))}
						<p>{t("evidenceText")}</p>
					</>
				)}
			</dialog>
		</>
	);
	const tag = (
		<span className="sim">
			<i />
			{t("simulation")}
		</span>
	);
	const progress = (
		<div className="coverage">
			<div className="between">
				<span>{t("coverage")}</span>
				<strong dir="ltr">{pct}%</strong>
			</div>
			<progress value={pct} max={100} aria-label={t("coverage")} />
		</div>
	);
	if (!demo)
		return (
			<Landing t={t}>
				<section className="preview">
					<div className="between">
						<div className="titleGroup">
							<Icon name="ledger" size={21} />
							<h2>{t("previewTitle")}</h2>
							{tag}
						</div>
						<a href="/demo">
							{t("full")}
							<Icon name="arrow" />
						</a>
					</div>
					{summary}
					{progress}
					{ledger}
				</section>
			</Landing>
		);
	return (
		<>
			<a href="/" className="backLink">
				<Icon name="back" />
				{t("home")}
			</a>
			<a className="btn" href="/demo/workspace">
				{t("guestExplore")}
			</a>
			<div className="between auditTitle">
				<div className="titleGroup">
					<h1>{t("sampleTitle")}</h1>
					{tag}
				</div>
				<div className="buttons">
					<button className="btn plain" type="button" onClick={reset}>
						<Icon name="reset" />
						{t("clear")}
					</button>
					<a
						className="btn"
						href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`}
						download="simulation.csv"
					>
						<Icon name="export" />
						{t("exportCsv")}
					</a>
				</div>
			</div>
			<p>
				{t("campaignLabel")} · <bdi dir="ltr">AP–G10</bdi>
			</p>
			<section className="panel">
				{summary}
				<div className="progressLine">
					{progress}
					<span>
						{t("excess")} <bdi dir="ltr">{amount(totals.excess)} XLM</bdi>
					</span>
					<span>
						{t("unlisted")} <bdi dir="ltr">{amount(totals.unlisted)} XLM</bdi>
					</span>
				</div>
			</section>
			<div className="between controls">
				<h2>
					{t("scheduled")}{" "}
					<small>
						<bdi dir="ltr">
							{number.format(visible.length)} / {number.format(rows.length)}
						</bdi>
					</small>
				</h2>
				<div className="buttons">
					<label className="searchBox">
						<Icon name="search" />
						<input
							aria-label={t("search")}
							type="search"
							placeholder={t("searchHint")}
							value={search}
							onChange={(e) => setSearch(e.target.value)}
						/>
					</label>
					<div className="statusFilter">
						<Icon name="filter" />
						<select
							aria-label={t("search")}
							value={filter}
							onChange={(e) => setFilter(e.target.value)}
						>
							<option value="">{t("all")}</option>
							{[
								"matched",
								"partial",
								"overpaid",
								"missing",
								"wrong",
								"unlisted",
							].map((k) => (
								<option key={k} value={k}>
									{t(k)}
								</option>
							))}
						</select>
					</div>
					<label className="toggle">
						<input
							type="checkbox"
							checked={exceptions}
							onChange={(e) => only(e.target.checked)}
						/>
						{t("exceptions")}
					</label>
				</div>
			</div>
			{((exceptions && !filter) || filter === "unlisted") &&
				outside.map((p) => (
					<details className="outside" key={p.destination}>
						<summary>
							{t("outside")} <bdi dir="ltr">{amount(p.amountStroops)} XLM</bdi>
						</summary>
						<p dir="ltr">{p.destination}</p>
						{payments
							.filter(
								(op) =>
									op.destination === p.destination && op.asset === "native",
							)
							.map((op) => (
								<div key={op.id} className="line">
									<span>
										{t("evidence")} <bdi>#{op.id}</bdi>
									</span>
									<bdi dir="ltr">{amount(op.amountStroops)} XLM</bdi>
								</div>
							))}
						<p>{t("evidenceText")}</p>
					</details>
				))}
			{(filter !== "unlisted" || !outside.length) && ledger}
			<section className="compare">
				<div>
					<h2>{t("compare")}</h2>
					<p>{t("compareHint")}</p>
					{comparison && (
						<p aria-live="polite">
							<strong>{t(comparison)}</strong>
						</p>
					)}
				</div>
				<label className="uploadZone">
					<Icon name="upload" />
					{t("chooseCsv")}
					<input
						type="file"
						ref={file}
						accept=".csv"
						onChange={(e) => {
							void check(e.target.files?.[0]);
							e.target.value = "";
						}}
					/>
				</label>
			</section>
			<div className="explain">
				<Icon name="shield" />
				<p>{t("evidenceText")}</p>
			</div>
		</>
	);
}
