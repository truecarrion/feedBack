'use strict';

// A focused player <button> no longer swallows player shortcuts (arrows,
// [ / ], + / -, plugin player keys) — e.g. clicking a speed preset and then
// seeking with ←/→. The pure helper _playerButtonKeepsShortcuts is sliced
// from source and exercised here.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SRC = path.join(__dirname, '..', '..', 'static', 'js', 'shortcuts.js');

function extractBlock(src, startMarker) {
    const start = src.indexOf(startMarker);
    if (start === -1) throw new Error(`extractBlock: '${startMarker}' not found`);
    const openBrace = src.indexOf('{', start);
    let depth = 1;
    let i = openBrace + 1;
    while (i < src.length && depth > 0) {
        const ch = src[i];
        if (ch === '{') depth++;
        else if (ch === '}') depth--;
        i++;
    }
    if (depth !== 0) throw new Error(`extractBlock: unbalanced braces after '${startMarker}'`);
    return src.slice(start, i);
}

function loadHelper() {
    const src = fs.readFileSync(SRC, 'utf8');
    const block = extractBlock(src, 'function _playerButtonKeepsShortcuts(');
    const sandbox = { exports: {} };
    vm.createContext(sandbox);
    vm.runInContext(block + '\nexports._playerButtonKeepsShortcuts = _playerButtonKeepsShortcuts;', sandbox);
    return sandbox.exports;
}

const { _playerButtonKeepsShortcuts } = loadHelper();

const PLAYER = { isPlayer: true };
const LIBRARY = { isPlayer: false };

function makeEvent({ key = 'ArrowLeft', defaultPrevented = false, tag = 'BUTTON', modal = false } = {}) {
    return {
        key,
        defaultPrevented,
        target: {
            tagName: tag,
            closest: (sel) => (modal && sel === '[role="dialog"][aria-modal="true"], .feedBack-modal') ? 'modal' : null,
        },
    };
}

test('a focused player button keeps the player shortcuts', () => {
    assert.equal(_playerButtonKeepsShortcuts(makeEvent({ key: 'ArrowLeft' }), PLAYER), true);
    assert.equal(_playerButtonKeepsShortcuts(makeEvent({ key: 'ArrowRight' }), PLAYER), true);
    assert.equal(_playerButtonKeepsShortcuts(makeEvent({ key: ']' }), PLAYER), true);
    assert.equal(_playerButtonKeepsShortcuts(makeEvent({ key: '+' }), PLAYER), true);
});

test('fields, selects and sliders keep their own keys (they are not buttons)', () => {
    assert.equal(_playerButtonKeepsShortcuts(makeEvent({ tag: 'INPUT' }), PLAYER), false);
    assert.equal(_playerButtonKeepsShortcuts(makeEvent({ tag: 'SELECT' }), PLAYER), false);
    assert.equal(_playerButtonKeepsShortcuts(makeEvent({ tag: 'TEXTAREA' }), PLAYER), false);
});

test('no change outside the player, in a modal, on Enter, or when the button already used the key', () => {
    // Outside the player: library arrow nav still yields to focused controls.
    assert.equal(_playerButtonKeepsShortcuts(makeEvent({ key: 'ArrowLeft' }), LIBRARY), false);
    // Enter still activates the button.
    assert.equal(_playerButtonKeepsShortcuts(makeEvent({ key: 'Enter' }), PLAYER), false);
    // The button already handled the key (e.g. stems buttons use arrows for volume).
    assert.equal(_playerButtonKeepsShortcuts(makeEvent({ key: 'ArrowLeft', defaultPrevented: true }), PLAYER), false);
    // Focus inside a true modal traps interaction.
    assert.equal(_playerButtonKeepsShortcuts(makeEvent({ key: 'ArrowLeft', modal: true }), PLAYER), false);
});
