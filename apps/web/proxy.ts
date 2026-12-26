import { NextResponse, type NextRequest } from "next/server";
export function proxy(request: NextRequest) {
	const nonce = crypto.randomUUID().replaceAll("-", "");
	const dev = process.env.NODE_ENV === "development";
	const policy = [
		"default-src 'self'",
		...(request.nextUrl.pathname === "/verify"
			? [
					"connect-src 'self' https://horizon-testnet.stellar.org https://soroban-testnet.stellar.org",
				]
			: []),
		`script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
		"style-src 'self' 'unsafe-inline'",
		"frame-ancestors 'none'",
		"form-action 'self'",
		"base-uri 'none'",
		"object-src 'none'",
		"img-src 'self' data:",
	].join("; ");
	const headers = new Headers(request.headers);
	headers.set("Content-Security-Policy", policy);
	const response = NextResponse.next({ request: { headers } });
	response.headers.set("Content-Security-Policy", policy);
	return response;
}
export const config = {
	matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
