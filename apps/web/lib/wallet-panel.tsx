import { useCallback, useEffect, useState, useRef } from "react";
import {
	bounded,
	connectWallet,
	signProof,
	checkWallet,
	WalletError,
} from "../../../packages/stellar/src/freighter";
import { TESTNET } from "../../../packages/domain/src/network";
import { Icon, type Text } from "./marks";
const extension = async () => (await import("@stellar/varial-sdk")).default;
const short = (address: string) =>
	`${address.slice(0, 7)}…${address.slice(-6)}`;
async function request(
	org: string,
	address: string,
	action: string,
	signature = "",
) {
	const signal = AbortSignal.timeout(30000);
	const csrf = await fetch("/api/v1", { signal, cache: "no-store" });
	const { nonce } = await csrf.json();
	const body = new FormData();
	for (const [k, v] of Object.entries({
		org,
		address,
		action: `wallet.${action}`,
		network: TESTNET,
		signature,
	}))
		body.set(k, v);
	const response = await fetch("/api/v1", {
		method: "POST",
		signal,
		headers: { "x-csrf": nonce },
		body,
	});
	if (action === "balance" && response.status === 503)
		throw new WalletError("balanceUnknown");
	if (!response.ok)
		throw new WalletError(
			response.status === 429
				? "limited"
				: response.status === 409
					? "walletRetry"
					: "walletFailure",
		);
	return response.json();
}
export function WalletPanel({
	org,
	linked,
	trusted,
	t,
}: {
	org: string;
	linked: string | null;
	trusted: string | null;
	t: Text;
}) {
	const [address, setAddress] = useState("");
	const [verified, setVerified] = useState(linked);
	const [balance, setBalance] = useState<string | null>();
	const [notice, setNotice] = useState("");
	const [busy, setBusy] = useState(false);
	const running = useRef(false);
	const clear = useCallback(() => {
		setAddress("");
		setBalance(undefined);
	}, []);
	const fail = useCallback(
		(error: unknown) => {
			const key =
				error instanceof WalletError ? error.message : "walletFailure";
			if (["walletChanged", "wrongNetwork"].includes(key)) clear();
			setNotice(key);
		},
		[clear],
	);
	async function run(task: () => Promise<void>) {
		if (running.current) return;
		running.current = true;
		setBusy(true);
		setNotice("");
		try {
			await task();
		} catch (error) {
			fail(error);
		} finally {
			running.current = false;
			setBusy(false);
		}
	}
	useEffect(() => {
		if (!address) return;
		let active = true,
			checking = false;
		async function monitor() {
			if (checking) return;
			checking = true;
			try {
				await checkWallet(await extension(), address);
			} catch (error) {
				if (active) {
					clear();
					fail(error);
				}
			} finally {
				checking = false;
			}
		}
		const timer = setInterval(monitor, 4000);
		window.addEventListener("focus", monitor);
		return () => {
			active = false;
			clearInterval(timer);
			window.removeEventListener("focus", monitor);
		};
	}, [address, clear, fail]);
	async function loadBalance(key: string) {
		setBalance(undefined);
		const info = await request(org, key, "balance");
		setBalance(info.balance);
	}
	async function connect() {
		const key = await connectWallet(await extension());
		setAddress(key);
		setBalance(undefined);
		await loadBalance(key);
	}
	async function verify() {
		const api = await extension();
		await checkWallet(api, address);
		const { message } = await request(org, address, "challenge");
		const signature = await signProof(api, address, message);
		await request(org, address, "verify", signature);
		setVerified(address);
	}
	async function disconnect() {
		clear();
		try {
			if ((await bounded((await extension()).disconnect())).error)
				throw Error();
		} catch {
			throw new WalletError("disconnectHint");
		}
	}
	async function remove() {
		if (!verified) return;
		await request(org, verified, "remove");
		setVerified(null);
	}
	return (
		<section className="walletBar" aria-label="Freighter">
			<div>
				<Icon name="purse" size={21} />
				<strong>Freighter</strong>
				{address && (
					<>
						<span>
							{t("networkConnected")} · <bdi>Testnet</bdi>
						</span>
						<button
							type="button"
							className="walletCopy"
							title={address}
							aria-label={`${t("copyAddress")} ${address}`}
							onClick={() =>
								run(async () => {
									await navigator.clipboard.writeText(address);
									setNotice("walletCopied");
								})
							}
						>
							<bdi dir="ltr">{short(address)}</bdi>
							<Icon name="copy" size={16} />
						</button>
						<span>
							{t("walletBalance")}{" "}
							<bdi dir="ltr">
								{balance === undefined
									? "—"
									: balance === null
										? t("noAccountXlm")
										: `${balance} XLM`}
							</bdi>
						</span>
						<button
							type="button"
							disabled={busy}
							onClick={() => run(() => loadBalance(address))}
						>
							{t("refreshXlm")}
						</button>
					</>
				)}
				<button
					type="button"
					disabled={busy}
					className={!address ? "walletPrimary" : ""}
					onClick={() => run(address ? disconnect : connect)}
				>
					{t(address ? "walletDisconnect" : "walletConnect")}
				</button>
			</div>
			{trusted && (
				<div>
					<strong>{t("approvalOwner")}</strong>
					<bdi title={trusted} dir="ltr">
						{short(trusted)}
					</bdi>
				</div>
			)}
			{address &&
				((verified && address !== verified) ||
					(trusted && address !== trusted)) && (
					<p role="alert">{t("proofMismatch")}</p>
				)}
			{verified && (
				<div>
					<Icon name="shield" />
					<strong>{t("proofSaved")}</strong>
					<bdi dir="ltr" title={verified}>
						{short(verified)}
					</bdi>
					<button type="button" disabled={busy} onClick={() => run(remove)}>
						{t("walletRemove")}
					</button>
				</div>
			)}
			{address && verified !== address && (
				<div>
					<strong>{t("proofMissing")}</strong>
					{!verified && (
						<>
							<span>{t("proofHelp")}</span>
							<button
								type="button"
								className="walletPrimary"
								disabled={busy}
								onClick={() => run(verify)}
							>
								{t("walletSign")}
							</button>
						</>
					)}
				</div>
			)}
			{(notice || busy) && <output>{t(busy ? "working" : notice)}</output>}
		</section>
	);
}
