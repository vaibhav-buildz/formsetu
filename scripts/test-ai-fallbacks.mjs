import assert from 'node:assert/strict'
import test from 'node:test'
import { isQuotaError, evaluateSpamScoreWithAI, generatePersonaReportWithAI, suggestNextFieldsWithAI } from '../lib/ai.ts'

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
