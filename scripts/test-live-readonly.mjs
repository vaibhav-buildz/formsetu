import { chromium, firefox, webkit } from 'playwright'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
const origin = 'https://formsetu-tau.vercel.app'
const candidateContract = process.argv.includes('--candidate-contract')
await mkdir('coverage/formsetu-audit', { recursive: true })
const evidence = process.env.FORMSETU_LIVE_EVIDENCE || 'coverage/formsetu-audit/live-results.json'
const selectedEngine = process.argv.find(arg => arg.startsWith('--engine='))?.split('=')[1]
if (selectedEngine) {
  setTimeout(() => {
    console.error(`${selectedEngine} exceeded the smoke-test time budget. Completed cases are in ${evidence}.`)
    process.exit(2)
  }, 50000).unref()
}
const cases = selectedEngine && process.argv.includes('--browser-only') ? JSON.parse(await readFile(evidence, 'utf8').catch(() => '[]')).filter(entry => !entry.id.startsWith(selectedEngine+' ')) : []
const persist = () => writeFile(evidence, JSON.stringify(cases, null, 2))
async function check(id, expected, run) {
  try { const actual = await run(); cases.push({ id, expected, actual, status: actual.ok ? 'PASS' : 'FAIL' }) }
  catch (error) { cases.push({ id, expected, status: 'BLOCKED', actual: String(error.message).slice(0, 350) }) }
}
const httpCases = [['/', 307], ['/login', 200], ['/signup', 200], ['/forgot-password', 200], ['/reset-password', 200], ['/portal', 200], ['/dashboard', 307], ['/manifest.json', 200], ['/sw.js', 200], ['/api/portal/submissions', candidateContract ? 401 : 400], ['/api/v1/forms', 401]]
for (const [path, expected] of process.argv.includes('--browser-only') ? [] : httpCases) {
  await check(`GET ${path}`, expected, async () => {
    const r = await fetch(origin + path, { redirect: 'manual', signal: AbortSignal.timeout(8000) }); await r.body?.cancel()
    return { ok: r.status === expected, status: r.status, server: r.headers.get('server'), location: r.headers.get('location')?.split('?')[0], hsts: r.headers.has('strict-transport-security'), csp: r.headers.has('content-security-policy') }
  })
  await persist()
}
if (candidateContract && !process.argv.includes('--browser-only')) {
  await check('Candidate CSP policy', 'object-src none and base-uri self', async () => {
    const response = await fetch(origin + '/login', { signal: AbortSignal.timeout(8000) })
    await response.body?.cancel()
    const policy = response.headers.get('content-security-policy') || ''
    return { ok: /(?:^|;)\s*object-src\s+'none'\s*(?:;|$)/.test(policy) && /(?:^|;)\s*base-uri\s+'self'\s*(?:;|$)/.test(policy), present: Boolean(policy) }
  })
  await persist()
}
for (const [name, engine, width] of [['Chromium', chromium, 1366], ['Firefox', firefox, 768], ['WebKit', webkit, 375]]) {
  if (selectedEngine && selectedEngine !== name) continue
  let browser
  try { browser = await engine.launch({ timeout: 12000 }) } catch (e) { cases.push({ id: `${name} launch`, expected: 'Browser available', actual: String(e.message).slice(0, 250), status: 'BLOCKED' }); await persist(); continue }
  try {
    const context = await browser.newContext({ viewport: { width, height: 850 }, serviceWorkers: 'block' })
    await context.route('**/*', route => ['GET','HEAD'].includes(route.request().method()) && new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
    const page = await context.newPage()
    for (const path of ['/login', '/portal']) {
      await check(`${name} ${width}px ${path}`, '200, FormSetu title, no overflow or script errors', async () => {
        const messages = []
        const note = m => { if (m.type() === 'error') messages.push(m.text().slice(0, 140)) }
        const exception = e => messages.push(e.message.slice(0, 140))
        page.on('console', note); page.on('pageerror', exception)
        try {
          const r = await page.goto(origin + path, { waitUntil: 'networkidle', timeout: 15000 })
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
          const title = await page.title()
          const ok = r.status() === 200 && /FormSetu/i.test(title) && overflow <= 1 && !messages.length
          if (!ok) await page.screenshot({ path: `coverage/formsetu-audit/live-${name}-${path.slice(1)}.png` })
          return { ok, status: r.status(), title, overflow, messages }
        } finally { page.off('console', note); page.off('pageerror', exception) }
      })
      await persist()
    }
  } finally {
    let timer
    await Promise.race([browser.close(), new Promise(resolve => { timer = setTimeout(resolve, 3000) })])
    clearTimeout(timer)
  }
}
await persist()
console.log(JSON.stringify(cases))
if (cases.some(item => item.status === 'FAIL')) process.exitCode = 1
else if (cases.some(item => item.status === 'BLOCKED')) process.exitCode = 2
