// Modelle der Fähigkeiten „Strom und Kühlung“: Fensterabluft (Nr. 8) und Trockenkühler mit Verteiler (Nr. 39).
// Low-Poly im Stil der übrigen Kühlteile (src/world/models.js buildCooling), keine Importe. Eingehängt in models.js (modelSpec).
// Achsen wie überall: Breite x, Höhe y, Tiefe z; bei Drehung 0 zeigt −z zur Rückwand (dort sind die Fenster, src/world/rooms.js).
import * as THREE from 'three';
import { M, mat } from './materials.js';
import { Q, X, box, cyl, tube, rod, fan, glbModel, lathe } from './models.js';

// Fensterabluft: Kastenventilator am Boden, saugt vorn (+z) die warme Luft an und drückt sie durch den Schlauch hinten hoch
// zum Fenster. dz = Abstand der Gerätemitte zur Wand (Schlauchlänge), die Fensterplatte sitzt direkt an der Wand.
export function buildWinvent(dz = 0.75) {
  const asset = glbModel('cooling', 'winvent');
  const root = asset ?? new THREE.Group();
  const body = mat('winventBody', { color: 0xe9e6df, roughness: 0.55 }), hm = mat('hoseGrey', { color: 0xbfc3c7, roughness: 0.7 });
  if (!asset) {
    // Füße und Gehäuse
    for (const s of [-1, 1]) { box(root, 0.06, 0.05, 0.3, body, s * 0.17, 0, 0); box(root, 0.07, 0.02, 0.05, M.rubber(), s * 0.17, 0, 0.12); box(root, 0.07, 0.02, 0.05, M.rubber(), s * 0.17, 0, -0.12); }
    box(root, 0.44, 0.03, 0.16, body, 0, 0.06, 0); box(root, 0.44, 0.03, 0.16, body, 0, 0.49, 0);
    for (const s of [-1, 1]) box(root, 0.03, 0.4, 0.16, body, s * 0.205, 0.09, 0);
    box(root, 0.12, 0.022, 0.06, M.offwhite(), 0, 0.52, 0.02); // Griff
    box(root, 0.05, 0.012, 0.012, M.ledGreen(), 0.15, 0.495, 0.075, 0, 0.003); // Betriebslämpchen
    const f = fan(root, 0.17, { n: 5, square: true, frame: body, blade: M.fanBladeWhite(), depth: 0.1, grill: true, wide: 1.4, hub: M.offwhite() });
    f.position.set(0, 0.29, 0.01);
    box(root, 0.38, 0.38, 0.012, body, 0, 0.1, -0.075);
    cyl(root, 0.08, 0.08, 0.05, hm, 0, 0.29, -0.1, 20, 'z');
  } else {
    cyl(root,.005,.006,.003,M.ledGreen(),.177,.465,.067,10,'z');
  }
  const ez = -(dz - .035), start = asset ? -.231 : -.121, y = asset ? .273 : .29;
  const tight = dz < .49, reach = tight ? .022 : .09;
  const cuff = lathe(root, [[asset ? .143 : .078,0],[asset ? .143 : .078,.009],[.074,reach],[.070,reach]],
    M.rubber(),0,y,start,24);
  cuff.rotation.x = -Math.PI/2;
  const bend = start-reach;
  const pts = [[0,y,bend],[0,y+.024,bend-.018],[tight ? .110 : .024,.48,tight ? ez+.072 : bend-.050],
    [.065,1.10,(bend+ez)*.48+.071],[.045,1.74,ez+.16],[0,1.94,ez+.086],[0,1.95,ez]];
  const hose = tube(root, pts,.070,hm,Q.lo ? 44 : Q.mid ? 68 : 120,12);
  hose.name = 'Abluftschlauch';
  if (!Q.lo) {
    const geo = hose.geometry, { position,normal } = geo.attributes;
    const stride = geo.parameters.radialSegments+1;
    for (let i = 0; i < position.count; i++) {
      const ridge = .0025*Math.cos(Math.PI*Math.floor(i/stride) + 2*Math.PI*(i%stride)/(stride-1));
      position.setXYZ(i,position.getX(i)+ridge*normal.getX(i),position.getY(i)+ridge*normal.getY(i),position.getZ(i)+ridge*normal.getZ(i));
    }
    geo.computeVertexNormals();
  }
  // Fensterplatte (Abdichtung im gekippten Fenster) mit Anschlussring
  const plate = mat('winventPlate', { color: 0xd8dde2, roughness: 0.4, transparent: true, opacity: 0.85 });
  box(root, 0.46, 0.22, 0.016, plate, 0, 1.84, ez - 0.012);
  const flange = lathe(root, [[.070,0],[.086,0],[.086,.008],[.074,.014],[.074,.026],[.070,.026]],
    M.steel(),0,1.95,ez-.004,24);
  flange.rotation.x = Math.PI/2;
  return root;
}

// Trockenkühler mit Verteiler: Lamellenkasten auf Füßen, zwei große Lüfter oben, rechts Pumpe und Verteiler (blau Vorlauf, rot Rücklauf)
export function buildDrycool() {
  const asset = glbModel('cooling', 'drycool');
  if (asset) {
    // Absperrhähne unter dem Register, mit Überwurfmutter und geschütztem Serviceanschluss.
    for (const s of [-1,1]) {
      const z = s*.119, x = -.72;
      tube(asset,[[x,.505,z],[x,.436,z],[x,.39,z+s*.025],[x,.38,z+s*.084]],
        .016,M.steel(),10,10);
      cyl(asset,.022,.022,.045,X.brass(),x,.38,z+s*.106,6,'z');
      cyl(asset,.006,.006,.022,M.steel(),x,.409,z+s*.106,10);
      box(asset,.068,.009,.014,s<0 ? M.hose() : M.hoseRed(),x+.020,.419,z+s*.106,0,.002);
      cyl(asset,.019,.019,.012,M.black(),x,.38,z+s*.134,10,'z');
    }
    return asset;
  }
  const root = new THREE.Group();
  const galv = mat('galvSteel', { color: 0xaab0b6, roughness: 0.45, metalness: 0.8 }), dark = M.darkMetal();
  const L = 1.45, x0 = -0.97 + L / 2; // Kühlerkasten links, Verteiler rechts
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(root, 0.06, 0.3, 0.06, galv, x0 + sx * (L / 2 - 0.05), 0, sz * 0.4);
  box(root, L, 0.06, 0.9, galv, x0, 0.3, 0);
  box(root, L, 0.62, 0.9, mat('drycoolBody', { color: 0xc9ced3, roughness: 0.5, metalness: 0.55 }), x0, 0.36, 0);
  for (const sz of [-1, 1]) box(root, L - 0.12, 0.48, 0.012, M.fins(), x0, 0.42, sz * 0.452);
  box(root, L, 0.05, 0.9, galv, x0, 0.98, 0);
  for (const sx of [-1, 1]) {
    const f = fan(root, 0.3, { n: 5, square: true, frame: dark, depth: 0.08, grill: 'dark', wide: 1.3 });
    f.rotation.x = -Math.PI / 2; f.position.set(x0 + sx * 0.34, 1.07, 0);
  }
  // Pumpe und Verteiler
  const xp = 0.78;
  box(root, 0.36, 0.05, 0.8, galv, xp, 0, 0);
  box(root, 0.26, 0.3, 0.3, mat('pumpGreen', { color: 0x3b7a57, roughness: 0.45, metalness: 0.4 }), xp, 0.05, -0.18, 0, 0.02);
  cyl(root, 0.1, 0.1, 0.2, M.steel(), xp, 0.2, 0.08, 20, 'z');
  for (const [m, y] of [[M.hose(), 0.62], [M.hoseRed(), 0.84]]) {
    cyl(root, 0.045, 0.045, 0.78, m, xp, y, 0, 16, 'z'); // Sammelrohr
    rod(root, [x0 + L / 2 - 0.02, y, -0.2], [xp - 0.05, y, -0.2], 0.03, m); // zum Kühler
    for (let i = 0; i < 4; i++) { const z = -0.27 + i * 0.18; cyl(root, 0.02, 0.02, 0.12, m, xp + 0.08, y, z, 10, 'x'); if (!Q.lo) box(root, 0.07, 0.015, 0.02, X.brass(), xp + 0.13, y + 0.025, z, 0, 0.004); }
  }
  for (const z of [-0.3, 0.3]) box(root, 0.04, 0.9, 0.04, galv, xp, 0.05, z); // Ständer
  box(root, 0.16, 0.1, 0.012, M.screen(), xp, 1.0, 0.21, 0, 0.004); // Anzeige am Verteiler
  return root;
}

// Für models.js (modelSpec): Schlüssel und Bau für die beiden Kühlteile, sonst null
export function stromModel(o, def) {
  if (def.winOnly) { const dz = o.z != null && (o.rot || 0) % 4 === 0 ? Math.round(Math.min(1.5, Math.max(0.2, o.z)) * 100) / 100 : 0.75; return { key: `cool:${o.type}:${dz}`, build: () => buildWinvent(dz) }; }
  if (def.hydroSlots) return { key: `cool:${o.type}`, build: () => buildDrycool(), opt: { dist: 10 } };
  return null;
}
