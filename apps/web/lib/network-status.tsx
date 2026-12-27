import { useEffect, useState } from "react";
import { Icon, type Text } from "./marks";
export function NetworkStatus({ t, org }: { t: Text; org: string }) {
	const [contract, setContract] = useState<string | null>(null);
	const [state, setState] = useState("networkChecking");
	useEffect(() => {
		let current = true;
		const controller = new AbortController();
		async function refresh() {
			try {
				const response = await fetch(
					`/api/v1/testnet?org=${encodeURIComponent(org)}`,
					{
						cache: "no-store",
						signal: AbortSignal.any([
							controller.signal,
							AbortSignal.timeout(26000),
						]),
					},
				);
				const data = response.ok ? await response.json() : null;
				const ok = data?.connected === true;
				if (current)
					setContract(
						ok && /^C[A-Z2-7]{55}$/.test(data.contract) ? data.contract : null,
					);
				if (current)
					setState(
						data?.historical
							? "historicalEvidence"
							: ok
								? "networkConnected"
								: "networkUnknown",
					);
			} catch {
				if (current) {
					setContract(null);
					setState("networkUnknown");
				}
			}
		}
		void refresh();
		const timer = setInterval(refresh, 60000);
		return () => {
			current = false;
			controller.abort();
			clearInterval(timer);
		};
	}, [org]);
	return (
		<output className="networkStatus" data-network={state}>
			<Icon
				name={state === "networkConnected" ? "network" : "pending"}
				size={15}
			/>
			<bdi dir="ltr">Stellar Testnet</bdi> · {t(state)}
			{contract ? (
				<a
					href={`https://stellar.expert/explorer/testnet/contract/${contract}`}
					target="_blank"
					rel="noopener noreferrer"
					dir="auto"
				>
					{t("contractVerified")} ·{" "}
					<bdi dir="ltr">
						{contract.slice(0, 5)}…{contract.slice(-5)} ↗
					</bdi>
				</a>
			) : (
				state !== "networkChecking" && <span>{t("contractUnverified")}</span>
			)}
		</output>
	);
}
