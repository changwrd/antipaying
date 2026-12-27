// Only start new steps within the budget. A step already holding a lease can finish.
export async function runBatch(scan, snapshot, now = () => performance.now()) {
	const until = now() + 90000;
	let scanSteps = 0,
		snapshotSteps = 0;
	for (let i = 0; i < 12 && now() < until; i++) {
		const processed = await scan();
		if (processed) scanSteps++;
		if (now() >= until) break;
		const calculated = await snapshot();
		if (calculated) snapshotSteps++;
		if (!processed && !calculated) break;
	}
	// Counts describe work claimed, never coverage or financial finality.
	return { scanSteps, snapshotSteps };
}
