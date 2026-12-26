set search_path=ap,pg_catalog;
create role ap_scan nologin nosuperuser nobypassrls;
grant usage on schema ap to ap_scan;
alter table scan_jobs drop constraint scan_jobs_state_check,
 add check(state in ('queued','running','complete','incomplete','failed','cancelled')),
 add column started timestamptz not null default clock_timestamp(),
 add column finished timestamptz, add column lease uuid, add column failures int not null default 0,
 add column pages int not null default 0,add column checkpoint jsonb,add column reason text;
create table scan_observations(org uuid not null,campaign uuid not null,job uuid not null,network text not null,operation_id text not null,unlisted boolean not null,
 primary key(job,operation_id),foreign key(org,campaign,job) references scan_jobs(org,campaign,id),
 foreign key(org,network,operation_id) references operations(org,network,operation_id));
alter table scan_observations enable row level security;
create policy scoped on scan_observations for select to ap_app using(org=tenant() and access_role() is not null);
grant select on scan_observations,operations to ap_app;
grant select(org,id,campaign,actor,state,started,finished,pages,checkpoint) on scan_jobs to ap_app;
create index scan_history on scan_jobs(org,campaign,started desc);
create function request_scan(cid uuid,rid uuid) returns uuid language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
declare existing uuid;
begin
 if access_role() is distinct from 'reviewer' then raise insufficient_privilege; end if;
 perform 1 from commitments where campaign=cid and org=tenant() for update;
 if not found then return null;end if;
 select id into existing from scan_jobs where org=tenant() and campaign=cid and (request_id=rid or state in ('queued','running')) order by (request_id=rid) desc limit 1;
 if found then return existing;end if;
 insert into scan_jobs(org,campaign,actor,request_id) values(tenant(),cid,actor(),rid) returning id into existing;
 perform record_event('scan_queued',cid);return existing;
end$$;
create function cancel_scan(cid uuid,jid uuid) returns boolean language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
begin
 if access_role() is distinct from 'reviewer' then raise insufficient_privilege;end if;
 update scan_jobs set state='cancelled',finished=clock_timestamp(),lease=null,lease_until=null where org=tenant() and campaign=cid and id=jid and actor=actor() and state in ('queued','running');
 if not found then return false; end if;perform record_event('scan_cancelled',cid);return true;
end$$;
grant execute on function request_scan(uuid,uuid),cancel_scan(uuid,uuid) to ap_app;
create function scan_authorized(j scan_jobs) returns boolean language sql security definer set search_path=ap,pg_catalog,pg_temp as $$
 select exists(select from memberships m join organizations o on o.id=m.org join frozen f on f.org=m.org and f.campaign=j.campaign
 join commitments c on c.campaign=f.campaign and c.org=f.org join approval_attempts a on a.id=c.attempt and a.org=c.org and a.campaign=c.campaign
 where m.org=j.org and m.person=j.actor and m.role='reviewer' and o.contract=f.contract and o.trusted_owner=f.owner_key and a.state='confirmed' and a.expected_hash=c.tx_hash for share of m,o)
$$;
create function scan_end(j scan_jobs,outcome text,why text) returns void language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
begin
 update scan_jobs set state=outcome,reason=why,finished=clock_timestamp(),lease_until=null,lease=null where id=j.id;
 insert into audit_events(org,actor,role,action,record,request_id) values(j.org,j.actor,'reviewer','scan_'||outcome,j.campaign,j.request_id);
end$$;
create function take_scan() returns jsonb language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
declare j scan_jobs;
begin
 select * into j from scan_jobs where state in ('queued','running') and run_after<=now() and (lease_until is null or lease_until<now()) order by run_after,started limit 1 for update skip locked;
 if not found then return null;end if;
 if not scan_authorized(j) or j.failures>=4 or j.pages>=10000 then perform scan_end(j,'failed','blocked');return null;end if;
 update scan_jobs set state='running',lease=gen_random_uuid(),lease_until=clock_timestamp()+interval '3 minutes',failures=failures+1 where id=j.id returning * into j;
 return (select jsonb_build_object('id',j.id,'lease',j.lease,'org',j.org,'campaign',j.campaign,'checkpoint',j.checkpoint,'doc',convert_from(f.canonical,'UTF8'),'digest',f.digest,'tx',c.tx_hash,'approval',jsonb_build_object('sequence',c.ledger,'hash',c.block_hash,'closedAt',c.closed_at)) from frozen f join commitments c using(org,campaign) where c.org=j.org and c.campaign=j.campaign);
end$$;
create function save_scan(jid uuid,claim uuid,outcome text,progress jsonb,observations jsonb) returns void language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
declare j scan_jobs; op jsonb; conflict_found boolean:=false;
begin
 select * into strict j from scan_jobs where id=jid and state='running' and lease=claim and lease_until>clock_timestamp() for update;
 if not scan_authorized(j) then perform scan_end(j,'failed','revoked');return;end if;
 if outcome='retry' and j.failures<4 then
 update scan_jobs set lease_until=null,lease=null,run_after=clock_timestamp()+make_interval(secs=>power(3,j.failures)+random()*3) where id=j.id;return;
 elsif outcome in ('gap','retry','failed') then perform scan_end(j,case when outcome='failed' then 'failed' else 'incomplete' end,outcome);return;end if;
 if outcome not in ('more','complete') or progress is null or jsonb_array_length(observations)>25 then raise insufficient_privilege;end if;
 for op in select value from jsonb_array_elements(observations) loop
  if (op->>'network') is distinct from 'Test SDF Network ; September 2015' or (op->>'kind') is distinct from 'payment' or (op->>'successful') is distinct from 'true' or not exists(
   select from commitments c join frozen f using(org,campaign) where c.org=j.org and c.campaign=j.campaign and c.ledger<(op->>'ledger')::bigint and convert_from(f.canonical,'UTF8')::jsonb->>'sender'=op->>'source' and (op->>'closedAt')::timestamptz<=(convert_from(f.canonical,'UTF8')::jsonb->>'deadline')::timestamptz) then raise insufficient_privilege;end if;
  insert into operations values(j.org,'testnet',op->>'id',(op->>'ledger')::bigint,op) on conflict do nothing;
  if not exists(select from operations where org=j.org and network='testnet' and operation_id=op->>'id' and (evidence-'unlisted')=(op-'unlisted')) then perform scan_end(j,'incomplete','integrity');return;end if;
  insert into scan_observations values(j.org,j.campaign,j.id,'testnet',op->>'id',coalesce((op->>'unlisted')::boolean,false)) on conflict do nothing;
  if op->>'asset'='native' then
   insert into allocations values(j.org,'testnet',op->>'id',j.campaign) on conflict do nothing;
   if not exists(select from allocations where org=j.org and campaign=j.campaign and network='testnet' and operation_id=op->>'id') then conflict_found=true;end if;
  end if;
 end loop;
 update scan_jobs set checkpoint=progress,cursor_value=progress->>'cursor',pages=pages+1,failures=0,lease=null,lease_until=null,run_after=clock_timestamp() where id=j.id;
 -- A later scan cannot silently omit a previously observed operation within its cutoff.
 if outcome='complete' and exists(select from scan_observations s join operations o using(org,network,operation_id) where s.org=j.org and s.campaign=j.campaign and o.ledger<=(progress->'last'->>'sequence')::bigint and not exists(select from scan_observations n where n.job=j.id and n.operation_id=s.operation_id)) then conflict_found=true;end if;
 if conflict_found then perform scan_end(j,'incomplete','integrity');elsif outcome='complete' then perform scan_end(j,'complete',null);end if;
end$$;
grant execute on function take_scan(),save_scan(uuid,uuid,text,jsonb,jsonb) to ap_scan;
