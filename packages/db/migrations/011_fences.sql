set search_path=ap,pg_catalog;
alter table users add column auth_generation bigint not null default 0, add column recovering boolean not null default false;
alter table approval_attempts add column invalidated boolean not null default false;
-- Keep exposed hashes locked until settlement. Never release a signed attempt on timeout alone.
create function fence_actor(uid uuid, scope_id uuid) returns void language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
begin
 update users set auth_generation=auth_generation+1 where id=uid;
 delete from sessions where person=uid;
 update approval_attempts set invalidated=true,state=case when state='pending' then 'failed' else state end
 where signer=uid and (scope_id is null or org=scope_id) and state in ('pending','unknown');
 delete from approval_payloads p using approval_attempts a where p.attempt=a.id and a.signer=uid and a.invalidated;
end$$;
revoke all on function fence_actor(uuid,uuid) from public;
create or replace function recover_sessions(uid uuid) returns void language sql security definer set search_path=ap,pg_catalog,pg_temp as $$select fence_actor(uid,null)$$;
revoke all on function recover_sessions(uuid) from public;
grant execute on function recover_sessions(uuid) to ap_identity;
create function membership_fence() returns trigger language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
begin
 if tg_op='DELETE' or old.role is distinct from new.role then perform fence_actor(old.person,old.org);end if;
 return null;
end$$;
create trigger membership_fence after delete or update of role on memberships for each row execute function membership_fence();
create function check_hold() returns trigger language plpgsql security definer set search_path=ap,pg_catalog,pg_temp as $$
begin
 perform 1 from approval_attempts where id=new.attempt and state='unknown' and not invalidated and dispatch_at is null and expires>clock_timestamp() for update;
 if not found then raise insufficient_privilege; end if;
 return new;
end$$;
create trigger check_hold before insert on approval_payloads for each row execute function check_hold();
-- A claim can race deletion of the sealed row under READ COMMITTED.
create function check_dispatch_fence() returns trigger language plpgsql set search_path=ap,pg_catalog,pg_temp as $$
begin
 if new.invalidated or old.dispatch_at is not null then raise insufficient_privilege;end if;
 return new;
end$$;
create trigger check_dispatch_fence before update of dispatch_at on approval_attempts for each row execute function check_dispatch_fence();
