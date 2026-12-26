set search_path=ap,pg_catalog;
-- A proof is personal to a membership. It is never an organization signer assignment.
create table wallet_challenges(
 org uuid not null, person uuid not null,
 session_hash text not null references sessions(token) on delete cascade,
 address wallet not null, origin text not null, nonce text not null check(length(nonce)=64),
 expires timestamptz not null check(expires <= now()+interval '3 minutes'),
 primary key(org,person), foreign key(org,person) references memberships on delete cascade
);
create table wallet_proofs(
 org uuid not null, person uuid not null, address wallet not null,
 id uuid not null default gen_random_uuid(), verified_at timestamptz not null default clock_timestamp(),
 primary key(org,person), unique(org,address), foreign key(org,person) references memberships on delete cascade
);
alter table wallet_challenges enable row level security;
alter table wallet_proofs enable row level security;
create policy own_challenge on wallet_challenges to ap_app using(org=tenant() and person=actor() and access_role() is not null)
 with check(org=tenant() and person=actor() and access_role() is not null and session_hash=current_setting('ap.token',true));
create policy own_proof on wallet_proofs to ap_app using(org=tenant() and person=actor() and access_role() is not null);
grant select,insert,delete on wallet_challenges,wallet_proofs to ap_app;
create function audit_wallet() returns trigger language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
begin
 if tg_op='INSERT' then perform record_event('wallet_verified',new.id);
 else perform record_event('wallet_removed',old.id); end if;
 return null;
end$$;
create trigger wallet_events after insert or delete on wallet_proofs for each row execute function audit_wallet();