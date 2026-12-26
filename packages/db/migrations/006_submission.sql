set search_path=ap,pg_catalog;
alter table approval_attempts add column dispatch_at timestamptz;
-- Only the original signer can consume a held envelope, once per attempt.
create function claim_submission(cid uuid, expected text) returns text
language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
declare payload text;
begin
 perform require_step();
 if access_role() is distinct from 'owner' then raise insufficient_privilege; end if;
 update approval_attempts a set dispatch_at=clock_timestamp()
 from approval_payloads p, frozen f, organizations o, campaigns c, wallet_proofs w
 where a.org=tenant() and a.campaign=cid and a.signer=actor() and a.expected_hash=expected
 and a.state='unknown' and a.dispatch_at is null and a.expires>clock_timestamp()
 and p.attempt=a.id and f.org=a.org and f.campaign=cid and o.id=a.org
 and c.org=a.org and c.id=cid and c.state='review' and c.author<>actor()
 and o.contract=f.contract and o.trusted_owner=f.owner_key
 and w.org=a.org and w.person=actor() and w.address=f.owner_key
 returning p.sealed into payload;
 if payload is null then raise insufficient_privilege; end if;
 perform record_event('submission_requested',cid);
 return payload;
end$$;
revoke all on function claim_submission(uuid,text) from public;
grant execute on function claim_submission(uuid,text) to ap_app;
