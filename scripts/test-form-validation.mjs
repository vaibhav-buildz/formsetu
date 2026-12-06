import assert from 'node:assert/strict'
import test from 'node:test'
import { validateQuestion, evaluateRules, parseSections, validateSubmissionAnswers } from '../lib/form-validation.ts'
const types = ['short_text', 'long_text', 'multiple_choice', 'checkbox', 'dropdown', 'file_upload', 'signature', 'phone', 'slot_booking']
const values = ['Name', 'Description', 'A', ['A'], 'A', 'form/file.pdf', 'data:image/png;base64,fixture', '9876543210', '2026-12-05 9:00 AM - 9:30 AM']

test('server rejects missing required answers, foreign question IDs, invalid types and choices', () => {
  const questions = [{ id: 'choice', type: 'dropdown', title: 'Choice', required: true, position: 0, options: ['A'] }]
  for (const answers of [{}, { choice: 'B' }, { choice: {} }, { choice: 'A', foreign: 'injected' }]) assert.equal(typeof validateSubmissionAnswers(questions, answers), 'string')
  assert.equal(validateSubmissionAnswers(questions, { choice: 'A' }), null)
})

for (const [index, type] of types.entries()) {
  test(`${type} rejects missing required input and accepts a representative value`, () => {
    const question = { id: 'question', title: 'Fixture', position: 0, required: true, type }
    assert.equal(typeof validateQuestion(question, {}), 'string')
    assert.equal(validateQuestion(question, { question: values[index] }), null)
    assert.equal(validateQuestion({ ...question, required: false }, {}), null)
  })
}

test('conditional rules and section breaks preserve visibility and validation', () => {
  const condition = { ifQuestionId: 'parent', operator: 'equals', value: 'yes', action: 'show' }
  const question = { id: 'child', type: 'short_text', required: true, position: 1, rules: [condition] }
  assert.equal(evaluateRules(question, { parent: 'no' }), false)
  assert.equal(validateQuestion(question, { parent: 'no' }), null)
  assert.equal(evaluateRules(question, { parent: 'yes' }), true)
  assert.equal(typeof validateQuestion(question, { parent: 'yes' }), 'string')
  const sections = parseSections([{ id: 'first', type: 'short_text', position: 0 }, { id: 'section', type: 'section_break', title: 'Next', position: 1 }, { ...question, position: 2 }])
  assert.equal(sections.length, 2)
  assert.equal(sections[1].questions[0].id, 'child')
})

test('field limits and Indian phone validation reject invalid boundaries', () => {
  const question = { id: 'q', type: 'short_text', required: true, settings: { minChars: 3, maxChars: 5 } }
  assert.ok(validateQuestion(question, { q: 'ab' }))
  assert.equal(validateQuestion(question, { q: 'abc' }), null)
  assert.ok(validateQuestion(question, { q: 'abcdef' }))
  assert.ok(validateQuestion({ ...question, type: 'phone' }, { q: '1234567890' }))
  assert.ok(validateQuestion({ ...question, type: 'checkbox', settings: { minSelect: 2, maxSelect: 3 } }, { q: ['A'] }))
})
