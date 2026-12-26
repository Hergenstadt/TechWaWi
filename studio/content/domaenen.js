'use strict';
// Fachbereiche des Dokument-Studios. Jeder Baustein gehört zu genau einer Domäne.
// Farbe und Icon erscheinen im Editor und als Kapitelband im PDF. Reihenfolge = Reihenfolge in der Bibliothek.
module.exports = [
  { key: 'grundlagen', name: 'Grundlagen', icon: 'document', color: '#3E3E3C', desc: 'Vorbemerkung, Eckdaten, Kontakte, Verantwortung, Anlagen' },
  { key: 'ablauf', name: 'Ablauf und Organisation', icon: 'clock', color: '#2590A0', desc: 'Zeitplan, Run of Show, Crew, Briefing, Kommunikation' },
  { key: 'technik', name: 'Technik und Gewerke', icon: 'stage', color: '#0E7490', desc: 'Bühne, Ton, Licht, Strom, Rigging, Effekte' },
  { key: 'arbeitsschutz', name: 'Arbeitsschutz', icon: 'helmet', color: '#B45309', desc: 'Gefährdungsbeurteilung, Absturz, Prüfungen, Unterweisung' },
  { key: 'sicherheit', name: 'Sicherheit und Ordnung', icon: 'shield', color: '#1B6E7A', desc: 'Sicherheitskonzept, Ordnungsdienst, Besucherlenkung, Szenarien' },
  { key: 'risiko', name: 'Risikoanalyse', icon: 'warning', color: '#C2410C', desc: 'Gefährdungen, Bewertung, Matrix, Maßnahmen' },
  { key: 'brandschutz', name: 'Brandschutz', icon: 'fire', color: '#C9372C', desc: 'Brandschutzordnung, Löschmittel, Feuerwehr' },
  { key: 'sanitaet', name: 'Sanität und Hygiene', icon: 'medic', color: '#2E8B57', desc: 'Sanitätsdienst, Lebensmittelhygiene, Trinkwasser' },
  { key: 'verkehr', name: 'Verkehr und Zufahrtsschutz', icon: 'barrier', color: '#4F46E5', desc: 'Zufahrtsschutz, Umzüge, Anfahrt, Parken, Rettungswege außen' },
  { key: 'genehmigung', name: 'Genehmigung und Recht', icon: 'permit', color: '#6D5BD0', desc: 'Anzeige, Anträge, Unterlagen, Drohnenflug' },
  { key: 'krise', name: 'Krise und Kommunikation', icon: 'megaphone', color: '#BE185D', desc: 'Krisenstab, Wetter, Räumung, Durchsagen' },
  { key: 'gaeste', name: 'Gäste und Teilhabe', icon: 'people', color: '#0369A1', desc: 'Awareness, Barrierefreiheit, Besucherservice' },
  { key: 'nachhaltigkeit', name: 'Nachhaltigkeit', icon: 'leaf', color: '#4D7C0F', desc: 'Ziele, Maßnahmen, Nudging, Erfolgsmessung' },
  { key: 'wirtschaft', name: 'Wirtschaft und Wirkung', icon: 'chart', color: '#7C5A12', desc: 'Regionale Wertschöpfung, Kennzahlen, Erhebung' }
];
