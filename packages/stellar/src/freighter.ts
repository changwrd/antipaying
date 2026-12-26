import { TESTNET } from "../../domain/src/network.js";
import { address as validate } from "../../domain/src/validation.js";
export interface Extension {
	isConnected(): Promise<{ isConnected: boolean }>;
	getNetwork(): Promise<{ networkPassphrase: string; error?: unknown }>;
	getAddress(): Promise<{ address: string; error?: unknown }>;
	requestAccess(): Promise<{ address: string; error?: unknown }>;
	signMessage(
		message: string,
		opts: { address: string; networkPassphrase: string },
	): Promise<{
		signerAddress: string;
		signedMessage: string | Uint8Array | null;
		error?: unknown;
	}>;
}
export class WalletError extends Error {}
export async function bounded<T>(operation: Promise<T>, ms = 8000) {
	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		return await Promise.race([
			operation,
			new Promise<never>((_, reject) => {
				timer = setTimeout(() => reject(new WalletError("walletFailure")), ms);
			}),
		]);
	} finally {
		clearTimeout(timer);
	}
}
async function checkNetwork(api: Extension) {
	const network = await bounded(api.getNetwork());
	if (network.error) throw new WalletError("walletFailure");
	if (network.networkPassphrase !== TESTNET)
		throw new WalletError("wrongNetwork");
}
export async function checkWallet(api: Extension, address: string) {
	await checkNetwork(api);
	const current = await bounded(api.getAddress());
	if (current.error || current.address !== address)
		throw new WalletError("walletChanged");
}
export async function connectWallet(api: Extension) {
	if (!(await bounded(api.isConnected())).isConnected)
		throw new WalletError("walletMissing");
	await checkNetwork(api);
	const response = await bounded(api.requestAccess(), 90000);
	if (response.error || !response.address)
		throw new WalletError("walletRejected");
	validate(response.address, "wallet");
	await checkWallet(api, response.address);
	return response.address;
}
export async function signProof(
	api: Extension,
	address: string,
	message: string,
) {
	await checkWallet(api, address);
	const result = await bounded(
		api.signMessage(message, { address, networkPassphrase: TESTNET }),
		110000,
	);
	if (result.error || !result.signedMessage)
		throw new WalletError("walletRejected");
	if (result.signerAddress !== address) throw new WalletError("walletChanged");
	await checkWallet(api, address);
	return typeof result.signedMessage === "string"
		? result.signedMessage
		: btoa(String.fromCharCode(...result.signedMessage));
}
