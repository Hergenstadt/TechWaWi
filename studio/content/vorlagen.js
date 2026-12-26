'use strict';
// Dokumentvorlagen: nur Schlüssel von Bausteinen, keine Texte. ask = Fragen, die der Assistent stellt.
// icon = Name aus icons.json, dom = Fachbereich (Farbe) für die Kachel in der Auswahl.
const TEMPLATES = [
 {
  "key": "rider",
  "icon": "stage",
  "dom": "technik",
  "name": "Technical Rider",
  "desc": "Technische Anforderungen für Künstler, Gewerke und Location.",
  "subtitle": "Technical Rider",
  "cover": true,
  "ask": [
   "setting",
   "pyro",
   "laser",
   "rigging",
   "catering"
  ],
  "parts": [
   "ein_rider",
   "facts",
   "contacts",
   "ros",
   "stage",
   "audio",
   "light",
   "backline",
   "power",
   "rigging",
   "pyro",
   "laser",
   "safety",
   "noise",
   "logistics",
   "hospitality",
   "antrag_docs",
   "ende_rider"
  ],
  "group": "Arbeitsschutz und Technik"
 },
 {
  "key": "ablauf",
  "icon": "clock",
  "dom": "ablauf",
  "name": "Ablaufplan und Crew-Info",
  "desc": "Run of Show, Cue-Liste, Briefing und Sicherheitsunterweisung.",
  "subtitle": "Ablaufplan",
  "cover": true,
  "ask": [
   "setting",
   "catering"
  ],
  "parts": [
   "ein_ablauf",
   "facts",
   "contacts",
   "ros",
   "ros_data",
   "cues",
   "briefing",
   "logistics",
   "hospitality",
   "crewsafety",
   "ende_ablauf"
  ],
  "group": "Arbeitsschutz und Technik"
 },
 {
  "key": "gbu",
  "icon": "helmet",
  "dom": "arbeitsschutz",
  "name": "Gefährdungsbeurteilung",
  "desc": "Veranstaltungstechnik: Gefährdungen, Maßnahmen, Unterweisung.",
  "subtitle": "Gefährdungsbeurteilung Veranstaltungstechnik",
  "cover": true,
  "ask": [
   "setting",
   "pyro",
   "laser"
  ],
  "parts": [
   "toc",
   "ein_gbu",
   "gbu_pflichten",
   "gbu_ablauf",
   "gbu_katalog",
   "gbu_orga",
   "zf_sg",
   "gbu_table",
   "gbu_absturz",
   "gbu_rigging",
   "gbu_flaechen",
   "gbu_freien",
   "gbu_pruefung",
   "pyro",
   "laser",
   "crewsafety",
   "ende_gbu",
   "sign",
   "history"
  ],
  "group": "Arbeitsschutz und Technik"
 },
 {
  "key": "sicherheit",
  "icon": "shield",
  "dom": "sicherheit",
  "name": "Sicherheitskonzept",
  "desc": "Kompaktes Sicherheitskonzept nach kommunalen Mustern. Mit Zufahrtsschutz: eigene Vorlage.",
  "subtitle": "Sicherheitskonzept",
  "cover": true,
  "ask": [
   "setting",
   "size",
   "pyro",
   "bau"
  ],
  "parts": [
   "toc",
   "history",
   "ein_sicherheit",
   "facts",
   "vs_gefpot",
   "zs_ablauf",
   "sk_org",
   "vs_leiter",
   "vs_personen",
   "vs_besucher",
   "vs_bestuhlung",
   "vs_technik",
   "sk_dimice",
   "vs_ordnung",
   "vs_stab",
   "sk_awareness",
   "vs_sani",
   "sk_brand",
   "zs_komm",
   "zs_verkehr",
   "sk_versorgung",
   "vs_risiken",
   "ra_behandlung",
   "sk_terror",
   "vs_stoerfall",
   "vs_raeumung",
   "sk_versich",
   "pyro",
   "vst_betrieb",
   "vs_inhalt",
   "sk_eskalation",
   "sk_recht_land",
   "sk_extremismus",
   "ende_sicherheit",
   "sk_anlagen",
   "sign"
  ],
  "group": "Sicherheit und Behörde"
 },
 {
  "key": "bso",
  "icon": "fire",
  "dom": "brandschutz",
  "name": "Brandschutzordnung",
  "desc": "Teil A, B und C nach DIN 14096 für die Veranstaltung.",
  "subtitle": "Brandschutzordnung nach DIN 14096",
  "cover": true,
  "ask": [],
  "parts": [
   "toc",
   "ein_bso",
   "bso_a",
   "bso_b",
   "bso_c",
   "ende_bso",
   "sign"
  ],
  "group": "Sicherheit und Behörde"
 },
 {
  "key": "antrag",
  "icon": "permit",
  "dom": "genehmigung",
  "name": "Genehmigungsunterlagen",
  "desc": "Checkliste der Unterlagen für Behörde und Abnahme.",
  "subtitle": "Genehmigungsunterlagen",
  "cover": false,
  "ask": [
   "setting",
   "pyro",
   "bau"
  ],
  "parts": [
   "ein_antrag",
   "facts",
   "contacts",
   "antrag_docs",
   "ende_antrag"
  ],
  "group": "Sicherheit und Behörde"
 },
 {
  "key": "hygiene",
  "icon": "hygiene",
  "dom": "sanitaet",
  "name": "Hygienekonzept Lebensmittel",
  "desc": "Hygiene bei Festen und Catering: Stand, Temperaturen, Personal, Kennzeichnung.",
  "subtitle": "Hygienekonzept Lebensmittel",
  "cover": true,
  "ask": [
   "kochen",
   "spenden",
   "schank"
  ],
  "parts": [
   "toc",
   "ein_hygiene",
   "hy_basis",
   "hy_stand",
   "hy_wasser",
   "hy_geschirr",
   "hy_umgang",
   "hy_grill",
   "hy_temp",
   "hy_speisen",
   "hy_ware",
   "hy_personal",
   "hy_unterweisung",
   "hy_kennz",
   "hy_getraenke",
   "hy_check",
   "hy_log",
   "ende_hygiene",
   "sign"
  ],
  "group": "Sicherheit und Behörde"
 },
 {
  "key": "zufahrtskonzept",
  "icon": "barrier",
  "dom": "verkehr",
  "name": "Zufahrtsschutzkonzept",
  "desc": "Eigenständiges Konzept nach DIN SPEC 91414-2: Gefährdung, Sicherungsgrad, Schwachstellen, Schutzsysteme, Betrieb.",
  "subtitle": "Zufahrtsschutzkonzept",
  "cover": true,
  "ask": [],
  "parts": [
   "toc",
   "zs_urheber",
   "ein_zufahrtskonzept",
   "facts",
   "zf_rollen",
   "zf_vorpruef",
   "zf_raster",
   "zf_punkte",
   "ra_kontext",
   "ra_analyse",
   "ra_behandlung",
   "ra_bewertung",
   "zf_sg",
   "zf_ziel",
   "zf_zonen",
   "zf_schwach",
   "zf_varianten",
   "zf_systeme",
   "zf_normen",
   "zf_betrieb",
   "zf_akte",
   "sk_terror",
   "zf_check",
   "ende_zufahrtskonzept",
   "sign"
  ],
  "group": "Sicherheit und Behörde"
 },
 {
  "key": "risiko",
  "icon": "warning",
  "dom": "risiko",
  "name": "Risikoanalyse",
  "desc": "Risikobeurteilung in Phasen: Kontext, Identifikation, Analyse, Bewertung, Behandlung.",
  "subtitle": "Risikoanalyse",
  "cover": true,
  "ask": [],
  "parts": [
   "toc",
   "ein_risiko",
   "facts",
   "ra_kontext",
   "vs_risiken",
   "ra_analyse",
   "ra_bewertung",
   "ra_behandlung",
   "ende_risiko",
   "sign"
  ],
  "group": "Sicherheit und Behörde"
 },
 {
  "key": "rigging",
  "icon": "wrench",
  "dom": "arbeitsschutz",
  "name": "Riggingkonzept und Absturzsicherung",
  "desc": "Gefährdungen, Schutzmaßnahmen, Rettung und Prüfung beim Veranstaltungsrigging.",
  "subtitle": "Riggingkonzept",
  "cover": true,
  "ask": [
   "setting"
  ],
  "parts": [
   "toc",
   "ein_rigging",
   "gbu_pflichten",
   "gbu_ablauf",
   "gbu_rigging",
   "gbu_absturz",
   "gbu_pruefung",
   "gbu_freien",
   "vs_personen",
   "gbu_orga",
   "ende_rigging",
   "sign"
  ],
  "group": "Arbeitsschutz und Technik"
 },
 {
  "key": "laiencheck",
  "icon": "check",
  "dom": "technik",
  "name": "Sicherheitscheck",
  "desc": "Kompakte Prüfung für Vereine, Gemeinden und Kirchen: Strom, Catering, Licht, Ton, Podeste.",
  "subtitle": "Sicherheitscheck Veranstaltung",
  "cover": true,
  "ask": [],
  "parts": [
   "toc",
   "ein_laiencheck",
   "power",
   "dr_catering",
   "light",
   "stage",
   "dr_check",
   "ende_laiencheck",
   "sign"
  ],
  "group": "Arbeitsschutz und Technik"
 },
 {
  "key": "drohne",
  "icon": "drone",
  "dom": "genehmigung",
  "name": "Drohnenflug-Antrag",
  "desc": "Antrag nach § 21h LuftVO für Flüge in beschränkten Gebieten (Flugplatz, Anlagen, Verkehrswege, Schutzgebiete u. a.) mit Zustimmungsblock.",
  "subtitle": "Antrag Drohnenflug",
  "cover": false,
  "ask": [
   "dq_flugplatz",
   "dq_kontroll",
   "dq_anlagen",
   "dq_behoerden",
   "dq_verkehr",
   "dq_natur",
   "dq_wohn",
   "dq_klinik",
   "dq_bad",
   "dq_einsatz",
   "dq_menschen",
   "dq_sonstige"
  ],
  "parts": [
   "dh_anschreiben",
   "ein_drohne",
   "dh_gebiete",
   "dh_flugplatz",
   "dh_kontroll",
   "dh_anlagen_geb",
   "dh_behoerden",
   "dh_verkehrsweg",
   "dh_natur",
   "dh_wohn",
   "dh_klinik",
   "dh_bad",
   "dh_einsatz",
   "dh_menschen",
   "dh_sonstige",
   "dh_flug",
   "dh_geraete",
   "dh_recht",
   "dh_risiko",
   "ende_drohne",
   "sk_anlagen",
   "dh_zustimmung"
  ],
  "group": "Sicherheit und Behörde"
 },
 {
  "key": "umzug",
  "icon": "route",
  "dom": "verkehr",
  "name": "Umzugsplanung",
  "desc": "Strecke, Zeitplan, Zugordnung, Festwagen, Absperrung, Überfahrschutz, Rettung, Wetter und Zwischenfälle.",
  "subtitle": "Umzugskonzept",
  "cover": true,
  "ask": [
   "um_wagen",
   "um_ueber"
  ],
  "parts": [
   "toc",
   "ein_umzug",
   "um_basis",
   "um_strecke",
   "um_zeit",
   "um_aufstellung",
   "um_zugordnung",
   "um_wagen",
   "um_begleiter",
   "um_wurf",
   "um_alkohol",
   "um_absperr",
   "um_ueberfahrt",
   "zs_verkehr",
   "um_rettung",
   "um_funk",
   "um_szen",
   "um_reinigung",
   "antrag_docs",
   "um_teilnahme",
   "um_abnahme",
   "ende_umzug",
   "sign",
   "st_s6"
  ],
  "group": "Sicherheit und Behörde"
 },
 {
  "key": "vorlage",
  "icon": "barrier",
  "dom": "sicherheit",
  "name": "Sicherheitskonzept mit Zufahrtsschutz",
  "desc": "Vollständiges Konzept: Allgemeine Angaben, Sicherheitskräfteschlüssel, Evakuierung, Zufahrtsschutz mit Risikomatrizen zum Markieren, Szenarien, Durchsagen, Anlagen.",
  "subtitle": "Sicherheitskonzept inklusive Zufahrtschutzkonzept",
  "cover": true,
  "ask": [],
  "parts": [
   "toc",
   "zs_urheber",
   "ein_vorlage",
   "facts",
   "zs_ziel",
   "zs_ablauf",
   "sk_org",
   "vs_ordnung",
   "st_sk_schluessel",
   "vs_sani",
   "sk_brand",
   "vs_stab",
   "zs_komm",
   "vs_technik",
   "vs_besucher",
   "vs_raeumung",
   "zs_verkehr",
   "zf_raster",
   "zf_punkte",
   "zf_sg",
   "ra_analyse",
   "zf_ziel",
   "zf_schwach",
   "zf_systeme",
   "ros",
   "contacts",
   "sz_strom",
   "sz_draengen",
   "ende_vorlage",
   "sign",
   "st_a5",
   "st_s1",
   "st_s2",
   "st_s5",
   "st_s6",
   "st_s7",
   "st_s8",
   "st_s9"
  ],
  "group": "Sicherheit und Behörde"
 },
 {
  "key": "awareness",
  "icon": "heart",
  "dom": "gaeste",
  "name": "Awareness-Konzept",
  "desc": "Schutz vor Grenzüberschreitung, Diskriminierung und sexualisierter Gewalt: Haltung, Kodex, Team, Safer Space, Ablauf, Kommunikation.",
  "subtitle": "Awareness-Konzept",
  "cover": true,
  "ask": [],
  "parts": [
   "toc",
   "ein_awareness",
   "aw_zweck",
   "aw_prinzipien",
   "aw_lage",
   "aw_kodex",
   "aw_team",
   "aw_auswahl",
   "aw_schnitt",
   "aw_orte",
   "aw_gelaende",
   "aw_ablauf",
   "aw_dgp",
   "aw_codewort",
   "aw_komm",
   "aw_briefing",
   "aw_auswertung",
   "aw_check",
   "aw_wirkung",
   "aw_praxis",
   "ende_awareness",
   "fs_quellen",
   "sign"
  ],
  "group": "Gäste und Gesellschaft"
 },
 {
  "key": "barrierefrei",
  "icon": "accessible",
  "dom": "gaeste",
  "name": "Barrierefreiheitskonzept",
  "desc": "Teilhabe für Gäste mit Behinderung: Information, digitale Zugänglichkeit, Tickets, Gelände, Sehen, Notfall, Evaluation.",
  "subtitle": "Barrierefreiheitskonzept",
  "cover": true,
  "ask": [
   "bf_strand"
  ],
  "parts": [
   "toc",
   "ein_barrierefrei",
   "bf_grundlagen",
   "bf_zielgruppen",
   "bf_info",
   "bf_digital",
   "bf_ticket",
   "bf_gelaende",
   "bf_strand",
   "bf_sehen",
   "bf_personal",
   "bf_auswertung",
   "bf_kommune",
   "bf_ticketshop",
   "bf_gelaende_plus",
   "ende_barrierefrei",
   "fs_quellen",
   "sign"
  ],
  "group": "Gäste und Gesellschaft"
 },
 {
  "key": "krisenkomm",
  "icon": "megaphone",
  "dom": "krise",
  "name": "Krisenkommunikationsplan",
  "desc": "Unwetter und andere Krisen: Phasen, Krisenstab, Wetterwarnung, Räumung, Kanäle, vorbereitete Texte.",
  "subtitle": "Krisenkommunikationsplan",
  "cover": true,
  "ask": [],
  "parts": [
   "toc",
   "ein_krisenkomm",
   "kk_phasen",
   "vs_stab",
   "vs_raeumung",
   "kk_kanaele",
   "kk_nach",
   "kk_zeitschiene",
   "kk_intern",
   "kk_fall",
   "ende_krisenkomm",
   "fs_quellen",
   "sign",
   "st_s6",
   "st_a5"
  ],
  "group": "Sicherheit und Behörde"
 },
 {
  "key": "besucher",
  "icon": "crowd",
  "dom": "gaeste",
  "name": "Besucherkonzept",
  "desc": "Information, Orientierung, Programm, Komfort, Gastronomie, Personal und Feedback für zufriedene Gäste.",
  "subtitle": "Besucherkonzept",
  "cover": true,
  "ask": [],
  "parts": [
   "toc",
   "ein_besucher",
   "bs_vorab",
   "bs_kanaele",
   "bs_orientierung",
   "bs_programm",
   "bs_komfort",
   "bs_gastro",
   "bs_personal",
   "bs_feedback",
   "bs_qualitaet",
   "bs_zielgruppe",
   "ende_besucher",
   "fs_quellen"
  ],
  "group": "Gäste und Gesellschaft"
 },
 {
  "key": "nachhaltig",
  "icon": "leaf",
  "dom": "nachhaltigkeit",
  "name": "Nachhaltigkeitskonzept",
  "desc": "Ziele, Maßnahmen und Nudging statt Verbote für Anreise, Abfall, Gastronomie und Energie.",
  "subtitle": "Nachhaltigkeitskonzept",
  "cover": true,
  "ask": [],
  "parts": [
   "toc",
   "ein_nachhaltig",
   "na_ziele",
   "na_massnahmen",
   "na_nudging",
   "na_erfolg",
   "na_recht",
   "ende_nachhaltig",
   "fs_quellen"
  ],
  "group": "Gäste und Gesellschaft"
 },
 {
  "key": "wirtschaft",
  "icon": "chart",
  "dom": "wirtschaft",
  "name": "Regionale Wertschöpfung",
  "desc": "Wirtschaftliche Bedeutung der Veranstaltung für Gemeinde und Region, mit Orientierungswerten und Erhebungsbogen.",
  "subtitle": "Regionalwirtschaftliche Bedeutung",
  "cover": true,
  "ask": [],
  "parts": [
   "toc",
   "ein_wirtschaft",
   "wi_effekte",
   "wi_kennzahlen",
   "wi_erhebung",
   "wi_ausgaben",
   "ende_wirtschaft",
   "fs_quellen"
  ],
  "group": "Gäste und Gesellschaft"
 },
 {
  "key": "blank",
  "icon": "document",
  "dom": "grundlagen",
  "name": "Leeres Dokument",
  "desc": "Freies Dokument aus Blöcken im Firmen-Branding.",
  "subtitle": "",
  "cover": true,
  "ask": [],
  "parts": [],
  "group": "Frei"
 }
];

const QUESTIONS = [
 {
  "key": "setting",
  "label": "Wo findet die Veranstaltung statt?",
  "type": "select",
  "def": "innen",
  "options": [
   [
    "innen",
    "In der Halle / im Gebäude"
   ],
   [
    "open",
    "Open Air"
   ]
  ]
 },
 {
  "key": "size",
  "label": "Erwartete Besucher",
  "type": "select",
  "def": "s",
  "options": [
   [
    "s",
    "bis 200"
   ],
   [
    "m",
    "200 bis 1.000"
   ],
   [
    "l",
    "über 1.000"
   ]
  ]
 },
 {
  "key": "pyro",
  "label": "Pyrotechnik oder offenes Feuer",
  "type": "bool"
 },
 {
  "key": "laser",
  "label": "Laser",
  "type": "bool"
 },
 {
  "key": "rigging",
  "label": "Hängende Lasten (Traversen, Hebezeuge)",
  "type": "bool",
  "def": true
 },
 {
  "key": "bau",
  "label": "Zelt, Tribüne oder Bühne als Fliegender Bau",
  "type": "bool"
 },
 {
  "key": "kochen",
  "label": "Speisen werden vor Ort zubereitet (Grill, Fritteuse)",
  "type": "bool"
 },
 {
  "key": "spenden",
  "label": "Speisenspenden von Privatpersonen",
  "type": "bool"
 },
 {
  "key": "schank",
  "label": "Getränkeausschank mit Schankanlage",
  "type": "bool"
 },
 {
  "key": "catering",
  "label": "Catering und Backstage",
  "type": "bool",
  "def": true
 },
 {
  "key": "um_wagen",
  "label": "Festwagen und Anhänger im Zug",
  "type": "bool",
  "def": true
 },
 {
  "key": "um_ueber",
  "label": "Schutz vor Überfahrten (Querstraßen sichern)",
  "type": "bool",
  "def": true
 },
 {
  "key": "dq_flugplatz",
  "label": "Flugplatz oder Flughafen in der Nähe",
  "type": "bool"
 },
 {
  "key": "dq_kontroll",
  "label": "Kontrollzone (Flugsicherung)",
  "type": "bool"
 },
 {
  "key": "dq_anlagen",
  "label": "Industrie-, Energie-, Vollzugs- oder militärische Anlage in der Nähe",
  "type": "bool"
 },
 {
  "key": "dq_behoerden",
  "label": "Behörde, Polizei oder diplomatische Vertretung in der Nähe",
  "type": "bool"
 },
 {
  "key": "dq_verkehr",
  "label": "Bundesfernstraße, Wasserstraße oder Bahnanlage",
  "type": "bool"
 },
 {
  "key": "dq_natur",
  "label": "Schutzgebiet (Natur, Nationalpark)",
  "type": "bool"
 },
 {
  "key": "dq_wohn",
  "label": "Wohngrundstücke",
  "type": "bool"
 },
 {
  "key": "dq_klinik",
  "label": "Krankenhaus in der Nähe",
  "type": "bool"
 },
 {
  "key": "dq_bad",
  "label": "Freibad oder Badestrand",
  "type": "bool"
 },
 {
  "key": "dq_einsatz",
  "label": "Einsatzorte von Polizei, Feuerwehr oder Rettung möglich",
  "type": "bool"
 },
 {
  "key": "dq_menschen",
  "label": "Veranstaltung oder Menschenansammlung",
  "type": "bool"
 },
 {
  "key": "dq_sonstige",
  "label": "Sonstige Beschränkung (Allgemeinverfügung, Landesrecht)",
  "type": "bool"
 },
 {
  "key": "bf_strand",
  "label": "Veranstaltung am Strand oder auf Sand",
  "type": "bool"
 }
];

module.exports = { TEMPLATES, QUESTIONS };
