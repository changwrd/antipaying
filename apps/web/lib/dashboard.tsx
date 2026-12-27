import { WalletPanel } from "./wallet-panel";
import { NetworkStatus } from "./network-status";
import type { Data } from "./server";
import { Icon, type Text } from "./marks";
import { xlm } from "../../../packages/domain/src/validation";
export const money = (s: string) => xlm(BigInt(s)).replace(/\.?0+$/, "");
type Overview = Extract<Data, { overview: unknown }>["overview"];
export const eventLabels: Record<string, string> = {
	investigation: "investigation",
	reportCreated: "reportCreated",
	reportShared: "reportShared",
	reportRevoked: "reportRevoked",
	reportAccess: "reportAccess",
	create: "createdOrg",
	join: "joinedOrg",
	draft: "savedDraft",
	review: "sentReview",
	confirmed: "confirmed",
	submission_requested: "submissionRequested",
	scan_queued: "scan_queued",
	scan_complete: "scan_complete",
	reconciled: "reconciled",
	scan_failed: "scan_failed",
	scan_incomplete: "scan_incomplete",
	scan_cancelled: "scan_cancelled",
	invite: "invited",
	profile: "updatedOrg",
	assign: "roleChanged",
	revoke: "removed",
	cancel: "cancelled",
	wallet_verified: "proofSaved",
	wallet_removed: "proofRemoved",
};
export function Timeline({
	events,
	t,
	lang,
	full = false,
}: {
	events: Overview["activity"];
	t: Text;
	lang: string;
	full?: boolean;
}) {
	return events.length ? (
		<ol className="timeline">
			{events.map((a) => (
				<li key={a.id}>
					<Icon
						name={
							a.action === "draft"
								? "file"
								: a.action === "review"
									? "shield"
									: "network"
						}
					/>
					<div>
						<strong>{t(eventLabels[a.action] ?? "activity")}</strong>
						{full && a.campaign && (
							<a href={`/campaigns/${a.record}`}>
								<bdi>{a.campaign}</bdi>
							</a>
						)}
						<time dateTime={new Date(a.at).toISOString()}>
							{new Date(a.at).toLocaleString(lang, {
								dateStyle: "medium",
								timeStyle: "short",
								timeZone: "UTC",
							})}{" "}
							UTC
						</time>
						{full && (
							<small dir="ltr">
								{a.actor} → {a.record}
							</small>
						)}
					</div>
				</li>
			))}
		</ol>
	) : (
		<p>{t("empty")}</p>
	);
}
export function Dashboard({
	org,
	linked,
	overview,
	t,
	lang,
	role,
}: {
	org: string;
	linked: string | null;
	overview: Overview;
	t: Text;
	lang: string;
	role: NonNullable<Data["role"]>;
}) {
	const { summary: s, recent, activity, coverage } = overview;
	const quick = {
		owner: ["team", "manageTeam"],
		distributor: ["campaigns/new", "new"],
		reviewer: ["campaigns?state=review", "viewReview"],
	} as const;
	const [href, action] = quick[role];
	return (
		<>
			<div className="deskHead">
				<div>
					<h1>{t("workspace")}</h1>
					<NetworkStatus key={org} org={org} t={t} />
				</div>
				<a className="primary" href={`/${href}`}>
					<Icon name={role === "distributor" ? "plus" : "arrow"} /> {t(action)}
				</a>
			</div>
			<WalletPanel
				key={org}
				org={org}
				linked={linked}
				trusted={overview.trustedOwner}
				t={t}
			/>
			<section className="balances">
				<div>
					<small>{t("totalBudget")}</small>
					<bdi dir="ltr">
						{money(s.budget)} <span>XLM</span>
					</bdi>
					<small>{t("includesDrafts")}</small>
				</div>
				{(["credited", "outstanding"] as const).map((key) => (
					<div key={key}>
						<small>{t(key)}</small>
						{coverage?.[key] != null ? (
							<>
								<bdi dir="ltr">
									{money(coverage[key])} <span>XLM</span>
								</bdi>
								<small>
									{t(coverage.provisional ? "scanProvisional" : "scanFinal")} ·{" "}
									{t("campaigns")} {coverage.covered}/{coverage.total}{" "}
									{coverage.stale && t("earlierResult")}
								</small>
							</>
						) : (
							<>
								<strong>{t("unverified")}</strong>
								<small>{t("noEvidence")}</small>
							</>
						)}
					</div>
				))}
			</section>
			{role !== "distributor" && (
				<div className="links">
					<a className="reportLink" href="/exceptions">
						{t("investigation")}
					</a>
					<a className="reportLink" href="/reports">
						{t("reports")} ↗
					</a>
				</div>
			)}
			<section className="counts">
				{(
					[
						["campaigns", s.count, ""],
						["draft", s.drafts, "draft"],
						["review", s.reviews, "review"],
					] as const
				).map(([title, n, state]) => (
					<a key={title} href={`/campaigns?state=${state}`}>
						{t(title)}
						<b>{n}</b>
						<Icon name="next" size={16} />
					</a>
				))}
			</section>
			<div className="deskGrid">
				<section>
					<div className="deskHead">
						<h2>{t("recentPlans")}</h2>
						<a href="/campaigns">
							{t("viewAll")} <Icon name="arrow" size={16} />
						</a>
					</div>
					{recent.length ? (
						recent.map((c) => (
							<a className="recentRow" key={c.id} href={`/campaigns/${c.id}`}>
								<div>
									{c.name}
									<small>
										{t(c.state)} · v{c.revision}
									</small>
								</div>
								<bdi dir="ltr">{money(c.budget)} XLM</bdi>
							</a>
						))
					) : (
						<div className="firstPlan">
							<Icon name="ledger" size={26} />
							<h3>{t("noPlans")}</h3>
							<p>{t(`${role}Help`)}</p>
							<a href={`/${href}`}>
								{t(action)} <Icon name="arrow" />
							</a>
						</div>
					)}
				</section>
				<section>
					<div className="deskHead">
						<h2>{t("recentEvents")}</h2>
						<a href="/activity">
							{t("viewAll")} <Icon name="arrow" size={16} />
						</a>
					</div>
					<Timeline events={activity} t={t} lang={lang} />
				</section>
			</div>
		</>
	);
}
