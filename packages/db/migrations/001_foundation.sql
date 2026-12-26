revoke create on schema public from public;
create schema ap;
set search_path=ap,pg_catalog;
revoke all on schema ap from public;
grant usage on schema ap to ap_app,ap_identity;
alter default privileges revoke execute on functions from public;
create type member_role as enum ('owner','distributor','reviewer');
create domain money_units as numeric check(value>0 and value<=9223372036854775807 and trunc(value)=value);
create domain wallet as text check(value ~ '^G[A-Z2-7]{55}$');
create table users(id uuid primary key, email text unique not null, display_name text);
create table organizations(id uuid primary key default gen_random_uuid(), name text not null, kind text not null,
 trusted_owner wallet, contract text check(contract ~ '^C[A-Z2-7]{55}$'));
create table memberships(org uuid references organizations, person uuid references users, role member_role not null, primary key(org,person));
create index membership_list on memberships(person);
create table sessions(token text primary key check(length(token)=64),person uuid not null references users, mfa boolean not null,
 created timestamptz not null default now(), touched timestamptz not null default now(),expires timestamptz not null default now()+interval '8 hours');
create index sessions_person on sessions(person);
create table limits(bucket text primary key, hits int not null, until_at timestamptz not null);
grant select,insert,update on users,limits to ap_identity;
grant insert,select,delete on sessions to ap_identity;
create table invitations(org uuid not null references organizations, id uuid primary key default gen_random_uuid(), token text unique not null check(length(token)=64),email text not null,role member_role not null,expires timestamptz not null default now()+interval '48 hours',used timestamptz);
create index invitation_queue on invitations(org,expires);
create table audit_events(org uuid not null references organizations,id uuid primary key default gen_random_uuid(),actor uuid not null references users,role member_role not null,action text not null,record uuid not null,request_id uuid not null default gen_random_uuid(),outcome text not null default 'success',at timestamptz not null default clock_timestamp());
create index activity on audit_events(org,at desc);
create table campaigns(org uuid not null references organizations,id uuid primary key default gen_random_uuid(),author uuid not null references users,
 revision integer not null default 0 check(revision>=0),state text not null default 'draft' check(state in ('draft','review')),unique(org,id));
create table plan_versions(org uuid not null,campaign uuid not null, revision integer not null check(revision>0),name text not null, sender wallet not null,budget money_units not null,deadline timestamptz not null,created timestamptz default now() not null,
 primary key(org,campaign,revision),foreign key(org,campaign) references campaigns(org,id));
create table obligations(org uuid not null,campaign uuid not null,revision integer not null,id text check(id ~ '^[A-Za-z0-9_-]{1,64}$'),destination wallet not null,amount money_units not null,
 primary key(org,campaign,revision,id),unique(org,campaign,revision,destination),foreign key(org,campaign,revision) references plan_versions);
create table frozen(org uuid not null,campaign uuid primary key, revision integer not null,canonical bytea not null,digest text not null check(digest=encode(sha256(canonical),'hex')),owner_key wallet not null,contract text not null,unique(org,campaign),foreign key(org,campaign,revision) references plan_versions);
create table approval_attempts(org uuid not null,campaign uuid not null,id uuid primary key default gen_random_uuid(),signer uuid not null references users,state text not null default 'pending' check(state in ('pending','failed','unknown','confirmed')),unique(org,campaign,id),foreign key(org,campaign) references frozen(org,campaign));
create unique index active_attempt on approval_attempts(campaign) where state<>'failed';
create table commitments(org uuid not null,campaign uuid primary key,attempt uuid not null,tx_hash text not null unique,ledger bigint not null check(ledger>0),block_hash text not null,closed_at timestamptz not null,unique(org,campaign),foreign key(org,campaign,attempt) references approval_attempts(org,campaign,id));
create table scan_jobs(org uuid not null,campaign uuid not null,id uuid primary key default gen_random_uuid(),actor uuid not null references users,request_id uuid not null,state text not null default 'queued' check(state in ('queued','running','complete','incomplete')),cursor_value text,lease_until timestamptz,run_after timestamptz default now(),unique(org,request_id),unique(org,campaign,id),foreign key(org,campaign) references commitments(org,campaign));
create unique index active_scan on scan_jobs(campaign) where state in ('queued','running');
create index runnable on scan_jobs(state,run_after);
create table operations(org uuid not null references organizations,network text not null check(network='testnet'),operation_id text not null,ledger bigint not null check(ledger>0),evidence jsonb not null,primary key(org,network,operation_id));
create table allocations(org uuid not null,network text not null,operation_id text not null,campaign uuid not null,primary key(network,operation_id),foreign key(org,network,operation_id) references operations,foreign key(org,campaign) references commitments(org,campaign));
create table snapshots(org uuid not null,campaign uuid not null,job uuid not null,id uuid primary key default gen_random_uuid(),cutoff bigint not null,block_hash text not null,final boolean not null,engine text not null,result jsonb not null,unique(org,id),foreign key(org,campaign,job) references scan_jobs(org,campaign,id));
create table findings(org uuid not null,snapshot uuid not null,id uuid primary key default gen_random_uuid(),issue text not null,unique(org,id),foreign key(org,snapshot) references snapshots(org,id));
create table review_notes(org uuid not null,finding uuid not null,id uuid primary key default gen_random_uuid(),actor uuid not null references users,body text not null,foreign key(org,finding) references findings(org,id));
create table reports(org uuid not null,snapshot uuid not null,id uuid primary key default gen_random_uuid(),bundle_hash text not null,foreign key(org,snapshot) references snapshots(org,id));

-- Session secrets are generated by the identity connection. No app grants on sessions or users.
create function actor() returns uuid language sql stable security definer set search_path=ap,pg_catalog as $$
 select person from sessions where token=current_setting('ap.token',true) and expires>now() and touched>now()-interval '30 minutes'
$$;
create function tenant() returns uuid language sql stable as $$select nullif(current_setting('ap.org',true),'')::uuid$$;
create function access_role() returns member_role language sql stable security definer set search_path=ap,pg_catalog as $$
 select m.role from memberships m join sessions s on s.person=m.person where m.org=tenant() and m.person=actor()
 and s.token=current_setting('ap.token',true) and (m.role<>'owner' or s.mfa)
$$;
create function identity_info() returns jsonb language plpgsql security definer set search_path=ap,pg_catalog as $$
declare uid uuid:=actor(); result jsonb;
begin
 update sessions set touched=now() where token=current_setting('ap.token',true) and person=uid returning jsonb_build_object('id',uid,'mfa',mfa,'fresh',created>now()-interval '10 minutes','orgs',
 (select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'name',o.name,'role',m.role) order by o.name),'[]') from memberships m join organizations o on o.id=m.org where person=uid and (m.role<>'owner' or sessions.mfa))) into result;
 return result;
end$$;
create function finish_session() returns void language sql security definer set search_path=ap,pg_catalog as $$delete from sessions where token=current_setting('ap.token',true)$$;
create function record_event(event text,target uuid) returns void language sql security definer set search_path=ap,pg_catalog as $$
 insert into audit_events(org,actor,role,action,record) values(tenant(),actor(),access_role(),event,target)
$$;
create function require_step() returns void language plpgsql security definer set search_path=ap,pg_catalog as $$
begin
 if not exists(select from sessions where token=current_setting('ap.token',true) and person=actor() and mfa and created>now()-interval '10 minutes') then raise insufficient_privilege; end if;
end$$;
create function create_org(label text,category text,display text) returns uuid language plpgsql security definer set search_path=ap,pg_catalog as $$
declare oid uuid;
begin
 perform require_step();
 insert into organizations(name,kind) values(label,category) returning id into oid;
 update users set display_name=display where id=actor();
 insert into memberships values(oid,actor(),'owner');
 perform set_config('ap.org',oid::text,true);
 perform record_event('create',oid);
 return oid;
end$$;
create function join_org(secret text) returns uuid language plpgsql security definer set search_path=ap,pg_catalog as $$
declare inv invitations;
begin
 update invitations set used=now() where token=secret and used is null and expires>now() and email=(select email from users where id=actor()) returning * into inv;
 if not found then raise insufficient_privilege; end if;
 if inv.role='owner' then perform require_step();end if;
 insert into memberships values(inv.org,actor(),inv.role);
 perform set_config('ap.org',inv.org::text,true);
 perform record_event('join',inv.id);
 return inv.org;
end$$;
create function manage(action_name text,target uuid,label text,detail text,new_role member_role) returns uuid language plpgsql security definer set search_path=ap,pg_catalog as $$
declare oid uuid:=tenant();
begin
 perform require_step();
 perform 1 from organizations where id=oid for update;
 if access_role() is distinct from 'owner' then raise insufficient_privilege;end if;
 if action_name='profile' then update organizations set name=label,kind=detail where id=oid;target:=oid;
 elsif action_name='invite' then insert into invitations(org,email,token,role) values(oid,label,detail,new_role) returning id into target;
 elsif action_name='cancel' then update invitations set used=now() where org=oid and id=target and used is null;
 elsif action_name in ('revoke','assign') then
 if not exists(select from memberships where org=oid and person=target) then raise insufficient_privilege;end if;
 if action_name='revoke' then delete from memberships where org=oid and person=target;
 else update memberships set role=new_role where org=oid and person=target;end if;
 if not exists(select from memberships where org=oid and role='owner') then raise exception 'last owner' using errcode='23514';end if;
 insert into audit_events(org,actor,role,action,record) values(oid,actor(),'owner',action_name,target);
 delete from sessions where person=target;
 return target;
 else raise insufficient_privilege;end if;
 perform record_event(action_name,target);
 return target;
end$$;
create function members() returns table(person uuid,email text,role member_role) language sql security definer set search_path=ap,pg_catalog as $$
 select m.person,u.email,m.role from memberships m join users u on u.id=m.person where org=tenant() and access_role()='owner'
$$;
create function guard_review() returns trigger language plpgsql security definer set search_path=ap,pg_catalog as $$
begin
 if exists(select from campaigns where id=new.campaign and author=new.signer) then raise insufficient_privilege;end if;
 if not exists(select from memberships where person=new.signer and org=new.org and role='owner') then raise insufficient_privilege;end if;
 return new;
end$$;
create trigger independent before insert or update on approval_attempts for each row execute function guard_review();
grant execute on function actor(),tenant(),access_role(),identity_info(),finish_session(),record_event(text,uuid),create_org(text,text,text),join_org(text),manage(text,uuid,text,text,member_role),members() to ap_app;

do $$
declare tbl text;
begin
 foreach tbl in array array['memberships','invitations','campaigns','plan_versions','obligations','frozen','approval_attempts','commitments','scan_jobs','operations','allocations','snapshots','findings','review_notes','reports','audit_events'] loop
 execute format('alter table %I enable row level security',tbl);
 execute format('create policy scoped on %I for select to ap_app using(org=ap.tenant() and ap.access_role() is not null)',tbl);
 end loop;
end$$;
alter table organizations enable row level security;
create policy scoped on organizations for select to ap_app using(id=tenant() and access_role() is not null);
drop policy scoped on invitations;
create policy owners on invitations for select to ap_app using(org=tenant() and access_role()='owner');
grant select on organizations,campaigns,plan_versions,obligations,frozen,audit_events to ap_app;
grant select(id,org,email,role,expires,used) on invitations to ap_app;
grant insert(org,author) on campaigns to ap_app;
grant update(revision,state) on campaigns to ap_app;
grant insert on plan_versions,obligations,frozen to ap_app;
create policy write_campaign on campaigns for insert to ap_app with check(org=tenant() and author=actor() and access_role()='distributor');
create policy change_campaign on campaigns for update to ap_app using(org=tenant() and author=actor() and state='draft' and access_role()='distributor') with check(org=tenant() and author=actor());
create function open_draft(o uuid,c uuid,r integer) returns boolean language sql stable security definer set search_path=ap,pg_catalog as $$
 select exists(select from campaigns where org=o and id=c and revision=r and author=actor() and state='draft' and org=tenant() and access_role()='distributor')
$$;
grant execute on function open_draft(uuid,uuid,integer) to ap_app;
create policy draft on plan_versions for insert to ap_app with check(open_draft(org,campaign,revision));
create policy draft on obligations for insert to ap_app with check(open_draft(org,campaign,revision));
create policy draft on frozen for insert to ap_app with check(open_draft(org,campaign,revision));
