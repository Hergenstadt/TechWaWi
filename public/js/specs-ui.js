// ═══════════════════════════════════════════════════════════════════════════════
// Produktdaten (Technische Daten, Bilder, KI-Vorschläge) – gemeinsam für
// Artikelseite und Produktseite (seit 3.45). Erwartet auf der Seite:
//   itemId (Artikel, an dem die Daten hängen), currentItem (vollständiger Artikel), loadItem()
// ═══════════════════════════════════════════════════════════════════════════════
// ─── Produktdaten ──────────────────────────────────────────────────────────
let selectedImages; // per Haken gewählte Vorschlags-Bilder (Reihenfolge = Hauptbild zuerst)
let heroIdx = 0;
let specPollTimer = null;

function specTable(list) {
  if (!list || !list.length) return '';
  return `<div class="spec-table">${list.map(sp => `<div class="spec-key">${esc(sp.label)}</div><div class="spec-val">${esc(sp.value)}</div>`).join('')}</div>`;
}

function sourcesHtml(sources) {
  if (!sources || !sources.length) return '';
  return `<div class="spec-sources">Quellen: ${sources.slice(0, 5).map(s => {
    let host = s.title || s.url;
    try { host = new URL(s.url).hostname.replace(/^www\./, ''); } catch (e) {}
    return `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(host)}</a>`;
  }).join(' · ')}</div>`;
}

function sourceLabel(src) {
  return { manuell: 'Manuell', upcitemdb: 'Produktdatenbank', claude: 'Websuche (Claude)', 'upcitemdb+claude': 'Produktdatenbank + Websuche', 'claude+link': 'Dein Referenz-Link (Claude)' }[src] || 'Netz';
}

// Referenz-Link für alte Geräte (Produktseite oder PDF-Datenblatt); wird beim Artikel gemerkt
function refBox(item, open) {
  const v = item.spec_ref_url || '';
  return `
    <details class="ref-box" ${open || v ? 'open' : ''}>
      <summary>Referenz-Link für die KI ${v ? '<span class="badge badge-info">gesetzt</span>' : '(optional)'}</summary>
      <input type="url" id="ref-url" class="form-input" placeholder="https://… Produktseite oder PDF-Datenblatt" value="${esc(v.split('\n').join(' '))}" inputmode="url" />
      <div class="form-hint">Für alte Geräte, zu denen kaum etwas im Netz steht: Die KI liest die Daten von dieser Seite (oder aus dem PDF) und ergänzt nur, was fehlt. Mehrere Links mit Leerzeichen trennen. Leer lassen = normale Suche.</div>
    </details>`;
}

DocsUI.reload = () => loadItem();
function renderSpecs(item) {
  const sug = item.spec_suggestion;
  const accepted = item.specs;
  let html = '';
  if (specDraft) return renderSpecEditor(item);

  if (sug && sug.status === 'pending' && sug.data) {
    const d = sug.data;
    if (selectedImages === undefined) selectedImages = sug.images[0] ? [sug.images[0].path] : [];
    html += `
      <div class="card suggest-card">
        <div class="card-header">
          <div class="card-title"><i data-icon="sparkles"></i> Produktdaten gefunden</div>
          <span class="badge badge-info">${esc(sourceLabel(sug.source))}</span>
        </div>
        <div style="font-weight:650;font-size:16px">${esc(d.product_name || [d.manufacturer, d.model].filter(Boolean).join(' ') || 'Unbenanntes Produkt')}</div>
        ${d.short_description ? `<p style="font-size:13.5px;color:var(--text-muted);margin-top:4px">${esc(d.short_description)}</p>` : ''}
        ${d.confidence !== undefined && d.confidence < 0.6 ? '<div class="notice notice-warning" style="margin-top:10px">Unsichere Zuordnung – bitte genau prüfen, ob es das richtige Produkt ist.</div>' : ''}
        ${sug.images.length ? `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:14px;flex-wrap:wrap">
            <div class="form-label" style="margin:0">Bilder übernehmen <span style="color:var(--text-muted);font-weight:400">(Haken setzen · das erste ist das Hauptbild)</span></div>
            <div style="display:flex;gap:4px"><button type="button" class="btn btn-ghost btn-sm" onclick="pickAllImages(true)">Alle</button><button type="button" class="btn btn-ghost btn-sm" onclick="pickAllImages(false)">Keine</button></div>
          </div>
          <div class="image-picker">
            ${sug.images.map(img => { const n = selectedImages.indexOf(img.path); return `<button type="button" class="image-option ${n >= 0 ? 'selected' : ''}" style="position:relative" onclick="pickImage(${jsStr(img.path)})" aria-pressed="${n >= 0}" aria-label="Bild ${n >= 0 ? 'abwählen' : 'wählen'}"><img src="${esc(img.path)}" alt="" /><span class="image-check ${n >= 0 ? 'on' : ''}">${n >= 0 ? (n === 0 ? '★' : '✓') : ''}</span></button>`; }).join('')}
          </div>
          ${selectedImages.length === 0 ? '<div class="form-hint">Kein Bild gewählt – ein vorhandenes Bild bleibt unverändert.</div>' : ''}` : '<div class="empty-inline">Kein Bild gefunden.</div>'}
        <div style="margin-top:6px">${specTable(d.specs)}</div>
        ${sourcesHtml(d.sources)}
        ${item.similar_without_specs ? `
          <label class="check-row" style="margin-top:14px;font-size:13.5px">
            <input type="checkbox" id="apply-similar" checked />
            Auch für ${item.similar_without_specs} gleichnamige ${item.similar_without_specs === 1 ? 'Artikel' : 'Artikel'} übernehmen
          </label>` : ''}
        <div style="margin-top:14px">${refBox(item, false)}</div>
        <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap">
          <button class="btn btn-primary" onclick="acceptSpecs()"><i data-icon="check"></i> Übernehmen</button>
          <button class="btn btn-secondary" onclick="rejectSpecs()">Verwerfen</button>
          <button class="btn btn-ghost" onclick="lookupSpecs()"><i data-icon="refresh"></i> Neu suchen</button>
        </div>
      </div>`;
    return html;
  }

  if (sug && (sug.status === 'queued' || sug.status === 'searching')) {
    return `
      <div class="card">
        <div class="card-header"><div class="card-title"><i data-icon="sparkles"></i> Produktdaten</div></div>
        <div class="searching-pulse"><span class="loading-spinner"></span> ${sug.status === 'queued' ? 'Wartet auf die Suche …' : 'Suche Specs und Bilder im Netz …'}</div>
      </div>`;
  }

  const status = sug && ['notfound', 'failed'].includes(sug.status)
    ? `<div class="notice ${sug.status === 'failed' ? 'notice-danger' : ''}" style="margin-bottom:12px">${sug.status === 'failed' ? 'Suche fehlgeschlagen: ' : ''}${esc(sug.error || 'Kein passendes Produkt gefunden. Tipp: Hersteller und Modell beim Bearbeiten eintragen und erneut suchen.')}</div>`
    : '';

  if (accepted) {
    html += `
      <div class="card">
        <div class="card-header">
          <div class="card-title"><i data-icon="info"></i> Technische Daten</div>
          <div style="display:flex;gap:4px">
            <button class="btn btn-ghost btn-sm" onclick="editSpecs()" title="Bearbeiten"><i data-icon="edit"></i></button>
            <button class="btn btn-ghost btn-sm" onclick="lookupSpecs()" title="Neu suchen"><i data-icon="refresh"></i></button>
            <button class="btn btn-ghost btn-sm" onclick="clearSpecs()" title="Produktdaten entfernen"><i data-icon="trash"></i></button>
          </div>
        </div>
        ${status}
        <div style="display:grid;grid-template-columns:${(item.images || []).length ? 'minmax(0,180px) 1fr' : '1fr'};gap:18px;align-items:start" class="spec-layout">
          ${(item.images || []).length ? `<div>
            <div class="product-hero"><img src="${esc(item.images[Math.min(heroIdx, item.images.length - 1)])}" alt="${esc(item.name)}" /></div>
            ${item.images.length > 1 ? `<div class="image-picker" style="margin:8px 0 0;gap:6px">${item.images.map((p, i) => `<button type="button" class="image-option ${i === Math.min(heroIdx, item.images.length - 1) ? 'selected' : ''}" style="width:46px;height:46px" onclick="setHero(${i})" aria-label="Bild ${i + 1} anzeigen"><img src="${esc(p)}" alt="" /></button>`).join('')}</div>` : ''}
          </div>` : ''}
          <div>
            ${accepted.product_name ? `<div style="font-weight:650">${esc(accepted.product_name)}</div>` : ''}
            ${accepted.short_description ? `<p style="font-size:13.5px;color:var(--text-muted);margin:4px 0 10px">${esc(accepted.short_description)}</p>` : ''}
            ${specTable(accepted.specs) || '<div class="empty-inline">Keine Einzelwerte vorhanden.</div>'}
            ${accepted.product_url ? `<a class="link" style="display:inline-flex;gap:5px;align-items:center;font-size:13px;margin-top:10px" href="${esc(accepted.product_url)}" target="_blank" rel="noopener noreferrer">Produktseite <i data-icon="external"></i></a>` : ''}
            ${sourcesHtml(accepted.sources)}
          </div>
        </div>
        <div style="margin-top:12px">${refBox(item, false)}</div>
      </div>`;
    return html;
  }

  return `
    <div class="card">
      <div class="card-header"><div class="card-title"><i data-icon="sparkles"></i> Produktdaten</div></div>
      ${status}
      <p style="font-size:13.5px;color:var(--text-muted);margin-bottom:12px">Technische Daten und ein Produktbild automatisch im Netz suchen. Das Ergebnis siehst du erst als Vorschlag.</p>
      ${refBox(item, !!(sug && ['notfound', 'failed'].includes(sug.status)))}
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-secondary" onclick="lookupSpecs()"><i data-icon="search"></i> Specs suchen</button>
        <button class="btn btn-secondary" onclick="editSpecs()"><i data-icon="edit"></i> Manuell eintragen</button>
      </div>
    </div>`;
}

// ─── Manuell bearbeiten: Bild + Specs ───────────────────────────────────────
let specDraft = null;

function editSpecs() {
  const a = currentItem.specs || {};
  specDraft = {
    product_name: a.product_name || '',
    short_description: a.short_description || '',
    specs: (a.specs || []).map(s => ({ label: s.label, value: s.value }))
  };
  if (!specDraft.specs.length) specDraft.specs.push({ label: '', value: '' });
  rerenderSpecs();
}

function readDraft() {
  if (!specDraft) return;
  const v = (id) => (document.getElementById(id) || {}).value || '';
  specDraft.product_name = v('sd-name');
  specDraft.short_description = v('sd-desc');
  specDraft.specs = [...document.querySelectorAll('.sd-row')].map(r => ({ label: r.querySelector('.sd-l').value, value: r.querySelector('.sd-v').value }));
}

function renderSpecEditor(item) {
  const d = specDraft;
  return `
    <div class="card">
      <div class="card-header"><div class="card-title"><i data-icon="edit"></i> Produktdaten bearbeiten</div></div>
      <div style="display:flex;flex-direction:column;gap:16px">
        <div>
          <div class="form-label">Bilder <span style="color:var(--text-muted);font-weight:400">(das erste ist das Hauptbild)</span></div>
          <div style="display:flex;flex-wrap:wrap;gap:10px">
            ${(item.images || []).map((p, i) => `<div style="width:104px"><div class="product-hero" style="width:104px;height:104px"><img src="${esc(p)}" alt="" /></div>
              <div style="display:flex;gap:4px;margin-top:4px;justify-content:space-between">
                ${i === 0 ? '<span class="badge badge-info" style="font-size:11px">Hauptbild</span>' : `<button type="button" class="btn btn-ghost btn-sm" style="padding:2px 6px" onclick="makeMainImage(${i})">★ Haupt</button>`}
                <button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="removeItemImage(${i})" aria-label="Bild entfernen" title="Bild entfernen"><i data-icon="x"></i></button>
              </div></div>`).join('')}
            <label class="btn btn-secondary btn-sm" style="cursor:pointer;width:104px;height:104px;flex-direction:column;justify-content:center;gap:4px"><i data-icon="upload"></i> Bild hinzufügen<input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onchange="uploadItemImage(this)" /></label>
          </div>
        </div>
        <div>
          <div class="form-group"><label class="form-label" for="sd-name">Produktname</label><input class="form-input" id="sd-name" value="${esc(d.product_name)}" /></div>
          <div class="form-group"><label class="form-label" for="sd-desc">Kurzbeschreibung</label><textarea class="form-input" id="sd-desc" rows="2">${esc(d.short_description)}</textarea></div>
          <div class="form-label">Specs</div>
          <div id="sd-rows" style="display:flex;flex-direction:column;gap:6px">
            ${d.specs.map((s, i) => `<div class="sd-row" style="display:flex;gap:6px"><input class="form-input sd-l" placeholder="Bezeichnung" value="${esc(s.label)}" style="flex:0 0 42%;min-width:0" /><input class="form-input sd-v" placeholder="Wert" value="${esc(s.value)}" style="flex:1;min-width:0" /><button type="button" class="btn btn-ghost btn-sm btn-icon" onclick="sdRemove(${i})" aria-label="Zeile entfernen" title="Zeile entfernen"><i data-icon="x"></i></button></div>`).join('')}
          </div>
          <button type="button" class="btn btn-ghost btn-sm" style="margin-top:8px" onclick="sdAdd()">+ Zeile</button>
        </div>
      </div>
      <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap">
        <button class="btn btn-primary" onclick="saveSpecEdit()"><i data-icon="check"></i> Speichern</button>
        <button class="btn btn-secondary" onclick="cancelSpecEdit()">Abbrechen</button>
      </div>
    </div>`;
}

function sdAdd() { readDraft(); specDraft.specs.push({ label: '', value: '' }); rerenderSpecs(); }
function sdRemove(i) { readDraft(); specDraft.specs.splice(i, 1); rerenderSpecs(); }
function cancelSpecEdit() { specDraft = null; rerenderSpecs(); }

async function saveSpecEdit() {
  readDraft();
  try {
    await api.put(`/api/items/${itemId}/specs`, specDraft);
    specDraft = null;
    showToast('Produktdaten gespeichert', 'success');
    loadItem();
  } catch (e) { showToast(e.message, 'error'); }
}

async function uploadItemImage(input) {
  const files = [...(input.files || [])];
  if (!files.length) return;
  readDraft();
  try {
    for (const f of files) {
      const fd = new FormData(); fd.append('file', f);
      const r = await api.upload(`/api/items/${itemId}/image`, fd);
      currentItem.images = r.images; currentItem.image_path = r.image_path;
    }
    showToast(files.length > 1 ? 'Bilder gespeichert' : 'Bild gespeichert', 'success');
    rerenderSpecs();
  } catch (e) { showToast(e.message, 'error'); rerenderSpecs(); }
}

async function saveImageOrder(list) {
  readDraft();
  try {
    const r = await api.put(`/api/items/${itemId}/images`, { images: list });
    currentItem.images = r.images; currentItem.image_path = r.image_path; heroIdx = 0;
    rerenderSpecs();
  } catch (e) { showToast(e.message, 'error'); }
}
function removeItemImage(i) { const l = [...currentItem.images]; l.splice(i, 1); saveImageOrder(l); }
function makeMainImage(i) { const l = [...currentItem.images]; const [m] = l.splice(i, 1); l.unshift(m); saveImageOrder(l); }

function rerenderSpecs() {
  const el = document.getElementById('specs');
  if (el && currentItem) el.innerHTML = renderSpecs(currentItem);
}

function pickImage(path) {
  const i = selectedImages.indexOf(path);
  if (i >= 0) selectedImages.splice(i, 1); else selectedImages.push(path);
  rerenderSpecs();
}
function pickAllImages(on) {
  selectedImages = on ? (currentItem.spec_suggestion.images || []).map(i => i.path) : [];
  rerenderSpecs();
}
function setHero(i) { heroIdx = i; rerenderSpecs(); }

function scheduleSpecPoll(item) {
  clearTimeout(specPollTimer);
  const st = item.spec_suggestion && item.spec_suggestion.status;
  if (st === 'queued' || st === 'searching') {
    specPollTimer = setTimeout(async () => {
      try {
        const r = await api.get(`/api/items/${itemId}/specs`);
        currentItem.spec_suggestion = r.suggestion;
        const now = r.suggestion && r.suggestion.status;
        if (now !== st) {
          selectedImages = undefined;
          if (now === 'pending') showToast('Produktdaten gefunden – bitte prüfen', 'info');
          rerenderSpecs();
        }
        scheduleSpecPoll(currentItem);
      } catch (e) { /* nächster Versuch beim Neuladen */ }
    }, 3000);
  }
}

async function lookupSpecs() {
  try {
    const ref = document.getElementById('ref-url');
    await api.post(`/api/items/${itemId}/specs/lookup`, ref ? { ref_url: ref.value } : {});
    if (ref) currentItem.spec_ref_url = ref.value.trim() || null;
    selectedImages = undefined;
    currentItem.spec_suggestion = { status: 'queued', images: [] };
    rerenderSpecs();
    scheduleSpecPoll(currentItem);
  } catch (e) { showToast(e.message, 'error'); }
}

async function acceptSpecs() {
  try {
    const similar = document.getElementById('apply-similar');
    const r = await api.post(`/api/items/${itemId}/specs/accept`, { images: selectedImages || [], apply_to_similar: !!(similar && similar.checked) });
    showToast(r.copied ? `Produktdaten übernommen (+${r.copied} gleichnamige)` : 'Produktdaten übernommen', 'success');
    selectedImages = undefined;
    loadItem();
  } catch (e) { showToast(e.message, 'error'); }
}

async function rejectSpecs() {
  try {
    await api.post(`/api/items/${itemId}/specs/reject`, {});
    showToast('Vorschlag verworfen', 'success');
    selectedImages = undefined;
    loadItem();
  } catch (e) { showToast(e.message, 'error'); }
}

async function clearSpecs() {
  if (!await askConfirm('Produktdaten und Bild von diesem Artikel entfernen?')) return;
  try {
    await api.del(`/api/items/${itemId}/specs`);
    showToast('Produktdaten entfernt', 'success');
    loadItem();
  } catch (e) { showToast(e.message, 'error'); }
}

