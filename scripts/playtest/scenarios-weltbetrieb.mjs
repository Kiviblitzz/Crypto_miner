// Dieselben Handgriffe wie im Spiel. Nur Raum, Geräte und Ausgangsblick sind vorbereitet.
async function cellar(t) {
  await t.newGame('normal');
  await t.hw(() => {
    const { game: g, ui } = window.__hw, s = g.s;
    g.readLetter('deniz'); g.readLetter('papa'); s.feat = null; s.flags.tutor = 0;
    s.flags.miningStarted = true; s.flags.sk2 = 1; s.chapter = 2; s.speed = 0;
    s.ev.open = null; s.ev.later = []; if (!s.unlocked.includes('keller')) s.unlocked.push('keller');
    ui.tipps?.setOn(false); ui.resume(); g.dayUpdate(true); ui.switchSite('keller', { quiet: true });
  });
  t.note('Keller freigeschaltet, Spielzeit angehalten. Die Handgriffe laufen in Echtzeit.');
  await t.advance(100);
}
async function tower(t, dust = 0) {
  return t.hw(dust => {
    const { game: g, world: w } = window.__hw;
    const o = g.addObject('keller', 'tower', 2.25, 2.25, 0,
      { mobo: 'h55', cpu: 'cel33', psu: 'psu650', gpus: ['rhd5870'] }, true);
    o.mode = 'on'; o.os = 'xp'; o.dust = dust; g.refreshOpsSites(['keller']);
    w.syncObjects(); return o.uid;
  }, dust);
}
async function aim(t, target) {
  await t.hw(target => {
    const { world: w } = window.__hw;
    const box = target === 'breaker', e = w.entries.get(target);
    const center = box ? w.betrieb.boxPos : e.group.userData.bbox.getCenter(w.player.pos.clone()).add(e.group.position);
    const x = center.x - (box ? 1.2 : 0), z = center.z + (box ? 0 : 1.35);
    const pitch = Math.atan2(center.y - 1.62, Math.hypot(center.x - x, center.z - z));
    w.player.setPose(x, z, Math.atan2(x - center.x, z - center.z), pitch);
    w.scene.updateMatrixWorld(true); w.updateAim();
  }, target);
  await t.advance(50);
}
async function speed(t) {
  await t.page.keyboard.down('KeyD'); await t.advance(550);
  const v = await t.hw(() => window.__hw.world.player.speed);
  await t.page.keyboard.up('KeyD'); return v;
}

export const SCENARIOS_WELTBETRIEB = [
  { name: 'putzen-halten', title: 'Halten putzt, Loslassen bricht ab, kurzer Druck öffnet den Inspektor',
    async run(t) {
      await cellar(t); const uid = await tower(t, .6); await aim(t, uid);
      t.check((await t.state()).aim === uid && /halten/i.test(await t.page.locator('#prompt').innerText()), 'Staubiges Gerät zeigt den Handgriff');
      await t.page.keyboard.down('KeyE'); await t.advance(600);
      const half = await t.state();
      t.check(half.holdProgress > .4 && half.holdProgress < .6 && await t.page.locator('#holdring').isVisible(), 'Halber Ring in der Mitte der Aktion');
      await t.page.keyboard.up('KeyE');
      t.check(await t.hw(id => window.__hw.game.findObj(id).dust === .6, uid) && !(await t.page.locator('#holdring').isVisible()) && !(await t.state()).paused, 'Abbruch lässt den Staub und schließt den Ring');
      await t.hw(id => window.__hw.hold(id, 1.2), uid);
      t.check(await t.hw(id => window.__hw.game.findObj(id).dust < .05, uid) && !(await t.page.locator('#holdring').isVisible()), 'Ganzer Handgriff putzt das Gerät und beendet den Ring');
      t.check(await t.hw(() => window.__hw.world.betrieb.puff?.visible && !window.__hw.world.vm.can.visible), 'Staubwolke sichtbar, Dose weg');
      await t.advance(650); await t.press('KeyE');
      t.check(await t.hw(id => window.__hw.ui.inspUid === id, uid), 'Kurzes E öffnet weiterhin den Inspektor');
    } },
  { name: 'kasten-im-raum', title: 'Schalter fällt unter Last, Leuchte wechselt, E öffnet den Kasten, Esc schließt ihn',
    async run(t) {
      await cellar(t);
      const uid = await t.hw(() => {
        const { game: g } = window.__hw;
        let uid;
        for (const x of [1.25, 2.25]) { const o = g.addObject('keller', 's17', x, 2.25, 0, null, true); o.mode = 'on'; uid = o.uid; }
        g.refreshOpsSites(['keller']); g.s.fac.keller.breakers[0].h = .98; g.opsStep(.03); return uid;
      });
      await aim(t, 'breaker');
      const lamps = () => t.hw(() => {
        const b = window.__hw.world.betrieb;
        return b.box.children.map(m => m.material.color?.getHex());
      });
      t.check((await t.state()).openIncidents.some(e => e.kind === 'breaker' && e.ck === 0) && (await lamps()).includes(0xff4d4f), 'Gefallener Kreis A hat einen offenen Vorfall und eine rote Leuchte');
      t.check(await t.hw(id => window.__hw.world.entries.get(id).lampState === 'dark', uid), 'Gerät am gefallenen Kreis ist dunkel');
      await t.press('KeyE');
      t.check((await t.state()).window === 'breakerbox', 'Kurzes E am gefallenen Kasten öffnet das Fenster');
      await t.press('Escape'); const back = await t.state();
      t.check(!back.modal && !back.paused && back.screen === 'play', 'Ein Esc schließt genau das Kasten-Fenster');
      await aim(t, 'breaker'); await t.hold('KeyE', 850);
      t.check(!(await t.state()).openIncidents.some(e => e.kind === 'breaker') && !(await lamps()).includes(0xff4d4f) && (await lamps()).includes(0x3ddc84), 'Schalter zurück, Vorfall geschlossen und Leuchte grün');
    } },
  { name: 'kasten-hauptschalter', title: 'Hauptanschluss fällt sofort und kehrt nach dem Abschalten von selbst zurück',
    async run(t) {
      await cellar(t);
      const uid = await t.hw(() => {
        const { game: g } = window.__hw;
        g.s.flags.opsGrace = 0;
        const miners = [1.25, 2.25, 4.25, 5.25].map(x => g.addObject('keller', 's9', x, 2.25, 0, null, true));
        for (const o of miners) o.mode = 'on';
        g.refreshOpsSites(['keller']);
        return miners.at(-1).uid;
      });
      t.check(await t.hw(() => {
        const sm = window.__hw.game.summary.keller;
        return sm.mainTrip && sm.circuits.every(c => !c.tripped);
      }), 'Nur der Hauptanschluss ist gefallen');
      await aim(t, 'breaker');
      t.check(await t.hw(() => {
        const { world: w } = window.__hw, { markers, boxPos } = w.betrieb;
        if (!markers.visible || !markers.count) return false;
        const matrix = markers.matrixWorld.clone();
        markers.getMatrixAt(0, matrix);
        const pos = boxPos.clone().setFromMatrixPosition(matrix);
        const aboveBox = boxPos.clone(); aboveBox.y += .30;
        return pos.distanceTo(aboveBox) < .001 && w.toScreen(pos.x, pos.y, pos.z).on;
      }), 'Der „!“-Marker ist mittig über dem Kasten sichtbar');
      await t.press('KeyE');
      const main = t.page.locator('.breaker-main'), circuits = t.page.locator('.breaker-list .breaker b');
      t.check(await main.locator('.tripped').isVisible() && (await main.innerText()).includes('Hauptsicherung raus'), 'Kasten zeigt „Hauptsicherung raus“ in Rot');
      t.check((await main.innerText()).includes('Geräte ausschalten oder drosseln. Der Strom kommt von selbst zurück.'), 'Kasten erklärt die automatische Rückkehr');
      t.check((await circuits.allTextContents()).join(', ') === 'A · ohne Strom, B · ohne Strom', 'Beide Kreise melden „ohne Strom“');
      await t.shot('hauptschalter-raus');
      await t.hw(uid => {
        const g = window.__hw.game;
        g.findObj(uid).mode = 'off'; g.refreshOpsSites(['keller']);
      }, uid);
      await main.getByText('Hauptsicherung · an', { exact: true }).waitFor({ state: 'visible', timeout: 5000 });
      t.check((await circuits.allTextContents()).join(', ') === 'A · an, B · an', 'Nach Abschalten sind Hauptanschluss und beide Kreise wieder an');
    } },
  { name: 'waermebild-feld', title: 'Die Bodentextur ist am Auslass des laufenden Towers wärmer',
    async run(t) {
      await cellar(t); const uid = await tower(t);
      // Das Wärmebild prüft den bereits warmen Raum bei angehaltener Spielzeit.
      await t.hw(() => window.__hw.game.refreshOpsSites(['keller'], null));
      await t.press('KeyI'); await t.advance(250);
      const result = await t.hw(id => {
        const { game: g, world: w } = window.__hw, b = w.betrieb, o = g.findObj(id), f = g.thermalField('keller');
        const mesh = b.floor, tex = mesh?.material.map;
        if (!w.heatMode || !mesh?.parent.visible || !tex?.isDataTexture) return null;
        const warmth = z => {
          // Die UV-Abbildung der gezeichneten Fläche ablesen (rot=0 saugt auf +Z).
          const attribute = mesh.geometry.attributes, uv = attribute.uv, pos = attribute.position;
          const localZ = (z - mesh.position.z) / mesh.scale.z;
          const v = uv.getY(0) + (localZ - pos.getZ(0)) / (pos.getZ(2) - pos.getZ(0)) * (uv.getY(2) - uv.getY(0));
          const i = Math.floor((o.x - f.ox) / f.cell) + Math.floor(v * tex.image.height) * tex.image.width;
          const p = i * 4, rgb = tex.image.data;
          return rgb[p] - rgb[p + 2] + (rgb[p] === 255 ? 197 - rgb[p + 1] : 0);
        };
        return { watt: g.summary.keller.per.get(id).watt, out: warmth(o.z - .5), inlet: warmth(o.z + .5), arrows: b.exhaust.count,
          size: tex.image.width === f.nx && tex.image.height === f.nz };
      }, uid);
      t.check(result?.size && result.watt > 0 && result.arrows > 0, 'Wärmefeld und Abluftpfeil im aktiven Raum');
      t.check(result && result.out > result.inlet, 'Abluft wärmer als Ansaugseite in der gerenderten Textur');
    } },
  { name: 'waermebild-feste-farben', title: 'Dieselbe Temperatur hat in Keller und Halle dieselbe Farbe',
    async run(t) {
      await cellar(t);
      const sample = fac => t.hw(fac => {
        const { game: g, world: w, ui } = window.__hw;
        if (w.facId !== fac) {
          if (!g.s.unlocked.includes(fac)) g.s.unlocked.push(fac);
          g.dayUpdate(true); ui.switchSite(fac, { quiet: true });
        }
        // Eine Zelle auf 28 °C setzen. Der Rest des echten Feldes bleibt je Standort verschieden.
        const field = g.thermalField(fac), dT = field.dT.slice(), thermalField = g.thermalField;
        dT[0] = 28 - g.summary[fac].ambient;
        g.thermalField = () => ({ ...field, dT });
        try {
          w.heatMode = true; w.betrieb.nextHeat = 0; w.betrieb.updateHeat();
          return Array.from(w.betrieb.floor.material.map.image.data.slice(0, 3));
        } finally { g.thermalField = thermalField; }
      }, fac);
      const keller = await sample('keller'), halle = await sample('halle');
      t.check(keller.every((value, i) => Math.abs(value - halle[i]) <= 3), `28 °C in Keller (${keller}) und Halle (${halle})`);
      t.check(halle[1] > halle[0] && halle[0] > halle[2], '28 °C ist grün-gelb');
      const legend = t.page.locator('.heat-scale');
      t.check(await legend.isVisible() && (await legend.locator('.heat-track > span:not(.heat-extreme)').allTextContents()).join(', ') === '20 °C, 28 °C, 35 °C, 42 °C',
        'Legende zeigt alle vier Festwerte');
      t.check(await legend.locator('.heat-extreme').count() === 2, 'Legende markiert Minimum und Maximum');
      await t.hw(() => window.__hw.ui.openShop());
      const tablet = t.page.locator('#build');
      t.check(await tablet.isVisible(), 'Bau-Tablet ist geöffnet');
      const a = await tablet.boundingBox(), b = await legend.boundingBox();
      t.check(!b || !!a && (a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y),
        'Wärmelegende schneidet das Bau-Tablet nicht');
    } },
  { name: 'waermebild-skala', title: 'Warmer Keller zeigt Temperaturunterschiede und freie Schilder',
    async run(t) {
      await cellar(t);
      await t.hw(() => {
        const { game: g, world: w } = window.__hw;
        // Die kältesten Zellen bleiben unter dem oberen Festwert von 42 °C.
        g.s.mods.push({ key: 'cool', fac: 'keller', mult: 1.4, until: g.s.day + 1 });
        for (const [x, type, mode] of [[2.25, 's17', 'on'], [4.75, 's17', 'on'], [3.5, 's3', 'off']]) {
          const o = g.addObject('keller', type, x, 2.25, 0, null, true);
          o.mode = mode;
          if (mode === 'off') { o.dust = .85; g.startIncident('dust', 'keller', o.uid); }
        }
        g.refreshOpsSites(['keller'], null); w.syncObjects();
        w.player.setPose(3.5, 4.65, 0, -.34);
      });
      await t.press('KeyI'); await t.advance(300);
      const result = await t.hw(() => {
        const { game: g, world: w } = window.__hw, b = w.betrieb, cam = w.camera;
        const rgb = b.floor.material.map.image.data, m = cam.matrixWorld.clone(), v = cam.position.clone();
        let min = Infinity, max = -Infinity;
        for (let i = 0; i < rgb.length; i += 4) {
          const contrast = rgb[i + 1];
          min = Math.min(min, contrast); max = Math.max(max, contrast);
        }
        const rect = (pos, width, height) => {
          const ndc = (x, y) => pos.clone().applyMatrix4(cam.matrixWorldInverse)
            .add(v.set(x, y, 0)).applyMatrix4(cam.projectionMatrix);
          const lo = ndc(-width / 2, -height / 2), hi = ndc(width / 2, height / 2);
          return {
            left: (lo.x + 1) * innerWidth / 2, right: (hi.x + 1) * innerWidth / 2,
            top: (1 - hi.y) * innerHeight / 2, bottom: (1 - lo.y) * innerHeight / 2,
          };
        };
        const labels = [], bubbles = [], arrows = [], baseLabels = [];
        for (let i = 0; i < b.temps.count; i++) {
          b.temps.getMatrixAt(i, m);
          const { width, height } = b.temps.geometry.parameters;
          labels.push(rect(cam.position.clone().setFromMatrixPosition(m), width, height));
          const o = b.hotList[i], y = w.entries.get(o.uid).group.userData.bbox.max.y;
          baseLabels.push(rect(cam.position.clone().set(o.x, y + .23, o.z), width, height));
        }
        for (const e of w.entries.values()) if (e.sprite.visible) {
          bubbles.push(rect(e.sprite.getWorldPosition(cam.position.clone()), e.sprite.scale.x, e.sprite.scale.y));
        }
        for (let i = 0; i < b.markers.count; i++) {
          b.markers.getMatrixAt(i, m);
          const { width, height } = b.markers.geometry.parameters, scale = m.elements[0];
          bubbles.push(rect(cam.position.clone().setFromMatrixPosition(m), width * scale, height * scale));
        }
        const vertices = b.exhaust.geometry.attributes.position;
        for (let i = 0; i < b.exhaust.count; i++) {
          b.exhaust.getMatrixAt(i, m);
          const points = Array.from({ length: vertices.count }, (_, j) =>
            v.fromBufferAttribute(vertices, j).applyMatrix4(m).project(cam).clone());
          const xs = points.map(p => (p.x + 1) * innerWidth / 2), ys = points.map(p => (1 - p.y) * innerHeight / 2);
          arrows.push({ left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) });
        }
        const overlaps = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        const onScreen = r => r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
        return { temp: g.summary.keller.temp, warmest: max - min, arrows: b.exhaust.count,
          labels: labels.filter(onScreen).length, bubbles: bubbles.filter(onScreen).length, markers: b.markers.count,
          wouldOverlap: baseLabels.some(a => [...bubbles, ...arrows].some(b => overlaps(a, b))),
          blocked: labels.some(a => bubbles.some(b => overlaps(a, b))),
          blockedByArrow: labels.some(a => arrows.some(b => overlaps(a, b))) };
      });
      t.check(result.temp > 38 && result.warmest >= 35, 'Warmer Raum zeigt orange und rote Zellen');
      t.check(result.arrows === 2, 'Nur die zwei laufenden Geräte zeigen Abluft');
      t.check(result.labels >= 2 && result.bubbles >= 1 && result.markers && result.wouldOverlap && !result.blocked, 'Sichtbare Temperatur-Schilder und Statusblasen haben getrennte Bildschirmrechtecke');
      t.check(!result.blockedByArrow, 'Temperatur-Schilder lassen die Abluftpfeile frei');
      const scale = t.page.locator('.heat-scale');
      const extrema = await scale.locator('.heat-extreme').allTextContents();
      t.check(await scale.isVisible() && extrema.length === 2 && extrema.every(s => /\d.*°C/.test(s)), 'Skala zeigt die beiden Ecktemperaturen');
      t.check(await t.hw(() => {
        const hint = document.getElementById('tut'), scale = document.querySelector('.heat-scale');
        return hint.checkVisibility() && hint.getBoundingClientRect().bottom <= scale.getBoundingClientRect().top;
      }), 'Der Spielhinweis lässt die Wärmelegende frei');
      await t.shot('warmer-keller');
      const heat = await t.hw(() => {
        const { game: g, ui } = window.__hw, room = g.summary.keller, saved = room.temp;
        const el = document.getElementById('heat');
        const levels = [38, 39, 44, 50, 55, 37].map(temp => {
          room.temp = temp; ui.top(); return Number(el.style.opacity);
        });
        room.temp = saved; ui.top();
        return levels;
      });
      const [off, trace, half, full, max, cool] = heat;
      t.check(off === 0 && trace > 0 && trace < .1 && half === .5 && full === 1 && max === 1 && cool === 0,
        'Hitzerand steigt von 38 bis 50 °C an und blendet beim Abkühlen aus');
      await t.page.emulateMedia({ reducedMotion: 'no-preference' });
      try {
        const motion = await t.hw(() => {
          const low = document.body.classList.contains('lowfx');
          const css = getComputedStyle(document.getElementById('heat'));
          try {
            document.body.classList.remove('lowfx');
            const normal = css.transitionProperty === 'opacity' && css.transitionDuration === '1.5s';
            document.body.classList.add('lowfx');
            return { normal, low: css.transitionDuration === '0s' };
          } finally {
            document.body.classList.toggle('lowfx', low);
          }
        });
        t.check(motion.normal, 'Hitzerand blendet bei normaler Bewegung über 1,5 s');
        t.check(motion.low, 'Bei niedriger Grafikstufe schaltet der Hitzerand sofort um');
      } finally {
        await t.page.emulateMedia({ reducedMotion: null });
      }
    } },
  { name: 'aufstellen-kreis', title: 'Aufstellgeist zeigt Zone B, projizierte Last und das zuvor benutzte Wärmebild',
    async run(t) {
      await cellar(t); await t.press('KeyI'); await t.press('KeyI');
      await t.hw(() => {
        const w = window.__hw.world; w.player.setPose(5.25, 3.65, 0, -.76);
        w.scene.updateMatrixWorld(true); w.startPlacement('s9');
      }); await t.advance(100);
      const result = await t.hw(() => {
        const { world: w, game: g } = window.__hw, p = w.placing;
        return { info: p.info, valid: p.valid, r: g.summary.keller.circuits[1].r, heat: w.heatMode,
          zones: w.betrieb.zones?.visible, arrows: w.betrieb.placeArrows.visible && w.betrieb.placeArrows.children.length };
      });
      t.check(result.valid && result.info?.name === 'B' && result.info.r > result.r && /Kreis B/.test(await t.page.locator('#hint').innerText()), 'Freier Platz in B meldet die zusätzliche Last am Geist und im Hinweis');
      t.check(result.heat && result.zones && result.arrows === 2, 'Wärmebild, Kreisstreifen und beide Luftpfeile sind sichtbar');
      await t.press('KeyX'); t.check(await t.hw(() => !window.__hw.world.heatMode && !window.__hw.world.betrieb.zones.visible), 'Abbruch räumt die Vorschau auf');
    } },
  { name: 'tragen', title: 'Tower tragen bremst den Spieler, unterbricht das Mining und behält seine UID',
    async run(t) {
      await cellar(t); const uid = await tower(t); await aim(t, uid);
      const walk = await speed(t); await aim(t, uid); await t.press('KeyZ');
      const half = await t.state();
      t.check(half.carriedUid === uid && half.carryLoad > 0 && await t.hw(() => !!window.__hw.world.vm.box), 'Tower sichtbar in der Hand und Gewicht am Spieler');
      t.check(await t.hw(id => window.__hw.game.summary.keller.per.get(id).watt === 0, uid), 'Getragener Tower zieht keinen Strom');
      await t.press('KeyX');
      t.check(await t.hw(id => { const { game: g, world: w } = window.__hw, o = g.findObj(id); return !w.placing && !w.player.load && o.x === 2.25 && o.z === 2.25 && g.summary.keller.per.get(id).watt > 0; }, uid), 'Abbrechen stellt den Tower am alten Platz wieder an');
      await aim(t, uid); await t.press('KeyZ'); const laden = await speed(t);
      t.check(laden > 0 && laden < walk, 'Mit Tower ist der Spieler langsamer');
      await t.press('KeyR'); await t.advance(100);
      t.check(await t.hw(() => window.__hw.world.placing?.valid), 'Gedrehter Geist findet einen freien Rasterplatz');
      await t.press('KeyZ');
      t.check(await t.hw(id => { const { game: g, world: w } = window.__hw, o = g.findObj(id); return !w.placing && !w.player.load && (o.x !== 2.25 || o.z !== 2.25) && o.rot === 1 && g.summary.keller.per.get(id).watt > 0; }, uid), 'Dasselbe Gerät steht gedreht am neuen Platz und läuft');
    } },
  { name: 'lampe-aus-oben', title: 'Die Keller-Taschenlampe geht in der Wohnung aus',
    async run(t) {
      await cellar(t); await t.press('KeyF');
      t.check(await t.hw(() => window.__hw.world.vm.lampOn), 'Taschenlampe leuchtet im Keller');
      await t.hw(() => {
        const { world: w } = window.__hw;
        w.player.pos.y = w.house.switchUp + .05 - w.hoff[1]; w.checkHouseSwitch();
        const { x, z } = w.room.spawn;
        w.player.setPose(x, z, 0, 0);
      });
      await t.advance(100);
      t.check(await t.hw(() => {
        const w = window.__hw.world;
        return w.houseWhere() === 'apt' && !w.vm.lampOn;
      }), 'Taschenlampe ist in der Wohnung aus');
    },
  },
  { name: 'abzeichen-arten', title: 'Blitz, Zz und Schild unterscheiden den Grund für Stillstand',
    async run(t) {
      await cellar(t);
      const result = await t.hw(() => {
        const { game: g, world: w } = window.__hw, f = g.s.fac.keller;
        g.s.speed = 3;
        const add = (type, x, mode) => { const o = g.addObject('keller', type, x, 2.25, 0, null, true); o.mode = mode; return o; };
        const miners = [1.25, 2.25, 3.25].map(x => add('s9', x, 'on'));
        const reads = () => {
          g.refreshOpsSites(['keller'], null); w.syncObjects();
          return miners.map(o => {
            const sprite = w.entries.get(o.uid)?.sprite;
            return sprite?.visible && Object.keys(w.icons).find(key => w.icons[key] === sprite.material.map);
          });
        };
        g.refreshOpsSites(['keller']);
        f.breakers[0].tripped = true;
        const noPower = reads();
        f.breakers[0].tripped = false;
        for (const o of miners) o.mode = 'auto';
        const autoPause = reads();
        for (const o of miners) o.mode = 'on';
        add('lastwaechter', 5.25, 'on');
        const guarded = reads();
        miners.forEach(o => { o.mode = 'off'; });
        const manual = reads();
        return { noPower, autoPause, guarded, manual };
      });
      t.check(result.noPower.every(kind => kind === 'power'), 'Kreis ohne Strom zeigt den Blitz');
      t.check(result.autoPause.includes('sleep'), 'Auto-Pause zeigt Zz');
      t.check(result.guarded.includes('shield') && !result.guarded.includes('sleep'), 'Lastwächter zeigt das eigene Schild');
      t.check(result.manual.every(kind => !kind), 'Von Hand ausgeschaltet zeigt kein Zz');
    } },
  { name: 'abzeichen-eins', title: 'Ein heißes, pausiertes Gerät zeigt genau ein kleines Abzeichen',
    async run(t) {
      await cellar(t); const uid = await tower(t);
      await t.hw(uid => {
        const { game: g, world: w } = window.__hw, o = g.findObj(uid);
        o.mode = 'off'; o.hotOff = true; o.dust = .85;
        g.refreshOpsSites(['keller']);
        g.startIncident('hot', 'keller', uid); g.startIncident('dust', 'keller', uid);
        w.updateStatus(); w.player.setPose(o.x, o.z + .75, 0, -.55);
      }, uid);
      await t.advance(100);
      const result = await t.hw(uid => {
        const { world: w } = window.__hw, cam = w.camera, m = w.betrieb.markers, e = w.entries.get(uid);
        const matrix = m.matrixWorld.clone();
        m.getMatrixAt(0, matrix);
        const position = cam.position.clone().setFromMatrixPosition(matrix).applyMatrix4(cam.matrixWorldInverse);
        const size = cam.position.clone().setFromMatrixColumn(matrix, 1).length();
        return { count: m.count + Number(e.sprite.visible),
          ratio: m.geometry.parameters.height * size * cam.projectionMatrix.elements[5] / (-2 * position.z) };
      }, uid);
      t.check(result.count === 1, `Genau ein Abzeichen sichtbar (${result.count})`);
      t.check(result.ratio > 0 && result.ratio <= .061, `Abzeichen belegt ${(100 * result.ratio).toFixed(1)} % der Bildhöhe`);
    },
  },
];

