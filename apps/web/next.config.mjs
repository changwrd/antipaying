export default {
	poweredByHeader: false,
	serverExternalPackages: ["@stellar/stellar-sdk"],
	experimental: { cpus: 2 },
	webpack(config) {
		config.resolve.extensionAlias = {
			...config.resolve.extensionAlias,
			".js": [".ts", ".js"],
		};
		return config;
	},
	async headers() {
		return [
			{
				source: "/:path*",
				headers: [
					{ key: "X-Content-Type-Options", value: "nosniff" },
					{ key: "Referrer-Policy", value: "no-referrer" },
					{ key: "Cache-Control", value: "private, no-store" },
				],
			},
		];
	},
};
