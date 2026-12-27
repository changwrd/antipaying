import {
	PDFDocument,
	StandardFonts,
	rgb,
	PDFString,
	type PDFPage,
} from "pdf-lib";
import type { Bundle } from "../../../packages/stellar/src/report";
import type { Text } from "./marks";
import { money } from "./dashboard";

const W = 595,
	H = 842,
	L = 35,
	R = W - L,
	width = R - L,
	bottom = 785;
// Coordinates measured down from the top of an A4 page, in points.
export async function auditPdf(
	bundle: Bundle,
	organization: string | undefined,
	t: Text,
	url: string,
	local: boolean,
	qr: SVGSVGElement,
	legacy = false,
) {
	// Original comparison must reproduce the exact pre-4C.1 bytes.
	const ink = legacy
			? rgb(24 / 255, 26 / 255, 32 / 255)
			: rgb(18 / 255, 44 / 255, 64 / 255),
		muted = legacy
			? rgb(71 / 255, 77 / 255, 87 / 255)
			: rgb(82 / 255, 100 / 255, 115 / 255),
		line = legacy
			? rgb(234 / 255, 236 / 255, 239 / 255)
			: rgb(219 / 255, 229 / 255, 232 / 255),
		teal = rgb(8 / 255, 109 / 255, 104 / 255),
		accent = legacy ? rgb(252 / 255, 213 / 255, 53 / 255) : teal;

	const doc = await PDFDocument.create({ updateMetadata: false });
	const regular = await doc.embedFont(StandardFonts.Helvetica),
		bold = await doc.embedFont(StandardFonts.HelveticaBold),
		mono = await doc.embedFont(StandardFonts.Courier);
	const lang = document.documentElement.lang,
		rtl = ["he", "ar"].includes(lang);
	const date = (value: string) =>
		`${new Intl.DateTimeFormat(lang, {
			timeZone: "UTC",
			year: "numeric",
			month: "short",
			day: "numeric",
			hour: "2-digit",
			minute: "2-digit",
			second: "2-digit",
			hourCycle: "h23",
		}).format(new Date(value))} UTC`;
	const b = bundle.body,
		h = b.header,
		v = h.totals,
		privateCopy = b.scope === "private";
	const status = t(h.status === "final" ? "scanFinal" : "scanProvisional");
	let page: PDFPage,
		y = 0;
	const rect = (
		x: number,
		top: number,
		w: number,
		height: number,
		color = line,
	) => page.drawRectangle({ x, y: H - top - height, width: w, height, color });
	const canvas = document.createElement("canvas"),
		ctx = canvas.getContext("2d");
	if (!ctx) throw Error("canvas");
	const pending: Promise<void>[] = [];
	// Keep financial figures, addresses and Latin text selectable. Use native browser
	// shaping for complex scripts without loading third-party fonts or uploading data.
	function text(
		value: string,
		x: number,
		top: number,
		max: number,
		size = 10,
		style: "bold" | "regular" | "mono" = "regular",
		color = ink,
		align: "right" | "left" | "auto" = "auto",
	) {
		const font = style === "mono" ? mono : style === "bold" ? bold : regular;
		const latin = /^[\x20-\x7e\u00a0-\u00ff·–—’“”]+$/.test(value);
		const right = align === "right" || (align === "auto" && rtl);
		if (latin) {
			const s = Math.min(size, max / font.widthOfTextAtSize(value, 1));
			page.drawText(value, {
				x: x + (right ? max - font.widthOfTextAtSize(value, s) : 0),
				y: H - top - s,
				font,
				size: s,
				color,
			});
			return;
		}
		const context = canvas.getContext("2d");
		if (!context) throw Error("canvas");
		const css = `${style === "bold" ? "bold " : ""}${size * 4}px Arial, sans-serif`;
		context.font = css;
		canvas.width = Math.ceil(context.measureText(value).width) + 12;
		canvas.height = Math.ceil(size * 6.6);
		context.font = css;
		context.direction = rtl ? "rtl" : "ltr";
		context.textAlign = "left";
		context.fillStyle = legacy
			? color === muted
				? "#474d57"
				: "#181a20"
			: color === muted
				? "#526473"
				: "#122C40";
		context.fillText(value, 5, size * 4.6);
		const w = Math.min(max, canvas.width / 4),
			height = (w * canvas.height) / canvas.width,
			target = page;
		pending.push(
			doc.embedPng(canvas.toDataURL()).then((image) => {
				target.drawImage(image, {
					x: x + (right ? max - w : 0),
					y: H - top - height + size * 0.15,
					width: w,
					height,
				});
			}),
		);
	}
	function paragraph(
		value: string,
		x: number,
		top: number,
		max: number,
		size = 10,
	) {
		const c = canvas.getContext("2d");
		if (!c) throw Error("canvas");
		c.font = `${size}px Arial`;
		const lines: string[] = [];
		let current = "";
		for (const part of new Intl.Segmenter(lang, {
			granularity: "word",
		}).segment(value)) {
			if (current && c.measureText(current + part.segment).width > max - 4) {
				lines.push(current.trim());
				current = "";
			}
			current += part.segment;
		}
		lines.push(current.trim());
		lines.forEach((s, i) => {
			text(s, x, top + i * (size + 4), max, size, "regular", muted);
		});
		return lines.length * (size + 4);
	}
	function next() {
		page = doc.addPage([W, H]);
		page.drawSvgPath("M0 29 17 2H23L31 15H23L20 10 8 29Z", {
			x: L,
			y: H - 28,
			scale: 0.68,
			color: ink,
		});
		page.drawSvgPath("M14 19H22L26 25 39 4H47L30 31H23Z", {
			x: L,
			y: H - 28,
			scale: 0.68,
			color: legacy ? rgb(240 / 255, 185 / 255, 11 / 255) : teal,
		});
		text("Antipaying", L + 38, 29, 130, 16, "bold", ink, "left");
		text(
			`Stellar Testnet   /   v${h.version}`,
			R - 200,
			33,
			200,
			10,
			"bold",
			muted,
			"right",
		);
		rect(L, 61, width, 1.5, accent);
		rect(L, 797, width, 1);
		text(
			privateCopy ? t("privatePdf") : t("redacted"),
			L,
			806,
			228,
			9,
			"bold",
			muted,
		);
		text(h.id, L + 238, 806, 210, 8, "mono", muted, "left");
		y = 78;
	}
	function room(height: number) {
		if (y + height > bottom) {
			next();
			return true;
		}
		return false;
	}
	function title(value: string) {
		text(value, L, y, width, 15, "bold");
		y += 28;
	}
	function info(label: string, value: string, code = false) {
		room(21);
		const a = rtl ? R - 146 : L,
			d = rtl ? L : L + 154;
		text(label, a, y, 146, 9, "regular", muted);
		text(
			value,
			d,
			y,
			width - 154,
			code ? 9.5 : 10,
			code ? "mono" : "regular",
			ink,
			code ? "left" : "auto",
		);
		y += privateCopy ? 20 : 16;
	}
	next();
	text(t("auditTitle"), L, y, width, 11, "bold", muted);
	y += 21;
	text(privateCopy ? b.campaign : t("redacted"), L, y, width, 24, "bold");
	y += 36;
	if (privateCopy) {
		text(
			organization || `${t("organizations")} · ID   ${b.organization}`,
			L,
			y,
			width,
			organization ? 13 : 10,
			"bold",
		);
		y += 25;
	}
	rect(L, y, width, 32, legacy ? accent : rgb(232 / 255, 245 / 255, 241 / 255));
	text(status, L + 10, y + 8, 132, 12, "bold");
	text(
		`${t("coverage")}   ${Number((BigInt(v.credited) * 10000n) / BigInt(v.approved)) / 100}%`,
		L + 152,
		y + 8,
		width - 162,
		12,
		"bold",
		ink,
		"right",
	);
	y += 38;
	rect(L, y, width, 6);
	rect(
		L,
		y,
		(width * Number((BigInt(v.credited) * 1000000n) / BigInt(v.approved))) /
			1000000,
		6,
		legacy ? ink : teal,
	);
	y += 22;
	info(`${t("reports")} · ID`, h.id, true);
	info(t("reportCreated"), date(h.generated));
	info(t("deadline"), date(h.deadline));
	y += 8;
	(
		[
			"approved",
			"sent",
			"credited",
			"outstanding",
			"excess",
			"unlisted",
		] as const
	).forEach((key, i) => {
		const x = L + (rtl ? 2 - (i % 3) : i % 3) * 175,
			top = y + Math.floor(i / 3) * (privateCopy ? 58 : 49);
		rect(x, top, 164, 1);
		text(
			t(key === "approved" ? "budget" : key === "sent" ? "sentX" : key),
			x,
			top + 6,
			160,
			9,
			"regular",
			muted,
			"right",
		);
		text(`${money(v[key])} XLM`, x, top + 21, 160, 15, "bold", ink, "right");
	});
	y += privateCopy ? 122 : 104;
	if (privateCopy) {
		const rows = b.result.rows;
		const exceptions = [...new Set(rows.map((r) => r.status))]
			.filter((k) => k !== "matched")
			.map((k) => `${t(k)} (${rows.filter((r) => r.status === k).length})`);
		for (const key of ["wrongAsset", "unlisted"] as const) {
			const n = b.operations.filter((o) => o[key]).length;
			if (n)
				exceptions.push(`${t(key === "wrongAsset" ? "wrong" : key)} (${n})`);
		}
		text(
			`${t("pdfExceptions")}   /   ${exceptions.join("   ·   ") || "0"}`,
			L,
			y,
			width,
			11,
			"bold",
		);
		y += 21;
		y += paragraph(t("creditRule"), L, y, width) + 14;
		const columns = [
			"ID",
			"expected",
			"received",
			"credited",
			"outstanding",
			"excess",
			"status",
		];
		const widths = [59, 74, 74, 74, 74, 66, 104];
		function cells(values: string[], header = false) {
			let offset = 0;
			values.forEach((value, i) => {
				const w = widths[i] ?? 0,
					x = rtl ? R - offset - w : L + offset;
				text(
					value,
					x + (i === 6 && !rtl ? 10 : 3),
					y + 6,
					w - (i === 6 ? 13 : 6),
					header ? 9 : 10,
					header ? "bold" : "regular",
					header ? muted : ink,
					i > 0 && i < 6 ? "right" : "auto",
				);
				offset += w;
			});
		}
		function table() {
			title(`${t("previewTitle")} · XLM`);
			cells(
				columns.map((k) => (k === "ID" ? k : t(k))),
				true,
			);
			y += 24;
			rect(L, y, width, 1.5, accent);
		}
		room(85);
		table();
		for (const r of rows) {
			if (room(39)) table();
			cells([
				r.id,
				...[
					r.amountStroops,
					r.received,
					r.credited,
					r.outstanding,
					r.excess,
				].map(money),
				t(r.status) + (r.wrongAsset ? ` · ${t("wrong")}` : ""),
			]);
			y += 21;
			text(r.destination, L + 4, y, width - 8, 9, "mono", muted);
			y += 17;
			rect(L, y, width, 0.6);
		}
		if (y > 480) next();
		else y += 20;
		const sender = b.plan.sender;
		function evidence() {
			title(t("paymentHistory"));
			info(t("sender"), sender, true);
			y += 4;
		}
		room(120);
		evidence();
		const ids = new Map(rows.map((r) => [r.destination, r.id]));
		for (const o of b.operations) {
			if (room(68)) evidence();
			text(
				`${ids.get(o.destination) ?? t("unlisted")}   /   ${money(o.amountStroops)} ${o.asset === "native" ? "XLM" : o.asset} ${o.wrongAsset ? t("wrong") : ""}`,
				L,
				y,
				208,
				10,
				"bold",
			);
			text(
				`#${o.ledger}   ·   ${date(o.closedAt)}`,
				L + 212,
				y,
				width - 212,
				9,
				"regular",
				muted,
				"right",
			);
			y += 15;
			text(
				`${o.destination}   ID ${o.id}`,
				L,
				y,
				width,
				9,
				"mono",
				ink,
				"left",
			);
			y += 14;
			text(`TX  ${o.tx}`, L, y, width, 9, "mono", muted, "left");
			y += 16;
			rect(L, y, width, 0.6);
			y += 10;
		}
	} else y += paragraph(t("summaryLimit"), L, y, width) + 12;
	y += 8;
	// Keep the commitment and QR instructions together on one page.
	room(privateCopy ? 392 : 356);
	title(t("confirmed"));
	info(`${t("campaigns")} · ID`, h.campaignId, true);
	info(t("owner"), h.owner, true);
	info(t("contractLabel"), h.contractId, true);
	info("TX", h.transaction, true);
	info(t("planHash"), h.digest, true);
	info(t("lastScan"), `${date(h.started)} – ${date(h.finished)}`);
	info(
		t("coverageLabel"),
		`#${h.approval.sequence} – #${h.cutoff.sequence}   /   ${date(h.cutoff.closedAt)}`,
	);
	info(`#${h.cutoff.sequence}`, h.cutoff.hash, true);
	info("SHA-256", bundle.hash, true);
	y += 12;
	room(156);
	rect(L, y, width, 1.5, accent);
	y += 12;
	const qx = rtl ? R - 120 : L,
		tx = rtl ? L : L + 134;
	const path = qr.querySelector("path:last-child")?.getAttribute("d");
	if (!path) throw Error("QR");
	const last = doc.getPages().at(-1);
	if (!last) throw Error("page");
	last.drawSvgPath(path, {
		x: qx,
		y: H - y,
		scale: 120 / qr.viewBox.baseVal.width,
		color: ink,
	});
	const link = doc.context.obj({
		Type: "Annot",
		Subtype: "Link",
		Rect: [qx, H - y - 120, qx + 120, H - y],
		Border: [0, 0, 0],
		A: { Type: "Action", S: "URI", URI: PDFString.of(url) },
	});
	last.node.addAnnot(doc.context.register(link));
	text(t("reportCheck"), tx, y, width - 134, 13, "bold");
	y += 20;
	text(
		local ? t("localPdf") : `${new URL(url).origin}/verify`,
		tx,
		y,
		width - 134,
		10,
		"bold",
	);
	y += 17;
	y +=
		paragraph(
			privateCopy ? t("fileHelp") : t("checkPdf"),
			tx,
			y,
			width - 134,
			9.5,
		) + 5;
	paragraph(t("reportLimit"), tx, y, width - 134, 9);
	await Promise.all(pending);
	doc.getPages().forEach((p, i) => {
		page = p;
		text(
			`${i + 1} / ${doc.getPageCount()}`,
			R - 60,
			805,
			60,
			10,
			"bold",
			ink,
			"right",
		);
	});
	return doc.save();
}
