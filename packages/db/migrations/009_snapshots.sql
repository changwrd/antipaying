set search_path=ap,pg_catalog;
create unique index snapshot_per_scan on snapshots(job,engine);
grant select on snapshots to ap_app;
-- The worker holds the completed job lock until snapshot and audit commit together.
create function snapshot_input() returns jsonb language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
declare j scan_jobs;
begin
 select * into j from scan_jobs s where state='complete'
 and not exists(select from snapshots where job=s.id and engine='stroops-v1')
 and scan_authorized(s) order by finished limit 1 for update skip locked;
 if not found then return null;end if;
 -- Recheck after locking with a fresh READ COMMITTED statement snapshot.
 if exists(select from snapshots where job=j.id and engine='stroops-v1') then return null;end if;
 return (select jsonb_build_object('job',j.id,'campaign',j.campaign,'checkpoint',j.checkpoint,
 'doc',convert_from(f.canonical,'UTF8'),'digest',f.digest,'tx',c.tx_hash,
 'approval',jsonb_build_object('sequence',c.ledger,'hash',c.block_hash,'closedAt',c.closed_at),
 'operations',coalesce((select jsonb_agg(o.evidence order by o.operation_id) from scan_observations s join operations o using(org,network,operation_id) where s.org=j.org and s.job=j.id and s.campaign=j.campaign),'[]'::jsonb))
 from commitments c join frozen f using(org,campaign) where c.org=j.org and c.campaign=j.campaign);
end$$;
create function save_snapshot(jid uuid, output jsonb) returns void language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
declare j scan_jobs; sid uuid; cp jsonb;
begin
 select * into strict j from scan_jobs where id=jid and state='complete' for update;
 if not scan_authorized(j) or exists(select from scan_observations s join operations o using(org,network,operation_id) where s.job=j.id and o.evidence->>'asset'='native' and not exists(select from allocations a where a.org=j.org and a.network=s.network and a.operation_id=s.operation_id and a.campaign=j.campaign)) then raise insufficient_privilege;end if;
 cp:=j.checkpoint;
 if (output->>'status') is distinct from (case when (cp->>'final')::boolean then 'final' else 'provisional' end) then raise insufficient_privilege;end if;
 insert into snapshots(org,campaign,job,cutoff,block_hash,final,engine,result)
 select j.org,j.campaign,j.id,(cp#>>'{last,sequence}')::bigint,cp#>>'{last,hash}',(cp->>'final')::boolean,'stroops-v1',
 jsonb_build_object('digest',f.digest,'transaction',c.tx_hash,'approval',jsonb_build_object('sequence',c.ledger,'hash',c.block_hash,'closedAt',c.closed_at),'coverage',cp,'report',output)
 from commitments c join frozen f using(org,campaign) where c.org=j.org and c.campaign=j.campaign returning id into strict sid;
 insert into audit_events(org,actor,role,action,record,request_id) values(j.org,j.actor,'reviewer','reconciled',sid,j.request_id);
end$$;
grant execute on function snapshot_input(),save_snapshot(uuid,jsonb) to ap_scan;
