'use strict';
// Icon je Baustein (Name aus icons.json). Erste passende Regel gewinnt; ein Eintrag `icon` im Baustein überschreibt sie.
// Regeln gelten für Wortanfänge im Titel; ein Muster mit ~ vorn passt auch mitten im Wort (z. B. Betreiberpflichten).
// Ohne Treffer gilt der Vorsatz im Schlüssel (PREFIX), danach das Icon des Fachbereichs (domaenen.js).
const RULES = [
  ['inhaltsverzeichnis|^toc', 'list'], ['historie|änderungs', 'history'], ['unterschrift|einvernehmen|schlussklausel|^close', 'pen'],
  ['anschreiben', 'mail'], ['ansprechpartner|kontakt|telefonische', 'phone'], ['quellen', 'link'], ['anlagenverzeichnis|urheber', 'paperclip'],
  ['vermisst', 'map-pin'], ['störung durch besucher|gedränge|crowd', 'crowd'], ['massenanfall', 'medic'], ['bombe|terror|verdächtig', 'alert'],
  ['durchsage', 'megaphone'], ['unwetter|gewitter|wetter', 'rain'], ['brand|pyro|feuer|löschen|explosion|grill', 'fire'],
  ['kabel', 'cable'], ['mehrweg|pfand', 'leaf'], ['krisenstab|störfallstab', 'people'], ['einsatzzentrale|sicherheitstechnik', 'radio'], ['~zugliste', 'list'], ['drohne|flug|flugplatz', 'drone'], ['eckdaten|vorbemerkung|~beschreibung', 'info'], ['schutzziel', 'flag'],
  ['termine', 'calendar'], ['zeitplan|ablaufplan|run of show|cue', 'clock'],
  ['ticket', 'ticket'], ['barrierefrei|rollstuhl|inklusion|teilhabe|sehbehindert', 'accessible'], ['zielgruppe', 'crowd'],
  ['awareness|wirkung und sicht|zufriedenheit', 'heart'], ['codewort|schlüssel', 'key'], ['extremismus|symbole|kodex|haltung|zweck', 'flag'],
  ['security|polizei', 'shield'], ['~landesrecht|rechtlicher|rechtsgrundlagen|~pflicht|genehmigung|antrag|versicherung|nachweise|zustimmung', 'permit'],
  ['funk|kommunikationskanäle|mobilfunk|zugstopp', 'radio'], ['ton\\b|audio|lärm|gehörschutz', 'speaker'], ['licht|video|laser', 'light'],
  ['strom|energie|aggregat', 'power'], ['backline|mikro', 'mic'], ['bühne|szenenfläche|podest|programm', 'stage'],
  ['hospitality|catering|speisen|lebensmittel|gastronomie|verkaufsstand|zubereit', 'food'], ['temperatur', 'thermometer'],
  ['wasser|abwasser|getränke|schank|geschirr|grundversorgung', 'water'], ['personalhygiene|infektion|hygieneunterweisung|hygiene-', 'hygiene'],
  ['kennzeichnung|allergene', 'info'], ['notfall|sanität|medizin|erste hilfe|rettungswege und sanität', 'medic'],
  ['absturz|rigging|höhen|traverse|unterweisung|gefährdungsbeurteilung|arbeitsschutz', 'helmet'],
  ['eskalation|risiko|gefährdungspotenzial|schadensausmaß|störfall|schwachstellen|bewertungsraster|zwischenfälle|alkohol|gewaltausübend', 'alert'],
  ['ordnungsdienst|sicherheitskräfte|sicherheitskonzept|schutzsystem|sicherungsgrad|sicherheitsmaßnahmen', 'shield'],
  ['räumung|rettungsweg|fluchtweg|evakuier', 'exit'], ['parken|parkplatz|anlieferung', 'parking'], ['festwagen|wareneingang|transport|versorgung und entsorgung', 'truck'],
  ['zufahrt|sperre|schranke|barriere|absperrung|überfahrt', 'barrier'], ['anfahrt|anreise|umzug|route|last mile|verkehr|streckenführung|aufstellung|vorfall|wege', 'route'],
  ['krisenstab|störfallstab|\\bstab\\b|team|crew|rollen|zuständig|verantwortliche|veranstaltungsleitung|briefing|wagenbegleiter|zugordner|organisation', 'people'],
  ['krisenkommunikation|zeitschiene|kommunikation|meldewege|presse|medien|erfolgsfaktoren', 'megaphone'],
  ['nachbereitung|prüf|checkliste|vorprüfung|abnahme|übung', 'check'], ['materialliste|liste|varianten', 'list'],
  ['nachhaltig|abfall|müll|klima|nudging|mehrweg', 'leaf'], ['ausgaben|kosten|pacht|budget|preise', 'euro'],
  ['kennzahl|orientierungswerte|erhebung|wertschöpfung|regionalwirtschaft|evaluation', 'chart'],
  ['sonne|hitze|strand', 'sun'], ['zelt|camping', 'tent'], ['karte|lageplan|gelände|zonen|beschilderung|orientierung', 'map'],
  ['anlaufstellen|safer space|gebiet', 'map-pin'], ['besucher|gäste|dim-ice', 'crowd'], ['wurfmaterial', 'star'], ['teilnahmebedingungen', 'pen']
].map(([re, icon]) => [new RegExp(re[0] === '~' ? re.slice(1).replace(/\|~/g, '|') : '(?<![a-zäöüß])(?:' + re.replace(/\|~/g, '|') + ')', 'i'), icon]);
// Gebiets-Bausteine der Drohnenprüfung, Reihenfolge wie im Titel
const SPEZIAL = [[/flugplatz|flughafen/, 'drone'], [/behörde|polizei|diplomat/, 'shield'], [/schutzgebiet/, 'leaf'], [/krankenhaus/, 'medic'], [/freibad|badestrand/, 'water'],
  [/einsatzort/, 'alert'], [/menschenansammlung|veranstaltung/, 'crowd'], [/bundesfernstraße|wasserstraße|bahn/, 'route']];
const PREFIX = { aw: 'heart', bf: 'accessible', bs: 'crowd', gbu: 'helmet', hy: 'hygiene', bso: 'fire', ra: 'alert', kk: 'megaphone', na: 'leaf', wi: 'chart', dr: 'check' };
module.exports = (sn, domIcon) => {
  if (sn.icon) return sn.icon;
  const t = (sn.title + ' ' + sn.key).toLowerCase();
  if (/^gebiet:/.test(sn.title.toLowerCase())) { const s = SPEZIAL.find(([re]) => re.test(t)); return s ? s[1] : 'map-pin'; }
  const r = RULES.find(([re]) => re.test(t));
  return r ? r[1] : (PREFIX[sn.key.split('_')[0]] || domIcon);
};
