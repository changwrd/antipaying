import { useState, type FormEvent } from "react";
import { Icon, type Text } from "./marks";
const heading: Record<string, string> = {
	login: "welcome",
	register: "newAccount",
	recover: "recover",
	reset: "reset",
	verify: "verify",
	enroll: "enroll",
	challenge: "challenge",
};
export function Access({ t, action }: { t: Text; action: string }) {
	const [stage, setStage] = useState(action);
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [shown, show] = useState(false);
	const [factor, setFactor] = useState("");
	const [setup, setSetup] = useState("");
	const [notice, setNotice] = useState("");
	const [busy, setBusy] = useState(false);
	const challenge = stage === "challenge";
	const needsPassword = ["login", "register", "reset", "enroll"].includes(
		stage,
	);
	const newPassword = ["register", "reset"].includes(stage);
	async function submit(e: FormEvent<HTMLFormElement>) {
		e.preventDefault();
		if (busy) return;
		const body = new FormData(e.currentTarget);
		const resend = (e.nativeEvent as SubmitEvent).submitter?.id === "resend";
		const cancel =
			(e.nativeEvent as SubmitEvent).submitter?.id === "cancelEnrollment";
		body.set(
			"action",
			cancel
				? "cancelEnrollment"
				: resend
					? "resend"
					: challenge
						? "login"
						: stage,
		);
		body.set("email", email.trim());
		if (stage === "reset") {
			for (const key of ["code", "totp"]) {
				const field = e.currentTarget.elements.namedItem(key);
				if (field instanceof HTMLInputElement) field.value = "";
			}
		}
		if (challenge) {
			body.set("password", password);
			if (factor) body.set("factor", factor);
		}
		setBusy(true);
		setNotice("");
		try {
			const { nonce } = await (
				await fetch("/api/v1", { cache: "no-store" })
			).json();
			const res = await fetch("/api/v1", {
				method: "POST",
				headers: { "x-csrf": nonce },
				body,
			});
			const result = await res.json();
			if (!res.ok) {
				if (res.status === 409 && stage !== "reset") {
					setNotice("sessionExpired");
					setStage("login");
					setPassword("");
					setSetup("");
					setFactor("");
					return;
				}
				if (stage === "reset" && [401, 409, 503].includes(res.status)) {
					setNotice("resetFailed");
					return;
				}
				setNotice(
					res.status === 429
						? "limited"
						: res.status === 503
							? "error"
							: res.status === 401
								? "incorrect"
								: "invalid",
				);
				return;
			}
			if (result.path) {
				window.location.assign(result.path);
				return;
			}
			show(false);
			if (result.message === "cancelled") {
				setSetup("");
				setFactor("");
				setPassword("");
				setStage("enroll");
				setNotice("done");
				return;
			}
			if (result.message === "unfinished") setNotice("unfinishedSetup");
			if (
				result.message === "unfinished" ||
				result.message === "challenge" ||
				result.setup
			) {
				setSetup(result.setup || "");
				setFactor(result.factor || "");
				setStage("challenge");
				return;
			}
			setPassword("");
			if (result.message === "sent") {
				setNotice("sent");
				setStage(stage === "recover" ? "reset" : "verify");
			} else {
				setNotice("done");
				setStage("login");
			}
		} catch {
			setNotice("error");
		} finally {
			setBusy(false);
		}
	}
	return (
		<section className="access">
			<div className="seal">
				<Icon
					name={
						stage === "register"
							? "account"
							: ["verify", "recover"].includes(stage)
								? "mail"
								: challenge
									? "shield"
									: "lock"
					}
					size={25}
				/>
			</div>
			<h1>{t(heading[stage] || stage)}</h1>
			<p>{t(`${stage}Hint`)}</p>
			{setup && (
				<output>
					{t("setup")} <bdi dir="ltr">{setup}</bdi>
				</output>
			)}
			{notice && (
				<p
					className="feedback"
					data-success={["sent", "done"].includes(notice)}
					role="alert"
				>
					{t(notice)}
				</p>
			)}
			<form method="post" onSubmit={submit} key={stage}>
				{!challenge && (
					<label>
						{t("address")}
						<input
							type="email"
							name="email"
							value={email}
							onChange={(e) => setEmail(e.target.value)}
							autoComplete="email"
							dir="ltr"
							placeholder="name@example.org"
							required
							maxLength={254}
						/>
					</label>
				)}
				{!(challenge && factor && !setup) &&
					["verify", "reset", "challenge"].includes(stage) && (
						<label>
							{t(stage === "reset" ? "emailOtp" : "code")}
							<input
								type="text"
								name="code"
								placeholder="000000"
								required
								inputMode="numeric"
								pattern="[0-9]{6,12}"
								dir="ltr"
								autoComplete="one-time-code"
								maxLength={12}
							/>
						</label>
					)}
				{stage === "reset" && (
					<label>
						{t("resetTotp")}
						<input
							name="totp"
							type="text"
							inputMode="numeric"
							autoComplete="off"
							pattern="[0-9]{6}"
							maxLength={6}
							dir="ltr"
						/>
					</label>
				)}
				{needsPassword && (
					<div>
						<div className="passwordLabel">
							<label htmlFor="password">{t("password")}</label>
							{stage === "login" && <a href="/recover">{t("recover")}</a>}
						</div>
						<div className="passwordBox">
							<input
								id="password"
								type={shown ? "text" : "password"}
								name="password"
								placeholder={newPassword ? t("requirements") : t("password")}
								autoComplete={newPassword ? "new-password" : "current-password"}
								required
								minLength={newPassword ? 12 : 1}
								maxLength={256}
								value={password}
								onChange={(e) => setPassword(e.target.value)}
							/>
							<button
								type="button"
								aria-label={t(shown ? "hide" : "show")}
								aria-pressed={shown}
								onClick={() => show(!shown)}
							>
								<Icon name={shown ? "hide" : "eye"} size={20} />
							</button>
						</div>
						{newPassword && <small>{t("requirements")}</small>}
					</div>
				)}
				{!(challenge && factor && !setup) && (
					<button className="btn" type="submit" disabled={busy}>
						{t(
							busy
								? "working"
								: stage === "recover"
									? "sendCode"
									: challenge
										? "login"
										: stage,
						)}
						{!busy && <Icon name="arrow" />}
					</button>
				)}
				{factor && (
					<button
						type="submit"
						id="cancelEnrollment"
						formNoValidate
						disabled={busy}
					>
						{t("cancelSetup")}
					</button>
				)}
				{stage === "verify" && (
					<button type="submit" id="resend" formNoValidate disabled={busy}>
						{t("resend")}
					</button>
				)}
			</form>
			{stage === "reset" && notice && notice !== "sent" && (
				<a href="/recover">{t("sendCode")}</a>
			)}
			<div className="switcher">
				{stage === "login" ? (
					<>
						{t("noAccount")} <a href="/register">{t("register")}</a>
					</>
				) : stage === "register" ? (
					<>
						{t("existing")} <a href="/sign-in">{t("login")}</a>
					</>
				) : (
					<a href="/sign-in">
						<Icon name="back" />
						{t("backLogin")}
					</a>
				)}
			</div>
		</section>
	);
}
