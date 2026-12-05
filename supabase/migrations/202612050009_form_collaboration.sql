begin;
create table public.form_memberships (
 form_id uuid references public.forms(id) on delete cascade,
 user_id uuid references auth.users(id) on delete cascade,
 role text not null check (role in ('editor','viewer')),
 primary key(form_id,user_id)
);
create index form_memberships_user_idx on public.form_memberships(user_id);
create table public.form_invitations (
 id uuid primary key default gen_random_uuid(),
 form_id uuid not null references public.forms(id) on delete cascade,
 email text not null,
 role text not null check (role in ('editor','viewer')),
 token_hash bytea not null unique,
 expires_at timestamptz not null default now()+interval '7 days',
 unique(form_id,email)
);
alter table public.form_memberships enable row level security;
alter table public.form_invitations enable row level security;
revoke all on public.form_memberships, public.form_invitations from public,anon,authenticated;
-- The RPC is the sole client boundary. Raw form settings and responses remain owner-only.
create function public.formsetu_collaboration(action text, args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
 actor uuid := auth.uid();
 target uuid := (args->>'formId')::uuid;
 owner_id uuid;
 member_role text;
 next_role text := args->>'role';
 address text := lower(trim(args->>'email'));
 token text;
 invite public.form_invitations;
 changed integer;
begin
 if actor is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if action='list' then
  return coalesce((select jsonb_agg(jsonb_build_object('id',f.id,'title',f.title,'role',m.role) order by f.title)
   from public.form_memberships m join public.forms f on f.id=m.form_id where m.user_id=actor),'[]');
 end if;
 if action='accept' then
  if coalesce(args->>'code','') !~ '^[a-f0-9]{64}$' then raise exception 'Invitation unavailable' using errcode='42501'; end if;
  select form_id into target from public.form_invitations where token_hash=sha256(convert_to(args->>'code','UTF8'));
 end if;
 -- Membership changes and edits share this lock, including acceptance and revocation.
 select user_id into owner_id from public.forms where id=target for update;
 if not found then raise exception 'Form or invitation unavailable' using errcode='42501'; end if;
 if action='accept' then
  delete from public.form_invitations i where i.form_id=target and i.token_hash=sha256(convert_to(args->>'code','UTF8'))
   and i.expires_at>clock_timestamp() and exists(select 1 from auth.users u where u.id=actor and u.email_confirmed_at is not null and lower(u.email)=i.email)
   returning * into invite;
  if not found or actor=owner_id then raise exception 'Invitation unavailable' using errcode='42501'; end if;
  insert into public.form_memberships values(target,actor,invite.role) on conflict do nothing;
  return jsonb_build_object('id',target);
 end if;
 select role into member_role from public.form_memberships where form_id=target and user_id=actor;
 if action='read' and (actor=owner_id or member_role is not null) then
  return (select jsonb_build_object('id',id,'title',title,'description',description,'status',status,'revision',updated_at,
   'role',case when actor=owner_id then 'owner' else member_role end,
   'questions',coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'title',q.title,'description',q.description,'type',q.type,'required',q.required) order by q.position,q.id)
    from public.questions q where q.form_id=target),'[]')) from public.forms where id=target);
 end if;
 if action='edit' and (actor=owner_id or member_role='editor') then
  -- Keep publishing, settings, and response access with the owner.
  if coalesce(length(trim(args->>'title')),0) not between 1 and 200 or length(coalesce(args->>'description',''))>5000 then
   raise exception 'Invalid form content' using errcode='22023';
  end if;
  update public.forms set title=trim(args->>'title'),description=coalesce(args->>'description',''),updated_at=clock_timestamp()
   where id=target and status='draft' and updated_at is not distinct from (args->>'revision')::timestamptz;
  if not found then raise exception 'Reload the draft before saving' using errcode='40001'; end if;
  if args ? 'questionId' then
   if coalesce(length(trim(args->>'questionTitle')),0) not between 1 and 500 then
    raise exception 'Invalid question title' using errcode='22023';
   end if;
   update public.questions set title=trim(args->>'questionTitle')
    where form_id=target and id=(args->>'questionId')::uuid;
   if not found then raise exception 'Question unavailable' using errcode='42501'; end if;
  end if;
  return '{}'::jsonb;
 end if;
 if actor<>owner_id then raise exception 'Owner access required' using errcode='42501'; end if;
 case action
 when 'manage' then
  return jsonb_build_object('members',coalesce((select jsonb_agg(jsonb_build_object('id',m.user_id,'email',u.email,'role',m.role) order by u.email)
   from public.form_memberships m join auth.users u on u.id=m.user_id where m.form_id=target),'[]'),
   'invitations',coalesce((select jsonb_agg(jsonb_build_object('id',id,'email',email,'role',role,'expiresAt',expires_at) order by expires_at) from public.form_invitations where form_id=target),'[]'));
 when 'invite' then
  if coalesce(next_role,'') not in ('editor','viewer') or coalesce(length(address),0) not between 3 and 254 or address !~ '^[^[:space:]@]+@[^[:space:]@]+$'
    or exists(select 1 from auth.users where id=actor and lower(email)=address) then
   raise exception 'Invalid invitation' using errcode='22023';
  end if;
  token := replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
  insert into public.form_invitations(form_id,email,role,token_hash) values(target,address,next_role,sha256(convert_to(token,'UTF8')))
  on conflict(form_id,email) do update set role=excluded.role,token_hash=excluded.token_hash,expires_at=excluded.expires_at;
  return jsonb_build_object('code',token);
 when 'revoke' then
  delete from public.form_invitations where form_id=target and id=(args->>'id')::uuid;
 when 'remove' then
  delete from public.form_memberships where form_id=target and user_id=(args->>'id')::uuid;
 when 'role' then
  if coalesce(next_role,'') not in ('editor','viewer') then raise exception 'Invalid role' using errcode='22023'; end if;
  update public.form_memberships set role=next_role where form_id=target and user_id=(args->>'id')::uuid;
 else raise exception 'Unknown collaboration action' using errcode='22023';
 end case;
 get diagnostics changed = row_count;
 if changed<>1 then raise exception 'Entry unavailable' using errcode='42501'; end if;
 return '{}'::jsonb;
end;
$$;
revoke all on function public.formsetu_collaboration(text,jsonb) from public,anon,authenticated;
grant execute on function public.formsetu_collaboration(text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
