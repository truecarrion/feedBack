// Guards for the missed-note gem in _paintGemGlow (feedBack#1146): the miss
// branch must honor the provider's color (not the old hardcoded red, which sat
// on the E string's own color), paint a visible radial glow + crisp ring (the
// old 0.4α same-size circle was effectively invisible), and keep the center
// tint light so the note colour + fret number stay readable. _paintGemGlow is a
// pure function of hwState.ctx, so we execute it against a recording mock ctx
// rather than inspecting the source.

'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const primitivesJs = path.join(__dirname, '..', '..', 'static', 'js', 'highway-state-primitives.js');

// Brace-balanced extraction (same helper shape as highway_note_state.test.js).
function extractBlock(src, signature) {
    const start = src.indexOf(signature);
    assert.ok(start !== -1, `signature '${signature}' not found`);
    const openBrace = src.indexOf('{', start);
    assert.ok(openBrace !== -1, `opening brace after '${signature}' not found`);
    let depth = 1;
    let i = openBrace + 1;
    while (i < src.length && depth > 0) {
        const ch = src[i];
        if (ch === '{') depth++;
        else if (ch === '}') depth--;
        i++;
    }
    assert.ok(depth === 0, `unbalanced braces after '${signature}'`);
    return src.slice(start, i);
}

function loadPrimitives() {
    const src = fs.readFileSync(primitivesJs, 'utf8');
    const hex = extractBlock(src, 'function _hexComponents(hex)');
    const rgba = extractBlock(src, 'function _rgba(hex, alpha)');
    const paint = extractBlock(src, 'function _paintGemGlow(hwState, cx, cy, r, stringIdx, ns)');
    const sandbox = { exports: {} };
    vm.createContext(sandbox);
    vm.runInContext(
        hex + '\n' + rgba + '\n' + paint + '\nexports._paintGemGlow = _paintGemGlow;',
        sandbox
    );
    return sandbox.exports;
}

const { _paintGemGlow } = loadPrimitives();

// A canvas ctx that records the arc radius of each fill()/stroke() and every
// radial gradient it creates (with its stops), plus the current styles.
function makeMockCtx() {
    const rec = { fillArcs: [], strokeArcs: [], gradStops: [], restores: 0 };
    const ctx = {
        _arcR: null,
        save() {},
        restore() { rec.restores++; },
        beginPath() {},
        arc(_x, _y, r) { ctx._arcR = r; },
        fill() { rec.fillArcs.push(ctx._arcR); },
        stroke() { rec.strokeArcs.push(ctx._arcR); },
        createRadialGradient(_a, _b, _c, _d, _e, r1) {
            const stops = [];
            rec.gradStops.push({ r: r1, stops });
            return { addColorStop(off, col) { stops.push({ off, col }); } };
        },
        fillStyle: null, strokeStyle: null, lineWidth: null,
        globalAlpha: null, globalCompositeOperation: null,
    };
    return { ctx, rec };
}

test('the miss branch honors the provider color and paints a glow + ring', () => {
    const { ctx, rec } = makeMockCtx();
    _paintGemGlow({ ctx }, 100, 100, 10, 0, { state: 'miss', alpha: 1, color: '#00ff00' });
    assert.equal(rec.restores, 1, 'must restore the ctx');
    assert.deepEqual(rec.fillArcs, [21], 'glow radius must be r*2.1');
    assert.deepEqual(rec.strokeArcs, [12], 'ring radius must be r*1.2');
    assert.equal(ctx.strokeStyle, '#00ff00', 'ring must use the provider color');
    const g = rec.gradStops[0];
    assert.ok(g, 'must create a radial gradient');
    assert.ok(
        !/255,\s*40,\s*40/.test(g.stops.map(s => s.col).join(' ')),
        'must not be the old hardcoded red #ff2828'
    );
    // Center tint is the provider color, kept light (0.32 * alpha).
    assert.match(g.stops[0].col, /rgba\(0,\s*255,\s*0,\s*0\.32\)/, 'center tint = provider color at 0.32α');
});

test('the miss branch falls back to purple when no provider color is set', () => {
    const { ctx, rec } = makeMockCtx();
    _paintGemGlow({ ctx }, 0, 0, 10, 0, { state: 'miss', alpha: 1, color: null });
    const center = rec.gradStops[0].stops[0];
    // #c04bff = rgb(192, 75, 255), deliberately away from the red E string.
    assert.match(center.col, /rgba\(192,\s*75,\s*255,\s*0\.32\)/, 'fallback = purple #c04bff at 0.32α');
});

test('the miss branch scales with alpha (a transient miss is fainter)', () => {
    const { ctx, rec } = makeMockCtx();
    _paintGemGlow({ ctx }, 0, 0, 10, 0, { state: 'miss', alpha: 0.5, color: '#00ff00' });
    const center = rec.gradStops[0].stops[0];
    assert.match(center.col, /rgba\(0,\s*255,\s*0,\s*0\.16\)/, 'center tint alpha scales with ns.alpha (0.32*0.5=0.16)');
});
