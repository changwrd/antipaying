import {
	account,
	health,
	latestLedger,
	transaction,
} from "../dist/packages/stellar/src/index.js";
import { xlm } from "../dist/packages/domain/src/validation.js";
const network = await health();
const latest = await latestLedger();
console.log(
	"Testnet",
	network.status,
	"ledger",
	latest.sequence,
	"protocol",
	latest.protocolVersion,
);
const [address, hash] = process.argv.slice(2);
if (address) {
	const info = await account(address);
	console.log(
		"Account at ledger",
		info.latestLedger,
		info.exists ? `${xlm(info.stroops)} XLM` : "absent",
	);
}
if (hash) {
	const tx = await transaction(hash);
	console.log(
		"Transaction",
		tx.status,
		tx.ledger ?? `history ${tx.oldestLedger}-${tx.latestLedger}`,
	);
}
