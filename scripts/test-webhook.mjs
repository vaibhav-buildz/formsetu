import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'
import { readFileSync } from 'node:fs'
import { EventEmitter } from 'node:events'
import * as net from 'node:net'
import { dispatchWebhook, isPublicWebhookAddress } from '../lib/webhook.ts'

test('webhooks deny internal and special-purpose networks including mapped IPv6', () => {
  for (const address of ['127.0.0.1', '10.2.3.4', '169.254.169.254', '172.16.1.2', '192.168.1.1', '100.64.1.2', '0.0.0.0', '224.0.0.1', '::1', '::ffff:127.0.0.1', 'fc00::1', 'fe80::1', '2002:7f00:1::', '2001:db8::1']) assert.equal(isPublicWebhookAddress(address), false, address)
  for (const address of ['8.8.8.8', '1.1.1.1', '2606:4700:4700::1111']) assert.equal(isPublicWebhookAddress(address), true, address)
})
test('webhook destination validation rejects local targets before opening a socket', async () => {
  for (const url of ['http://127.0.0.1:54321', 'http://[::1]/', 'file:///etc/passwd', 'https://user:password@example.invalid']) await assert.rejects(dispatchWebhook(url, {}))
})
test('webhook connection pins validated DNS and refuses redirects', async () => {
  for (const statusCode of [204, 302]) {
    let connections = 0
    let resolutions = 0
    const exports = {}
    const request = (_url, options, respond) => {
      connections++
      assert.equal(options.family, 4)
      options.lookup('rebind.example', {}, (error, address) => { assert.equal(error, null); assert.equal(address, '8.8.8.8') })
      const socket = new EventEmitter()
      socket.end = () => { respond({ statusCode, resume() {} }); socket.emit('close') }
      return socket
    }
    vm.runInNewContext(ts.transpileModule(readFileSync('lib/webhook.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
      exports, URL, Buffer, setTimeout, clearTimeout,
      require: name => name === 'node:net' ? net : name === 'node:dns/promises' ? { lookup: async () => { resolutions++; return [{ address: '8.8.8.8', family: 4 }] } } : { request },
    })
    const delivery = exports.dispatchWebhook('https://rebind.example', { synthetic: true })
    if (statusCode === 204) await delivery
    else await assert.rejects(delivery, /delivery failed/)
    assert.equal(connections, 1); assert.equal(resolutions, 1)
  }
})
