import assert from 'node:assert/strict'
import test from 'node:test'
import { csvCell } from '../lib/csv.ts'

test('CSV cells neutralize spreadsheet formulas in titles emails and answers', () => {
  for (const value of ['=1+1', '+SUM(1,2)', '-1+1', '@SUM(1,2)', '  =1', '\t=1', '\r=1', '\n=1', '\ufeff=1']) assert.ok(csvCell(value).startsWith('"\''))
  assert.equal(csvCell('ordinary, text'), '"ordinary, text"')
  assert.equal(csvCell('Say "hello"'), '"Say ""hello"""')
  assert.equal(csvCell(null), '""')
})
