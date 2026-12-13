/* global __dirname */
const assert = require('node:assert/strict');
const { test } = require('node:test');
const ts = require('typescript');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');

test('custom alerts queue, dismiss on Back and execute a confirmation only once', () => {
  const code = ts.transpileModule(readFileSync(__dirname + '/../src/components/AppAlert.tsx', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const render = (type, props) => ({ type, props });
  const imports = {
    react: { useEffect() {}, useSyncExternalStore: (_, read) => read() },
    'react/jsx-runtime': { jsx: render, jsxs: render },
    'react-native': { Keyboard: { dismiss() {} }, StyleSheet: { create: x => x } },
    'react-native-reanimated': { default: {}, useReducedMotion: () => true },
    './Navigation': { Button: 'button' }, './theme': { color: {}, font: {} },
  };
  const api = {};
  runInNewContext(code, { exports: api, require: name => imports[name] });
  let confirmed = 0;
  api.showAlert('logout', 'confirm', [{ text: 'cancel', style: 'cancel' }, {
    text: 'confirm', style: 'destructive', onPress: () => confirmed++,
  }]);
  api.showAlert('second', 'body');
  const modal = api.default();
  const buttons = modal.props.children.props.children.props.children.props.children.at(-1).props.children;
  buttons[1].props.onPress();
  buttons[1].props.onPress();
  assert.equal(confirmed, 1);
  assert.ok(api.default());
  api.default().props.onRequestClose();
  assert.equal(api.default(), null);
  api.showAlert('cancel', 'body', [{ text: 'ok', onPress: () => confirmed++ }]);
  api.default().props.onRequestClose();
  assert.equal(confirmed, 1);
});
