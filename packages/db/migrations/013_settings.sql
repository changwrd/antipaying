set search_path=ap,pg_catalog;
alter table sessions add column handle uuid unique not null default gen_random_uuid();
create function my_settings() returns jsonb language sql security definer set search_path=ap,pg_catalog,pg_temp as $$
 select jsonb_build_object('display',coalesce(display_name,''),'email',email,'sessions',(
 select jsonb_agg(jsonb_build_object('id',handle,'current',token=current_setting('ap.token',true),'created',created,'touched',touched,'mfa',mfa) order by created desc)
 from sessions where person=actor() and expires>now() and touched>now()-interval '30 minutes')) from users where id=actor()
$$;
create function change_settings(label text,other uuid) returns void language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
begin
 if actor() is null then raise insufficient_privilege;end if;
 if other is null and length(trim(label)) between 1 and 100 then
  update users set display_name=trim(label) where id=actor();
 elsif other is not null and label is null then
  perform require_step();
  delete from sessions where person=actor() and handle=other and token<>current_setting('ap.token',true);
  if not found then raise insufficient_privilege;end if;
 else raise insufficient_privilege;end if;
end$$;
alter table review_notes add column stage text not null default 'investigating' check(stage in ('investigating','reviewed','openCase')), add column written timestamptz not null default clock_timestamp();
create index review_history on review_notes(org,finding,written);
create unique index snapshot_issue on findings(org,snapshot,issue);
create function annotate(sid uuid,dest text,phase text,note text) returns void language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
declare fid uuid; cid uuid;
begin
 perform 1 from memberships where org=tenant() and person=actor() and role='reviewer' for share;
 if not found or length(trim(note)) not between 1 and 2000 then raise insufficient_privilege;end if;
 select s.campaign into cid from snapshots s where s.id=sid and s.org=tenant() and s.engine='stroops-v1' and (
 exists(select from jsonb_array_elements(s.result->'report'->'rows') r where r->>'destination'=dest and (r->>'status'<>'matched' or r->>'wrongAsset'='true')) or
 (not exists(select from jsonb_array_elements(s.result->'report'->'rows') r where r->>'destination'=dest) and exists(select from scan_observations b join operations o using(org,network,operation_id) where b.org=s.org and b.job=s.job and b.campaign=s.campaign and o.evidence->>'destination'=dest)));
 if not found then raise insufficient_privilege;end if;
 insert into findings(org,snapshot,issue) values(tenant(),sid,dest) on conflict do nothing;
 select id into strict fid from findings where org=tenant() and snapshot=sid and issue=dest for update;
 insert into review_notes(org,finding,actor,body,stage) values(tenant(),fid,actor(),trim(note),phase);
 perform record_event('investigation',cid);
end$$;
drop policy scoped on review_notes;
drop policy scoped on findings;
create policy investigator_read on review_notes for select to ap_app using(org=tenant() and access_role() in ('owner','reviewer'));
create policy finding_read on findings for select to ap_app using(org=tenant() and access_role() in ('owner','reviewer'));
grant select on review_notes,findings to ap_app;
grant execute on function my_settings(),change_settings(text,uuid),annotate(uuid,text,text,text) to ap_app;
-- Serialize concurrent invitations through the existing organization lock.
create function check_pending() returns trigger language plpgsql set search_path=ap,pg_catalog,pg_temp as $$
begin
 if exists(select from invitations where org=new.org and lower(email)=lower(new.email) and used is null and expires>now()) then raise unique_violation;end if;
 return new;
end$$;
create trigger pending before insert on invitations for each row execute function check_pending();
