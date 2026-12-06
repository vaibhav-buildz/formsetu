-- Schema metadata only. Run as an administrator; contains no application rows.
begin transaction read only;
select jsonb_build_object(
 'tables', (select jsonb_agg(jsonb_build_object('schema',n.nspname,'name',c.relname,'rls',c.relrowsecurity,'forced',c.relforcerowsecurity)) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','storage') and c.relkind='r'),
 'policies', (select jsonb_agg(to_jsonb(p)) from pg_policies p where schemaname in ('public','storage')),
 'functions', (select jsonb_agg(jsonb_build_object('name',p.proname,'arguments',pg_get_function_identity_arguments(p.oid),'securityDefiner',p.prosecdef,'configuration',p.proconfig,'definition',pg_get_functiondef(p.oid),'anonExecute',has_function_privilege('anon',p.oid,'EXECUTE'),'authenticatedExecute',has_function_privilege('authenticated',p.oid,'EXECUTE'),'serviceExecute',has_function_privilege('service_role',p.oid,'EXECUTE'))) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prokind='f'),
 'grants', (select jsonb_agg(jsonb_build_object('table_schema',n.nspname,'table_name',c.relname,'grantee',case when a.grantee=0 then 'PUBLIC' else pg_get_userbyid(a.grantee) end,'privilege_type',a.privilege_type,'is_grantable',a.is_grantable)) from pg_class c join pg_namespace n on n.oid=c.relnamespace cross join lateral aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a where n.nspname in ('public','storage') and c.relkind='r' and (a.grantee=0 or pg_get_userbyid(a.grantee) in ('anon','authenticated','service_role'))),
 'constraints', (select jsonb_agg(jsonb_build_object('table',c.conrelid::regclass::text,'name',c.conname,'definition',pg_get_constraintdef(c.oid),'validated',c.convalidated)) from pg_constraint c join pg_namespace n on n.oid=c.connamespace where n.nspname='public'),
 'indexes', (select jsonb_agg(to_jsonb(i)) from pg_indexes i where schemaname='public'),
 'buckets', (select jsonb_agg(jsonb_build_object('id',id,'public',public,'fileSizeLimit',file_size_limit,'allowedMimeTypes',allowed_mime_types)) from storage.buckets)
)::text;
rollback;
