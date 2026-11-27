const fs = require('fs');
const html = fs.readFileSync('public/index.html', 'utf8');

const sIdx = html.lastIndexOf('<script>');
const eIdx = html.lastIndexOf('</script>');
const script = html.slice(sIdx + 8, eIdx);

const mockWindow = {
  scrollTo: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  html2pdf: () => ({ set: () => ({ from: () => ({ save: () => Promise.resolve() }) }) })
};

const mockDoc = {
  documentElement: { dataset: { theme: 'light' } },
  getElementById: (id) => ({
    scrollIntoView: () => {}
  })
};

const mockLocalStorage = {
  _data: {},
  getItem(k) { return this._data[k] || null; },
  setItem(k, v) { this._data[k] = String(v); },
  removeItem(k) { delete this._data[k]; },
  clear() { this._data = {}; }
};

const vm = require('vm');
const React = require('react');
const ReactDOM = require('react-dom');
const htm = require('htm');

const ctx = {
  window: mockWindow,
  document: mockDoc,
  localStorage: mockLocalStorage,
  console: console,
  setTimeout: setTimeout,
  clearTimeout: clearTimeout,
  setInterval: setInterval,
  clearInterval: clearInterval,
  fetch: () => Promise.resolve({ ok: true, json: () => Promise.resolve({ lenses: [] }) }),
  URL: { createObjectURL: () => 'blob:', revokeObjectURL: () => {} },
  Image: function() {},
  React: React,
  ReactDOM: {
    ...ReactDOM,
    createRoot: () => ({
      render: (element) => {
        console.log('Root render invoked successfully!');
      }
    })
  },
  htm: htm,
  FramerMotion: {
    motion: { div: 'div', button: 'button', span: 'span' },
    AnimatePresence: 'div'
  }
};

try {
  vm.createContext(ctx);
  vm.runInContext(script, ctx);
  console.log('Script loaded and evaluated without throwing!');
} catch (err) {
  console.error('VM Execution Error:', err);
}
