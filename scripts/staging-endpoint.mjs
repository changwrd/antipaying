// Check both URLs against an independently supplied endpoint ID before connecting.
export function assertStagingEndpoint(reference, candidate, endpointId) {
	if (!/^ep-[a-z0-9-]+$/.test(endpointId) || endpointId.endsWith("-pooler"))
		throw Error("Invalid staging pin");
	const host = reference.hostname.toLowerCase();
	if (
		!host.startsWith(`${endpointId}.`) ||
		!/^(?:[a-z0-9-]+\.)?eu-central-1\.aws\.neon\.tech$/.test(
			host.slice(endpointId.length + 1),
		) ||
		host.includes("-pooler.")
	)
		throw Error("Staging pin mismatch");
	for (const url of [reference, candidate]) {
		if (
			!["postgres:", "postgresql:"].includes(url.protocol) ||
			url.hostname.toLowerCase() !== host
		)
			throw Error("Staging host mismatch");
		if (Number(url.port || 5432) !== 5432) throw Error("Staging port mismatch");
		if (
			!/^\/[a-zA-Z0-9_-]+$/.test(url.pathname) ||
			url.pathname !== reference.pathname
		)
			throw Error("Staging database mismatch");
		if (url.search !== "?sslmode=verify-full" || url.hash)
			throw Error("Staging TLS options rejected");
	}
}
