set search_path=ap,pg_catalog;
-- PostgreSQL searches temporary relations first unless pg_temp is explicitly last.
do $$
declare f regprocedure;
begin
 for f in select oid::regprocedure from pg_proc where pronamespace='ap'::regnamespace and prosecdef loop
 execute format('alter function %s set search_path=ap,pg_catalog,pg_temp',f);
 end loop;
end$$;

-- Restrict direct SQL with application credentials as well as the normal service.
create function validate_transition() returns trigger language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
begin
 if old.state<>'draft' or
 (new.state='draft' and new.revision<>old.revision+1) or
 (new.state='review' and (new.revision<>old.revision or not exists(
 select from frozen where org=new.org and campaign=new.id and revision=new.revision))) then
 raise exception 'invalid transition' using errcode='23514';
 end if;
 return new;
end$$;
create trigger state_guard before update on campaigns for each row execute function validate_transition();

create function validate_schedule() returns trigger language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
declare
 v plan_versions;
 o organizations;
 doc jsonb:=convert_from(new.canonical,'UTF8')::jsonb;
 entries jsonb;
 total numeric;
begin
 select * into strict v from plan_versions where org=new.org and campaign=new.campaign and revision=new.revision;
 select * into strict o from organizations where id=new.org;
 select jsonb_agg(jsonb_build_object('id',id,'amountStroops',amount::text,'destination',destination) order by id collate "C"),sum(amount)
 into entries,total from obligations where org=new.org and campaign=new.campaign and revision=new.revision;
 if entries is null or jsonb_array_length(entries)>500 or total<>v.budget or v.deadline<=now()
 or new.owner_key is distinct from o.trusted_owner or new.contract is distinct from o.contract
 or v.sender=new.owner_key or exists(select from obligations where campaign=new.campaign and revision=new.revision and destination=v.sender)
 or coalesce(doc->>'salt','') !~ '^[a-f0-9]{64}$' or
 doc is distinct from jsonb_build_object('rows',entries,'sender',v.sender,'totalStroops',v.budget::text,
 'version',2,'campaignId',new.campaign,'owner',o.trusted_owner,'contractId',o.contract,'asset','native',
 'networkPassphrase','Test SDF Network ; September 2015','salt',doc->>'salt',
 'deadline',to_char(v.deadline at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) then
 raise exception 'schedule mismatch' using errcode='23514';
 end if;
 return new;
end$$;
create trigger bind_schedule before insert on frozen for each row execute function validate_schedule();

-- Invalidate all outstanding attempts when a login is recovered. Ambiguous submissions
-- remain blocked for independent resolution rather than being declared failed.
create function recover_sessions(uid uuid) returns void language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
begin
 delete from sessions where person=uid;
 update approval_attempts set state='failed' where signer=uid and state='pending';
end$$;
grant execute on function recover_sessions(uuid) to ap_identity;
revoke delete on sessions from ap_identity;
drop trigger independent on approval_attempts;
create trigger independent_owner before insert or update of signer,campaign,org on approval_attempts for each row execute function guard_review();
create index version_date on plan_versions(org,created desc);

create index scans_by_actor on scan_jobs(org,actor);
create index snapshots_by_campaign on snapshots(org,campaign);
create index reports_by_snapshot on reports(org,snapshot);

-- Serialize writes against the draft row. A concurrent late insert must not change a reviewed list.
create function guard_obligation() returns trigger language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
begin
 perform 1 from campaigns where id=new.campaign and org=new.org and state='draft' and revision=new.revision for update;
 if not found or exists(select from frozen where campaign=new.campaign) then raise insufficient_privilege;end if;
 return new;
end$$;
create trigger lock_obligation before insert on obligations for each row execute function guard_obligation();
