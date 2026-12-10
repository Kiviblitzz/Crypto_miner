import test from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';

test('Vorsicht auf Normal füllt Wohnung und Keller im Zeitrahmen der Basis', { timeout: 60_000 }, async (t) => {
  const worker = new Worker(new URL('../scripts/sim/langlauf.mjs', import.meta.url), {
    workerData: { strat: 'vorsicht', diff: 'normal', seed: 1, bis: '2011-08-31', quick: true,
      repo: fileURLToPath(new URL('../', import.meta.url)) },
  });
  t.after(() => worker.terminate());
  const { res, csv } = await new Promise((resolve, reject) => {
    worker.on('message', (m) => { if (m.type === 'done') resolve(m); });
    worker.once('error', reject);
    worker.once('exit', (code) => reject(new Error('Langlauf beendet (' + code + ')')));
  });
  assert.equal(res.end.day, '2011-08-31');
  assert.deepEqual(res.findings.filter((f) => ['P0', 'P1'].includes(f.prio)), []);
  const { chapters } = res;
  const [header, ...months] = csv.split('\n');
  const may = months.find((row) => row.startsWith('2011-05-01;'));
  assert.ok(chapters[1] <= '2011-01-20', 'Keller erreicht am ' + chapters[1]);
  assert.ok(chapters[2] <= '2011-06-15', 'Werkstatt erreicht am ' + chapters[2]);
  const devices = Number(may?.split(';')[header.split(';').indexOf('geraete')]);
  assert.ok(devices >= 10, devices + ' Geräte am 1. Mai');
});
