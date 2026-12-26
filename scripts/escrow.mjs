import { escrow } from "./recovery.mjs";
try {
	const input = [];
	for await (const chunk of process.stdin) input.push(chunk);
	const pass = Buffer.from(
		Buffer.concat(input).toString("ascii").trim(),
		"base64",
	);
	try {
		escrow(process.argv[2], pass);
	} finally {
		pass.fill(0);
	}
	console.log("Recovery key operation completed");
} catch {
	console.error(
		"Escrow failed. Check the password, source and non-overwrite policy.",
	);
	process.exitCode = 1;
}
