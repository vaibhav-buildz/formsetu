import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'
import { readFileSync } from 'node:fs'
import { z } from 'zod'
import { isQuotaError, evaluateSpamScoreWithAI, generatePersonaReportWithAI, suggestNextFieldsWithAI } from '../lib/ai.ts'

test('provider fallback reaches supported stable models after a missing model', async () => {
  const attempts = []
  class Provider {
    models = { generateContent: async ({ model }) => {
      attempts.push(model)
      if (model === 'gemini-2.5-flash') return { text: 'Synthetic response' }
      throw Object.assign(new Error('Model unavailable'), { status: 404 })
    } }
  }
  const exports = {}
  vm.runInNewContext(ts.transpileModule(readFileSync('lib/ai.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
    exports, Error, process: { env: { GEMINI_API_KEY: 'test-only' } }, console,
    require: name => name === 'zod' ? { z } : { GoogleGenAI: Provider },
  })
  assert.equal((await exports.callGemini('Synthetic prompt')).text, 'Synthetic response')
  assert.ok(attempts.includes('gemini-2.5-flash'))
  assert.equal(attempts.some(model => ['gemini-1.5-flash', 'gemini-2.0-flash'].includes(model)), false)
})

test('quota recognition handles provider objects, Error instances and malformed inputs', () => {
  assert.equal(isQuotaError({ status: 429 }), true)
  assert.equal(isQuotaError(new Error('RESOURCE_EXHAUSTED')), true)
  assert.equal(isQuotaError(null), false)
  assert.equal(isQuotaError('ordinary failure'), false)
})

test('AI absence keeps deterministic public submission fallbacks', async () => {
  const original = process.env.GEMINI_API_KEY
  process.env.GEMINI_API_KEY = ''
  try {
    assert.deepEqual(await suggestNextFieldsWithAI('Fixture', []), [])
    assert.equal((await evaluateSpamScoreWithAI({ name: 'Fixture' })).isFlagged, false)
    assert.equal((await evaluateSpamScoreWithAI({ text: 'viagra casino' })).isFlagged, true)
    assert.match(await generatePersonaReportWithAI('Fixture', {}, 'Fixture'), /recorded/)
  } finally {
    if (original === undefined) delete process.env.GEMINI_API_KEY
    else process.env.GEMINI_API_KEY = original
  }
})
