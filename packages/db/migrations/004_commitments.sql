set search_path=ap,pg_catalog;
alter table approval_attempts add column expected_hash text unique check(expected_hash ~ '^[0-9a-f]{64}$'), add column expires timestamptz;
grant select on commitments,approval_attempts to ap_app;
-- No direct table writes. Only an independent, recently authenticated owner
-- with the matching personal proof can reserve or settle an attempt.
create function approval_step(cid uuid, expected text, step text, expiry timestamptz, seq bigint, block_id text, close_time timestamptz)
returns uuid language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
declare a approval_attempts;
begin
 perform require_step();
 if access_role() is distinct from 'owner' or expected is null or not exists(
 select from frozen f join campaigns c on c.id=f.campaign join organizations o on o.id=f.org
 join wallet_proofs p on p.org=f.org and p.person=actor() and p.address=f.owner_key
 where f.campaign=cid and f.org=tenant() and c.author<>actor() and c.state='review'
 and o.trusted_owner=f.owner_key and o.contract=f.contract) then raise insufficient_privilege;end if;
 select * into a from approval_attempts where org=tenant() and campaign=cid and state<>'failed' for update;
 if step='reserve' then
  if expiry is null or expiry<=clock_timestamp() or expiry>clock_timestamp()+interval '3 minutes' then raise insufficient_privilege;end if;
  if a.state='pending' and a.expires<clock_timestamp() then update approval_attempts set state='failed' where id=a.id;end if;
  insert into approval_attempts(org,campaign,signer,expected_hash,expires) values(tenant(),cid,actor(),expected,expiry) returning * into a;
 elsif a.expected_hash is distinct from expected or a.signer<>actor() then raise insufficient_privilege;
 elsif step='signed' and a.state='pending' and a.expires>clock_timestamp() then
  update approval_attempts set state='unknown' where id=a.id;
 elsif step='confirmed' and a.state='unknown' and close_time<=a.expires and block_id ~ '^[a-f0-9]{64}$' then
  insert into commitments values(tenant(),cid,a.id,expected,seq,block_id,close_time);
  update approval_attempts set state='confirmed' where id=a.id;
  perform record_event('confirmed',cid);
 elsif (step='cancel' and a.state='pending') or (step='failed' and a.state='unknown') then
  update approval_attempts set state='failed' where id=a.id;
 elsif not (step='confirmed' and a.state='confirmed') then raise insufficient_privilege;
 end if;
 return a.id;
end$$;
grant execute on function approval_step(uuid,text,text,timestamptz,bigint,text,timestamptz) to ap_app;
