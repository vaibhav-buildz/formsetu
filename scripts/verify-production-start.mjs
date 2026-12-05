import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { createWriteStream } from 'node:fs'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'

const config = JSON.parse(await readFile('coverage/formsetu-audit/supabase-local-env.json', 'utf8'))
assert.equal(new URL(config.API_URL).hostname, '127.0.0.1')
const base = 'http://127.0.0.1:3101'
const env = { ...process.env, NEXT_PUBLIC_APP_URL: base, NEXT_PUBLIC_SUPABASE_URL: config.API_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY: config.ANON_KEY, SUPABASE_SERVICE_ROLE_KEY: config.SERVICE_ROLE_KEY, GEMINI_API_KEY: '', RESEND_API_KEY: '', NEXT_TELEMETRY_DISABLED: '1' }
const log = createWriteStream('coverage/formsetu-audit/final-startup.log')
const child = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', '3101'], { env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
child.stdout.pipe(log, { end: false }); child.stderr.pipe(log, { end: false })
const exit = new Promise((resolve, reject) => { child.once('error', reject); child.once('close', code => log.end(() => resolve(code))) })
const results = []
try {
  let ready = false
  for (let i = 0; i < 60; i++) {
    if (child.exitCode !== null) throw Error('Production process exited before readiness')
    ready = await fetch(base + '/manifest.json').then(r => r.ok).catch(() => false)
    if (ready) break
    await delay(250)
  }
  assert.equal(ready, true)
  const cases = [['GET','/login',200],['GET','/signup',200],['GET','/forgot-password',200],['GET','/reset-password',200],['GET','/portal',200],['GET','/manifest.json',200],['GET','/sw.js',200],['GET','/dashboard',307],['GET','/api/portal/submissions',401],['GET','/api/v1/forms',401],['POST','/api/ai/audit',401,{questions:[]}],['POST','/api/ai/suggest-fields',401,{}],['GET','/f/not-a-release-fixture',404]]
  for (const [method,path,expected,body] of cases) {
    const name = `${method} ${path}`
    try {
      const response = await fetch(base + path, { method, redirect: 'manual', signal: AbortSignal.timeout(10000), ...(body ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}) })
      assert.equal(response.status, expected)
      if (path === '/login') assert.ok(response.headers.get('content-security-policy')?.includes("object-src 'none'"))
      if (path === '/sw.js') assert.equal((await response.text()).includes('caches.open'), false)
      else await response.body?.cancel()
      results.push({ name, status: 'PASS', httpStatus: response.status })
    } catch { results.push({ name, status: 'FAIL' }); process.exitCode = 1 }
    console.log(`${results.at(-1).status} ${name}`)
  }
} finally {
  child.kill(); await exit
  await writeFile('coverage/formsetu-audit/final-startup-results.json', JSON.stringify(results, null, 2))
}
