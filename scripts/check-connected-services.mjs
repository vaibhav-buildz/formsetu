// Read-only checks: no production rows, messages, migrations, or deployments.
import { readFile, writeFile } from 'node:fs/promises'
const text = await readFile('.env.local', 'utf8')
const env = Object.fromEntries(text.split(/\r?\n/).filter(line => /^\s*[A-Z_]+=/.test(line)).map(line => {
  const index = line.indexOf('=')
  return [line.slice(0, index).trim(), line.slice(index + 1).trim().replace(/^['"]|['"]$/g, '')]
}))
const results = []
const record = (name, status, details) => { const item = { name, status, ...details }; results.push(item); console.log(JSON.stringify(item)) }
record('Local release environment presence', 'CHECKED', { missing: ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'NEXT_PUBLIC_APP_URL', 'APPROVAL_SIGNING_SECRET'].filter(name => !env[name]) })
try {
  const url = new URL(env.NEXT_PUBLIC_SUPABASE_URL)
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.supabase.co') || url.username || url.password) throw Error('Unsupported configuration')
  const response = await fetch(new URL('/rest/v1/', url), { headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` }, signal: AbortSignal.timeout(15000) })
  if (response.status !== 200) record('Configured Supabase schema metadata', 'BLOCKED', { httpStatus: response.status })
  else {
    const schema = await response.json()
    const expected = ['formsetu_insert_response', 'formsetu_reorder_questions', 'formsetu_create_form', 'formsetu_take_rate_limit', 'formsetu_record_event', 'formsetu_save_snapshot', 'formsetu_attach_certificate']
    const missingRpc = expected.filter(name => !schema.paths?.[`/rpc/${name}`])
    const required = { forms: ['id','user_id','settings','status','slug'], questions: ['id','form_id','type','rules'], responses: ['id','form_id','answers','metadata','respondent_email'], file_uploads: ['response_id','question_id','storage_path'], email_otp_verifications: ['id','form_id','email','otp','verified','expires_at'] }
    const missingColumns = Object.entries(required).flatMap(([table, columns]) => columns.filter(column => !schema.definitions?.[table]?.properties?.[column]).map(column => `${table}.${column}`))
    record('Configured Supabase schema metadata', missingRpc.length || missingColumns.length ? 'BLOCKED' : 'PASS', { missingRpc, missingColumns, rlsPoliciesVerified: false })
  }
} catch { record('Configured Supabase schema metadata', 'BLOCKED', { reason: 'Metadata endpoint unavailable; no application rows queried' }) }
if (env.RESEND_API_KEY && !process.argv.includes('--schema-only')) {
  try {
    const response = await fetch('https://api.resend.com/domains', { headers: { Authorization: `Bearer ${env.RESEND_API_KEY}` }, signal: AbortSignal.timeout(15000) })
    await response.body?.cancel()
    record('Resend read-only API authentication', response.ok ? 'PASS' : 'BLOCKED', { httpStatus: response.status, deliveryVerified: false })
  } catch { record('Resend read-only API authentication', 'BLOCKED', { reason: 'Provider endpoint unavailable' }) }
}
if (env.GEMINI_API_KEY && !process.argv.includes('--schema-only')) {
  process.env.GEMINI_API_KEY = env.GEMINI_API_KEY
  if (env.GEMINI_MODEL) process.env.GEMINI_MODEL = env.GEMINI_MODEL
  try {
    const { generateFormWithAI } = await import('../lib/ai.ts')
    const response = await generateFormWithAI('Create a synthetic QA form with exactly one optional short-text question titled Test answer. No personal information.')
    record('Gemini synthetic generation', response.questions.length ? 'PASS' : 'BLOCKED', { realProviderResponse: Boolean(response.questions.length) })
  } catch (error) {
    const quota = error?.message === 'AI_QUOTA_EXCEEDED'
    record('Gemini synthetic generation', 'BLOCKED', { reason: quota ? 'Provider quota exhausted' : 'No configured application model completed the request', ...(typeof error?.status === 'number' ? { httpStatus: error.status } : {}) })
  }
}
await writeFile(`coverage/formsetu-audit/${process.argv.includes('--schema-only') ? 'connected-schema' : 'connected-services'}.json`, JSON.stringify(results, null, 2))
