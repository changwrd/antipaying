import { backup } from "./recovery.mjs";
try {
	await backup();
} catch (e) {
	console.error(
		"Backup failed",
		e.code ?? e.name,
		e.stack
			?.split("\n")
			.find((line) => line.includes("recovery.mjs:"))
			?.trim()
			.slice(-48) ?? "",
	);
	process.exitCode = 1;
}
