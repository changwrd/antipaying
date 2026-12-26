#![no_std]
use soroban_sdk::{contract, contractevent, contractimpl, symbol_short, Address, BytesN, Env};

const TESTNET: [u8; 32] = [
    206, 224, 48, 45, 89, 132, 77, 50, 189, 202, 145, 92, 130, 3, 221, 68, 179, 63, 187, 126, 220,
    25, 5, 30, 163, 122, 190, 223, 40, 236, 212, 114,
];

#[contract]
pub struct Commitments;

#[contractevent(topics = ["commit_v2"])]
pub struct Committed {
    #[topic]
    pub owner: Address,
    #[topic]
    pub id: BytesN<32>,
    pub digest: BytesN<32>,
    pub ledger: u32,
}

fn network(env: &Env) {
    assert_eq!(env.ledger().network_id(), BytesN::from_array(env, &TESTNET));
}

#[contractimpl]
impl Commitments {
    pub fn __constructor(env: Env, owner: Address) {
        network(&env);
        env.storage()
            .instance()
            .set(&symbol_short!("owner"), &owner);
    }
    pub fn owner(env: Env) -> Address {
        network(&env);
        env.storage()
            .instance()
            .get(&symbol_short!("owner"))
            .unwrap()
    }
    pub fn commit(env: Env, owner: Address, id: BytesN<32>, digest: BytesN<32>) -> u32 {
        assert_eq!(owner, Self::owner(env.clone()));
        owner.require_auth();
        let store = env.storage().persistent();
        assert!(!store.has(&id));
        let ledger = env.ledger().sequence();
        store.set(&id, &(digest.clone(), ledger));
        Self::retain(env.clone(), id.clone());
        Committed {
            owner,
            id,
            digest,
            ledger,
        }
        .publish(&env);
        ledger
    }
    pub fn retain(env: Env, id: BytesN<32>) {
        network(&env);
        let ttl = env.storage().max_ttl();
        env.storage().instance().extend_ttl(ttl, ttl);
        env.storage().persistent().extend_ttl(&id, ttl, ttl);
    }
    pub fn read(env: Env, owner: Address, id: BytesN<32>) -> Option<(BytesN<32>, u32)> {
        assert_eq!(owner, Self::owner(env.clone()));
        env.storage().persistent().get(&id)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::testutils::{storage::Persistent, Address as _, Ledger};
    #[test]
    fn authorization_and_immutability() {
        let env = Env::default();
        env.ledger().set_network_id(TESTNET);
        env.ledger().set_sequence_number(42);
        let owner = Address::generate(&env);
        let other = Address::generate(&env);
        let contract = env.register(Commitments, (&owner,));
        let c = CommitmentsClient::new(&env, &contract);
        let id = BytesN::from_array(&env, &[1; 32]);
        let digest = BytesN::from_array(&env, &[2; 32]);
        assert_eq!(c.read(&owner, &id), None);
        assert!(c.try_commit(&owner, &id, &digest).is_err());
        env.mock_all_auths();
        assert!(c.try_commit(&other, &id, &digest).is_err());
        assert_eq!(c.commit(&owner, &id, &digest), 42);
        assert_eq!(env.auths()[0].0, owner);
        assert!(c.try_commit(&owner, &id, &digest).is_err());
        assert!(c.try_commit(&owner, &id, &id).is_err());
        assert_eq!(c.read(&owner, &id), Some((digest.clone(), 42)));
        env.ledger().set_sequence_number(50);
        c.retain(&id);
        env.as_contract(&contract, || {
            assert_eq!(
                env.storage().persistent().get_ttl(&id),
                env.storage().max_ttl()
            )
        });
        let second = env.register(Commitments, (&other,));
        assert_eq!(
            CommitmentsClient::new(&env, &second).commit(&other, &id, &digest),
            50
        );
        env.ledger().set_network_id([0; 32]);
        assert!(c.try_commit(&owner, &digest, &digest).is_err());
    }
    #[test]
    fn restored_receipt_still_blocks_replay() {
        let env = Env::default();
        env.ledger().set_network_id(TESTNET);
        env.ledger().set_sequence_number(10);
        let owner = Address::generate(&env);
        let address = env.register(Commitments, (&owner,));
        let c = CommitmentsClient::new(&env, &address);
        let id = BytesN::from_array(&env, &[5; 32]);
        let digest = BytesN::from_array(&env, &[6; 32]);
        env.mock_all_auths();
        c.commit(&owner, &id, &digest);
        let remaining = env.as_contract(&address, || env.storage().persistent().get_ttl(&id));
        env.ledger().set_sequence_number(11 + remaining);
        assert_eq!(c.read(&owner, &id), Some((digest.clone(), 10)));
        assert!(c.try_commit(&owner, &id, &digest).is_err());
    }
}
