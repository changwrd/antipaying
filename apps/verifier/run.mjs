import { readFileSync } from "node:fs";
import { verify } from "../../dist/packages/stellar/src/replay.js";
const [file, network, contract, owner, wasm, expected] = process.argv.slice(2);
if (
	!file ||
	network !== "testnet" ||
	!contract ||
	!owner ||
	!/^[0-9a-f]{64}$/.test(wasm ?? "")
) {
	console.error(
		"Usage: npm run verify -- file.json testnet CONTRACT OWNER WASM_SHA256 [REPORT_SHA256]",
	);
	process.exitCode = 2;
} else
	try {
		const result = await verify(
			readFileSync(file, "utf8"),
			expected,
			undefined,
			{ network: "Test SDF Network ; September 2015", contract, owner, wasm },
		);
		const { bundle, ...checks } = result;
		console.log(checks);
		process.exitCode = result.complete
			? 0
			: result.status === "invalidReport"
				? 1
				: 2;
	} catch {
		console.error("Cannot read package");
		process.exitCode = 2;
	}
