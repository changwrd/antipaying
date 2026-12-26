#![no_std]
use soroban_sdk::{contract, contractimpl, Address, BytesN, Env};
#[contract]
pub struct Plans;

#[contractimpl]
impl Plans {
    pub fn commit(env: Env, owner: Address, id: BytesN<32>, digest: BytesN<32>) -> u32 {
        owner.require_auth();
        let key = (owner, id);
        let store = env.storage().persistent();
        assert!(!store.has(&key), "already committed");
        let seq = env.ledger().sequence();
        store.set(&key, &(digest, seq));
        seq
    }
    pub fn read(env: Env, owner: Address, id: BytesN<32>) -> Option<(BytesN<32>, u32)> {
        env.storage().persistent().get(&(owner,id))
    }
}
