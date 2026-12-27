import axe from "axe-core";
export async function audit(page, route, issues) {
	await page.evaluate(axe.source);
	const findings = await page.evaluate(async () => {
		const result = await window.axe.run(document, {
			runOnly: {
				type: "tag",
				values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
			},
			resultTypes: ["violations"],
		});
		return result.violations.map((v) => [
			v.id,
			v.nodes.map((n) => n.target.join(" ")),
		]);
	});
	for (const finding of findings) {
		console.log("Accessibility", route, ...finding);
		issues.push([route, ...finding]);
	}
}
