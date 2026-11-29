import { supabase } from './supabase.js';
import { formatDate, copyToClipboard, maskPhone } from './utils.js';

const urlParams = new URLSearchParams(window.location.search);
const clientId = urlParams.get('id');

let clientData = {};
let banksData = [];
let addressesData = [];
let edoData = [];
let isEditMode = false;
let notesData = [];

const container = document.getElementById('client-data-container');

function escapeQuotes(str) {
  return String(str).replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

function escapeHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

// --- РЕНДЕР КАРТОЧКИ ---
function renderClient() {
  const field = (key, isDate = false, isPhone = false, isSelect = false, options = [], isTextarea = false) => {
    let rawValue = clientData[key];
    let value = (rawValue === null || rawValue === undefined) ? '' : String(rawValue);
    let displayValue = value;
    if (isDate && value && /^\d{4}-\d{2}-\d{2}$/.test(value)) displayValue = formatDate(value);
    
    if (isEditMode) {
      if (isSelect) return `<select class="form-control" id="edit-${key}">${options.map(opt => `<option value="${opt}" ${String(value) === String(opt) ? 'selected' : ''}>${opt}</option>`).join('')}</select>`;
      if (isTextarea) return `<textarea class="form-control" id="edit-${key}" rows="2">${escapeHtml(value)}</textarea>`;
      
      let inputValue = value;
      if (isDate && value && value.includes('.')) {
        const parts = value.split('.');
        if (parts.length === 3) inputValue = `${parts[2]}-${parts[1]}-${parts[0]}`;
      }
      return `<input type="${isDate ? 'date' : 'text'}" class="form-control ${isPhone ? 'phone-input' : ''}" id="edit-${key}" value="${escapeHtml(inputValue)}">`;
    }
    
    if (!displayValue && displayValue !== 0) return '<span class="text-muted">—</span>';
    return `<span>${displayValue}</span><button class="copy-btn" onclick="window.copyText('${escapeQuotes(displayValue)}', this)"><i class="fa-regular fa-copy"></i></button>`;
  };

  // Генерация HTML для банков
  const renderBanks = () => {
    if (!isEditMode) {
      return banksData.length > 0 ? banksData.map(b => `
        <div class="info-row"><span class="info-label">Банк</span><span class="info-value">${b.bank_name || '—'}</span></div>
        <div class="info-row"><span class="info-label">БИК</span><span class="info-value">${b.bik || '—'}</span></div>
        <div class="info-row"><span class="info-label">Р/С</span><span class="info-value">${b.account_number || '—'}</span></div>
      `).join('') : '<p class="text-muted">Нет данных</p>';
    }
    
    // В режиме редактирования
    return `
      <div id="banks-container">
        ${banksData.map((b, i) => `
          <div class="bank-row mb-3 p-3" style="border: 1px solid var(--border-color); border-radius: var(--radius-md); background: var(--bg-surface-hover);">
            <div class="d-flex justify-between align-center mb-2">
              <strong class="text-primary"><i class="fa-solid fa-building-columns"></i> Банк ${i + 1}</strong>
              <button class="btn btn-sm btn-outline text-danger" onclick="window.removeBank(${i})"><i class="fa-solid fa-trash"></i> Удалить</button>
            </div>
            <div class="form-group"><label class="form-label">Наименование банка</label><input type="text" class="form-control bank-name" value="${escapeHtml(b.bank_name || '')}"></div>
            <div class="dashboard-grid" style="gap: 12px;">
              <div class="form-group col-6"><label class="form-label">БИК</label><input type="text" class="form-control bank-bik" value="${escapeHtml(b.bik || '')}"></div>
              <div class="form-group col-6"><label class="form-label">Расчетный счет</label><input type="text" class="form-control bank-acc" value="${escapeHtml(b.account_number || '')}"></div>
            </div>
          </div>
        `).join('')}
      </div>
      <button class="btn btn-sm btn-outline mt-2 mb-3" onclick="window.addBank()"><i class="fa-solid fa-plus"></i> Добавить еще банк</button>
    `;
  };

  // Генерация HTML для адресов
  const renderAddresses = () => {
    if (!isEditMode) {
      return addressesData.length > 0 ? addressesData.map(a => `
        <div class="info-row"><span class="info-label">Адрес</span><span class="info-value">${a.address || '—'}</span></div>
      `).join('') : '<p class="text-muted">Нет данных</p>';
    }
    
    return `
      <div id="addresses-container">
        ${addressesData.map((a, i) => `
          <div class="d-flex gap-2 mb-2 align-center">
            <input type="text" class="form-control address-input" value="${escapeHtml(a.address || '')}" placeholder="Введите адрес">
            <button class="btn btn-sm btn-outline text-danger" onclick="window.removeAddress(${i})"><i class="fa-solid fa-trash"></i></button>
          </div>
        `).join('')}
      </div>
      <button class="btn btn-sm btn-outline mt-2 mb-3" onclick="window.addAddress()"><i class="fa-solid fa-plus"></i> Добавить еще адрес</button>
    `;
  };

  // Генерация HTML для ЭДО
  const renderEdo = () => {
    if (!isEditMode) {
      return edoData.length > 0 ? edoData.map(e => `
        <div class="info-row"><span class="info-label">${e.edo_type || 'ЭДО'}</span><span class="info-value">${e.identifier || '—'}</span></div>
      `).join('') : '<p class="text-muted">Нет данных</p>';
    }
    
    return `
      <div id="edo-container">
        ${edoData.map((e, i) => `
          <div class="d-flex gap-2 mb-2 align-center">
            <input type="text" class="form-control edo-type" value="${escapeHtml(e.edo_type || '')}" placeholder="Название (Астрал, СБИС)" style="flex: 0 0 30%;">
            <input type="text" class="form-control edo-id" value="${escapeHtml(e.identifier || '')}" placeholder="Идентификатор">
            <button class="btn btn-sm btn-outline text-danger" onclick="window.removeEdo(${i})"><i class="fa-solid fa-trash"></i></button>
          </div>
        `).join('')}
      </div>
      <button class="btn btn-sm btn-outline mt-2 mb-3" onclick="window.addEdo()"><i class="fa-solid fa-plus"></i> Добавить еще ЭДО</button>
    `;
  };

  container.innerHTML = `
    <div class="info-block">
      <div class="info-block-title"><i class="fa-solid fa-building"></i> Общая информация</div>
      <div class="info-row"><span class="info-label">Тип</span><span class="info-value">${field('kind', false, false, true, ['ООО', 'ИП'])}</span></div>
      <div class="info-row"><span class="info-label">Краткое наименование</span><span class="info-value">${field('short_name')}</span></div>
      <div class="info-row"><span class="info-label">Полное наименование</span><span class="info-value">${field('full_name', false, false, false, [], true)}</span></div>
      <div class="info-row"><span class="info-label">ИНН</span><span class="info-value">${field('inn')}</span></div>
      <div class="info-row"><span class="info-label">КПП</span><span class="info-value">${field('kpp')}</span></div>
      <div class="info-row"><span class="info-label">ОГРН</span><span class="info-value">${field('ogrn')}</span></div>
      <div class="info-row"><span class="info-label">Дата регистрации</span><span class="info-value">${field('registration_date', true)}</span></div>
      <div class="info-row"><span class="info-label">Регистрирующий орган</span><span class="info-value">${field('registration_authority')}</span></div>
      <div class="info-row"><span class="info-label">Налогообложение</span><span class="info-value">${field('tax_type')}</span></div>
      <div class="info-row"><span class="info-label">Начало работы</span><span class="info-value">${field('work_start_date', true)}</span></div>
    </div>

    <div class="info-block">
      <div class="info-block-title"><i class="fa-solid fa-chart-simple"></i> Коды статистики</div>
      <div class="info-row"><span class="info-label">ОКПО</span><span class="info-value">${field('okpo')}</span></div>
      <div class="info-row"><span class="info-label">ОКАТО</span><span class="info-value">${field('okato')}</span></div>
      <div class="info-row"><span class="info-label">ОКТМО</span><span class="info-value">${field('oktmo')}</span></div>
      <div class="info-row"><span class="info-label">ОКФС</span><span class="info-value">${field('okfs')}</span></div>
      <div class="info-row"><span class="info-label">ОКОГУ</span><span class="info-value">${field('okogu')}</span></div>
      <div class="info-row"><span class="info-label">ОКОПФ</span><span class="info-value">${field('okopf')}</span></div>
      <div class="info-row"><span class="info-label">ОКВЭД</span><span class="info-value">${field('okved')}</span></div>
    </div>

    <div class="info-block">
      <div class="info-block-title"><i class="fa-solid fa-user-tie"></i> Руководитель</div>
      <div class="info-row"><span class="info-label">Роль</span><span class="info-value">${field('director_role', false, false, true, ['Директор', 'Генеральный директор'])}</span></div>
      <div class="info-row"><span class="info-label">ФИО</span><span class="info-value">${field('director_name')}</span></div>
      <div class="info-row"><span class="info-label">Дата рождения</span><span class="info-value">${field('director_birthday', true)}</span></div>
      <div class="info-row"><span class="info-label">Телефон</span><span class="info-value">${field('director_phone', false, true)}</span></div>
      <div class="info-row"><span class="info-label">Рабочая почта</span><span class="info-value">${field('email_work')}</span></div>
      <div class="info-row"><span class="info-label">Почта 1С</span><span class="info-value">${field('email_1c')}</span></div>
    </div>

    <!-- БЛОК БАНКОВ -->
    <div class="info-block">
      <div class="info-block-title"><i class="fa-solid fa-building-columns"></i> Банки</div>
      ${renderBanks()}
    </div>

    <!-- БЛОК АДРЕСОВ -->
    <div class="info-block">
      <div class="info-block-title"><i class="fa-solid fa-location-dot"></i> Фактические адреса</div>
      <div class="info-row"><span class="info-label">Юр. адрес</span><span class="info-value">${field('legal_address', false, false, false, [], true)}</span></div>
      <div class="info-row"><span class="info-label">Налоговая инспекция</span><span class="info-value">${field('tax_office')}</span></div>
      <hr style="margin: 16px 0; border: none; border-top: 1px dashed var(--border-color);">
      <h4 class="mb-2 text-muted" style="font-size: 0.9rem;">Дополнительные адреса</h4>
      ${renderAddresses()}
    </div>

    <!-- БЛОК ЭДО и ЗП -->
    <div class="info-block">
      <div class="info-block-title"><i class="fa-solid fa-file-shield"></i> ЭДО и ЗП</div>
      ${renderEdo()}
      <div class="info-row"><span class="info-label">Дата зарплаты</span><span class="info-value">${field('salary_day', false, false, true, ['5','10','15','20','25','30'])}</span></div>
      <div class="info-row"><span class="info-label">Дата аванса</span><span class="info-value">${field('advance_day', false, false, true, ['5','10','15','20','25','30'])}</span></div>
    </div>

    <div class="info-block">
      <div class="info-block-title"><i class="fa-solid fa-paperclip"></i> Файлы и Заметки</div>
      <div class="d-flex gap-4 mb-4 flex-wrap">
        ${isEditMode ? `
          <div style="flex: 1; min-width: 250px; padding: 12px; border: 1px dashed rgba(99,102,241,0.3); border-radius: 8px;">
            <label class="form-label" style="font-weight: 600;">Файл с реквизитами</label>
            <input type="file" id="upload-requisites" class="form-control" accept=".pdf,.doc,.docx" style="margin-bottom: 8px;">
            ${clientData.requisites_file_url ? '<small class="text-success"><i class="fa-solid fa-check"></i> Файл уже загружен</small>' : '<small class="text-muted">Файл не загружен</small>'}
          </div>
          <div style="flex: 1; min-width: 250px; padding: 12px; border: 1px dashed rgba(99,102,241,0.3); border-radius: 8px;">
            <label class="form-label" style="font-weight: 600;">Файл с лицензией</label>
            <input type="file" id="upload-license" class="form-control" accept=".pdf,.doc,.docx" style="margin-bottom: 8px;">
            ${clientData.license_file_url ? '<small class="text-success"><i class="fa-solid fa-check"></i> Файл уже загружен</small>' : '<small class="text-muted">Файл не загружен</small>'}
          </div>
        ` : `
          <a href="${clientData.requisites_file_url || '#'}" target="_blank" class="btn btn-outline ${!clientData.requisites_file_url ? 'disabled' : ''}"><i class="fa-solid fa-file-pdf"></i> Реквизиты</a>
          <a href="${clientData.license_file_url || '#'}" target="_blank" class="btn btn-outline ${!clientData.license_file_url ? 'disabled' : ''}"><i class="fa-solid fa-file-contract"></i> Лицензия</a>
        `}
      </div>
      <button class="btn btn-primary mb-4" onclick="document.getElementById('note-modal').classList.add('active')"><i class="fa-solid fa-plus"></i> Добавить заметку</button>
      <div class="notes-list" id="notes-list"></div>
    </div>

    ${isEditMode ? `
      <div class="info-block" style="background: var(--bg-surface); border: 2px solid var(--primary); position: sticky; bottom: 20px; box-shadow: 0 -4px 20px rgba(0,0,0,0.1); z-index: 10;">
        <div class="d-flex justify-between align-center flex-wrap gap-3">
          <div>
            <h4 style="margin: 0; color: var(--primary);"><i class="fa-solid fa-pen-to-square"></i> Режим редактирования</h4>
          </div>
          <div class="d-flex gap-2">
            <button class="btn btn-outline btn-lg" id="btn-cancel-bottom">Отмена</button>
            <button class="btn btn-success btn-lg" id="btn-save-bottom"><i class="fa-solid fa-floppy-disk"></i> Сохранить изменения</button>
          </div>
        </div>
      </div>
    ` : ''}
  `;

  if (isEditMode) {
    document.querySelectorAll('.phone-input').forEach(input => maskPhone(input));
    document.getElementById('client-title-header').innerHTML = `Редактирование: ${clientData.short_name || ''}`;
    document.getElementById('btn-save-bottom').addEventListener('click', () => document.getElementById('btn-save').click());
    document.getElementById('btn-cancel-bottom').addEventListener('click', () => document.getElementById('btn-cancel').click());
  } else {
    document.getElementById('client-title-header').innerHTML = `${clientData.short_name || 'Карточка клиента'}`;
  }

  renderNotes();
}

// --- ФУНКЦИИ ДЛЯ ДИНАМИЧЕСКИХ ПОЛЕЙ ---
window.addBank = () => {
  // Собираем текущие данные из инпутов, чтобы не потерять их при перерисовке
  const currentBanks = [];
  document.querySelectorAll('#banks-container .bank-row').forEach(row => {
    currentBanks.push({
      bank_name: row.querySelector('.bank-name').value,
      bik: row.querySelector('.bank-bik').value,
      account_number: row.querySelector('.bank-acc').value
    });
  });
  currentBanks.push({ bank_name: '', bik: '', account_number: '' });
  banksData = currentBanks;
  renderClient();
};

window.removeBank = (index) => {
  const currentBanks = [];
  document.querySelectorAll('#banks-container .bank-row').forEach(row => {
    currentBanks.push({
      bank_name: row.querySelector('.bank-name').value,
      bik: row.querySelector('.bank-bik').value,
      account_number: row.querySelector('.bank-acc').value
    });
  });
  currentBanks.splice(index, 1);
  banksData = currentBanks;
  renderClient();
};

window.addAddress = () => {
  const current = [];
  document.querySelectorAll('#addresses-container .address-input').forEach(input => current.push({ address: input.value }));
  current.push({ address: '' });
  addressesData = current;
  renderClient();
};

window.removeAddress = (index) => {
  const current = [];
  document.querySelectorAll('#addresses-container .address-input').forEach(input => current.push({ address: input.value }));
  current.splice(index, 1);
  addressesData = current;
  renderClient();
};

window.addEdo = () => {
  const current = [];
  document.querySelectorAll('#edo-container .edo-type').forEach((input, i) => {
    const idInput = document.querySelectorAll('#edo-container .edo-id')[i];
    current.push({ edo_type: input.value, identifier: idInput.value });
  });
  current.push({ edo_type: '', identifier: '' });
  edoData = current;
  renderClient();
};

window.removeEdo = (index) => {
  const current = [];
  document.querySelectorAll('#edo-container .edo-type').forEach((input, i) => {
    const idInput = document.querySelectorAll('#edo-container .edo-id')[i];
    current.push({ edo_type: input.value, identifier: idInput.value });
  });
  current.splice(index, 1);
  edoData = current;
  renderClient();
};

// --- РЕНДЕР ЗАМЕТОК ---
function renderNotes() {
  const notesList = document.getElementById('notes-list');
  if (!notesList) return;
  if (!notesData || notesData.length === 0) { notesList.innerHTML = '<p class="text-muted">Заметок пока нет.</p>'; return; }
  notesList.innerHTML = notesData.map(n => `
    <div class="note-card">
      ${n.event_date ? `<div class="note-date"><i class="fa-regular fa-calendar"></i> Событие: ${formatDate(n.event_date)}</div>` : ''}
      <div class="note-text">${n.text || ''}</div>
      <div class="note-author">Добавлено: ${n.created_at ? formatDate(n.created_at) : ''}</div>
    </div>
  `).join('');
}

// --- ФУНКЦИЯ ЗАГРУЗКИ ФАЙЛА ---
async function uploadFile(file, folder) {
  if (!file) return null;
  const fileExt = file.name.split('.').pop();
  const fileName = `${clientId}/${folder}_${Date.now()}.${fileExt}`;
  const { error } = await supabase.storage.from('files').upload(fileName, file, { upsert: true });
  if (error) throw error;
  const { data } = supabase.storage.from('files').getPublicUrl(fileName);
  return data.publicUrl;
}

// --- ЗАГРУЗКА ДАННЫХ ---
async function loadData() {
  if (!clientId) { container.innerHTML = `<div class="card col-12 text-danger">ID не передан</div>`; return; }
  try {
    const { data: cData, error: cError } = await supabase.from('clients').select('*').eq('id', clientId).single();
    if (cError) throw cError;
    clientData = cData;

    const { data: nData } = await supabase.from('client_notes').select('*').eq('client_id', clientId).order('created_at', { ascending: false });
    notesData = nData || [];

    const { data: bData } = await supabase.from('client_banks').select('*').eq('client_id', clientId);
    banksData = bData || [];

    const { data: aData } = await supabase.from('client_addresses').select('*').eq('client_id', clientId);
    addressesData = aData || [];

    const { data: eData } = await supabase.from('client_edo').select('*').eq('client_id', clientId);
    edoData = eData || [];

    renderClient();
  } catch (error) {
    container.innerHTML = `<div class="card col-12 text-danger">Ошибка: ${error.message}</div>`;
  }
}

// --- СОХРАНЕНИЕ ---
const btnEdit = document.getElementById('btn-edit');
const btnSave = document.getElementById('btn-save');
const btnCancel = document.getElementById('btn-cancel');

if (btnEdit) btnEdit.addEventListener('click', () => { isEditMode = true; btnEdit.style.display = 'none'; btnSave.style.display = 'inline-flex'; btnCancel.style.display = 'inline-flex'; renderClient(); });
if (btnCancel) btnCancel.addEventListener('click', () => { isEditMode = false; btnEdit.style.display = 'inline-flex'; btnSave.style.display = 'none'; btnCancel.style.display = 'none'; loadData(); });

if (btnSave) {
  btnSave.addEventListener('click', async () => {
    btnSave.disabled = true; btnSave.innerHTML = 'Сохранение...';
    try {
      // 1. Файлы
      const reqFileInput = document.getElementById('upload-requisites');
      const licFileInput = document.getElementById('upload-license');
      let newRequisitesUrl = clientData.requisites_file_url;
      let newLicenseUrl = clientData.license_file_url;

      if (reqFileInput && reqFileInput.files.length > 0) newRequisitesUrl = await uploadFile(reqFileInput.files[0], 'requisites');
      if (licFileInput && licFileInput.files.length > 0) newLicenseUrl = await uploadFile(licFileInput.files[0], 'license');

      // 2. Основные поля клиента
      const fields = ['kind', 'short_name', 'full_name', 'inn', 'kpp', 'ogrn', 'registration_date', 'registration_authority', 'tax_type', 'work_start_date', 'okpo', 'okato', 'oktmo', 'okfs', 'okogu', 'okopf', 'okved', 'director_role', 'director_name', 'director_birthday', 'director_phone', 'email_1c', 'email_work', 'legal_address', 'tax_office', 'salary_day', 'advance_day'];
      const updates = {};
      fields.forEach(f => {
        const el = document.getElementById('edit-' + f);
        if (el) updates[f] = f === 'short_name' ? (el.value.trim() || clientData.short_name || 'Без названия') : (el.value.trim() || null);
      });
      updates.requisites_file_url = newRequisitesUrl;
      updates.license_file_url = newLicenseUrl;

      const { error: errClient } = await supabase.from('clients').update(updates).eq('id', clientId);
      if (errClient) throw errClient;

      // 3. Сохранение банков
      await supabase.from('client_banks').delete().eq('client_id', clientId);
      const bankRows = document.querySelectorAll('#banks-container .bank-row');
      if (bankRows.length > 0) {
        const banksToInsert = Array.from(bankRows).map(row => ({
          client_id: clientId,
          bank_name: row.querySelector('.bank-name').value || null,
          bik: row.querySelector('.bank-bik').value || null,
          account_number: row.querySelector('.bank-acc').value || null
        })).filter(b => b.bank_name || b.bik || b.account_number);
        if (banksToInsert.length > 0) await supabase.from('client_banks').insert(banksToInsert);
      }

      // 4. Сохранение адресов
      await supabase.from('client_addresses').delete().eq('client_id', clientId);
      const addressInputs = document.querySelectorAll('#addresses-container .address-input');
      if (addressInputs.length > 0) {
        const addressesToInsert = Array.from(addressInputs).map(input => ({
          client_id: clientId,
          address: input.value || null
        })).filter(a => a.address);
        if (addressesToInsert.length > 0) await supabase.from('client_addresses').insert(addressesToInsert);
      }

      // 5. Сохранение ЭДО
      await supabase.from('client_edo').delete().eq('client_id', clientId);
      const edoTypes = document.querySelectorAll('#edo-container .edo-type');
      if (edoTypes.length > 0) {
        const edoToInsert = Array.from(edoTypes).map((input, i) => {
          const idInput = document.querySelectorAll('#edo-container .edo-id')[i];
          return {
            client_id: clientId,
            edo_type: input.value || null,
            identifier: idInput ? idInput.value : null
          };
        }).filter(e => e.edo_type || e.identifier);
        if (edoToInsert.length > 0) await supabase.from('client_edo').insert(edoToInsert);
      }

      isEditMode = false;
      btnEdit.style.display = 'inline-flex';
      btnSave.style.display = 'none';
      btnCancel.style.display = 'none';
      await loadData(); // Перезагружаем всё с сервера

    } catch (error) {
      alert('Ошибка сохранения: ' + error.message);
    } finally {
      btnSave.disabled = false; btnSave.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Сохранить';
    }
  });
}

const btnSaveNote = document.getElementById('btn-save-note');
if (btnSaveNote) {
  btnSaveNote.addEventListener('click', async () => {
    const text = document.getElementById('note-text').value.trim();
    const date = document.getElementById('note-date').value || null;
    if (!text) return alert('Введите текст заметки!');
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from('client_notes').insert({ client_id: clientId, text, event_date: date, created_by: user.id });
    if (error) alert(error.message);
    else {
      document.getElementById('note-text').value = '';
      document.getElementById('note-date').value = '';
      document.getElementById('note-modal').classList.remove('active');
      loadData(); 
    }
  });
}

window.copyText = (text, btn) => copyToClipboard(text, btn);
loadData();
