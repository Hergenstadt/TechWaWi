'use strict';
// Kurzschreibweisen für Blöcke in den Bausteindateien
const H = (text, level = 1) => ({ type: 'heading', text, level });
const T = (text) => ({ type: 'text', text });
const L = (items, ordered = false) => ({ type: 'list', items, ordered });
const C = (items) => ({ type: 'check', items });
// Kasten: 'info' (Hinweis), 'warn' (Wichtig), 'must' (Pflicht) erscheinen im PDF; 'help' und 'intern' nur im Editor
const N = (text, tone = 'info') => ({ type: 'note', text, tone });
const K = (rows) => ({ type: 'kv', rows });
const TB = (cols, rows) => ({ type: 'table', cols, rows });
const KPI = (items) => ({ type: 'kpi', items: items.map(([value, label, tone]) => ({ value, label, tone: tone || '' })) });
const IMG = (caption) => ({ type: 'image', file: '', caption, size: 'full' });
module.exports = { H, T, L, C, N, K, TB, KPI, IMG };
