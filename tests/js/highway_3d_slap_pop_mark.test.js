// Pins the slap / pop S / P letter in plugins/highway_3d/screen.js (#1137):
// bass notes charted as slap (slp) / pop (plk) get a bold S / P above the gem,
// on top of the technique stack, with a black fill + light outline (no glow),
// fading in over 0.35 s like the fret label and gone once the note is hit.
// Source-level only, same strategy as the other tests/js/ files (the mark builds
// a WebGL sprite, too heavy to execute in a vm sandbox).

'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SCREEN_JS = path.join(__dirname, '..', '..', 'plugins', 'highway_3d', 'screen.js');

test('the slapPop text style uses a light outline (below bloom) and no shadow', () => {
    const src = fs.readFileSync(SCREEN_JS, 'utf8');
    assert.match(
        src,
        /slapPop\s*:\s*\{[\s\S]*?stroke\s*:\s*['"]#c6c6c6['"][\s\S]*?shadow\s*:\s*null[\s\S]*?\}/,
        'slapPop style must use the #c6c6c6 light outline and no shadow',
    );
});

test('slap / pop notes draw an S / P letter with a black fill', () => {
    const src = fs.readFileSync(SCREEN_JS, 'utf8');
    // Gate on the slap / pop note fields.
    assert.match(
        src,
        /if\s*\(\s*n\.slp\s*\|\|\s*n\.plk\s*\)/,
        'must gate the mark on n.slp || n.plk',
    );
    // Black fill, S for slap / P for pop, using the slapPop style.
    assert.match(
        src,
        /txtMat\(\s*n\.slp\s*\?\s*['"]S['"]\s*:\s*['"]P['"]\s*,\s*['"]#000000['"]\s*,\s*false\s*,\s*['"]slapPop['"]\s*\)/,
        'must draw S (slap) / P (pop) in black with the slapPop style',
    );
});

test('the S / P letter fades in like the fret label and is gone once hit', () => {
    const src = fs.readFileSync(SCREEN_JS, 'utf8');
    // Same 0.35 s fade-in ramp as the fret label, gated on dt >= 0 (gone once hit).
    assert.match(
        src,
        /const\s+_spFade\s*=\s*dt\s*>=\s*0\s*\?\s*Math\.min\(1\.0\s*,\s*\(AHEAD\s*-\s*dt\)\s*\/\s*0\.35\)\s*:\s*0/,
        'the S / P fade must use the fret-label 0.35 s ramp gated on dt >= 0',
    );
});
