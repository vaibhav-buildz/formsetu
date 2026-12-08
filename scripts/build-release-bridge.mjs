import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'

export async function buildReleaseBridge() {
  const manifest = JSON.parse(await readFile('supabase/release-manifest.json', 'utf8'))
  async function reviewed(version) {
    const entry = manifest.migrations.find(({ file }) => file.startsWith(`${version}_`))
    assert.ok(entry, `Missing reviewed migration ${version}`)
    const sql = (await readFile(`supabase/migrations/${entry.file}`, 'utf8')).replace(/\r\n/g, '\n')
    assert.equal(createHash('sha256').update(sql).digest('hex'), entry.sha256)
    assert.match(sql, /^begin;[\s\S]+commit;\s*$/i)
    return sql.replace(/^begin;|commit;\s*$/gi, '').trim()
  }

  const atomic = await reviewed('202612040001')
  const submission = atomic.match(/create or replace function public\.formsetu_insert_response\([\s\S]*?end \$\$;/)
  assert.ok(submission)
  const insert = /  insert into public\.responses\(form_id, answers, metadata, respondent_email\)[\s\S]*?returning \* into result;/
  assert.match(submission[0], insert)
  const markedSubmission = submission[0].replace(insert, statement => `  declare
    previous_marker text := current_setting('formsetu.bridge_submission', true);
  begin
    perform set_config('formsetu.bridge_submission', 'on', true);
${statement}
    perform set_config('formsetu.bridge_submission', coalesce(previous_marker, 'off'), true);
  end;`)
  const guarded = (sql, trigger) => {
    const clause = `for each row execute function public.${trigger}()`
    assert.ok(sql.includes(clause))
    return sql.replace(clause, `for each row when (current_user = 'service_role' and current_setting('formsetu.bridge_submission', true) = 'on') execute function public.${trigger}()`)
  }

  return [
    'begin;',
    "set local lock_timeout = '4s';",
    `do $$ begin
      if to_regprocedure('public.formsetu_insert_response(jsonb,text)') is null
        or exists (select 1 from pg_trigger where tgrelid = 'public.responses'::regclass and tgname in ('formsetu_booking_guard', 'formsetu_upload_links'))
        or to_regprocedure('public.formsetu_save_snapshot(uuid,jsonb,jsonb,boolean)') is not null
        or to_regprocedure('public.formsetu_attach_certificate(uuid,text)') is not null
      then raise exception 'Expected unbridged Stage 1 schema'; end if;
    end $$;`,
    markedSubmission,
    guarded(await reviewed('202612050003'), 'formsetu_check_booking'),
    guarded(await reviewed('202612050004'), 'formsetu_link_uploads'),
    await reviewed('202612050006'),
    await reviewed('202612050007'),
    "notify pgrst, 'reload schema';",
    'commit;',
  ].join('\n')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.stdout.write(`${await buildReleaseBridge()}\n`)
}
