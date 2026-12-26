set search_path=ap,pg_catalog;
alter table reports add column generated timestamptz not null default clock_timestamp(), add column edition integer not null default 1,add constraint report_once unique(org,snapshot),add constraint report_scope unique(org,id);
create table report_links(org uuid not null,report uuid primary key,token_hash text unique not null check(token_hash~'^[a-f0-9]{64}$'),expires timestamptz not null,revoked timestamptz,foreign key(org,report) references reports(org,id));
alter table report_links enable row level security;
create policy report_links_read on report_links for select to ap_app using(org=tenant() and access_role()='owner');
grant select(org,report,expires,revoked) on report_links to ap_app;
drop policy scoped on reports;
create policy report_read on reports for select to ap_app using(org=tenant() and access_role() in ('owner','reviewer'));
grant select on reports to ap_app;
-- Internal projection. The anonymous entry point can only select the aggregate branch.
create function audit_body(sid uuid,rid uuid,stamp timestamptz,private_copy boolean) returns jsonb language sql stable security definer set search_path=ap,pg_catalog,pg_temp as $$
 select jsonb_build_object('header',jsonb_build_object('version',1,'engine',s.engine,'id',rid,
 'generated',to_char(stamp at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
 'started',to_char(j.started at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
 'finished',to_char(j.finished at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
 'networkPassphrase',p->>'networkPassphrase','contractId',f.contract,'owner',f.owner_key,'campaignId',s.campaign,'deadline',p->>'deadline',
 'digest',f.digest,'transaction',c.tx_hash,'approval',jsonb_build_object('sequence',c.ledger,'hash',c.block_hash,'closedAt',to_char(c.closed_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')),'cutoff',s.result#>'{coverage,last}','next',s.result#>'{coverage,next}',
 'status',s.result#>>'{report,status}','totals',s.result#>'{report,totals}')) ||
 case when private_copy then jsonb_build_object('scope','private','organization',s.org,'campaign',v.name,'plan',p,'result',s.result->'report',
 'operations',coalesce((select jsonb_agg(o.evidence order by o.operation_id collate "C") from scan_observations obs join operations o using(org,network,operation_id) where obs.job=s.job and obs.org=s.org and obs.campaign=s.campaign),'[]'::jsonb))
 else jsonb_build_object('scope','summary') end
 from snapshots s join scan_jobs j on j.id=s.job and j.org=s.org and j.campaign=s.campaign join frozen f on f.org=s.org and f.campaign=s.campaign
 join plan_versions v on v.org=f.org and v.campaign=f.campaign and v.revision=f.revision join commitments c on c.org=s.org and c.campaign=s.campaign
 cross join lateral (select convert_from(f.canonical,'UTF8')::jsonb p) doc
 where s.id=sid and j.state='complete' and s.engine='stroops-v1' and s.result->>'digest'=f.digest and s.result->>'transaction'=c.tx_hash and s.result->'coverage'=j.checkpoint
$$;
revoke all on function audit_body(uuid,uuid,timestamptz,boolean) from public,ap_app;
create function report_open(sid uuid,issue boolean) returns jsonb language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
declare r reports; priv boolean:=access_role()='reviewer';
begin
 if access_role() is null or access_role() not in ('owner','reviewer') or (issue and not priv) then raise insufficient_privilege;end if;
 perform 1 from snapshots where org=tenant() and id=sid for update;
 if not found then return null;end if;
 select * into r from reports where org=tenant() and snapshot=sid;
 if not found then
  if not issue then return null;end if;
  insert into reports(org,snapshot,bundle_hash) values(tenant(),sid,'') returning * into r;
  perform record_event('reportCreated',r.id);
 end if;
 perform record_event('reportAccess',r.id);
 return jsonb_build_object('body',audit_body(sid,r.id,r.generated,priv),'expected',case when priv then r.bundle_hash end);
end$$;
create function seal_report(rid uuid,digest text) returns void language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
begin
 if access_role() is distinct from 'reviewer' or digest!~'^[a-f0-9]{64}$' then raise insufficient_privilege;end if;
 update reports set bundle_hash=digest where org=tenant() and id=rid and bundle_hash='';if not found then raise insufficient_privilege;end if;
end$$;
create function change_link(sid uuid,hashed text) returns timestamptz language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
declare rid uuid; expiry timestamptz;
begin
 if access_role() is distinct from 'owner' then raise insufficient_privilege;end if;
 perform require_step();
 select id into rid from reports where org=tenant() and snapshot=sid and bundle_hash<>'' for update;
 if not found then raise insufficient_privilege; end if;
 if hashed is null then
 update report_links set revoked=clock_timestamp() where report=rid and org=tenant() and revoked is null;
 perform record_event('reportRevoked',rid);
 else
 expiry:=clock_timestamp()+interval '24 hours';
 insert into report_links values(tenant(),rid,hashed,expiry,null) on conflict(report) do update set token_hash=excluded.token_hash,expires=excluded.expires,revoked=null;
 perform record_event('reportShared',rid);
 end if;return expiry;
end$$;
create function public_summary(hashed text) returns jsonb language sql stable security definer set search_path=ap,pg_catalog,pg_temp as $$
 select audit_body(r.snapshot,r.id,r.generated,false) from report_links l join reports r on l.org=r.org and l.report=r.id where l.token_hash=hashed and l.expires>now() and l.revoked is null and r.bundle_hash<>''
$$;
grant execute on function report_open(uuid,boolean),seal_report(uuid,text),change_link(uuid,text),public_summary(text) to ap_app;
