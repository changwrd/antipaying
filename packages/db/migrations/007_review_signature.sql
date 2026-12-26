set search_path=ap,pg_catalog;
-- Read-only recovery of an undispatched envelope for the original signer.
create function review_signature(cid uuid, expected text) returns text
language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
begin
 perform require_step();
 if access_role() is distinct from 'owner' then raise insufficient_privilege; end if;
 return (select p.sealed from approval_attempts a join approval_payloads p on p.attempt=a.id
 join frozen f using(org,campaign) join organizations o on o.id=a.org
 join campaigns c on c.id=a.campaign and c.org=a.org
 join wallet_proofs w on w.person=actor() and w.org=a.org and w.address=f.owner_key
 where a.org=tenant() and a.campaign=cid and a.signer=actor() and a.expected_hash=expected
 and a.state='unknown' and a.dispatch_at is null and a.expires>clock_timestamp()
 and c.state='review' and c.author<>actor() and o.contract=f.contract and o.trusted_owner=f.owner_key);
end$$;
revoke all on function review_signature(uuid,text) from public;
grant execute on function review_signature(uuid,text) to ap_app;
