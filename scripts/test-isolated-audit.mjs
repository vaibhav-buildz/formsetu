import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createWriteStream } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright'

// Run from the repository root. This fixture implements the REST calls used by
// the public form only. It has no PostgreSQL, RLS, or real authentication.
const evidence = resolve(process.argv[2] ?? 'coverage/formsetu-audit')
const require = createRequire(import.meta.url)
await mkdir(evidence, { recursive: true })
const fonts = resolve(evidence, 'font-responses.cjs')
await writeFile(fonts, `module.exports = ${JSON.stringify({
  'https://fonts.googleapis.com/css2?family=Fraunces:wght@500;600&display=swap': '@font-face { font-family: Fraunces; src: local(Georgia); }',
  'https://fonts.googleapis.com/css2?family=Inter:wght@100..900&display=swap': '@font-face { font-family: Inter; src: local(Arial); }',
})}\n`)

const app = 'http://localhost:3000'
const supabase = 'http://127.0.0.1:54331'
const formId = '10000000-0000-4000-8000-000000000001'
const questionId = '20000000-0000-4000-8000-000000000001'
const ownerId = '30000000-0000-4000-8000-000000000001'
const form = { id: formId, slug: 'audit-fixture', title: 'Audit fixture', description: '', status: 'published', settings: {}, user_id: ownerId }
const question = { id: questionId, form_id: formId, title: 'Display name', type: 'short_text', required: true, position: 0, options: [] }
const responses = []
let failInsert = false

const fixture = createServer(async (req, res) => {
  const url = new URL(req.url, supabase)
  const send = (status, body) => {
    res.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': app })
    res.end(JSON.stringify(body))
  }
  switch (url.pathname) {
    case '/rest/v1/rpc/formsetu_insert_response': {
      if (failInsert) return send(503, { message: 'Fixture response store unavailable' })
      let input = ''
      for await (const chunk of req) input += chunk
      const row = { ...JSON.parse(input).p_row, id: crypto.randomUUID(), submitted_at: new Date().toISOString() }
      responses.push(row)
      return send(200, row)
    }
    case `/auth/v1/admin/users/${ownerId}`:
      return send(200, { user: { id: ownerId, aud: 'authenticated' } })
    case '/rest/v1/forms': {
      const found = url.searchParams.get('slug') === `eq.${form.slug}` || url.searchParams.get('id') === `eq.${formId}`
      if (req.headers.accept?.includes('vnd.pgrst.object')) {
        return found ? send(200, { ...form, questions: [question] }) : send(406, { code: 'PGRST116', message: 'No fixture row' })
      }
      return send(200, found ? [form] : [])
    }
    case '/rest/v1/questions':
      return send(200, req.method === 'GET' && url.searchParams.get('form_id') === `eq.${formId}` ? [question] : [])
    case '/rest/v1/responses': {
      if (req.method === 'GET') {
        const email = url.searchParams.get('respondent_email')
        const results = email ? responses.filter(row => `eq.${row.respondent_email}` === email) : responses
        return send(200, results.map(row => ({ ...row, forms: form })))
      }
      if (req.method !== 'POST') return send(405, { message: 'Unsupported fixture method' })
      if (failInsert) return send(503, { message: 'Fixture response store unavailable' })
      let input = ''
      for await (const chunk of req) input += chunk
      const row = { ...JSON.parse(input)[0], id: crypto.randomUUID(), submitted_at: new Date().toISOString() }
      responses.push(row)
      return send(201, [row])
    }
    default:
      return send(404, { message: 'Unimplemented fixture route' })
  }
})

const env = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: supabase,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'audit-anon',
  SUPABASE_SERVICE_ROLE_KEY: 'audit-service',
  GEMINI_API_KEY: '',
  RESEND_API_KEY: '',
  NEXT_TELEMETRY_DISABLED: '1',
  NEXT_FONT_GOOGLE_MOCKED_RESPONSES: fonts,
}

function command(name, args) {
  const log = createWriteStream(resolve(evidence, `${name}.log`))
  const child = spawn(process.execPath, args, { env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
  child.stdout.pipe(log, { end: false })
  child.stderr.pipe(log, { end: false })
  const exit = new Promise((resolveExit, reject) => {
    child.once('error', reject)
    child.once('close', code => log.end(() => resolveExit(code)))
  })
  return { child, exit }
}

const results = []
const diagnostics = []
let browser
let page
let server
async function check(name, run) {
  try {
    results.push({ name, status: 'passed', details: await run() })
  } catch (error) {
    const result = { name, status: 'failed', error: error.message }
    if (name.startsWith('UI ') && page) {
      result.screenshot = `failure-${results.length + 1}.png`
      await page.screenshot({ path: resolve(evidence, result.screenshot), timeout: 5000 }).catch(() => { delete result.screenshot })
    }
    results.push(result)
  }
  console.log(JSON.stringify(results.at(-1)))
}

async function request(method, path, body) {
  const response = await fetch(`${app}${path}`, {
    method, redirect: 'manual', signal: AbortSignal.timeout(10000),
    ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) }),
  })
  const raw = await response.text()
  const data = response.headers.get('content-type')?.includes('application/json') ? JSON.parse(raw) : raw
  return { status: response.status, data, headers: response.headers }
}

async function waitForFormHydration(page) {
  // SSR renders the form before React attaches event handlers. Form tests need
  // to exercise the hydrated state; the native-fallback case covers the gap.
  await page.waitForFunction(() => [...document.forms].some(form =>
    Object.entries(form).some(([name, props]) => name.startsWith('__reactProps$') && typeof props?.onSubmit === 'function'),
  ))
}

const next = 'node_modules/next/dist/bin/next'
let mode = 'start'
async function start(name) {
  const compiler = mode === 'dev' ? ['--webpack'] : []
  server = command(name, [next, mode, ...compiler, '--hostname', '127.0.0.1', '--port', '3000'])
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.child.exitCode !== null) throw new Error(`Next exited with ${server.child.exitCode}. See ${name}.log`)
    const probe = await request('GET', '/manifest.json').catch(() => null)
    if (probe?.status === 200) return
    await delay(250)
  }
  throw new Error(`Local Next server did not start. See ${name}.log`)
}

try {
  const portCheck = createServer()
  await new Promise((ready, reject) => portCheck.once('error', reject).listen(3000, '127.0.0.1', ready))
  await new Promise(ready => portCheck.close(ready))
  await new Promise((ready, reject) => fixture.once('error', reject).listen(54331, '127.0.0.1', ready))
  await check('Build with offline font fixture', async () => {
    const { exit } = command('build-offline', [next, 'build', '--webpack'])
    assert.equal(await exit, 0)
  })
  if (results.at(-1).status === 'failed') {
    mode = 'dev'
    console.log('Offline production build failed. Running the remaining checks in development mode.')
  }
  await start('server')

  const id = '10000000-0000-4000-8000-000000000099'
  const cases = [
    ['POST', '/api/ai/audit', 400, {}], ['POST', '/api/ai/generate-form', 401, {}],
    ['POST', '/api/ai/suggest-fields', 401, {}], ['GET', '/api/approvals/not-a-token', 400],
    ['GET', '/api/files/signed-url', 400], ['POST', '/api/files/signed-url', 400, {}],
    ['GET', `/api/forms/${id}/ai-summary`, 401], ['POST', `/api/forms/${id}/analytics/event`, 400, {}],
    ['GET', `/api/forms/${id}/analytics`, 401], ['POST', `/api/forms/${id}/duplicate`, 401, {}],
    ['PATCH', `/api/forms/${id}`, 401, {}], ['DELETE', `/api/forms/${id}`, 401],
    ['POST', `/api/forms/${id}/send-otp`, 404, {}], ['GET', `/api/forms/${id}/slots`, 200],
    ['POST', `/api/forms/${id}/submit`, 404, {}], ['POST', `/api/forms/${id}/verify-otp`, 404, {}],
    ['POST', `/api/forms/${id}/verify-password`, 404, {}], ['POST', '/api/forms/create', 401, {}],
    ['POST', '/api/forms/template', 401, {}], ['GET', '/api/portal/submissions', 401],
    ['PATCH', `/api/questions/${id}`, 401, {}], ['DELETE', `/api/questions/${id}`, 401],
    ['POST', '/api/questions/create', 401, {}], ['POST', '/api/questions/reorder', 401, {}],
    ['POST', '/api/user/delete', 401, {}], ['GET', `/api/v1/forms/${id}/submissions`, 401],
    ['POST', `/api/v1/forms/${id}/submissions`, 401, {}], ['GET', '/api/v1/forms', 401],
    ['POST', '/api/v1/forms', 401, {}], ['POST', '/api/workspace/invite', 401, {}],
    ['GET', '/auth/callback', 307], ['POST', '/api/ai/audit', 400, '{'],
    ['POST', '/api/ai/suggest-fields', 400, '{'], ['GET', '/api/ai/audit', 405],
    ['POST', '/api/ai/audit', 413, { padding: 'a'.repeat(256 * 1024) }],
    ['POST', '/api/forms/audit-fixture/submit', 400, {}],
    ['POST', '/api/forms/audit-fixture/submit', 400, '{'],
    ['POST', '/api/files/signed-url', 401, { path: `${formId}/synthetic.txt` }],
  ]
  for (const [method, path, expected, body] of cases) {
    await check(`API ${method} ${path} -> ${expected}${body === '{' ? ' (invalid JSON)' : ''}`, async () => {
      const { status, data, headers } = await request(method, path, body)
      assert.equal(status, expected, `expected ${expected}, got ${status}`)
      if (status >= 400 && status !== 405 && !path.includes('/approvals/')) assert.equal(typeof data.error, 'string')
      if (path.includes('/approvals/')) assert.match(data, /Invalid or Expired Approval Link/)
      if (path === '/auth/callback') assert.match(headers.get('location'), /\/login\?error=auth_failed$/)
      if (path.endsWith('/slots')) assert.deepEqual(data, { bookedSlots: [] })
      if (path.endsWith('/suggest-fields') && status === 200) assert.deepEqual(data, { suggestions: [] })
      return { status }
    })
  }

  await check('API response-store failure and retry', async () => {
    const body = { answers: { [questionId]: 'Synthetic retry' } }
    failInsert = true
    try {
      assert.equal((await request('POST', `/api/forms/${form.slug}/submit`, body)).status, 503)
      assert.equal(responses.length, 0)
    } finally {
      failInsert = false
    }
    const saved = await request('POST', `/api/forms/${form.slug}/submit`, body)
    assert.equal(saved.status, 200)
    assert.equal(responses.length, 1)
  })

  await check('API bounded concurrency and latency on public validation', async () => {
    const durations = []
    for (let batch = 0; batch < 5; batch++) {
      await Promise.all(Array.from({ length: 4 }, async () => {
        const startTime = performance.now()
        assert.equal((await request('POST', '/api/ai/audit', {})).status, 400)
        durations.push(performance.now() - startTime)
      }))
    }
    durations.sort((first, second) => first - second)
    return { requests: durations.length, concurrency: 4, medianMs: (durations[9] + durations[10]) / 2, p95Ms: durations[18], maxMs: durations[19] }
  })

  await check('HTTP PWA worker is served', async () => assert.equal((await request('GET', '/sw.js')).status, 200))
  await check('HTTP unknown form has a 404 status', async () => assert.equal((await request('GET', '/f/not-a-fixture')).status, 404))
  await check('HTTP baseline hardening headers', async () => {
    const { headers } = await request('GET', '/login')
    const missing = ['content-security-policy', 'x-content-type-options', 'referrer-policy', 'permissions-policy'].filter(name => !headers.has(name))
    assert.deepEqual(missing, [])
  })

  await check('Legacy brand smoke (4 page checks)', async () => {
    const { exit } = command('legacy-brand', ['scripts/test-rename-formsetu.js'])
    assert.equal(await exit, 0)
  })

  browser = await chromium.launch()
  const routes = ['/', '/login', '/signup', '/forgot-password', '/reset-password', '/dashboard', '/dashboard/profile', '/dashboard/settings/identity', `/dashboard/forms/${id}/edit`, `/dashboard/forms/${id}/responses`, '/portal', '/f/not-a-fixture', `/f/${form.slug}`]
  for (const width of [375, 768, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 900 } })
    await context.route('**/*', route => [app, supabase].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort())
    page = await context.newPage()
    page.setDefaultTimeout(6500)
    const note = (kind, message) => diagnostics.push({ width, page: page.url(), kind, message: String(message).slice(0, 600) })
    page.on('pageerror', error => note('pageerror', error.message))
    page.on('console', message => { if (['error', 'warning'].includes(message.type())) note(message.type(), message.text()) })
    page.on('requestfailed', request => note('requestfailed', `${request.method()} ${new URL(request.url()).pathname} ${request.failure()?.errorText}`))
    page.on('response', response => { if (response.status() >= 400) note('http', `${response.status()} ${new URL(response.url()).pathname}`) })

    for (const path of routes) {
      await check(`UI ${width}px ${path}`, async () => {
        const response = await page.goto(`${app}${path}`, { waitUntil: 'networkidle' })
        assert.equal(response.status(), path === '/f/not-a-fixture' ? 404 : 200)
        const info = await page.evaluate(() => ({
          heading: document.querySelector('h1')?.innerText,
          title: document.title,
          overflow: document.documentElement.scrollWidth - innerWidth,
          domContentLoadedMs: performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd,
          inputCount: document.querySelectorAll('input').length,
          page: location.pathname,
        }))
        assert.match(info.title, /FormSetu/)
        assert.ok(info.overflow <= 1, `Horizontal overflow ${info.overflow}px`)
        if (path === '/f/not-a-fixture') assert.equal(info.heading, 'Form Not Available')
        if (path === '/dashboard' || path.startsWith('/dashboard/forms/')) assert.equal(info.page, '/login')
        if (width === 375 && path === '/f/audit-fixture') {
          await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.getRegistration())?.active), null, { timeout: 10000 })
          assert.deepEqual(await page.evaluate(() => caches.keys()), [], 'Service worker must not cache private pages or response data')
        }
        return info
      })
    }

    if (width === 375) {
      await check('UI login links and empty-form validation', async () => {
        await page.goto(`${app}/login`, { waitUntil: 'networkidle' })
        await page.getByRole('link', { name: /forgot/i }).click()
        await page.waitForURL('**/forgot-password')
        await page.getByRole('link', { name: /sign in|log in|back/i }).click()
        await page.waitForURL('**/login')
        await waitForFormHydration(page)
        await page.getByRole('button', { name: /sign in|log in/i }).first().click()
        await page.getByText(/enter a valid email|email is required/i).first().waitFor()
        await page.getByRole('link', { name: /sign up/i }).click()
        await page.waitForURL('**/signup')
      })
      await check('UI portal rejects unauthenticated lookup with synthetic email', async () => {
        await page.goto(`${app}/portal`, { waitUntil: 'networkidle' })
        await waitForFormHydration(page)
        await page.locator('input[type=email]').fill('audit-empty@example.invalid')
        const denied = page.waitForResponse(response => response.url().includes('/api/portal/submissions'))
        await page.locator('button[type=submit]').click()
        assert.equal((await denied).status(), 401)
        await page.getByText(/authentication required/i).first().waitFor()
      })
      await check('UI public required question, submit and refresh', async () => {
        await page.goto(`${app}/f/${form.slug}`, { waitUntil: 'networkidle' })
        await waitForFormHydration(page)
        const submit = page.getByRole('button', { name: /submit/i }).last()
        const count = responses.length
        await submit.click()
        await page.getByText(/required/i).last().waitFor()
        assert.equal(responses.length, count)
        await page.getByPlaceholder('Your answer').fill('Synthetic browser answer')
        const saved = page.waitForResponse(response => response.url().endsWith('/submit'))
        await submit.click()
        assert.equal((await saved).status(), 200)
        assert.equal(responses.length, count + 1)
        assert.equal(responses.at(-1).answers[questionId], 'Synthetic browser answer')
        await page.getByText('Your response has been recorded.').waitFor()
        await page.reload()
        await page.getByPlaceholder('Your answer').waitFor()
        assert.equal(responses.length, count + 1)
      })
      await check('UI offline response queues and syncs at reconnect', async () => {
        await page.goto(`${app}/f/${form.slug}`, { waitUntil: 'networkidle' })
        await waitForFormHydration(page)
        const count = responses.length
        await context.setOffline(true)
        try {
          await page.getByPlaceholder('Your answer').fill('Synthetic offline answer')
          await page.getByRole('button', { name: /submit/i }).last().click()
          await page.getByText('Saved offline.').waitFor()
          assert.equal(responses.length, count)
        } finally {
          await context.setOffline(false)
        }
        await page.waitForFunction(() => !localStorage.getItem('formsetu_offline_queue'))
        assert.equal(responses.length, count + 1)
        assert.equal(responses.at(-1).answers[questionId], 'Synthetic offline answer')
      })
    }
    if (width === 1440) {
      for (const path of ['/login', '/portal', `/f/${form.slug}`]) {
        await check(`UI accessibility sample ${path}`, async () => {
          await page.goto(`${app}${path}`, { waitUntil: 'networkidle' })
          await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
          const violations = await page.evaluate(async () => (await window.axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.flatMap(node => node.target) })))
          assert.deepEqual(violations, [])
        })
      }
    }
    await context.close()
    page = undefined
  }

  const withoutScript = await browser.newContext({ javaScriptEnabled: false })
  page = await withoutScript.newPage()
  await check('UI native login fallback protects synthetic credentials', async () => {
    await page.goto(`${app}/login`)
    if (!(await page.getByLabel('Email').count())) {
      assert.match(await page.locator('body').innerText(), /Enable JavaScript to sign in securely\./)
      assert.equal(await page.locator('input[type=password]').count(), 0)
      assert.equal(new URL(page.url()).searchParams.has('password'), false)
      return
    }
    await page.getByLabel('Email').fill('audit-login@example.invalid')
    await page.getByLabel('Password', { exact: true }).fill('synthetic-only')
    await Promise.all([page.waitForURL(url => url.search.length > 0, { timeout: 4000 }).catch(() => {}), page.getByRole('button', { name: 'Log in', exact: true }).click()])
    assert.equal(new URL(page.url()).searchParams.has('password'), false, 'Native submission placed the password field in the URL')
  })
  await withoutScript.close()
  page = undefined

  await check('Restart app while keeping the external fixture running', async () => {
    const count = responses.length
    server.child.kill()
    await server.exit
    await start('server-restart')
    assert.equal((await request('GET', `/f/${form.slug}`)).status, 200)
    assert.equal(responses.length, count)
  })
} catch (error) {
  console.error(error)
  process.exitCode = 1
} finally {
  await browser?.close()
  if (server) {
    server.child.kill()
    await server.exit
  }
  fixture.closeAllConnections()
  fixture.close()
  await writeFile(resolve(evidence, 'results.json'), JSON.stringify({ results, diagnostics }, null, 2))
  if (results.some(result => result.status === 'failed')) process.exitCode = 1
}
