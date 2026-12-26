// Only use the operator's configured origin. Never infer it from a request header.
export function reportOrigin(raw: string | undefined, production: boolean) {
	if (!raw) return "";
	try {
		const u = new URL(raw);
		if (u.origin !== raw || raw.length > 240) return "";
		const host = u.hostname;
		if (["localhost", "127.0.0.1", "[::1]"].includes(host))
			return !production && ["http:", "https:"].includes(u.protocol) ? raw : "";
		if (
			u.protocol !== "https:" ||
			!/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(host) ||
			host.endsWith(".localhost") ||
			host.endsWith(".local")
		)
			return "";
		return raw;
	} catch {
		return "";
	}
}
