set search_path=ap,pg_catalog;
-- Only ciphertext is stored. No direct application table grants.
create table approval_payloads(
 attempt uuid primary key references approval_attempts(id) on delete cascade,
 sealed text not null check(length(sealed) between 40 and 100000)
);
alter table approval_payloads enable row level security;
create function hold_signature(cid uuid, expected text, payload text) returns void
language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
declare target uuid;
begin
 perform require_step();
 if access_role() is distinct from 'owner' then raise insufficient_privilege;end if;
 select a.id into strict target from approval_attempts a join frozen f using(org,campaign)
 join organizations o on o.id=a.org join campaigns c on c.id=a.campaign
 join wallet_proofs p on p.person=actor() and p.org=a.org and p.address=f.owner_key
 where a.campaign=cid and a.org=tenant() and a.signer=actor() and c.author<>actor()
 and a.expected_hash=expected and a.state='unknown' and a.expires>clock_timestamp()
 and o.contract=f.contract and o.trusted_owner=f.owner_key for update of a;
 insert into approval_payloads values(target,payload) on conflict(attempt) do nothing;
end$$;
revoke all on function hold_signature(uuid,text,text) from public;
grant execute on function hold_signature(uuid,text,text) to ap_app;
create function clear_signature() returns trigger language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
begin
 delete from approval_payloads where attempt=new.id;
 return null;
end$$;
create trigger clear_signature after update of state on approval_attempts for each row
 when(new.state in ('failed','confirmed')) execute function clear_signature();
