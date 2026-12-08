// Official CLI's enforced read-only route. Credentials stay in CLI auth/env.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
try { process.loadEnvFile('.env.local') } catch (error) { if (error.code !== 'ENOENT') throw error }
const local = process.argv.includes('--local')
const directory = 'coverage/formsetu-audit'
await mkdir(directory,{ recursive: true })
const source = await readFile('supabase/tests/release-catalog.sql','utf8')
const query = source.replace(/^begin transaction read only;\s*$/m,'').replace(/^rollback;\s*$/m,'')
// The CLI supplies its own read-only transaction and rejects explicit BEGIN.
assert.match(query,/^select jsonb_build_object\(/m)
await writeFile(`${directory}/catalog-query.sql`,query)
let target = ''
if (!local) {
 const project = process.env.SUPABASE_PROJECT_REF || new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname.split('.')[0]
 assert.match(project,/^[a-z]{20}$/,'Provide the existing SUPABASE_PROJECT_REF securely')
 target = ` --remote=${project}`
}
const args = ['exec','--yes','--package=supabase@3.5.0','--cache',`${directory}/npm-cache`,'--','supabase','db','query','--read-only','--file',`${directory}/catalog-query.sql`,'--output-format','json']
if (target) args.push(target.trim())
const execute = promisify(execFile)
const filename = `${directory}/release-catalog-${local ? 'cli-local' : 'production'}.json`
try {
 const result = process.platform === 'win32'
  ? await execute(process.env.ComSpec || 'cmd.exe',['/d','/s','/c',`npm.cmd ${args.join(' ')}`],{ maxBuffer: 32 * 1024 * 1024,windowsHide: true })
  : await execute('npm',args,{ maxBuffer: 32 * 1024 * 1024 })
 const output = JSON.parse(result.stdout)
 assert.equal(output.rows?.length,1,'Expected a single catalog export row')
 const raw = output.rows[0].jsonb_build_object
 const catalog = typeof raw === 'string' ? JSON.parse(raw) : raw
 // SQL aggregates return null for an empty function inventory. Export that
 // evidence so the security verifier can report missing RPCs explicitly.
 assert.ok(Array.isArray(catalog?.tables) && Object.hasOwn(catalog,'functions'),'Missing catalog fields')
 await writeFile(filename,JSON.stringify(catalog,null,2))
 console.log(`Exported read-only ${local ? 'local' : 'production'} catalog to ${filename}; run verify-release-catalog.mjs and review policies manually`)
} catch (error) {
 await writeFile(`${directory}/catalog-export-failure-private.log`,`${error.message}\n${error.stderr || ''}`)
 console.error('Catalog export unavailable. Authenticate the official Supabase CLI or configure SUPABASE_ACCESS_TOKEN privately; inspect the ignored private log. No catalog success is claimed.')
 process.exitCode = 2
}
