#!/usr/bin/env node
/*
 * Generates "TechWaWi Site-Planner.streamDeckProfile" for the Stream Deck XL (8x4).
 *
 * Format: Stream Deck profile "Version 2.0" (what Stream Deck 6.x/7.x exports), i.e. a zip:
 *   <PROFILE-UUID-UPPER>.sdProfile/manifest.json            profile manifest (Device, Name, Pages, Version)
 *   <PROFILE-UUID-UPPER>.sdProfile/Images/                  (empty dir, as in real exports)
 *   <PROFILE-UUID-UPPER>.sdProfile/Profiles/<PAGEID>/manifest.json   one per page (Controllers/Keypad/Actions)
 *   <PROFILE-UUID-UPPER>.sdProfile/Profiles/<PAGEID>/Images/
 * <PAGEID> = page UUID bytes, base32hex, '=' stripped, U->V, V->W, + "Z" (verified against real exports).
 * Key coordinates are "col,row".
 *
 * Usage:
 *   node make-profile.js [outDir] [--manifest path/to/plugin/manifest.json] [--titles]
 *     --manifest : read action Names and state counts from the plugin manifest (recommended)
 *     --titles   : write the TITLES below as key titles (otherwise the plugin's own titles/icons are used)
 * Deterministic: UUIDs are derived from fixed seeds, so re-running yields identical IDs.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const AdmZip = require('adm-zip');

const PLUGIN_UUID = 'com.techwawi.siteplanner';
const PLUGIN_NAME = 'TechWaWi Site-Planner';
const PLUGIN_VERSION = '1.0.0.0';
const MINI = process.argv.includes('--mini'); // Stream Deck Mini (3 x 2, 6 Tasten)
const SMALL = process.argv.includes('--deck15'); // normales Stream Deck (5 x 3, 15 Tasten, Modell MK.2)
const PROFILE_NAME = MINI ? 'TechWaWi Site-Planner Mini' : SMALL ? 'TechWaWi Site-Planner 15' : 'TechWaWi Site-Planner';
const DEVICE_MODEL = MINI ? '20GAI9901' : SMALL ? '20GBA9901' : '20GAT9901'; // Mini / XL (rev.2 exports show 20GAT9902; both are XL) bzw. Stream Deck MK.2

const { LAYOUTS } = require('./src/layouts');
// Alle Tasten sind „slot“-Tasten: das Plugin legt die Funktion je Seite fest (Seite 1 „Ansicht“, Seite 2 „Bau“). Im Profil steht das Bild der Seite 1.
const GRID = LAYOUTS[MINI ? '3x2' : SMALL ? '5x3' : '8x4'][0].rows;

// Fallback display names (used as action "Name" if no manifest given, and as titles with --titles)
const TITLES = {
  toggle3d: '2D/3D', fit: 'Fit', top: 'Top', iso: 'Iso', audience: 'Audience', stage: 'Stage',
  ortho: 'Ortho', focus: 'Focus', walls: 'Walls', beams: 'Beams', show: 'Show', labels: 'Labels',
  doors: 'Doors', walk: 'Walk', vr: 'VR', measure: 'Measure', rotl: 'Rot L', rotr: 'Rot R',
  rot90: 'Rot 90', up: 'Up', down: 'Down', flip: 'Flip', dup: 'Duplicate', del: 'Delete',
  undo: 'Undo', redo: 'Redo', home: 'Home', check: 'Check', png: 'PNG', sheet: 'Sheet',
  video: 'Video', deselect: 'Deselect',
};

// ---- args ----
const args = process.argv.slice(2);
let outDir = __dirname, manifestPath = null, withTitles = false;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--manifest') manifestPath = args[++i];
  else if (args[i] === '--titles') withTitles = true;
  else if (args[i] === '--deck15' || args[i] === '--mini') continue;
  else outDir = args[i];
}

// ---- optional: plugin manifest (action names, number of states) ----
const manifestActions = {};
if (manifestPath) {
  const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8').replace(/^﻿/, ''));
  for (const a of m.Actions || []) manifestActions[a.UUID] = a;
}

// ---- helpers ----
function seededUuid(seed) { // deterministic RFC4122 v4-shaped UUID
  const h = crypto.createHash('sha1').update('techwawi-siteplanner-profile:' + seed).digest();
  h[6] = (h[6] & 0x0f) | 0x40; h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString('hex');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}
function pageDirName(uuid) { // base32hex(16 bytes), no padding, U->V, V->W, + 'Z'
  const bytes = Buffer.from(uuid.replace(/-/g, ''), 'hex');
  const alpha = '0123456789ABCDEFGHIJKLMNOPQRSTUV';
  let bits = 0, val = 0, out = '';
  for (const b of bytes) {
    val = (val << 8) | b; bits += 8;
    while (bits >= 5) { out += alpha[(val >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += alpha[(val << (5 - bits)) & 31];
  return out.replace(/[UV]/g, c => (c === 'U' ? 'V' : 'W')) + 'Z';
}
// self-check against a real Stream Deck export
if (pageDirName('d042a840-a3b4-424f-97dc-e125939c9e99') !== 'Q11AGG53MH14W5VSS4IP774VJ4Z') {
  throw new Error('page dir encoding self-check failed');
}

// Key images embedded in the profile (fallback so keys never show "?" icons)
const pluginZip = new AdmZip(path.join(__dirname, '..', '..', 'public', 'downloads', 'TechWaWi-Site-Planner-XL.streamDeckPlugin'));
const pageImages = {};
function keyImage(id) {
  const e = pluginZip.getEntry(`com.techwawi.siteplanner.sdPlugin/imgs/actions/${id === 'page' ? 'page' : id}/key@2x.png`);
  if (!e) return null;
  const name = crypto.createHash('md5').update(e.getData()).digest('hex').toUpperCase() + '.png';
  pageImages['Images/' + name] = e.getData();
  return 'Images/' + name;
}
function actionEntry(id) {
  const uuid = `${PLUGIN_UUID}.slot`;
  const ma = manifestActions[uuid];
  if (manifestPath && !ma) console.warn(`WARN: ${uuid} not found in plugin manifest`);
  const stateCount = ma && Array.isArray(ma.States) && ma.States.length ? ma.States.length : 1;
  const states = [];
  for (let s = 0; s < stateCount; s++) {
    // No "Image": the Stream Deck app then uses the icon from the plugin manifest.
    const st = withTitles ? { ShowTitle: true, Title: TITLES[id] || id } : {};
    const img = keyImage(id);
    if (img) st.Image = img;
    states.push(st);
  }
  return {
    ActionID: seededUuid('action:' + id),
    LinkedTitle: true,
    Name: (ma && ma.Name) || 'Taste (Seiten)',
    Plugin: { Name: PLUGIN_NAME, UUID: PLUGIN_UUID, Version: PLUGIN_VERSION },
    Settings: {},
    State: 0,
    States: states,
    UUID: uuid,
  };
}

// ---- build ----
const profileUuid = seededUuid(MINI ? 'profileMini' : SMALL ? 'profile15' : 'profile').toUpperCase();
const mainPage = seededUuid(MINI ? 'pageMini:main' : SMALL ? 'page15:main' : 'page:main');
const defaultPage = seededUuid(MINI ? 'pageMini:default' : SMALL ? 'page15:default' : 'page:default');
const root = `${profileUuid}.sdProfile/`;

const actions = {};
GRID.forEach((row, r) => row.forEach((id, c) => { actions[`${c},${r}`] = actionEntry(id); }));
if (Object.keys(actions).length !== (MINI ? 6 : SMALL ? 15 : 32)) throw new Error('unexpected action count');

const profileManifest = {
  Device: { Model: DEVICE_MODEL, UUID: '' },
  Name: PROFILE_NAME,
  Pages: { Current: mainPage, Default: defaultPage, Pages: [mainPage] },
  Version: '2.0',
};
const mainPageManifest = { Controllers: [{ Actions: actions, Type: 'Keypad' }], Icon: '', Name: '' };
const defaultPageManifest = { Controllers: [{ Actions: null, Type: 'Keypad' }], Icon: '', Name: '' };

const zip = new AdmZip();
const dir = p => zip.addFile(p, Buffer.alloc(0));
const json = (p, o) => zip.addFile(p, Buffer.from(JSON.stringify(o), 'utf8'));
dir(root);
dir(root + 'Images/');
json(root + 'manifest.json', profileManifest);
dir(root + 'Profiles/');
for (const [uuid, man] of [[defaultPage, defaultPageManifest], [mainPage, mainPageManifest]]) {
  const pd = `${root}Profiles/${pageDirName(uuid)}/`;
  dir(pd);
  dir(pd + 'Images/');
  if (man === mainPageManifest) for (const [k, v] of Object.entries(pageImages)) zip.addFile(pd + k, v);
  json(pd + 'manifest.json', man);
}

fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, `${PROFILE_NAME}.streamDeckProfile`);
zip.writeZip(outFile);
console.log('Wrote', outFile);
console.log('Main page dir:', pageDirName(mainPage), ' Default page dir:', pageDirName(defaultPage));
