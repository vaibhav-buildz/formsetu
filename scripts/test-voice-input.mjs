import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import test from 'node:test'
import ts from 'typescript'

function load(supported) {
  const cleanups = []
  const instances = []
  class Recognition {
    constructor() { instances.push(this) }
    start() { this.onstart() }
    stop() { this.stopped = true }
  }
  const exports = {}
  const React = { useState: value => [value, () => {}], useRef: () => ({ current: null }), useEffect: effect => cleanups.push(effect()), useSyncExternalStore: (_subscribe, snapshot) => snapshot() }
  const imports = {
    react: React,
    'react/jsx-runtime': { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) },
    '@/components/ui/button': { Button: 'button' }, 'lucide-react': { Mic: 'mic', MicOff: 'mic-off' },
  }
  vm.runInNewContext(ts.transpileModule(readFileSync('components/form-viewer/VoiceInputButton.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText, {
    exports, require: name => { assert.ok(name in imports); return imports[name] }, window: supported ? { SpeechRecognition: Recognition } : {}, console,
  })
  return { render: exports.VoiceInputButton, cleanups, instance: () => instances.at(-1) }
}

test('voice input hides unsupported controls and appends dictated text with cleanup', () => {
  assert.equal(load(false).render({ onTranscript() {} }), null)
  const voice = load(true)
  let transcript
  const button = voice.render({ currentValue: 'Existing', onTranscript: value => { transcript = value } })
  button.props.onClick()
  voice.instance().onresult({ results: [[{ transcript: 'new answer' }]] })
  assert.equal(transcript, 'Existing new answer')
  voice.cleanups[0]()
  assert.equal(voice.instance().stopped, true)
})
