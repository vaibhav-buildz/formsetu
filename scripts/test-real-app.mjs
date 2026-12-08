import { createApprovalToken } from '../lib/approval-token.ts'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createWriteStream } from 'node:fs'
import { spawn } from 'node:child_process'
import { createServer as createHttpsServer } from 'node:https'
import { request as httpRequest } from 'node:http'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { createClient } from '@supabase/supabase-js'
import { chromium, firefox, webkit } from 'playwright'

const evidence = resolve('coverage/formsetu-audit/real-app')
await mkdir(evidence, { recursive: true })
const fonts = resolve(evidence, 'font-responses.cjs')
await writeFile(fonts, `module.exports = ${JSON.stringify({
  'https://fonts.googleapis.com/css2?family=Fraunces:wght@500;600&display=swap': '@font-face { font-family: Fraunces; src: local(Georgia); }',
  'https://fonts.googleapis.com/css2?family=Inter:wght@100..900&display=swap': '@font-face { font-family: Inter; src: local(Arial); }',
})}\n`)
const config = JSON.parse(await readFile('coverage/formsetu-audit/supabase-local-env.json', 'utf8'))
assert.equal(new URL(config.API_URL).hostname, '127.0.0.1')
const admin = createClient(config.API_URL, config.SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const base = 'https://127.0.0.1:3443'
const env = { ...process.env, NEXT_PUBLIC_SUPABASE_URL: config.API_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY: config.ANON_KEY, SUPABASE_SERVICE_ROLE_KEY: config.SERVICE_ROLE_KEY, APPROVAL_SIGNING_SECRET: randomUUID(), GEMINI_API_KEY: '', RESEND_API_KEY: '', NEXT_PUBLIC_APP_URL: base, NEXT_TELEMETRY_DISABLED: '1', NEXT_FONT_GOOGLE_MOCKED_RESPONSES: fonts }
process.env.APPROVAL_SIGNING_SECRET = env.APPROVAL_SIGNING_SECRET
const results = []
const diagnostics = []
const users = []
const createdForms = new Set()
const selectedEngine = process.argv.find(arg => arg.startsWith('--engine='))?.split('=')[1]
if (selectedEngine) assert.ok(['Chromium', 'Firefox', 'WebKit'].includes(selectedEngine))
const selectedCase = process.argv.find(arg => arg.startsWith('--case='))?.split('=')[1]
if (selectedCase) assert.equal(selectedCase, 'builder')
const firefoxEndpoint = process.env.FORMSETU_FIREFOX_WS_ENDPOINT
if (firefoxEndpoint) assert.ok(['127.0.0.1', 'localhost'].includes(new URL(firefoxEndpoint).hostname), 'Remote browser must be the local test runner')
let server
let browser
let browserServer
let context
let page
let proxy

function next(name, args) {
  const log = createWriteStream(resolve(evidence, name + '.log'))
  const child = spawn(process.execPath, ['node_modules/next/dist/bin/next', ...args], { env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
  child.stdout.pipe(log, { end: false }); child.stderr.pipe(log, { end: false })
  const exit = new Promise((resolveExit, reject) => { child.on('error', reject); child.on('close', code => log.end(() => resolveExit(code))) })
  return { child, exit }
}
async function check(name, run) {
  if (selectedCase && !name.includes('builder autosave') && !name.includes('real login') && !name.startsWith('Fresh production build')) return
  try { await run(); results.push({ name, status: 'PASS' }) }
  catch (error) {
    const reason = error.message.replace(/https?:\/\/[^\s"'<>]+/g, value => {
      try { const url = new URL(value); return url.origin + url.pathname.replace(/\/api\/approvals\/[^/]+/, '/api/approvals/[redacted]') + (url.search ? '?[redacted]' : '') } catch { return '[redacted URL]' }
    })
    const item = { name, status: 'FAIL', reason: reason.slice(0, 500) }
    if (page) {
      item.screenshot = `failure-${results.length}.png`
      await page.screenshot({ path: resolve(evidence, item.screenshot), timeout: 3000 }).catch(() => { delete item.screenshot })
    }
    results.push(item); process.exitCode = 1
  }
  console.log(`${results.at(-1).status} ${name}`)
  await writeFile(resolve(evidence, 'results.json'), JSON.stringify({ results, diagnostics }, null, 2))
}
async function identity() {
  const email = `browser-${randomUUID()}@example.invalid`
  const password = `Browser-${randomUUID()}`
  const result = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  assert.equal(result.error, null)
  users.push(result.data.user.id)
  return { id: result.data.user.id, email, password }
}
async function login(target, identity) {
  await target.goto(base + '/login', { waitUntil: 'networkidle' })
  await target.getByLabel('Email', { exact: true }).fill(identity.email)
  await target.getByLabel('Password', { exact: true }).fill(identity.password)
  await target.getByRole('button', { name: 'Log in', exact: true }).click()
  await target.waitForURL('**/dashboard', { timeout: 15000 })
}

async function localMailLink(email, subject) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const listing = await fetch('http://127.0.0.1:54324/api/v1/messages').then(r => r.json())
    const message = listing.messages.find(item => item.To?.some(to => to.Address?.toLowerCase() === email.toLowerCase()) && item.Subject?.toLowerCase().includes(subject))
    if (message) {
      const detail = await fetch(`http://127.0.0.1:54324/api/v1/message/${message.ID}`).then(r => r.json())
      const links = [...(detail.HTML || '').matchAll(/href="([^"]+)"/g)].map(match => match[1].replaceAll('&amp;', '&'))
      const link = links.find(value => value.includes('/auth/v1/verify'))
      assert.ok(link, 'Local authentication email must contain a verification link')
      assert.equal(new URL(link).hostname, '127.0.0.1')
      const url = new URL(link)
      return `${base}/supabase${url.pathname}${url.search}`
    }
    await delay(200)
  }
  throw new Error('Local authentication email did not arrive')
}

try {
  const keyPath = resolve(evidence, 'localhost.key')
  const certPath = resolve(evidence, 'localhost.crt')
  const certificate = spawn(process.env.OPENSSL_PATH || (process.platform === 'win32' ? 'C:/Program Files/Git/usr/bin/openssl.exe' : 'openssl'), ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', keyPath, '-out', certPath, '-days', '2', '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1'], { stdio: 'ignore', windowsHide: true })
  assert.equal(await new Promise((resolveExit, reject) => { certificate.once('error', reject); certificate.once('close', resolveExit) }), 0)
  env.NODE_EXTRA_CA_CERTS = certPath
  env.NEXT_PUBLIC_SUPABASE_URL = base + '/supabase'
  proxy = createHttpsServer({ key: await readFile(keyPath), cert: await readFile(certPath) }, (request, response) => {
    const isSupabase = request.url.startsWith('/supabase/')
    const upstream = httpRequest({ hostname: '127.0.0.1', port: isSupabase ? 54321 : 3100, path: isSupabase ? request.url.slice('/supabase'.length) : request.url, method: request.method, headers: { ...request.headers, 'x-forwarded-proto': 'https' } }, result => {
      response.writeHead(result.statusCode, result.headers)
      result.pipe(response)
    })
    upstream.on('error', () => { if (!response.headersSent) response.writeHead(502); response.end() })
    request.pipe(upstream)
  })
  await new Promise((ready, reject) => proxy.once('error', reject).listen(3443, '127.0.0.1', ready))
  await check('Fresh production build using isolated Supabase configuration', async () => {
    const build = next('build', ['build'])
    assert.equal(await build.exit, 0)
  })
  if (results.at(-1).status !== 'PASS') throw new Error('Build failed')
  server = next('server', ['start', '--hostname', '127.0.0.1', '--port', '3100'])
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.child.exitCode !== null) throw new Error('Production server exited')
    const ready = await fetch('http://127.0.0.1:3100/manifest.json').then(r => r.ok).catch(() => false)
    if (ready) break
    await delay(250)
  }
  const owner = await identity()
  const other = await identity()
  for (const [name, engine, width] of [['Chromium', chromium, 1366], ['Firefox', firefox, 768], ['WebKit', webkit, 375]]) {
    if (selectedEngine && name !== selectedEngine) continue
    try {
      if (name === 'Firefox' && firefoxEndpoint) {
        browser = await engine.connect(firefoxEndpoint, { exposeNetwork: '127.0.0.1:3443', timeout: 12000 })
        diagnostics.push({ browser: name, type: 'runtime', platform: 'Docker Linux Firefox via local WebSocket' })
      } else if (name === 'Firefox') {
        browserServer = await engine.launchServer({ timeout: 12000 })
        browser = await engine.connect(browserServer.wsEndpoint())
      } else browser = await engine.launch({ timeout: 12000 })
      context = await browser.newContext({ viewport: { width, height: 900 }, ignoreHTTPSErrors: true })
      await context.tracing.start({ screenshots: true, snapshots: true })
      page = name === 'Firefox' ? await Promise.race([context.newPage(), delay(15000).then(() => { throw Error('Firefox could not create a browsing context within 15 seconds') })]) : await context.newPage()
      page.setDefaultTimeout(10000)
    } catch (error) {
      results.push({ name: `${name} browser initialization`, status: 'BLOCKED', reason: error.message.slice(0, 400) })
      if (!process.exitCode) process.exitCode = 2
      if (browserServer) { await browserServer.kill(); browserServer = undefined }
      else await browser?.close().catch(() => {})
      browser = undefined; context = undefined; page = undefined
      continue
    }
    page.on('pageerror', error => diagnostics.push({ browser: name, type: 'pageerror', message: error.message.slice(0, 300) }))
    page.on('console', message => { if (message.type() === 'error') diagnostics.push({ browser: name, type: 'console', message: message.text().slice(0, 250) }) })
    page.on('requestfailed', request => diagnostics.push({ browser: name, type: 'network', path: new URL(request.url()).pathname, error: request.failure()?.errorText }))
    await check(`${name} real login and dashboard`, async () => { await login(page, owner); await page.getByRole('heading', { name: 'Your Forms' }).waitFor() })
    let form
    await check(`${name} create form through dashboard and persist title edit`, async () => {
      await page.getByRole('button', { name: 'Create Form', exact: true }).first().click()
      await page.waitForURL('**/edit')
      const id = new URL(page.url()).pathname.split('/')[3]
      createdForms.add(id)
      const read = await admin.from('forms').select('*').eq('id', id).single()
      assert.equal(read.error, null); form = read.data
      assert.equal(form.user_id, owner.id)
      const saved = await context.request.patch(`${base}/api/forms/${id}`, { data: { title: `${name} real form` } })
      assert.equal(saved.status(), 200)
      await page.reload({ waitUntil: 'networkidle' })
      assert.equal((await admin.from('forms').select('title').eq('id', id).single()).data.title, `${name} real form`)
    })
    if (form) {
      await check(`${name} authenticated question CRUD and publication`, async () => {
        const created = await context.request.post(base + '/api/questions/create', { data: { form_id: form.id, type: 'short_text', title: 'Display name', required: true, position: 0 } })
        assert.equal(created.status(), 200)
        const question = await created.json()
        const patched = await context.request.patch(`${base}/api/questions/${question.id}`, { data: { title: 'Your name' } })
        assert.equal(patched.status(), 200)
        const published = await context.request.patch(`${base}/api/forms/${form.id}`, { data: { status: 'published', settings: { notify_on_response: false } } })
        assert.equal(published.status(), 200)
        form = await published.json()
      })
      await check(`${name} public required validation and submission readback`, async () => {
        const publicContext = await browser.newContext({ viewport: { width, height: 900 }, ignoreHTTPSErrors: true })
        const publicPage = await publicContext.newPage()
        try {
          await publicPage.goto(`${base}/f/${form.slug}`, { waitUntil: 'networkidle' })
          const submit = publicPage.getByRole('button', { name: /submit/i }).last()
          await submit.click()
          await publicPage.getByText('This question is required', { exact: true }).waitFor()
          await publicPage.getByPlaceholder('Your answer').fill('Real isolated answer')
          const response = publicPage.waitForResponse(r => r.url().includes('/submit')).catch(() => null)
          await submit.click()
          assert.equal((await response).status(), 200)
          await publicPage.getByText('Your response has been recorded.').waitFor()
          const rows = await admin.from('responses').select('answers').eq('form_id', form.id)
          assert.equal(rows.error, null); assert.equal(rows.data.length, 1)
          assert.ok(Object.values(rows.data[0].answers).includes('Real isolated answer'))
          assert.ok(await publicPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
        } finally { await publicContext.close() }
      })
      await check(`${name} cross-account API isolation and owner responses`, async () => {
        const second = await browser.newContext({ ignoreHTTPSErrors: true })
        try {
          await login(await second.newPage(), other)
          const forbidden = await second.request.patch(`${base}/api/forms/${form.id}`, { data: { title: 'Forbidden' } })
          assert.ok([403, 404].includes(forbidden.status()))
          assert.equal((await second.request.get(`${base}/api/forms/${form.id}/analytics`)).status(), 403)
          await page.goto(`${base}/dashboard/forms/${form.id}/responses`, { waitUntil: 'networkidle' })
          await page.getByText('Real isolated answer', { exact: true }).waitFor()
          const download = page.waitForEvent('download')
          await page.getByRole('button', { name: /Export CSV/i }).click()
          const stream = await (await download).createReadStream()
          let csv = ''
          for await (const chunk of stream) csv += chunk.toString()
          assert.ok(csv.includes('Real isolated answer'))
          const question = (await admin.from('questions').select('id').eq('form_id', form.id)).data[0]
          const flagged = await admin.rpc('formsetu_insert_response', { p_row: { form_id: form.id, answers: { [question.id]: 'Flagged fixture answer' }, metadata: { isFlaggedSpam: true, spamScore: 0.1 } } })
          assert.equal(flagged.error, null)
          await page.reload({ waitUntil: 'networkidle' })
          await page.getByRole('button', { name: /Flagged Spam \(1\)/ }).click()
          await page.getByText('Flagged fixture answer', { exact: true }).waitFor()
          assert.equal(await page.getByText('Real isolated answer', { exact: true }).count(), 0)
          await page.getByRole('button', { name: /All \(2\)/ }).click()
          await page.getByText('Real isolated answer', { exact: true }).waitFor()
          await page.getByRole('tab', { name: 'Summary View', exact: true }).click()
          await page.getByText('\u201cFlagged fixture answer\u201d', { exact: true }).waitFor()
          const heatmap = page.waitForResponse(r => r.url().endsWith(`/api/forms/${form.id}/analytics`)).catch(() => null)
          await page.getByRole('tab', { name: 'Drop-off Heatmap', exact: true }).click()
          const analytics = await heatmap
          assert.equal(analytics.status(), 200)
          assert.equal((await analytics.json()).heatmap[0].questionId, question.id)
        } finally { await second.close() }
      })
      await check(`${name} OTP proof is browser-bound and a verified code cannot be reused`, async () => {
        const configured = await context.request.patch(`${base}/api/forms/${form.id}`, { data: { settings: { email_verification_mode: 'otp', collect_email: true, notify_on_response: false } } })
        assert.equal(configured.status(), 200)
        form = await configured.json()
        const question = (await admin.from('questions').select('id').eq('form_id', form.id)).data[0]
        const otp = '654321'
        assert.equal((await admin.from('email_otp_verifications').insert({ form_id: form.id, email: other.email, otp, expires_at: new Date(Date.now() + 600000).toISOString() })).error, null)
        const verified = await browser.newContext({ ignoreHTTPSErrors: true })
        const stranger = await browser.newContext({ ignoreHTTPSErrors: true })
        try {
          const proof = await verified.request.post(`${base}/api/forms/${form.id}/verify-otp`, { data: { email: other.email, code: otp } })
          assert.equal(proof.status(), 200)
          const payload = { answers: { [question.id]: 'OTP proven answer' }, respondent_email: other.email }
          assert.equal((await stranger.request.post(`${base}/api/forms/${form.id}/submit`, { data: payload })).status(), 403)
          assert.equal((await verified.request.post(`${base}/api/forms/${form.id}/submit`, { data: payload })).status(), 200)
          assert.ok([400, 409].includes((await stranger.request.post(`${base}/api/forms/${form.id}/verify-otp`, { data: { email: other.email, code: otp } })).status()))
        } finally { await verified.close(); await stranger.close() }
      })
      await check(`${name} portal session identity and deletion`, async () => {
        await page.goto(base + '/portal', { waitUntil: 'networkidle' })
        await page.getByText('No submissions found', { exact: true }).waitFor()
        assert.equal((await context.request.get(`${base}/api/portal/submissions?email=${encodeURIComponent(other.email)}`)).status(), 403)
        assert.equal((await context.request.delete(`${base}/api/forms/${form.id}`)).status(), 200)
        assert.equal((await admin.from('forms').select('id').eq('id', form.id)).data.length, 0)
      })
    }
    await check(`${name} template duplication reorder and draft lifecycle`, async () => {
      let id, copyId
      try {
        const made = await context.request.post(base + '/api/forms/template', { data: { title: 'Lifecycle fixture', questions: [{ type: 'short_text', title: 'First' }, { type: 'long_text', title: 'Second' }] } })
        assert.equal(made.status(), 200); id = (await made.json()).formId; createdForms.add(id)
        const questions = (await admin.from('questions').select('id').eq('form_id', id).order('position')).data
        assert.equal(questions.length, 2)
        assert.equal((await context.request.post(base + '/api/questions/reorder', { data: { formId: id, orderedIds: questions.map(q => q.id).reverse() } })).status(), 200)
        const duplicate = await context.request.post(`${base}/api/forms/${id}/duplicate`)
        assert.equal(duplicate.status(), 200); copyId = (await duplicate.json()).newFormId
        assert.equal((await admin.from('questions').select('id').eq('form_id', copyId)).data.length, 2)
        const published = await context.request.patch(`${base}/api/forms/${id}`, { data: { status: 'published', settings: { notify_on_response: false } } })
        assert.equal(published.status(), 200)
        const slug = (await published.json()).slug
        assert.equal((await context.request.get(`${base}/f/${slug}`)).status(), 200)
        assert.equal((await context.request.patch(`${base}/api/forms/${id}`, { data: { status: 'draft' } })).status(), 200)
        assert.equal((await context.request.get(`${base}/f/${slug}`)).status(), 404)
      } finally {
        for (const formId of [id, copyId].filter(Boolean)) await context.request.delete(`${base}/api/forms/${formId}`)
      }
    })
    await check(`${name} password and login gates enforce proof and portal ownership`, async () => {
      let id
      const anonymous = await browser.newContext({ ignoreHTTPSErrors: true })
      try {
        const made = await context.request.post(base + '/api/forms/template', { data: { title: 'Gated fixture', questions: [{ type: 'short_text', title: 'Answer', required: true }] } })
        assert.equal(made.status(), 200); id = (await made.json()).formId; createdForms.add(id)
        const question = (await admin.from('questions').select('id').eq('form_id', id)).data[0]
        const data = { answers: { [question.id]: 'Gated answer' } }
        assert.equal((await context.request.patch(`${base}/api/forms/${id}`, { data: { status: 'published', settings: { password: 'local-fixture-pass', notify_on_response: false } } })).status(), 200)
        assert.equal((await anonymous.request.post(`${base}/api/forms/${id}/submit`, { data })).status(), 403)
        assert.equal((await anonymous.request.post(`${base}/api/forms/${id}/verify-password`, { data: { password: 'wrong' } })).status(), 401)
        assert.equal((await anonymous.request.post(`${base}/api/forms/${id}/verify-password`, { data: { password: 'local-fixture-pass' } })).status(), 200)
        assert.equal((await anonymous.request.post(`${base}/api/forms/${id}/submit`, { data })).status(), 200)
        assert.equal((await context.request.patch(`${base}/api/forms/${id}`, { data: { settings: { clear_password: true, email_verification_mode: 'login', certificateEnabled: true } } })).status(), 200)
        assert.equal((await anonymous.request.post(`${base}/api/forms/${id}/submit`, { data })).status(), 401)
        const saved = await context.request.post(`${base}/api/forms/${id}/submit`, { data })
        assert.equal(saved.status(), 200)
        const savedBody = await saved.json()
        const responseId = savedBody.responseId
        assert.ok(savedBody.certificateUrl)
        const certificate = await context.request.get(savedBody.certificateUrl)
        assert.equal(certificate.status(), 200)
        assert.ok((await certificate.body()).toString().startsWith('%PDF-'))
        const portal = await context.request.get(base + '/api/portal/submissions')
        assert.equal(portal.status(), 200)
        const submission = (await portal.json()).submissions.find(row => row.id === responseId)
        assert.ok(submission); assert.ok(submission.certificateUrl)
        assert.equal((await admin.from('responses').select('respondent_email').eq('id', responseId).single()).data.respondent_email, owner.email)
      } finally { await anonymous.close(); if (id) await context.request.delete(`${base}/api/forms/${id}`) }
    })
    await check(`${name} text choices phone signature and booking browser controls`, async () => {
      let id
      const respondent = await browser.newContext({ viewport: { width, height: 900 }, ignoreHTTPSErrors: true })
      try {
        const made = await context.request.post(base + '/api/forms/template', { data: { title: 'Field fixture', questions: [
          { type: 'short_text', title: 'Short', required: true, settings: { placeholder: 'Short fixture' } },
          { type: 'long_text', title: 'Long', required: true, settings: { placeholder: 'Long fixture' } },
          { type: 'multiple_choice', title: 'Radio', required: true, options: ['Radio A', 'Radio B'] },
          { type: 'checkbox', title: 'Checks', required: true, options: ['Check A', 'Check B'] },
          { type: 'dropdown', title: 'Select', required: true, options: ['Select A', 'Select B'] },
          { type: 'phone', title: 'Phone', required: true },
          { type: 'signature', title: 'Signature', required: true },
          { type: 'slot_booking', title: 'Appointment', required: true, settings: { startHour: 9, endHour: 10, slotDuration: 30 } },
        ] } })
        assert.equal(made.status(), 200); id = (await made.json()).formId; createdForms.add(id)
        const published = await context.request.patch(`${base}/api/forms/${id}`, { data: { status: 'published', settings: { notify_on_response: false } } })
        assert.equal(published.status(), 200)
        const target = await respondent.newPage()
        await target.goto(`${base}/f/${(await published.json()).slug}`, { waitUntil: 'networkidle' })
        await target.waitForFunction(() => [...document.forms].some(form => Object.entries(form).some(([key, value]) => key.startsWith('__reactProps$') && typeof value?.onSubmit === 'function')))
        await target.getByRole('button', { name: '\u0939\u093f\u0928\u094d\u0926\u0940', exact: true }).click()
        await target.waitForFunction(() => localStorage.getItem('formsetu_lang') === 'hi')
        await target.waitForFunction(() => document.documentElement.lang === 'hi')
        await target.reload({ waitUntil: 'networkidle' })
        assert.equal(await target.evaluate(() => localStorage.getItem('formsetu_lang')), 'hi')
        await target.getByRole('button', { name: 'English', exact: true }).click()
        await target.getByPlaceholder('Short fixture').fill('Short answer')
        await target.getByPlaceholder('Long fixture').fill('Long answer')
        await target.getByRole('radio', { name: 'Radio A', exact: true }).click()
        await target.getByRole('checkbox', { name: 'Check A', exact: true }).check()
        await target.getByRole('combobox').filter({ hasText: 'Select an option' }).click()
        await target.getByRole('option', { name: 'Select A', exact: true }).click()
        await target.getByPlaceholder('9876543210').fill('9876543210')
        const canvas = target.locator('canvas')
        await canvas.scrollIntoViewIfNeeded()
        const box = await canvas.boundingBox()
        await target.mouse.move(box.x + 20, box.y + 30); await target.mouse.down()
        await target.mouse.move(box.x + 80, box.y + 55, { steps: 8 }); await target.mouse.up()
        await target.getByText('Signature Captured', { exact: true }).waitFor()
        await target.locator('input[type=date]').fill('2027-01-10')
        await target.getByRole('button', { name: /9:00 AM/ }).first().click()
        const response = target.waitForResponse(r => r.url().includes('/submit')).catch(() => null)
        await target.getByRole('button', { name: /submit/i }).last().click()
        assert.equal((await response).status(), 200)
        await target.getByText('Your response has been recorded.').waitFor()
        const rows = await admin.from('responses').select('answers').eq('form_id', id)
        assert.equal(rows.data.length, 1); assert.equal(Object.keys(rows.data[0].answers).length, 8)
      } finally { await respondent.close(); if (id) await context.request.delete(`${base}/api/forms/${id}`) }
    })
    for (const mode of ['sectioned', 'conversational']) await check(`${name} ${mode} navigation and conditional required answers`, async () => {
      let id
      const respondent = await browser.newContext({ ignoreHTTPSErrors: true })
      try {
        const parent = randomUUID()
        const made = await context.request.post(base + '/api/forms/template', { data: { title: 'Navigation fixture', questions: [
          { id: parent, type: 'short_text', title: 'First', required: true, settings: { placeholder: 'First answer' } },
          ...(mode === 'sectioned' ? [{ type: 'section_break', title: 'Second section' }] : []),
          { type: 'long_text', title: 'Second', required: true, settings: { placeholder: 'Second answer' }, rules: [{ ifQuestionId: parent, operator: 'equals', value: 'yes', action: 'show' }] },
        ] } })
        assert.equal(made.status(), 200); id = (await made.json()).formId; createdForms.add(id)
        const published = await context.request.patch(`${base}/api/forms/${id}`, { data: { status: 'published', settings: { notify_on_response: false, conversational_mode: mode === 'conversational' } } })
        assert.equal(published.status(), 200)
        const target = await respondent.newPage()
        await target.goto(`${base}/f/${(await published.json()).slug}`, { waitUntil: 'networkidle' })
        await target.getByPlaceholder('First answer').fill('yes')
        await target.getByRole('button', { name: /next|continue/i }).last().click()
        await target.getByPlaceholder('Second answer').fill('Conditional answer')
        const response = target.waitForResponse(r => r.url().includes('/submit')).catch(() => null)
        await target.getByRole('button', { name: /submit/i }).last().click()
        assert.equal((await response).status(), 200)
        assert.equal(Object.keys((await admin.from('responses').select('answers').eq('form_id', id).single()).data.answers).length, 2)
      } finally { await respondent.close(); if (id) await context.request.delete(`${base}/api/forms/${id}`) }
    })
    await check(`${name} developer API uses atomic quota and idempotency with scoped keys`, async () => {
      let id
      try {
        const made = await context.request.post(base + '/api/forms/template', { data: { title: 'Developer fixture', questions: [{ type: 'short_text', title: 'Answer', required: true }] } })
        assert.equal(made.status(), 200); id = (await made.json()).formId; createdForms.add(id)
        const key = randomUUID()
        assert.equal((await context.request.patch(`${base}/api/forms/${id}`, { data: { status: 'published', settings: { developer_api_key: key, response_limit: 1, notify_on_response: false } } })).status(), 200)
        const question = (await admin.from('questions').select('id').eq('form_id', id)).data[0]
        const headers = { 'x-api-key': key, 'idempotency-key': randomUUID() }
        const data = { answers: { [question.id]: 'API answer' } }
        const first = await context.request.post(`${base}/api/v1/forms/${id}/submissions`, { headers, data })
        assert.equal(first.status(), 200)
        const responseId = (await first.json()).response_id
        const retry = await context.request.post(`${base}/api/v1/forms/${id}/submissions`, { headers, data })
        assert.equal(retry.status(), 200); assert.equal((await retry.json()).response_id, responseId)
        assert.equal((await context.request.post(`${base}/api/v1/forms/${id}/submissions`, { headers: { ...headers, 'idempotency-key': randomUUID() }, data })).status(), 403)
        assert.equal((await context.request.get(`${base}/api/v1/forms/${id}/submissions`, { headers: { 'x-api-key': 'wrong-key' } })).status(), 403)
        const listed = await context.request.get(base + '/api/v1/forms', { headers })
        assert.equal(listed.status(), 200)
        assert.deepEqual((await listed.json()).forms.map(row => row.id), [id])
        const created = await context.request.post(base + '/api/v1/forms', { headers, data: { title: 'Created through API', questions: [{ type: 'short_text', title: 'API-created question' }] } })
        assert.equal(created.status(), 200)
        const createdId = (await created.json()).form.id
        createdForms.add(createdId)
        assert.equal((await admin.from('forms').select('user_id').eq('id', createdId).single()).data.user_id, owner.id)
        assert.equal((await admin.from('questions').select('id').eq('form_id', createdId)).data.length, 1)
        assert.equal((await context.request.delete(`${base}/api/forms/${createdId}`)).status(), 200)
        assert.equal((await admin.from('responses').select('id').eq('form_id', id)).data.length, 1)
      } finally { if (id) await context.request.delete(`${base}/api/forms/${id}`) }
    })
    await check(`${name} real upload private download and storage ownership`, async () => {
      let id, storagePath
      const respondent = await browser.newContext({ ignoreHTTPSErrors: true })
      try {
        const made = await context.request.post(base + '/api/forms/template', { data: { title: 'Upload fixture', questions: [{ type: 'file_upload', title: 'Document', required: true }] } })
        assert.equal(made.status(), 200); id = (await made.json()).formId; createdForms.add(id)
        const published = await context.request.patch(`${base}/api/forms/${id}`, { data: { status: 'published', settings: { notify_on_response: false } } })
        assert.equal(published.status(), 200)
        const target = await respondent.newPage()
        await target.goto(`${base}/f/${(await published.json()).slug}`, { waitUntil: 'networkidle' })
        const uploaded = target.waitForResponse(r => r.url().includes('/storage/v1/object/response-files/')).catch(() => null)
        await target.locator('input[type=file]').setInputFiles({ name: 'synthetic.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\nLocal synthetic fixture') })
        const uploadResult = await uploaded
        assert.equal(uploadResult.status(), 200, (await uploadResult.text()).slice(0, 300))
        await target.getByText('synthetic.pdf', { exact: true }).waitFor()
        const response = target.waitForResponse(r => r.url().includes('/submit')).catch(() => null)
        await target.getByRole('button', { name: /submit/i }).last().click()
        assert.equal((await response).status(), 200)
        const row = (await admin.from('responses').select('id,answers').eq('form_id', id).single()).data
        storagePath = Object.values(row.answers)[0]
        assert.equal((await admin.from('file_uploads').select('id').eq('response_id', row.id)).data.length, 1)
        const signed = await context.request.get(base + '/api/files/signed-url?path=' + encodeURIComponent(storagePath))
        assert.equal(signed.status(), 200)
        assert.equal((await respondent.request.get(base + '/api/files/signed-url?path=' + encodeURIComponent(storagePath))).status(), 401)
        const file = await context.request.get((await signed.json()).signedUrl)
        assert.equal(file.status(), 200); assert.ok((await file.text()).startsWith('%PDF-1.4'))
      } finally {
        await respondent.close()
        if (storagePath) await admin.storage.from('response-files').remove([storagePath])
        if (id) await context.request.delete(`${base}/api/forms/${id}`)
      }
    })
    await check(`${name} builder autosave theme version history preview and QR sharing`, async () => {
      let id
      try {
        const made = await context.request.post(base + '/api/forms/template', { data: { title: 'Builder fixture', questions: [{ type: 'short_text', title: 'Preview question' }, { type: 'short_text', title: 'Second preview question' }] } })
        assert.equal(made.status(), 200); id = (await made.json()).formId; createdForms.add(id)
        await page.goto(`${base}/dashboard/forms/${id}/edit`, { waitUntil: 'networkidle' })
        const saved = page.waitForResponse(r => r.url().endsWith(`/api/forms/${id}`) && r.request().method() === 'PATCH').catch(() => null)
        await page.getByPlaceholder('Untitled Form', { exact: true }).first().fill('Autosaved builder fixture')
        assert.equal((await saved).status(), 200)
        await page.reload({ waitUntil: 'networkidle' })
        assert.equal(await page.getByPlaceholder('Untitled Form', { exact: true }).first().inputValue(), 'Autosaved builder fixture')
        if (width < 1024) await page.getByRole('button', { name: 'Canvas', exact: true }).first().click()
        const handles = page.locator('[aria-roledescription="sortable"]:visible')
        assert.equal(await handles.count(), 2)
        await page.waitForFunction(() => [...document.querySelectorAll('[aria-roledescription="sortable"]')].some(element => Object.entries(element).some(([key, props]) => key.startsWith('__reactProps$') && typeof props?.onPointerDown === 'function')))
        const before = (await admin.from('questions').select('id').eq('form_id', id).order('position')).data.map(q => q.id)
        await handles.first().scrollIntoViewIfNeeded()
        const source = await handles.first().boundingBox(), destination = await handles.nth(1).locator('xpath=../..').boundingBox()
        await page.evaluate(() => {
          window.__qaDragEvents = []
          for (const type of ['pointerdown', 'pointerup']) document.addEventListener(type, event => window.__qaDragEvents.push({ type, pointerType: event.pointerType, x: event.clientX, y: event.clientY, handle: Boolean(event.target.closest('[aria-roledescription="sortable"]')) }), { once: true, capture: true })
        })
        const reordered = page.waitForResponse(r => r.url().endsWith('/api/questions/reorder')).catch(() => null)
        await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2)
        await page.mouse.down(); await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2 + 12, { steps: 4 })
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
        await page.mouse.move(destination.x + destination.width / 2, destination.y + destination.height / 2 + 20, { steps: 15 })
        try {
          await page.waitForFunction(targetId => document.querySelector('[aria-live="assertive"]')?.textContent?.includes(`over droppable area ${targetId}`), before[1])
        } finally { await page.mouse.up() }
        const reorderedResponse = await reordered
        if (!reorderedResponse) diagnostics.push({ browser: name, type: 'drag', source, destination, state: await page.evaluate(() => ({ events: window.__qaDragEvents, announcement: document.querySelector('[aria-live="assertive"]')?.textContent })) })
        assert.ok(reorderedResponse, 'Dragging must persist the ordered question set')
        assert.equal(reorderedResponse.status(), 200)
        assert.deepEqual((await admin.from('questions').select('id').eq('form_id', id).order('position')).data.map(q => q.id), before.reverse())
        await page.getByRole('button', { name: 'Theme', exact: true }).click()
        const themed = page.waitForResponse(r => r.url().endsWith(`/api/forms/${id}`) && r.request().method() === 'PATCH').catch(() => null)
        await page.getByRole('button', { name: 'Save Theme', exact: true }).click()
        assert.equal((await themed).status(), 200)
        assert.ok((await admin.from('forms').select('settings').eq('id', id).single()).data.settings.theme.primaryColor)
        await page.getByRole('button', { name: 'Publish', exact: true }).click()
        await page.getByRole('button', { name: 'Unpublish to Edit', exact: true }).waitFor()
        const form = (await admin.from('forms').select('settings,slug').eq('id', id).single()).data
        assert.equal(form.settings.versions.length, 1)
        await page.getByRole('button', { name: 'History', exact: true }).click()
        await page.getByRole('heading', { name: 'Version History & Rollback' }).waitFor()
        await page.getByRole('dialog').getByText('Version 1', { exact: true }).waitFor()
        await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click()
        await page.getByRole('button', { name: 'Share', exact: true }).click()
        const download = page.waitForEvent('download')
        await page.getByRole('button', { name: 'Download PNG', exact: true }).click()
        assert.ok((await download).suggestedFilename().endsWith('.png'))
        await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click()
        await page.goto(`${base}/f/${form.slug}`, { waitUntil: 'networkidle' })
        await page.getByText('Preview question', { exact: true }).waitFor()
        await page.goto(`${base}/dashboard/forms/${id}/edit`, { waitUntil: 'networkidle' })
        await page.getByRole('button', { name: 'History', exact: true }).click()
        await page.getByRole('dialog').getByText('Version 1', { exact: true }).click()
        const restored = page.waitForResponse(r => r.url().endsWith(`/api/forms/${id}/snapshot`)).catch(() => null)
        await page.getByRole('button', { name: 'Rollback to v1', exact: true }).click()
        assert.equal((await restored).status(), 200)
        await page.getByRole('button', { name: 'Publish', exact: true }).waitFor()
        assert.equal((await admin.from('forms').select('status').eq('id', id).single()).data.status, 'draft')
      } finally { if (id) await context.request.delete(`${base}/api/forms/${id}`) }
    })
    await check(`${name} profile metadata persists and sign-out prevents dashboard access`, async () => {
      await page.goto(base + '/dashboard/profile', { waitUntil: 'networkidle' })
      await page.getByLabel('Display Name', { exact: true }).fill('Isolated QA Profile')
      const uploaded = page.waitForResponse(r => /\/storage\/v1\/object\/(avatars|org-assets)\//.test(r.url())).catch(() => null)
      await page.locator('input[type=file]').first().setInputFiles({ name: 'synthetic.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lK0AAAAASUVORK5CYII=', 'base64') })
      assert.equal((await uploaded).status(), 200)
      await page.getByRole('button', { name: 'Save Profile Info', exact: true }).click()
      await page.getByText('Profile information saved successfully.', { exact: true }).waitFor()
      assert.equal((await admin.auth.admin.getUserById(owner.id)).data.user.user_metadata.display_name, 'Isolated QA Profile')
      const avatar = (await admin.auth.admin.getUserById(owner.id)).data.user.user_metadata.avatar_url
      assert.ok(avatar); assert.equal((await context.request.get(avatar)).status(), 200)
      await page.getByPlaceholder('e.g. Acme Corp').fill('Isolated QA organization')
      const logo = page.waitForResponse(r => r.url().includes('/storage/v1/object/org-assets/')).catch(() => null)
      await page.locator('input[type=file]').nth(1).setInputFiles({ name: 'synthetic-logo.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lK0AAAAASUVORK5CYII=', 'base64') })
      assert.equal((await logo).status(), 200)
      await page.getByRole('button', { name: 'Save Branding Settings', exact: true }).click()
      await page.getByText('Organisation branding saved successfully.', { exact: true }).waitFor()
      assert.equal((await admin.from('org_profiles').select('org_name').eq('user_id', owner.id).single()).data.org_name, 'Isolated QA organization')
      await page.reload({ waitUntil: 'networkidle' })
      assert.equal(await page.getByLabel('Display Name', { exact: true }).inputValue(), 'Isolated QA Profile')
      await page.getByRole('button', { name: 'Sign Out', exact: true }).click()
      await page.waitForURL('**/login')
      await page.goto(base + '/dashboard', { waitUntil: 'networkidle' })
      assert.equal(new URL(page.url()).pathname, '/login')
      await login(page, owner)
    })
    await check(`${name} local workspace folders stay isolated when switching accounts`, async () => {
      await page.goto(base + '/dashboard', { waitUntil: 'networkidle' })
      await page.getByRole('button', { name: 'Team Workspace', exact: true }).first().click()
      await page.getByRole('tab', { name: /Local Folders/ }).click()
      await page.getByPlaceholder('New folder name (e.g. Campus Drive 2026)').fill('Private owner folder')
      await page.getByRole('button', { name: 'Create Folder', exact: true }).click()
      await page.getByRole('dialog').getByText('Private owner folder', { exact: true }).waitFor()
      await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click()
      await page.goto(base + '/dashboard/profile', { waitUntil: 'networkidle' })
      await page.getByRole('button', { name: 'Sign Out', exact: true }).click()
      await page.waitForURL('**/login'); await login(page, other)
      await page.getByRole('button', { name: 'Team Workspace', exact: true }).first().click()
      await page.getByRole('tab', { name: /Local Folders/ }).click()
      assert.equal(await page.getByRole('dialog').getByText('Private owner folder', { exact: true }).count(), 0)
      assert.ok(await page.evaluate(ownerId => localStorage.getItem(`formsetu_workspace_folders:${ownerId}`)?.includes('Private owner folder'), owner.id))
      await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click()
      await page.goto(base + '/dashboard/profile', { waitUntil: 'networkidle' })
      await page.getByRole('button', { name: 'Sign Out', exact: true }).click()
      await page.waitForURL('**/login'); await login(page, owner)
    })
    await check(`${name} owner shares a draft and removes collaborator access`, async () => {
      const { data: draft, error } = await admin.from('forms').insert({ user_id: owner.id, title: 'Collaboration draft', slug: randomUUID() }).select('id').single()
      assert.equal(error, null)
      createdForms.add(draft.id)
      const recipient = await browser.newContext({ ignoreHTTPSErrors: true })
      try {
        await page.goto(base + '/dashboard')
        await page.getByRole('button', { name: 'Team Workspace', exact: true }).first().click()
        await page.getByLabel('Owned form').selectOption(draft.id)
        await page.getByLabel('Invitee email').fill(other.email)
        await page.getByRole('button', { name: 'Create invitation', exact: true }).click()
        const code = await page.getByLabel('Share this one-time code privately with the invitee').inputValue()
        const target = await recipient.newPage()
        await login(target, other)
        await target.getByRole('button', { name: 'Team Workspace', exact: true }).first().click()
        await target.getByLabel('Invitation code').fill(code)
        await target.getByRole('button', { name: 'Accept invitation', exact: true }).click()
        await target.getByRole('button', { name: 'Collaboration draft (editor)', exact: true }).click()
        await target.getByLabel('Draft title').fill('Collaborator saved')
        await target.getByRole('button', { name: 'Save draft details', exact: true }).click()
        await target.getByText('Draft saved.', { exact: true }).waitFor()
        assert.equal((await admin.from('forms').select('title').eq('id',draft.id).single()).data.title,'Collaborator saved')
        await page.getByLabel('Owned form').selectOption('')
        await page.getByLabel('Owned form').selectOption(draft.id)
        await page.getByLabel(`Role for ${other.email}`).selectOption('viewer')
        await page.getByText('Form access updated.', { exact: true }).waitFor()
        await target.getByRole('button', { name: 'Collaborator saved (editor)', exact: true }).click()
        await target.getByRole('region', { name: 'Shared form content' }).getByText('Collaborator saved', { exact: true }).waitFor()
        assert.equal(await target.getByRole('button', { name: 'Save draft details', exact: true }).count(),0)
        await page.getByRole('button', { name: 'Remove', exact: true }).click()
        await page.getByRole('button', { name: 'Remove', exact: true }).waitFor({ state: 'hidden' })
        await target.getByRole('button', { name: 'Collaborator saved (editor)', exact: true }).click()
        await target.getByRole('alert').filter({ hasText: 'You do not have access' }).waitFor()
      } finally {
        await recipient.close()
        await page.goto(base + '/dashboard')
      }
    })
    await check(`${name} signup email confirmation and password recovery through local SMTP`, async () => {
      const signup = await browser.newContext({ ignoreHTTPSErrors: true })
      const identity = { email: `signup-${randomUUID()}@example.invalid`, password: `Local-${randomUUID()}` }
      try {
        const target = await signup.newPage()
        await target.goto(base + '/signup', { waitUntil: 'networkidle' })
        await target.getByLabel('Email', { exact: true }).fill(identity.email)
        await target.getByLabel('Password', { exact: true }).fill(identity.password)
        const registered = target.waitForResponse(r => r.url().includes('/auth/v1/signup')).catch(() => null)
        await target.getByRole('button', { name: 'Sign up', exact: true }).click()
        const registration = await registered
        assert.equal(registration.status(), 200)
        const data = await registration.json()
        const id = data.user?.id || data.id
        assert.ok(id); users.push(id)
        await target.getByText('Check your email to confirm your account', { exact: true }).waitFor()
        await target.goto(await localMailLink(identity.email, 'confirm'))
        await target.waitForURL('**/dashboard', { timeout: 15000 })
        assert.ok((await admin.auth.admin.getUserById(id)).data.user.email_confirmed_at)
        await target.goto(base + '/dashboard/profile', { waitUntil: 'networkidle' })
        await target.getByRole('button', { name: 'Sign Out', exact: true }).click()
        await target.waitForURL('**/login')
        await target.goto(base + '/forgot-password', { waitUntil: 'networkidle' })
        await target.getByLabel('Email', { exact: true }).fill(identity.email)
        await target.getByRole('button', { name: 'Send reset link', exact: true }).click()
        await target.getByText('If this address has an account and email delivery is available, you’ll receive a reset link.', { exact: false }).waitFor()
        await target.goto(await localMailLink(identity.email, 'reset'))
        await target.waitForURL('**/reset-password', { timeout: 15000 })
        await target.waitForLoadState('networkidle')
        await target.waitForFunction(() => [...document.forms].some(form => Object.entries(form).some(([key, value]) => key.startsWith('__reactProps$') && typeof value?.onSubmit === 'function')))
        const password = `Changed-${randomUUID()}`
        await target.getByLabel('New Password', { exact: true }).fill(password)
        await target.getByLabel('Confirm New Password', { exact: true }).fill(password)
        const update = target.waitForResponse(r => r.url().includes('/auth/v1/user') && r.request().method() === 'PUT').catch(() => null)
        await target.getByRole('button', { name: 'Update Password', exact: true }).click()
        const updated = await update
        assert.ok(updated, 'Password update must reach the auth service')
        assert.equal(updated.status(), 200)
        await target.getByText('Password updated successfully', { exact: true }).waitFor()
        const probe = createClient(config.API_URL, config.ANON_KEY, { auth: { persistSession: false } })
        assert.ok((await probe.auth.signInWithPassword({ email: identity.email, password: identity.password })).error)
        assert.equal((await probe.auth.signInWithPassword({ email: identity.email, password })).error, null)
        await probe.auth.signOut({ scope: 'local' })
        const ownedForm = await signup.request.post(base + '/api/forms/create', { data: {} })
        assert.equal(ownedForm.status(), 200)
        const ownedId = (await ownedForm.json()).id
        createdForms.add(ownedId)
        assert.equal((await signup.request.post(base + '/api/user/delete', { data: { confirmation: 'wrong' } })).status(), 400)
        assert.equal((await signup.request.post(base + '/api/user/delete', { data: { confirmation: 'DELETE' } })).status(), 200)
        users.splice(users.indexOf(id), 1)
        assert.ok((await admin.auth.admin.getUserById(id)).error)
        assert.deepEqual((await admin.from('forms').select('id').eq('id', ownedId)).data, [])
      } finally { await signup.close() }
    })
    await check(`${name} real approval decisions serialize and revoke changed workflows`, async () => {
      let id
      try {
        const made = await context.request.post(base + '/api/forms/template', { data: { title: 'Approval fixture', questions: [] } })
        assert.equal(made.status(), 200); id = (await made.json()).formId; createdForms.add(id)
        const workflow = { enabled: true, stages: [{ stage: 1, approverEmail: owner.email }, { stage: 2, approverEmail: other.email }] }
        assert.equal((await context.request.patch(`${base}/api/forms/${id}`, { data: { status: 'published', settings: { approvalWorkflow: workflow, notify_on_response: false } } })).status(), 200)
        const inserted = await context.request.post(`${base}/api/forms/${id}/submit`, { data: { answers: {} } })
        assert.equal(inserted.status(), 200)
        const responseId = (await inserted.json()).responseId
        const token = createApprovalToken({ responseId, formId: id, stage: 1, approverEmail: owner.email, action: 'approve' })
        const url = `${base}/api/approvals/${token}`
        assert.equal((await context.request.get(url)).status(), 200)
        assert.equal((await admin.from('responses').select('metadata').eq('id', responseId).single()).data.metadata.approvals.history.length, 0)
        const decisions = await Promise.all([context.request.post(url), context.request.post(url)])
        assert.deepEqual(decisions.map(r => r.status()).sort(), [200, 409])
        let approvals = (await admin.from('responses').select('metadata').eq('id', responseId).single()).data.metadata.approvals
        assert.equal(approvals.currentStage, 2); assert.equal(approvals.history.length, 1)
        const finalToken = createApprovalToken({ responseId, formId: id, stage: 2, approverEmail: other.email, action: 'approve' })
        assert.equal((await context.request.post(`${base}/api/approvals/${finalToken}`)).status(), 200)
        approvals = (await admin.from('responses').select('metadata').eq('id', responseId).single()).data.metadata.approvals
        assert.equal(approvals.status, 'approved'); assert.equal(approvals.history.length, 2)
        await admin.from('responses').update({ metadata: { approvals: { status: 'pending', currentStage: 1, history: [] } } }).eq('id', responseId)
        assert.equal((await context.request.patch(`${base}/api/forms/${id}`, { data: { settings: { approvalWorkflow: { ...workflow, enabled: false } } } })).status(), 200)
        assert.equal((await context.request.post(url)).status(), 409)
        assert.equal((await admin.from('responses').select('metadata').eq('id', responseId).single()).data.metadata.approvals.history.length, 0)
      } finally { if (id) await context.request.delete(`${base}/api/forms/${id}`) }
    })
    await context.tracing.stop({ path: resolve(evidence, `${name.toLowerCase()}-trace.zip`) })
    await context.close(); await browser.close()
    await browserServer?.close(); browserServer = undefined
    context = undefined; browser = undefined; page = undefined
  }
} catch (error) {
  results.push({ name: 'Runner setup', status: 'FAIL', reason: error.message.slice(0, 400) }); process.exitCode = 1
} finally {
  await context?.close().catch(() => {})
  await browser?.close().catch(() => {})
  await browserServer?.kill().catch(() => {})
  if (server) { server.child.kill(); await server.exit }
  proxy?.closeAllConnections()
  proxy?.close()
  for (const formId of createdForms) {
    for (const bucket of ['response-files', 'certificates']) {
      const files = await admin.storage.from(bucket).list(formId)
      if (files.data?.length && (await admin.storage.from(bucket).remove(files.data.map(file => `${formId}/${file.name}`))).error) process.exitCode = 1
    }
  }
  for (const id of users) {
    for (const bucket of ['avatars', 'org-assets']) {
      const files = await admin.storage.from(bucket).list(id)
      if (files.data?.length) {
        if ((await admin.storage.from(bucket).remove(files.data.map(file => `${id}/${file.name}`))).error) process.exitCode = 1
      }
    }
    if ((await admin.auth.admin.deleteUser(id)).error) process.exitCode = 1
  }
  await writeFile(resolve(evidence, 'results.json'), JSON.stringify({ results, diagnostics }, null, 2))
}
