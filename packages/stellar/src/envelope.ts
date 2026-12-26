import {
	Account,
	Address,
	Contract,
	Networks,
	TransactionBuilder,
	Transaction,
	Keypair,
	xdr,
} from "@stellar/stellar-sdk/base";
import { commitment, contractKey, type Plan } from "../../domain/src/plan.js";
import { TESTNET } from "../../domain/src/network.js";
// Reviewed public deployment. No RPC value or client request can raise this cap.
export const testnetPolicy = {
	contractId: "CDGS4G6GHAX34U5A3KO7I52ZWZWYHYURFXQZIX5BMQG7PQYTMCFUWML6",
	owner: "GAOO3ID42OPJYI5GZBTN6VX447463YGOACTXHS25447WT6YALF6WKSGK",
	limit: 80_000_000n,
} as const;
export function signingLimit(
	plan: Pick<Plan, "contractId" | "owner" | "networkPassphrase">,
) {
	ensure(plan.networkPassphrase === TESTNET);
	return plan.contractId === testnetPolicy.contractId &&
		plan.owner === testnetPolicy.owner
		? testnetPolicy.limit
		: 1_000_000n;
}
export class FeeLimitExceeded extends Error {
	constructor(readonly fee: string) {
		super("Commitment exceeds signing limit");
	}
}
export function ensure(ok: unknown): asserts ok {
	if (!ok) throw Error("Invalid commitment evidence");
}
export function hex(bytes: Uint8Array) {
	return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
export async function invocation(plan: Plan, digest: string) {
	ensure((await commitment(plan)).digest === digest);
	return expectedCall(plan, digest);
}
type Reference = Pick<
	Plan,
	"contractId" | "owner" | "networkPassphrase" | "deadline" | "campaignId"
>;
async function expectedCall(plan: Reference, digest: string) {
	return new Contract(plan.contractId).call(
		"commit",
		new Address(plan.owner).toScVal(),
		xdr.ScVal.scvBytes(await contractKey(plan.campaignId)),
		xdr.ScVal.scvBytes(
			Uint8Array.from(digest.match(/../g) ?? [], (b) => parseInt(b, 16)),
		),
	);
}
export async function draft(plan: Plan, digest: string, sequence: string) {
	const now = Math.floor(Date.now() / 1000),
		end = Math.min(now + 180, Math.floor(Date.parse(plan.deadline) / 1000));
	ensure(end > now);
	return new TransactionBuilder(new Account(plan.owner, sequence), {
		fee: "100",
		networkPassphrase: Networks.TESTNET,
		timebounds: { minTime: now - 10, maxTime: end },
	})
		.addOperation(await invocation(plan, digest))
		.build();
}
export async function inspect(
	plan: Plan,
	digest: string,
	envelope: string,
	signed = false,
	historical = false,
) {
	ensure((await commitment(plan)).digest === digest);
	return checkEnvelope(plan, digest, envelope, signed, historical);
}
export function checkHistoricalCall(
	plan: Reference,
	digest: string,
	envelope: string,
) {
	return checkEnvelope(plan, digest, envelope, true, true);
}
async function checkEnvelope(
	plan: Reference,
	digest: string,
	envelope: string,
	signed: boolean,
	historical: boolean,
) {
	const tx = TransactionBuilder.fromXdr(envelope, Networks.TESTNET);
	ensure(
		tx instanceof Transaction &&
			tx.source === plan.owner &&
			tx.operations.length === 1 &&
			tx.memo.type === "none" &&
			BigInt(tx.fee) > 0n,
	);
	const env = tx.toEnvelope();
	ensure(
		env.type === "envelopeTypeTx" &&
			env.value.tx.cond.type === "precondTime" &&
			env.value.tx.ext.type === "sorobanData",
	);
	const start = Number(tx.timeBounds?.minTime),
		end = Number(tx.timeBounds?.maxTime),
		now = Date.now() / 1000;
	ensure(
		end > start &&
			end - start <= 190 &&
			end * 1000 <= Date.parse(plan.deadline) &&
			(historical || (start <= now && now < end)),
	);
	const op = env.value.tx.operations[0],
		expected = await expectedCall(plan, digest);
	ensure(
		op &&
			!op.sourceAccount &&
			op.body.type === "invokeHostFunction" &&
			expected.body.type === "invokeHostFunction",
	);
	const { hostFunction, auth } = op.body.value;
	ensure(
		hostFunction.equals(expected.body.value.hostFunction) &&
			hostFunction.type === "hostFunctionTypeInvokeContract",
	);
	const entry = auth[0];
	ensure(
		auth.length === 1 &&
			entry &&
			entry.credentials.type === "sorobanCredentialsSourceAccount",
	);
	const root = entry.rootInvocation;
	ensure(
		root.subInvocations.length === 0 &&
			root.function.type === "sorobanAuthorizedFunctionTypeContractFn" &&
			root.function.value.equals(hostFunction.value),
	);
	const sig = tx.signatures[0];
	ensure(
		signed
			? tx.signatures.length === 1 &&
					sig &&
					Keypair.fromPublicKey(plan.owner).verify(tx.hash(), sig.signature)
			: !sig,
	);
	if (BigInt(tx.fee) > signingLimit(plan)) throw new FeeLimitExceeded(tx.fee);
	return { hash: hex(tx.hash()), fee: tx.fee, end };
}
