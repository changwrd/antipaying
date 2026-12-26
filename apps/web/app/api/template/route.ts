const header = "obligation_id,destination,amount\r\n";
const examples = [
	"DEMO-01,GAAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQDZ7H,500",
	"DEMO-02,GABAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEAQCAIBAEJXA,300",
	"DEMO-03,GABQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQHGPC,200",
];
export function GET(request: Request) {
	const sample = new URL(request.url).searchParams.get("sample") === "1";
	return new Response(header + (sample ? `${examples.join("\r\n")}\r\n` : ""), {
		headers: {
			"Content-Type": "text/csv; charset=utf-8",
			"Content-Disposition": `attachment; filename="${sample ? "demo-only" : "obligations"}.csv"`,
		},
	});
}
