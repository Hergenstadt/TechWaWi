// Tastenbelegung je Gerätegröße und Seite. Die Taste „page“ blättert zur nächsten Seite.
// Seite 1 „Ansicht“: ansehen, vorführen, exportieren. Seite 2 „Bau“: Werkzeuge, Zoom, Kopieren, Gruppieren, Start-Ansichten.
// Spalten × Reihen (Stream Deck XL 8×4, normales 5×3, Mini 3×2)
const LAYOUTS = {
  '8x4': [
    { name: 'Ansicht', col: '#38bdf8', rows: [
      ['toggle3d', 'fit', 'top', 'iso', 'audience', 'stage', 'ortho', 'focus'],
      ['walls', 'beams', 'show', 'labels', 'doors', 'walk', 'vr', 'measure'],
      ['rotl', 'rotr', 'rot90', 'up', 'down', 'flip', 'dup', 'del'],
      ['undo', 'redo', 'home', 'check', 'png', 'sheet', 'video', 'page']] },
    { name: 'Bau', col: '#2dd4bf', rows: [
      ['tsel', 'thand', 'twall', 'tcable', 'tdim', 'ttext', 'grid', 'snap'],
      ['zin', 'zout', 'fit', 'toggle3d', 'iso', 'audience', 'stage', 'home'],
      ['copy', 'paste', 'dup', 'group', 'ungroup', 'selall', 'front', 'back'],
      ['undo', 'redo', 'rot90', 'flip', 'del', 'deselect', 'check', 'page']] }
  ],
  '5x3': [
    { name: 'Ansicht', col: '#38bdf8', rows: [
      ['toggle3d', 'fit', 'iso', 'audience', 'check'],
      ['walls', 'beams', 'show', 'walk', 'vr'],
      ['rot90', 'dup', 'undo', 'png', 'page']] },
    { name: 'Bau', col: '#2dd4bf', rows: [
      ['tsel', 'twall', 'tcable', 'tdim', 'ttext'],
      ['zin', 'zout', 'fit', 'toggle3d', 'iso'],
      ['copy', 'paste', 'dup', 'del', 'page']] }
  ],
  '3x2': [
    { name: 'Ansicht', col: '#38bdf8', rows: [
      ['toggle3d', 'fit', 'iso'],
      ['walls', 'png', 'page']] },
    { name: 'Bau', col: '#2dd4bf', rows: [
      ['tsel', 'twall', 'tcable'],
      ['undo', 'dup', 'page']] }
  ]
};
module.exports = { LAYOUTS };
