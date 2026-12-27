set search_path=ap,pg_catalog;
-- All accepted documents are UTF-8 Testnet v2. Index existing documents without changing them.
create function frozen_sender(doc bytea) returns text language sql immutable strict
set search_path=pg_catalog as $$select convert_from(doc,'UTF8')::jsonb->>'sender'$$;
grant execute on function frozen_sender(bytea) to ap_app;
create unique index dedicated_testnet_sender on frozen(frozen_sender(canonical) collate "C");
create function require_sender() returns trigger language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
begin
 if not open_draft(new.org,new.campaign,new.revision) then raise insufficient_privilege;end if;
 perform 1 from wallet_proofs where org=new.org and person=actor() and address=frozen_sender(new.canonical) and address<>new.owner_key for share;
 if not found then raise exception 'source unavailable' using errcode='23514';end if;
 return new;
end$$;
create trigger require_sender before insert on frozen for each row execute function require_sender();

-- Snapshot work has its own durable lease. Completed scan evidence remains unchanged.
alter table scan_jobs add column snapshot_attempts int not null default 0 check(snapshot_attempts between 0 and 4),
 add column snapshot_after timestamptz,add column snapshot_token uuid,add column snapshot_until timestamptz,
 add constraint paired_snapshot_lease check((snapshot_token is null)=(snapshot_until is null));
create index snapshot_ready on scan_jobs(finished,id) where state='complete' and snapshot_attempts<4;
grant select(snapshot_attempts,snapshot_until) on scan_jobs to ap_app;
create or replace function snapshot_input() returns jsonb language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
declare j scan_jobs;
begin
 select * into j from scan_jobs s where state='complete' and snapshot_attempts<4
 and (snapshot_after is null or snapshot_after<=now()) and (snapshot_until is null or snapshot_until<=now())
 and not exists(select from snapshots where job=s.id and engine='stroops-v1')
 and scan_authorized(s) order by finished,id limit 1 for update skip locked;
 if not found or exists(select from snapshots where job=j.id and engine='stroops-v1') then return null;end if;
 update scan_jobs set snapshot_attempts=snapshot_attempts+1,snapshot_token=gen_random_uuid(),snapshot_until=clock_timestamp()+interval '3 minutes'
 where id=j.id returning * into j;
 return jsonb_build_object('job',j.id,'token',j.snapshot_token);
end$$;
create function snapshot_data(jid uuid,claim uuid) returns jsonb language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
declare j scan_jobs;
begin
 select * into strict j from scan_jobs where id=jid and snapshot_token=claim and snapshot_until>clock_timestamp() and state='complete';
 if not scan_authorized(j) then raise insufficient_privilege;end if;
 return (select jsonb_build_object('job',j.id,'campaign',j.campaign,'checkpoint',j.checkpoint,
 'doc',convert_from(f.canonical,'UTF8'),'digest',f.digest,'tx',c.tx_hash,
 'approval',jsonb_build_object('sequence',c.ledger,'hash',c.block_hash,'closedAt',c.closed_at),
 'operations',coalesce((select jsonb_agg(o.evidence order by o.operation_id) from scan_observations s join operations o using(org,network,operation_id) where s.org=j.org and s.job=j.id and s.campaign=j.campaign),'[]'::jsonb))
 from commitments c join frozen f using(org,campaign) where c.org=j.org and c.campaign=j.campaign);
end$$;
revoke execute on function save_snapshot(uuid,jsonb) from ap_scan;
create function settle_snapshot(jid uuid,claim uuid,output jsonb) returns void language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
declare j scan_jobs;
begin
 select * into strict j from scan_jobs where id=jid and state='complete' and snapshot_token=claim for update;
 if j.snapshot_until<=clock_timestamp() then raise insufficient_privilege;end if;
 if output is not null then perform save_snapshot(jid,output);
 elsif j.snapshot_attempts=4 then
 insert into audit_events(org,actor,role,action,record,request_id,outcome) values(j.org,j.actor,'reviewer','snapshot_failed',j.campaign,j.request_id,'failed');
 end if;
 update scan_jobs set snapshot_token=null,snapshot_until=null,
 snapshot_after=case when output is null then clock_timestamp()+make_interval(secs=>power(3,j.snapshot_attempts)+random()*3) end where id=jid;
end$$;
create function worker_health() returns jsonb language sql security definer set search_path=ap,pg_catalog,pg_temp as $$
 select jsonb_build_object('scans',count(*) filter(where state in ('queued','running')),
 'expired',count(*) filter(where lease_until<now() or (snapshot_until<now() and snapshot_attempts<4)),
 'quarantined',count(*) filter(where snapshot_attempts=4 and (snapshot_until is null or snapshot_until<=now()) and not exists(select from snapshots where job=s.id and engine='stroops-v1')),
 'incomplete24h',count(*) filter(where state='incomplete' and finished>now()-interval '24 hours')) from scan_jobs s
$$;
grant execute on function worker_health(),snapshot_data(uuid,uuid),settle_snapshot(uuid,uuid,jsonb) to ap_scan;
