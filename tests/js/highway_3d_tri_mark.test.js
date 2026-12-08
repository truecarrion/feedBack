// Pins the hammer-on / pull-off triangle outline in plugins/highway_3d/screen.js
// (feedBack#1143): the white ▲ / ▼ must be outlined in BLACK, not the string
// colour — on a light gem (the yellow A string, most pastels) a same-colour
// outline matched the gem and the mark nearly vanished. Source-level only, same
// strategy as the other tests/js/ files (triMat builds a WebGL sprite material,
// too heavy to execute in a vm sandbox).

'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SCREEN_JS = path.join(__dirname, '..', '..', 'plugins', 'highway_3d', 'screen.js');

// Brace-balanced extraction (same helper shape as the other highway tests).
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

test('triMat outlines the triangle in black, not the string colour', () => {
    const src = fs.readFileSync(SCREEN_JS, 'utf8');
    const fn = extractBlock(src, 'function triMat(up, hex)');
    // Black outline so the white triangle reads on light gems (#1143).
    assert.match(
        fn,
        /strokeStyle\s*=\s*['"]#000000['"]/,
        'the triangle outline must be black #000000',
    );
    // The old string-colour outline must be gone from triMat specifically.
    // (bendChevronMat below it legitimately keeps the string colour, so assert
    // on the sliced block, not the whole file.)
    assert.doesNotMatch(
        fn,
        /strokeStyle\s*=\s*['"]#['"]\s*\+\s*\(\s*hex\s*>>>\s*0\s*\)/,
        'triMat must not stroke the triangle with the string colour',
    );
    // Fill stays white.
    assert.match(
        fn,
        /fillStyle\s*=\s*['"]#ffffff['"]/,
        'the triangle fill must stay white',
    );
});
