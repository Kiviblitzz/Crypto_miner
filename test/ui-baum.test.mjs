import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as skills from '../src/ui/skills.js';
import { BAUM_ICONS } from '../src/ui/icons-baum.js';
import { SKILLS } from '../src/data/skills.js';

const source = name => readFileSync(new URL('../src/ui/' + name, import.meta.url), 'utf8');

test('Jedes benannte Motiv aus Abschnitt 4 ist in beiden Größen nutzbar', () => {
  const spec = readFileSync(new URL('../docs/ui-look.md', import.meta.url), 'utf8');
  const table = spec.split('**Liste Baum')[1].split('|---|---|---|---|')[1].split('\n\n')[0];
  const names = [...table.matchAll(/\| `([a-z_]+)` \|/g)].map(m => m[1]).sort();
  assert.deepEqual(Object.keys(BAUM_ICONS).sort(), names);
  assert.deepEqual(['robo', 'start', ...SKILLS.map(k => k.id)].sort(), names);
  for (const id of names) for (const size of [16, 30]) {
    const svg = skills.skSymbol(id, size);
    assert.ok(svg.includes(`width="${size}" height="${size}"`), id);
    assert.ok(svg.includes(BAUM_ICONS[id]), id);
    assert.match(svg, /fill="none" stroke="currentColor" stroke-width="2"/);
    assert.doesNotMatch(svg, /<use\b|\bhref=|<image\b/);
  }
});

test('Baum und Gerätekarten verwenden die gemeinsamen Komponenten', () => {
  const js = source('skills.js'), css = source('baum.css');
  assert.doesNotMatch(js, /\p{Extended_Pictographic}|[★✓✕]|<select\b|skh-cash/u);
  assert.doesNotMatch(css, /backdrop-filter|grayscale|gradient\(|!important|infinite|\.mkb[^{}]*::(?:before|after)/);
  const tooltip = js.slice(js.indexOf('function showTip'), js.indexOf('function lockWhy'));
  assert.equal(tooltip.match(/class="btn primary\b/g)?.length, 1);
  for (const [name, arity] of Object.entries({ skillsMenu: 1, skSymbol: 1, osWizard: 3, skillCard: 2, pointCard: 1,
    repairRow: 3, deviceSecs: 2, skCloseDetail: 1, skRefresh: 1, osAbort: 1 })) {
    assert.equal(typeof skills[name], 'function', name);
    assert.equal(skills[name].length, arity, name);
  }
});

test('Ast-Schilder bleiben auch an den vier Rändern ganz im Ausschnitt', () => {
  const view = { clientWidth: 940, clientHeight: 320 };
  const lanes = [-1, 0, 1].flatMap(dx => [-1, 0, 1].map(dy => ({
    el: { style: {} }, w: 132, h: 24, x: dx * 650, y: dy * 500, dx, dy,
  })));
  skills.skPlaceLanes({ skTree: { view, lanes }, skView: { k: 1, tx: 470, ty: 160 } });
  for (const { el, w, h } of lanes) {
    const left = parseFloat(el.style.left), top = parseFloat(el.style.top);
    assert.ok(left >= 0 && left + w <= view.clientWidth);
    assert.ok(top >= 0 && top + h <= view.clientHeight);
  }
});

test('Startzoom umfasst alle sichtbaren Kreise und nutzt mindestens 70 % einer Achse', () => {
  const all = Object.values(skills.skLayout().N);
  for (const nodes of [all.slice(0, 1), all.filter(n => n.r <= 110), all.filter(n => !n.cat || n.cat === 'ges'), all]) {
    for (const [w, h] of [[1180, 540], [940, 320], [440, 580]]) {
      const { k, tx, ty } = skills.skFit(nodes, w, h, h + 90);
      const bounds = nodes.map(n => {
        const r = n.id === 'start' ? 36 : 30;
        return [(n.x - r) * k + tx, (n.x + r) * k + tx, (n.y - r) * k + ty, (n.y + r) * k + ty];
      });
      const left = Math.min(...bounds.map(b => b[0])), right = Math.max(...bounds.map(b => b[1]));
      const top = Math.min(...bounds.map(b => b[2])), bottom = Math.max(...bounds.map(b => b[3]));
      assert.ok(left >= 0 && right <= w && top >= 0 && bottom <= h);
      // Der Kopf und die Hilfezeile zählen zur Fensterhöhe.
      assert.ok(Math.max((right - left) / w, (bottom - top) / (h + 90)) >= .7);
    }
  }
});

test('Alle Baumzustände und das Standortfeld bleiben für die Szenarien erreichbar', () => {
  const js = source('skills.js'), css = source('baum.css');
  for (const st of ['start', 'open', 'known', 'soon', 'wip', 'auto']) assert.ok(css.includes('.st-' + st), st);
  assert.match(js, /Wo: \$\{k\.wo \?\? k\.use\}/);
  assert.match(js, /Zeig mir wo/);
  assert.match(js, /class="tp-act"/);
  assert.match(css, /skpop 240ms/);
  assert.match(css, /skdraw 400ms/);
  assert.match(css, /skburst 400ms/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /body\.lowfx/);
});
