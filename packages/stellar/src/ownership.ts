import { Keypair, Networks } from "@stellar/stellar-sdk";
import { validAddress } from "./index.js";
export function ownershipMessage(fields: {
	origin: string;
	person: string;
	org: string;
	address: string;
	nonce: string;
	expires: Date;
}) {
	return [
		"Antipaying wallet ownership v1",
		"Proof of key control only. No payment or approval.",
		`Site: ${fields.origin}`,
		`User: ${fields.person}`,
		`Organization: ${fields.org}`,
		`Network: ${Networks.TESTNET}`,
		`Wallet: ${fields.address}`,
		`Nonce: ${fields.nonce}`,
		`Expires: ${fields.expires.toISOString()}`,
	].join("\n");
}
export function verifyOwnership(
	address: string,
	message: string,
	signature: string,
) {
	if (!validAddress(address) || !/^[A-Za-z0-9+/]{86}==$/.test(signature))
		return false;
	const bytes = Buffer.from(signature, "base64");
	try {
		return (
			bytes.toString("base64") === signature &&
			Keypair.fromPublicKey(address).verifyMessage(message, bytes)
		);
	} catch {
		return false;
	}
}
