// Explicit live provider acceptance using synthetic data only; never reads app rows.
import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'

const source = await readFile('.env.local', 'utf8')
for (const name of ['GEMINI_API_KEY', 'GEMINI_MODEL']) {
  const line = source.split(/\r?\n/).find(value => value.startsWith(name + '='))
  if (line) process.env[name] = line.slice(name.length + 1).trim().replace(/^['"]|['"]$/g, '')
}
assert.ok(process.env.GEMINI_API_KEY, 'Live AI verification requires private provider configuration')
const originalFetch = globalThis.fetch
let responses = []
globalThis.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  if (!url.includes('generativelanguage.googleapis.com') || !url.includes(':generateContent')) return originalFetch(input, init)
  const response = await originalFetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, AbortSignal.timeout(60000)]) : AbortSignal.timeout(60000) })
  const body = await response.clone().json().catch(() => null)
  const text = body?.candidates?.[0]?.content?.parts?.filter(part => !part.thought && typeof part.text === 'string').map(part => part.text).join('')
  responses.push({ status: response.status, text })
  return response
}
const ai = await import('../lib/ai.ts')
const personaOnly = process.argv.includes('--persona-only')
const results = personaOnly ? JSON.parse(await readFile('coverage/formsetu-audit/live-ai-results.json', 'utf8')).filter(result => result.name !== 'persona acknowledgement') : []
if (personaOnly) assert.equal(results.length, 5, 'Run the complete provider suite before a targeted retry')
async function check(name, execute, validate) {
  if (personaOnly && name !== 'persona acknowledgement') return
  responses = []
  try {
    const result = await execute()
    const live = responses.findLast(response => response.status === 200 && response.text)
    if (!live) {
      results.push({ name, status: 'BLOCKED', reason: 'Provider did not complete a usable response; fallback is not acceptance', httpStatuses: responses.map(response => response.status) })
      if (!process.exitCode) process.exitCode = 2
    } else {
      validate(result, live.text)
      results.push({ name, status: 'PASS', realProviderResponse: true, httpStatuses: responses.map(response => response.status) })
    }
  } catch {
    const live = responses.some(response => response.status === 200 && response.text)
    results.push({ name, status: live ? 'FAIL' : 'BLOCKED', reason: live ? 'Provider result did not satisfy the application contract' : 'Provider request unavailable', httpStatuses: responses.map(response => response.status) })
    process.exitCode = live ? 1 : process.exitCode === 1 ? 1 : 2
  }
  console.log(JSON.stringify(results.at(-1)))
}
const parsed = text => JSON.parse(text.replace(/```(?:json)?/g, '').trim())
try {
  await check('form generation', () => ai.generateFormWithAI('Create a synthetic QA form with exactly one optional short-text question titled Test answer. No personal information.'), result => { assert.ok(result.formTitle); assert.equal(result.questions.length, 1); assert.equal(result.questions[0].type, 'short_text') })
  await check('form audit', () => ai.auditFormWithAI('Synthetic feedback', 'Synthetic QA input', [{ id: 'q', title: 'How useful was the example?', type: 'short_text', required: false }]), (result, text) => { assert.deepEqual(result, parsed(text)); assert.ok(result.overallScore >= 0 && result.overallScore <= 100); assert.ok(Array.isArray(result.suggestions)) })
  await check('field suggestions', () => ai.suggestNextFieldsWithAI('Synthetic event feedback', ['How useful was the example?']), (result, text) => { assert.deepEqual(result, parsed(text).slice(0, 3)); assert.equal(result.length, 3); assert.ok(result.every(field => typeof field.title === 'string' && typeof field.type === 'string')) })
  await check('response summary', () => ai.summarizeResponsesWithAI('Synthetic feedback', [{ q: 'Useful examples' }, { q: 'Please add an evening session' }, { q: 'Clear explanations' }]), (result, text) => { assert.deepEqual(result, parsed(text)); for (const key of ['keyFindings','commonThemes','outliers','recommendedActions']) assert.ok(Array.isArray(result[key])) })
  await check('persona acknowledgement', () => ai.generatePersonaReportWithAI('Write one friendly sentence acknowledging the synthetic feedback without inferring identity.', { q: 'Useful example' }, 'Synthetic QA form'), (result, text) => { assert.equal(result, text); assert.ok(result.length > 5) })
  await check('response authenticity scoring', () => ai.evaluateSpamScoreWithAI({ feedback: 'The examples were clear', timing: 'The afternoon schedule worked', suggestion: 'Please provide more exercises' }), (result, text) => { const data = parsed(text); assert.equal(result.score, data.score); assert.ok(result.score >= 0 && result.score <= 1); assert.equal(result.isFlagged, result.score < 0.4) })
} finally {
  globalThis.fetch = originalFetch
  await writeFile('coverage/formsetu-audit/live-ai-results.json', JSON.stringify(results, null, 2))
  if (results.some(result => result.status === 'FAIL')) process.exitCode = 1
  else if (results.some(result => result.status === 'BLOCKED')) process.exitCode = 2
}
