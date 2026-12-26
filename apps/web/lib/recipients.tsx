import { useState, useRef } from "react";
import {
	address,
	stroops,
	type Row,
} from "../../../packages/domain/src/validation";
import { Icon, type Text } from "./marks";
import { money } from "./dashboard";

export function share(amount: bigint, budget: bigint) {
	if (!budget) return "—";
	const points = (amount * 10000n + budget / 2n) / budget;
	return `${points / 100n}.${String(points % 100n).padStart(2, "0")}%`;
}
export function CopyAddress({ value, t }: { value: string; t: Text }) {
	const [status, setStatus] = useState("");
	return (
		<>
			<button
				type="button"
				className="copyWallet"
				aria-label={t("copyAddress")}
				title={t("copyAddress")}
				onClick={async () => {
					try {
						await navigator.clipboard.writeText(value);
						setStatus("walletCopied");
					} catch {
						setStatus("error");
					}
					setTimeout(() => setStatus(""), 2200);
				}}
			>
				<Icon name="copy" size={15} />
			</button>
			<small aria-live="polite" dir="auto">
				{status && t(status)}
			</small>
		</>
	);
}
type Entry = { key: number; id: string; destination: string; amount: string };
function units(value: string) {
	try {
		return stroops(value);
	} catch {
		return 0n;
	}
}
function validWallet(value: string) {
	try {
		address(value, "destination");
		return true;
	} catch {
		return false;
	}
}
export function Recipients({
	initial,
	budget,
	sender,
	t,
}: {
	initial: readonly Row[];
	budget: string;
	sender: string;
	t: Text;
}) {
	const [rows, setRows] = useState<Entry[]>(() =>
		initial.map((r, key) => ({
			key,
			id: r.id,
			destination: r.destination,
			amount: money(r.amountStroops),
		})),
	);
	const serial = useRef(initial.length);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState("");
	const limit = units(budget),
		sum = rows.reduce((n, r) => n + units(r.amount), 0n),
		left = limit - sum;
	const ids = new Set<string>(),
		wallets = new Set([sender]);
	const errors = rows.map((r) => {
		const problem = !/^[A-Za-z0-9_-]{1,64}$/.test(r.id)
			? "idError"
			: !validWallet(r.destination)
				? "addressError"
				: ids.has(r.id) || wallets.has(r.destination)
					? "duplicateError"
					: !units(r.amount)
						? "decimalError"
						: "";
		ids.add(r.id);
		wallets.add(r.destination);
		return problem;
	});
	const csv = [
		"obligation_id,destination,amount",
		...rows.map((r) => [r.id, r.destination, r.amount].join(",")),
	].join("\r\n");
	const valid =
		!loading &&
		!error &&
		rows.length > 0 &&
		!errors.some(Boolean) &&
		limit > 0n &&
		left === 0n &&
		validWallet(sender) &&
		csv.length <= 102400;
	async function load(file: File) {
		setLoading(true);
		setError("");
		try {
			if (file.size > 102400) {
				setError("fileLimit");
				return;
			}
			const { parse } = await import("csv-parse/browser/esm/sync");
			const records: string[][] = parse(
				new TextDecoder("utf-8", { fatal: true }).decode(
					await file.arrayBuffer(),
				),
				{ record_delimiter: ["\r\n", "\n"] },
			);
			const header = records.shift();
			if (
				header?.length !== 3 ||
				header.join(",") !== "obligation_id,destination,amount"
			)
				throw Error();
			if (!records.length || records.length + rows.length > 500) {
				setError("fileLimit");
				return;
			}
			const added = records.map(([id = "", destination = "", amount = ""]) => ({
				key: serial.current++,
				id,
				destination,
				amount,
			}));
			if (added.some((r) => /[\r\n]/.test(r.id + r.destination + r.amount)))
				throw Error();
			setRows((prev) => [...prev, ...added]);
		} catch {
			setError("csvError");
		} finally {
			setLoading(false);
		}
	}
	return (
		<div className="recipientEditor">
			<div className="downloadChoices">
				<a href="/api/template" download>
					{t("template")} ↓
				</a>
				<a href="/api/template?sample=1" download>
					{t("sampleDownload")} ↓
				</a>
			</div>
			<small>{t("sampleWarning")} · 1,000 XLM</small>
			<label>
				{t("csvAppend")}
				<span className="uploadZone">
					<Icon name="upload" />
					{loading ? t("working") : t("chooseCsv")}
					<input
						type="file"
						accept=".csv"
						disabled={loading}
						onChange={(e) => {
							const f = e.target.files?.[0];
							e.target.value = "";
							if (f) void load(f);
						}}
					/>
				</span>
			</label>
			<small>
				1–500 {t("rows")} · 100 KiB ·{" "}
				<bdi>obligation_id,destination,amount</bdi>
			</small>
			{error && (
				<div role="alert">
					{t(error)}{" "}
					<button type="button" onClick={() => setError("")}>
						{t("cancel")}
					</button>
				</div>
			)}
			{rows.map((r, i) => (
				<div className="recipientLine" key={r.key}>
					{(["id", "destination", "amount"] as const).map((field) => (
						<label key={field}>
							{field === "id" ? "ID" : field === "amount" ? "XLM" : t("wallet")}
							<input
								required
								disabled={loading}
								dir="ltr"
								autoComplete="off"
								maxLength={
									field === "id" ? 64 : field === "destination" ? 56 : 24
								}
								placeholder={
									field === "destination"
										? "G…"
										: field === "id"
											? `R${i + 1}`
											: "0.00"
								}
								inputMode={field === "amount" ? "decimal" : "text"}
								value={r[field]}
								onChange={(e) => {
									const value = e.target.value;
									setRows(
										rows.map((item) =>
											item.key === r.key ? { ...item, [field]: value } : item,
										),
									);
								}}
							/>
						</label>
					))}
					<div>
						<bdi dir="ltr">{share(units(r.amount), limit)}</bdi>
						{validWallet(r.destination) && (
							<CopyAddress value={r.destination} t={t} />
						)}
						<button
							type="button"
							disabled={loading}
							title={t("removeRecipient")}
							aria-label={`${t("removeRecipient")} ${i + 1}`}
							onClick={() => setRows(rows.filter((item) => item.key !== r.key))}
						>
							<Icon name="close" size={16} />
						</button>
					</div>
					{errors[i] && (
						<small className="rowIssue">
							#{i + 1} · {t(errors[i])}
						</small>
					)}
				</div>
			))}
			<button
				type="button"
				className="addRecipient"
				disabled={loading || rows.length >= 500}
				onClick={() =>
					setRows([
						...rows,
						{
							key: serial.current++,
							id: `R${serial.current}`,
							destination: "",
							amount: "",
						},
					])
				}
			>
				<Icon name="plus" />
				{t("addRecipient")}
			</button>
			<div className="allocationSummary" aria-live="polite">
				<span>
					{t("allocatedXlm")} <bdi dir="ltr">{money(String(sum))} XLM</bdi>
				</span>
				<span>
					{t(left < 0n ? "overBudget" : "remainingBudget")}{" "}
					<bdi dir="ltr">
						{!limit ? "—" : `${money(String(left < 0n ? -left : left))} XLM`}
					</bdi>
				</span>
			</div>
			{sender && !validWallet(sender) && (
				<small>
					{t("sender")} · {t("addressError")}
				</small>
			)}
			{budget && !limit && (
				<small>
					{t("budget")} · {t("decimalError")}
				</small>
			)}
			{csv.length > 102400 && <small>{t("fileLimit")}</small>}
			<input type="hidden" name="schedule" value={valid ? csv : ""} />
		</div>
	);
}
