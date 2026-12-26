// ═══════════════════════════════════════════════════════════════════════════════
// E-Rechnung nach EN 16931 in der Syntax UN/CEFACT CII (D16B)
//
//  • ZUGFeRD / Factur-X, Profil EN 16931 („COMFORT“): XML steckt als factur-x.xml
//    im PDF/A-3 – Mensch liest das PDF, Software die XML.
//  • XRechnung 3.0 (CII): reine XML, z. B. für Behörden (Leitweg-ID).
//
// Beträge kommen in Cent aus dem Beleg und werden hier nur formatiert, damit die
// XML exakt dieselben Summen enthält wie das PDF.
// ═══════════════════════════════════════════════════════════════════════════════

const NS = {
  rsm: 'urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100',
  ram: 'urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100',
  qdt: 'urn:un:unece:uncefact:data:standard:QualifiedDataType:100',
  udt: 'urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100'
};

const PROFILES = {
  zugferd: { id: 'urn:cen.eu:en16931:2017', label: 'ZUGFeRD (EN 16931)' },
  xrechnung: { id: 'urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0', label: 'XRechnung 3.0' }
};
const BUSINESS_PROCESS = 'urn:fdc:peppol.eu:2017:poacc:billing:01:1.0';
const SMALL_BUSINESS_REASON = 'Kleinunternehmer gemäß § 19 UStG';

// Einheiten → UN/ECE Recommendation 20
const UNIT_CODES = {
  'stk': 'H87', 'stk.': 'H87', 'stück': 'H87', 'x': 'H87',
  'tag': 'DAY', 'tage': 'DAY', 'd': 'DAY',
  'std': 'HUR', 'std.': 'HUR', 'stunde': 'HUR', 'stunden': 'HUR', 'h': 'HUR',
  'km': 'KMT', 'pausch': 'LS', 'pausch.': 'LS', 'pauschale': 'LS', 'psch.': 'LS',
  'set': 'SET', 'm': 'MTR', 'kg': 'KGM', 'l': 'LTR', 'woche': 'WEE', 'monat': 'MON'
};
function unitCode(u) { return UNIT_CODES[String(u || '').trim().toLowerCase()] || 'C62'; }

const COUNTRIES = { deutschland: 'DE', germany: 'DE', de: 'DE', österreich: 'AT', austria: 'AT', at: 'AT', schweiz: 'CH', switzerland: 'CH', ch: 'CH',
  niederlande: 'NL', nl: 'NL', belgien: 'BE', be: 'BE', frankreich: 'FR', fr: 'FR', luxemburg: 'LU', lu: 'LU', dänemark: 'DK', dk: 'DK',
  polen: 'PL', pl: 'PL', tschechien: 'CZ', cz: 'CZ', italien: 'IT', it: 'IT', spanien: 'ES', es: 'ES' };
function countryCode(c) { return COUNTRIES[String(c || 'Deutschland').trim().toLowerCase()] || 'DE'; }

const x = (s) => String(s === null || s === undefined ? '' : s)
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const amt = (cents) => { const n = Math.abs(cents); return `${cents < 0 ? '-' : ''}${Math.floor(n / 100)}.${String(n % 100).padStart(2, '0')}`; };
const dec = (v, max = 4) => { const s = Number(v).toFixed(max).replace(/0+$/, '').replace(/\.$/, ''); return s === '-0' ? '0' : s; };
const d102 = (s) => String(s || '').slice(0, 10).replace(/-/g, '');
const dt = (s) => `<udt:DateTimeString format="102">${d102(s)}</udt:DateTimeString>`;
const el = (tag, content) => (content === null || content === undefined || content === '' ? '' : `<${tag}>${content}</${tag}>`);

function personName(c) { return [c.first_name, c.last_name].filter(Boolean).join(' '); }
function buyerName(c) { return c.kind === 'privat' ? (personName(c) || c.company || '') : (c.company || personName(c) || ''); }
function sellerName(co) { return co.company_name || co.owner_name || ''; }

// Ohne USt-IdNr. (Kleinunternehmer) braucht EN 16931 trotzdem eine Kennung des Verkäufers
// (BR-CO-26) – dafür wird die Steuernummer zusätzlich als Verkäuferkennung (BT-29) übergeben.

// Steuerkategorie je Satz
function category(taxMode, rate) {
  if (taxMode === 'kleinunternehmer') return { code: 'E', rate: 0, reason: SMALL_BUSINESS_REASON };
  if (Number(rate) > 0) return { code: 'S', rate: Number(rate) };
  return { code: 'E', rate: 0, reason: 'Steuerbefreite Leistung' };
}

/**
 * Prüft, ob alle Pflichtangaben für die E-Rechnung vorhanden sind.
 * @returns {{errors: string[], warnings: string[]}} errors = XML wäre ungültig
 */
function checkEInvoice(doc, profile = 'zugferd') {
  const co = doc.company || {}, cu = doc.customer || {};
  const errors = [], warnings = [];
  if (!sellerName(co)) errors.push('Firmenname des Rechnungsstellers fehlt');
  if (!(co.street && co.zip && co.city)) errors.push('Anschrift des Rechnungsstellers unvollständig');
  if (!(co.vat_id || co.tax_number)) errors.push('Steuernummer oder USt-IdNr. des Rechnungsstellers fehlt');
  if (!buyerName(cu)) errors.push('Kunde fehlt');
  if (!(cu.zip && cu.city)) (profile === 'xrechnung' ? errors : warnings).push('PLZ und Ort des Kunden fehlen');
  if (profile === 'xrechnung') {
    if (!co.email) errors.push('E-Mail des Rechnungsstellers fehlt (XRechnung-Pflicht)');
    if (!co.phone || (String(co.phone).match(/\d/g) || []).length < 3) errors.push('Telefonnummer des Rechnungsstellers fehlt (XRechnung-Pflicht)');
    if (!cu.email) errors.push('E-Mail des Kunden fehlt (XRechnung-Pflicht)');
    if (!co.iban) errors.push('IBAN fehlt (XRechnung-Pflicht für Zahlungsangaben)');
    if (!cu.buyer_reference) warnings.push('Keine Leitweg-ID/Käuferreferenz beim Kunden – Behörden verlangen sie, sonst wird die Kundennummer eingesetzt');
  }
  return { errors, warnings };
}

/**
 * Erzeugt die CII-XML.
 * @param doc  vollständiger, festgeschriebener Beleg aus core.loadDocument()
 * @param profile 'zugferd' | 'xrechnung'
 */
function buildCii(doc, profile = 'zugferd') {
  const p = PROFILES[profile] || PROFILES.zugferd;
  const co = doc.company || {}, cu = doc.customer || {};
  const isCredit = doc.type === 'cancellation';
  const sign = isCredit ? -1 : 1; // Storno: Gutschrift 381 mit positiven Beträgen
  const tm = doc.tax_mode;
  const t = doc.totals || {};
  const original = isCredit ? (doc.related || []).find(r => r.id === doc.cancels_document_id) : null;

  // ── Positionen
  const realLines = doc.lines.filter(l => l.kind !== 'text');
  const textNotes = doc.lines.filter(l => l.kind === 'text').map(l => l.title);
  const lineXml = realLines.map((l, i) => {
    const qty = Math.abs(Number(l.quantity) || 0);
    const factor = Number(l.factor) || 1;
    const total = l.total_cents * sign;
    const base = Math.round(qty * factor * l.unit_price_cents); // vor Positionsrabatt
    const discount = base - total;
    const price = (factor * l.unit_price_cents) / 100;          // Preis je Einheit (inkl. Mietfaktor)
    const cat = category(tm, l.tax_rate);
    const info = [];
    if (l.days) info.push(`${dec(l.days, 2)} Miettag${Number(l.days) === 1 ? '' : 'e'}${factor !== Number(l.days) ? `, Mietfaktor ${dec(factor, 3)}` : ''}, Tagespreis ${amt(l.unit_price_cents).replace('.', ',')} EUR`);
    const description = [l.description, info.join('')].filter(Boolean).join('\n');
    return `
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:AssociatedDocumentLineDocument><ram:LineID>${i + 1}</ram:LineID></ram:AssociatedDocumentLineDocument>
      <ram:SpecifiedTradeProduct>${el('ram:SellerAssignedID', l.ref_id ? x(String(l.ref_id).slice(0, 8)) : '')}<ram:Name>${x(l.title)}</ram:Name>${el('ram:Description', x(description))}</ram:SpecifiedTradeProduct>
      <ram:SpecifiedLineTradeAgreement>
        <ram:NetPriceProductTradePrice><ram:ChargeAmount>${dec(price, 4)}</ram:ChargeAmount></ram:NetPriceProductTradePrice>
      </ram:SpecifiedLineTradeAgreement>
      <ram:SpecifiedLineTradeDelivery><ram:BilledQuantity unitCode="${unitCode(l.unit)}">${dec(qty, 4)}</ram:BilledQuantity></ram:SpecifiedLineTradeDelivery>
      <ram:SpecifiedLineTradeSettlement>
        <ram:ApplicableTradeTax><ram:TypeCode>VAT</ram:TypeCode><ram:CategoryCode>${cat.code}</ram:CategoryCode><ram:RateApplicablePercent>${dec(cat.rate, 2)}</ram:RateApplicablePercent></ram:ApplicableTradeTax>${discount > 0 ? `
        <ram:SpecifiedTradeAllowanceCharge><ram:ChargeIndicator><udt:Indicator>false</udt:Indicator></ram:ChargeIndicator><ram:ActualAmount>${amt(discount)}</ram:ActualAmount><ram:Reason>${Number(l.discount_pct) ? `Rabatt ${dec(l.discount_pct, 2)} %` : 'Rundung'}</ram:Reason></ram:SpecifiedTradeAllowanceCharge>` : discount < 0 ? `
        <ram:SpecifiedTradeAllowanceCharge><ram:ChargeIndicator><udt:Indicator>true</udt:Indicator></ram:ChargeIndicator><ram:ActualAmount>${amt(-discount)}</ram:ActualAmount><ram:Reason>Rundung</ram:Reason></ram:SpecifiedTradeAllowanceCharge>` : ''}
        <ram:SpecifiedTradeSettlementLineMonetarySummation><ram:LineTotalAmount>${amt(total)}</ram:LineTotalAmount></ram:SpecifiedTradeSettlementLineMonetarySummation>
      </ram:SpecifiedLineTradeSettlement>
    </ram:IncludedSupplyChainTradeLineItem>`;
  }).join('');

  // ── Steueraufschlüsselung (gleiche Gruppen wie im PDF)
  const groups = (t.breakdown || []).map(g => ({ ...g, cat: category(tm, g.rate) }));
  const taxXml = groups.map(g => `
      <ram:ApplicableTradeTax>
        <ram:CalculatedAmount>${amt(g.tax_cents * sign)}</ram:CalculatedAmount>
        <ram:TypeCode>VAT</ram:TypeCode>${g.cat.reason ? `<ram:ExemptionReason>${x(g.cat.reason)}</ram:ExemptionReason>` : ''}
        <ram:BasisAmount>${amt(g.net_cents * sign)}</ram:BasisAmount>
        <ram:CategoryCode>${g.cat.code}</ram:CategoryCode>
        <ram:RateApplicablePercent>${dec(g.cat.rate, 2)}</ram:RateApplicablePercent>
      </ram:ApplicableTradeTax>`).join('');
  const allowanceXml = groups.filter(g => g.discount_cents).map(g => `
      <ram:SpecifiedTradeAllowanceCharge>
        <ram:ChargeIndicator><udt:Indicator>false</udt:Indicator></ram:ChargeIndicator>
        <ram:CalculationPercent>${dec(doc.discount_pct, 2)}</ram:CalculationPercent>
        <ram:BasisAmount>${amt(g.lines_cents * sign)}</ram:BasisAmount>
        <ram:ActualAmount>${amt(g.discount_cents * sign)}</ram:ActualAmount>
        <ram:Reason>Rabatt</ram:Reason>
        <ram:CategoryTradeTax><ram:TypeCode>VAT</ram:TypeCode><ram:CategoryCode>${g.cat.code}</ram:CategoryCode><ram:RateApplicablePercent>${dec(g.cat.rate, 2)}</ram:RateApplicablePercent></ram:CategoryTradeTax>
      </ram:SpecifiedTradeAllowanceCharge>`).join('');

  const lineSum = realLines.reduce((s, l) => s + l.total_cents * sign, 0);
  const allowanceSum = groups.reduce((s, g) => s + g.discount_cents * sign, 0);
  const net = doc.net_cents * sign, tax = doc.tax_cents * sign, gross = doc.gross_cents * sign;

  // ── Hinweise
  const notes = [];
  if (tm === 'kleinunternehmer') notes.push(['Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.', 'TXD']);
  if (isCredit && original) notes.push([`Stornorechnung zu Rechnung ${original.number}${doc.intro_text ? '. ' + doc.intro_text : ''}`, 'AAI']);
  if (doc.title) notes.push([doc.title, 'AAI']);
  textNotes.forEach(n => notes.push([n, 'AAI']));
  if (co.owner_name && co.company_name) notes.push([`Gesellschafter / Inhaber: ${co.owner_name}`, 'REG']);
  const notesXml = notes.map(([c, s]) => `<ram:IncludedNote><ram:Content>${x(c)}</ram:Content><ram:SubjectCode>${s}</ram:SubjectCode></ram:IncludedNote>`).join('');

  // ── Parteien
  const contactName = co.owner_name || sellerName(co);
  const sellerContact = (co.phone || co.email) ? `<ram:DefinedTradeContact><ram:PersonName>${x(contactName)}</ram:PersonName>${co.phone ? `<ram:TelephoneUniversalCommunication><ram:CompleteNumber>${x(co.phone)}</ram:CompleteNumber></ram:TelephoneUniversalCommunication>` : ''}${co.email ? `<ram:EmailURIUniversalCommunication><ram:URIID>${x(co.email)}</ram:URIID></ram:EmailURIUniversalCommunication>` : ''}</ram:DefinedTradeContact>` : '';
  const sellerTax = [co.vat_id ? `<ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">${x(co.vat_id)}</ram:ID></ram:SpecifiedTaxRegistration>` : '', co.tax_number ? `<ram:SpecifiedTaxRegistration><ram:ID schemeID="FC">${x(co.tax_number)}</ram:ID></ram:SpecifiedTaxRegistration>` : ''].join('');
  const buyerContactName = cu.kind === 'privat' ? '' : (cu.contact_person || personName(cu));
  const buyerContact = buyerContactName || cu.phone || (cu.email && cu.kind !== 'privat')
    ? `<ram:DefinedTradeContact>${el('ram:PersonName', x(buyerContactName))}${cu.phone ? `<ram:TelephoneUniversalCommunication><ram:CompleteNumber>${x(cu.phone)}</ram:CompleteNumber></ram:TelephoneUniversalCommunication>` : ''}${cu.email ? `<ram:EmailURIUniversalCommunication><ram:URIID>${x(cu.email)}</ram:URIID></ram:EmailURIUniversalCommunication>` : ''}</ram:DefinedTradeContact>` : '';
  const address = (o) => `<ram:PostalTradeAddress>${el('ram:PostcodeCode', x(o.zip))}${el('ram:LineOne', x(o.street))}${el('ram:CityName', x(o.city))}<ram:CountryID>${countryCode(o.country)}</ram:CountryID></ram:PostalTradeAddress>`;
  const buyerRef = cu.buyer_reference || (profile === 'xrechnung' ? (cu.number || doc.number) : '');

  // ── Leistungszeitraum / -datum
  // Lieferdatum = Ende des Mietzeitraums bzw. Rechnungsdatum (leere Elemente sind nicht erlaubt)
  const delivery = `<ram:ActualDeliverySupplyChainEvent><ram:OccurrenceDateTime>${dt(doc.service_to || doc.service_from || doc.doc_date)}</ram:OccurrenceDateTime></ram:ActualDeliverySupplyChainEvent>`;
  const period = doc.service_from
    ? `<ram:BillingSpecifiedPeriod><ram:StartDateTime>${dt(doc.service_from)}</ram:StartDateTime><ram:EndDateTime>${dt(doc.service_to || doc.service_from)}</ram:EndDateTime></ram:BillingSpecifiedPeriod>`
    : '';

  // ── Zahlung
  const iban = String(co.iban || '').replace(/\s+/g, '');
  const payMeans = iban
    ? `<ram:SpecifiedTradeSettlementPaymentMeans><ram:TypeCode>58</ram:TypeCode><ram:Information>SEPA-Überweisung</ram:Information><ram:PayeePartyCreditorFinancialAccount><ram:IBANID>${x(iban)}</ram:IBANID>${el('ram:AccountName', x(co.account_holder || sellerName(co)))}</ram:PayeePartyCreditorFinancialAccount>${co.bic ? `<ram:PayeeSpecifiedCreditorFinancialInstitution><ram:BICID>${x(co.bic)}</ram:BICID></ram:PayeeSpecifiedCreditorFinancialInstitution>` : ''}</ram:SpecifiedTradeSettlementPaymentMeans>`
    : `<ram:SpecifiedTradeSettlementPaymentMeans><ram:TypeCode>1</ram:TypeCode></ram:SpecifiedTradeSettlementPaymentMeans>`;
  const due = !isCredit && doc.due_date ? doc.due_date : null;
  const terms = isCredit
    ? '<ram:SpecifiedTradePaymentTerms><ram:Description>Der Betrag wird verrechnet bzw. erstattet.</ram:Description></ram:SpecifiedTradePaymentTerms>'
    : `<ram:SpecifiedTradePaymentTerms><ram:Description>${x(due ? `Zahlbar ohne Abzug bis ${due.slice(8, 10)}.${due.slice(5, 7)}.${due.slice(0, 4)}` : 'Zahlbar sofort ohne Abzug')}</ram:Description>${due ? `<ram:DueDateDateTime>${dt(due)}</ram:DueDateDateTime>` : ''}</ram:SpecifiedTradePaymentTerms>`;
  const prepaid = 0; // Zum Zeitpunkt des Festschreibens ist nichts bezahlt; Zahlungen ändern das Archiv nicht.

  return `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="${NS.rsm}" xmlns:qdt="${NS.qdt}" xmlns:ram="${NS.ram}" xmlns:udt="${NS.udt}">
  <rsm:ExchangedDocumentContext>
    <ram:BusinessProcessSpecifiedDocumentContextParameter><ram:ID>${BUSINESS_PROCESS}</ram:ID></ram:BusinessProcessSpecifiedDocumentContextParameter>
    <ram:GuidelineSpecifiedDocumentContextParameter><ram:ID>${p.id}</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>${x(doc.number)}</ram:ID>
    <ram:TypeCode>${isCredit ? '381' : '380'}</ram:TypeCode>
    <ram:IssueDateTime>${dt(doc.doc_date)}</ram:IssueDateTime>
    ${notesXml}
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>${lineXml}
    <ram:ApplicableHeaderTradeAgreement>
      ${el('ram:BuyerReference', x(buyerRef))}
      <ram:SellerTradeParty>
        ${!co.vat_id && co.tax_number ? `<ram:ID>${x(co.tax_number)}</ram:ID>` : ''}
        <ram:Name>${x(sellerName(co))}</ram:Name>
        ${sellerContact}
        ${address(co)}
        ${co.email ? `<ram:URIUniversalCommunication><ram:URIID schemeID="EM">${x(co.email)}</ram:URIID></ram:URIUniversalCommunication>` : ''}
        ${sellerTax}
      </ram:SellerTradeParty>
      <ram:BuyerTradeParty>
        ${cu.number ? `<ram:ID>${x(cu.number)}</ram:ID>` : ''}
        <ram:Name>${x(buyerName(cu))}</ram:Name>
        ${buyerContact}
        ${address(cu)}
        ${cu.email ? `<ram:URIUniversalCommunication><ram:URIID schemeID="EM">${x(cu.email)}</ram:URIID></ram:URIUniversalCommunication>` : ''}
        ${cu.vat_id ? `<ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">${x(cu.vat_id)}</ram:ID></ram:SpecifiedTaxRegistration>` : ''}
      </ram:BuyerTradeParty>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeDelivery>${delivery}</ram:ApplicableHeaderTradeDelivery>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:PaymentReference>${x(doc.number)}</ram:PaymentReference>
      <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>
      ${payMeans}${taxXml}
      ${period}${allowanceXml}
      ${terms}
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:LineTotalAmount>${amt(lineSum)}</ram:LineTotalAmount>
        ${allowanceSum ? `<ram:AllowanceTotalAmount>${amt(allowanceSum)}</ram:AllowanceTotalAmount>` : ''}
        <ram:TaxBasisTotalAmount>${amt(net)}</ram:TaxBasisTotalAmount>
        <ram:TaxTotalAmount currencyID="EUR">${amt(tax)}</ram:TaxTotalAmount>
        <ram:GrandTotalAmount>${amt(gross)}</ram:GrandTotalAmount>
        <ram:TotalPrepaidAmount>${amt(prepaid)}</ram:TotalPrepaidAmount>
        <ram:DuePayableAmount>${amt(gross - prepaid)}</ram:DuePayableAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
      ${original ? `<ram:InvoiceReferencedDocument><ram:IssuerAssignedID>${x(original.number)}</ram:IssuerAssignedID>${original.doc_date ? `<ram:FormattedIssueDateTime><qdt:DateTimeString format="102">${d102(original.doc_date)}</qdt:DateTimeString></ram:FormattedIssueDateTime>` : ''}</ram:InvoiceReferencedDocument>` : ''}
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>
`.replace(/\n\s*\n/g, '\n');
}

// XMP-Erweiterung für Factur-X/ZUGFeRD (PDF/A-3 verlangt die Schemabeschreibung)
function facturxXmp(conformance = 'EN 16931') {
  return `
        <rdf:Description xmlns:fx="urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#" rdf:about="">
            <fx:DocumentType>INVOICE</fx:DocumentType>
            <fx:DocumentFileName>factur-x.xml</fx:DocumentFileName>
            <fx:Version>1.0</fx:Version>
            <fx:ConformanceLevel>${conformance}</fx:ConformanceLevel>
        </rdf:Description>
        <rdf:Description xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/" xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#" xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#" rdf:about="">
            <pdfaExtension:schemas>
                <rdf:Bag>
                    <rdf:li rdf:parseType="Resource">
                        <pdfaSchema:schema>Factur-X PDFA Extension Schema</pdfaSchema:schema>
                        <pdfaSchema:namespaceURI>urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#</pdfaSchema:namespaceURI>
                        <pdfaSchema:prefix>fx</pdfaSchema:prefix>
                        <pdfaSchema:property>
                            <rdf:Seq>
                                <rdf:li rdf:parseType="Resource"><pdfaProperty:name>DocumentFileName</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>name of the embedded XML invoice file</pdfaProperty:description></rdf:li>
                                <rdf:li rdf:parseType="Resource"><pdfaProperty:name>DocumentType</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>INVOICE</pdfaProperty:description></rdf:li>
                                <rdf:li rdf:parseType="Resource"><pdfaProperty:name>Version</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>The actual version of the Factur-X XML schema</pdfaProperty:description></rdf:li>
                                <rdf:li rdf:parseType="Resource"><pdfaProperty:name>ConformanceLevel</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>The conformance level of the embedded Factur-X data</pdfaProperty:description></rdf:li>
                            </rdf:Seq>
                        </pdfaSchema:property>
                    </rdf:li>
                </rdf:Bag>
            </pdfaExtension:schemas>
        </rdf:Description>`;
}

module.exports = { buildCii, checkEInvoice, facturxXmp, unitCode, countryCode, PROFILES, SMALL_BUSINESS_REASON };
