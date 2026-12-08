import { readFile, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const manifest = JSON.parse(await readFile('supabase/release-manifest.json', 'utf8'))
const actual = (await readdir('supabase/migrations')).filter(name => name.endsWith('.sql')).sort()
assert.deepEqual(manifest.migrations.map(row => row.file), actual, 'Migration order/inventory changed; review the release manifest')
for (const row of manifest.migrations) {
 const sql = await readFile(`supabase/migrations/${row.file}`, 'utf8')
 // Normalize line endings so checkout configuration cannot invalidate the digest.
 const digest = createHash('sha256').update(sql.replace(/\r\n/g, '\n')).digest('hex')
 assert.equal(digest, row.sha256, `Migration changed after review: ${row.file}`)
 assert.match(sql, /^begin;/i)
 assert.match(sql.trim(), /commit;$/i)
}
console.log(`PASS: ${actual.length} ordered transaction-wrapped migration digests; production approval remains required`)
