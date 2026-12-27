// Only for the disposable browser fixtures. Never capture live account data.
export async function capturePage(page, name) {
	const previous = page.viewportSize();
	for (const width of [1440, 375]) {
		await page.setViewportSize({ width, height: 900 });
		await page.evaluate(async () => {
			await document.fonts.ready;
			window.scrollTo(0, 0);
		});
		await page.screenshot({
			path: `private/phase-4c1/${width === 1440 ? "desktop" : "mobile"}/${name}.png`,
			fullPage: true,
			animations: "disabled",
		});
	}
	await page.setViewportSize(previous);
}
