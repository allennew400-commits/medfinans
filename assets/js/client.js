import { supabase } from './supabase.js';
import { formatDate, copyToClipboard, maskPhone } from './utils.js';

const urlParams = new URLSearchParams(window.location.search);
const clientId = urlParams.get('id');

let clientData = {};
let isEditMode = false;
let notesData = [];

const container = document.getElementById('client-data-container');

function escapeQuotes(str) {
  return String(str).replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Временные массивы для редактирования
let tempBanks = [];
let tempAddresses = [];
let tempEdo = [];

// --- РЕНДЕР КАРТОЧКИ ---
function renderClient() {
  const field = (key, isDate = false, isPhone = false, isSelect = false, options = [], isTextarea = false) => {
    let rawValue = clientData[key];
    let value = (rawValue === null || rawValue === undefined) ? '' : String(rawValue);
    
    let displayValue = value;
    if (isDate && value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      displayValue = formatDate(value);
    }
    
    if (isEditMode) {
      if (isSelect) {
        return `<select class="form-control" id="edit-${key}">
          ${options.map(opt => `<option value="${opt}" ${String(value) === String(opt) ? 'selected' : ''}>${opt}</option>`).join('')}
        </select>`;
      }
      if (isTextarea) {
        return `<textarea class="form-control" id="edit-${key}" rows="2">${escapeHtml(value)}</textarea>`;
      }
      let inputValue = value;
      if (isDate && value && value.includes('.')) {
        const parts = value.split('.');
        if (parts.length === 3) inputValue = `${parts[2]}-${parts[1]}-${parts[0]}`;
      }
      return `<input type="${isDate ? 'date' : 'text'}" class="form-control ${isPhone ? 'phone-input' : ''}" id="edit-${key}" value="${escapeHtml(inputValue)}">`;
    }
    
    if (!displayValue && displayValue !== 0) return '<span class="text-muted">—</span>';
    return `
      <span>${displayValue}</span>
      <button class="copy-btn" onclick="window.copyText('${escapeQuotes(displayValue)}', this)"><i class="fa-regular fa-copy"></i></button>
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
      <div id="banks-container">
        ${isEditMode ? renderEditBanks() : renderViewBanks()}
      </div>
    </div>

    <!-- БЛОК АДРЕСОВ -->
    <div class="info-block">
      <div class="info-block-title"><i class="fa-solid fa-location-dot"></i> Адреса</div>
      <div id="addresses-container">
        ${isEditMode ? renderEditAddresses() : renderViewAddresses()}
      </div>
      <div class="info-row mt-4"><span class="info-label">Налоговая инспекция</span><span class="info-value">${field('tax_office')}</span></div>
    </div>

    <!-- БЛОК ЭДО И ЗП -->
    <div class="info-block">
      <div class="info-block-title"><i class="fa-solid fa-file-shield"></i> ЭДО и ЗП</div>
      <div id="edo-container">
        ${isEditMode ? renderEditEdo() : renderViewEdo()}
      </div>
      <div class="info-row mt-4"><span class="info-label">Дата зарплаты</span><span class="info-value">${field('salary_day', false, false, true, ['5','10','15','20','25','30'])}</span></div>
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
            <button class="btn btn-success btn-lg" id="btn-save-bottom"><i class="fa-solid fa-floppy-disk"></i> Сохранить</button>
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
    
    bindDynamicListEvents();
  } else {
    document.getElementById('client-title-header').innerHTML = `${clientData.short_name || 'Карточка клиента'}`;
  }

  renderNotes();
}

// --- ФУНКЦИИ РЕНДЕРА СПИСКОВ ---

function renderViewBanks() {
  const banks = clientData.banks_data || [];
  if (banks.length === 0) return '<p class="text-muted">Нет данных о банках</p>';
  
  return banks.map(b => `
    <div class="info-row">
      <span class="info-label">${b.bank_name || 'Банк'}</span>
      <span class="info-value">
        <span>БИК: ${b.bik || '—'} | Счет: ${b.account || '—'}</span>
      </span>
    </div>
  `).join('');
}

function renderEditBanks() {
  return tempBanks.map((b, index) => `
    <div class="card mb-3" style="padding: 16px; background: var(--bg-surface-hover); border: 1px solid var(--border-color); position: relative;">
      ${index > 0 ? `<button type="button" class="btn btn-sm btn-danger remove-bank" data-index="${index}" style="position: absolute; top: 10px; right: 10px;"><i class="fa-solid fa-trash"></i></button>` : ''}
      <div class="dashboard-grid" style="gap: 12px;">
        <div class="form-group col-12" style="margin: 0;">
          <label class="form-label">Наименование банка</label>
          <input type="text" class="form-control bank-name" data-index="${index}" value="${escapeHtml(b.bank_name || '')}" placeholder="Например: Сбербанк">
        </div>
        <div class="form-group col-6" style="margin: 0;">
          <label class="form-label">БИК</label>
          <input type="text" class="form-control bank-bik" data-index="${index}" value="${escapeHtml(b.bik || '')}">
        </div>
        <div class="form-group col-6" style="margin: 0;">
          <label class="form-label">Расчетный счет</label>
          <input type="text" class="form-control bank-account" data-index="${index}" value="${escapeHtml(b.account || '')}">
        </div>
      </div>
    </div>
  `).join('') + `
    <button type="button" class="btn btn-outline btn-sm mt-2" id="add-bank-btn"><i class="fa-solid fa-plus"></i> Добавить еще банк</button>
  `;
}

function renderViewAddresses() {
  const addresses = clientData.addresses_data || [];
  if (addresses.length === 0) return '<p class="text-muted">Нет данных об адресах</p>';
  
  return addresses.map(a => `
    <div class="info-row">
      <span class="info-label">${a.type || 'Адрес'}</span>
      <span class="info-value">
        <span>${a.address || '—'}</span>
        <button class="copy-btn" onclick="window.copyText('${escapeQuotes(a.address)}', this)"><i class="fa-regular fa-copy"></i></button>
      </span>
    </div>
  `).join('');
}

function renderEditAddresses() {
  return tempAddresses.map((a, index) => `
    <div class="card mb-3" style="padding: 16px; background: var(--bg-surface-hover); border: 1px solid var(--border-color); position: relative;">
      ${index > 0 ? `<button type="button" class="btn btn-sm btn-danger remove-address" data-index="${index}" style="position: absolute; top: 10px; right: 10px;"><i class="fa-solid fa-trash"></i></button>` : ''}
      <div class="dashboard-grid" style="gap: 12px;">
        <div class="form-group col-4" style="margin: 0;">
          <label class="form-label">Тип адреса</label>
          <input type="text" class="form-control addr-type" data-index="${index}" value="${escapeHtml(a.type || '')}" placeholder="Юридический">
        </div>
        <div class="form-group col-8" style="margin: 0;">
          <label class="form-label">Адрес</label>
          <input type="text" class="form-control addr-text" data-index="${index}" value="${escapeHtml(a.address || '')}">
        </div>
      </div>
    </div>
  `).join('') + `
    <button type="button" class="btn btn-outline btn-sm mt-2" id="add-address-btn"><i class="fa-solid fa-plus"></i> Добавить еще адрес</button>
  `;
}

function renderViewEdo() {
  const edo = clientData.edo_data || [];
  if (edo.length === 0) return '<p class="text-muted">Нет данных об ЭДО</p>';
  
  return edo.map(e => `
    <div class="info-row">
      <span class="info-label">${e.service || 'ЭДО'}</span>
      <span class="info-value">
        <span>${e.id || '—'}</span>
        <button class="copy-btn" onclick="window.copyText('${escapeQuotes(e.id)}', this)"><i class="fa-regular fa-copy"></i></button>
      </span>
    </div>
  `).join('');
}

function renderEditEdo() {
  return tempEdo.map((e, index) => `
    <div class="card mb-3" style="padding: 16px; background: var(--bg-surface-hover); border: 1px solid var(--border-color); position: relative;">
      ${index > 0 ? `<button type="button" class="btn btn-sm btn-danger remove-edo" data-index="${index}" style="position: absolute; top: 10px; right: 10px;"><i class="fa-solid fa-trash"></i></button>` : ''}
      <div class="dashboard-grid" style="gap: 12px;">
        <div class="form-group col-4" style="margin: 0;">
          <label class="form-label">Сервис</label>
          <input type="text" class="form-control edo-service" data-index="${index}" value="${escapeHtml(e.service || '')}" placeholder="Калуга Астрал">
        </div>
        <div class="form-group col-8" style="margin: 0;">
          <label class="form-label">Идентификатор</label>
          <input type="text" class="form-control edo-id" data-index="${index}" value="${escapeHtml(e.id || '')}">
        </div>
      </div>
    </div>
  `).join('') + `
    <button type="button" class="btn btn-outline btn-sm mt-2" id="add-edo-btn"><i class="fa-solid fa-plus"></i> Добавить еще ЭДО</button>
  `;
}

// --- ОБРАБОТЧИКИ СПИСКОВ ---
function bindDynamicListEvents() {
  const collectBankData = () => {
    const newBanks = [];
    document.querySelectorAll('.bank-name').forEach((el, i) => {
      newBanks.push({
        bank_name: el.value,
        bik: document.querySelectorAll('.bank-bik')[i]?.value || '',
        account: document.querySelectorAll('.bank-account')[i]?.value || ''
      });
    });
    if (newBanks.length > 0) tempBanks = newBanks;
  };
  
  const collectAddressData = () => {
    const newAddrs = [];
    document.querySelectorAll('.addr-type').forEach((el, i) => {
      newAddrs.push({
        type: el.value,
        address: document.querySelectorAll('.addr-text')[i]?.value || ''
      });
    });
    if (newAddrs.length > 0) tempAddresses = newAddrs;
  };
  
  const collectEdoData = () => {
    const newEdo = [];
    document.querySelectorAll('.edo-service').forEach((el, i) => {
      newEdo.push({
        service: el.value,
        id: document.querySelectorAll('.edo-id')[i]?.value || ''
      });
    });
    if (newEdo.length > 0) tempEdo = newEdo;
  };

  document.getElementById('add-bank-btn')?.addEventListener('click', () => {
    collectBankData();
    tempBanks.push({ bank_name: '', bik: '', account: '' });
    document.getElementById('banks-container').innerHTML = renderEditBanks();
    bindDynamicListEvents();
  });

  document.querySelectorAll('.remove-bank').forEach(btn => {
    btn.addEventListener('click', (e) => {
      collectBankData();
      const index = parseInt(btn.dataset.index); // ИСПРАВЛЕНО: берем из btn, а не e.target
      tempBanks.splice(index, 1);
      document.getElementById('banks-container').innerHTML = renderEditBanks();
      bindDynamicListEvents();
    });
  });

  document.getElementById('add-address-btn')?.addEventListener('click', () => {
    collectAddressData();
    tempAddresses.push({ type: '', address: '' });
    document.getElementById('addresses-container').innerHTML = renderEditAddresses();
    bindDynamicListEvents();
  });

  document.querySelectorAll('.remove-address').forEach(btn => {
    btn.addEventListener('click', (e) => {
      collectAddressData();
      const index = parseInt(btn.dataset.index); // ИСПРАВЛЕНО
      tempAddresses.splice(index, 1);
      document.getElementById('addresses-container').innerHTML = renderEditAddresses();
      bindDynamicListEvents();
    });
  });

  document.getElementById('add-edo-btn')?.addEventListener('click', () => {
    collectEdoData();
    tempEdo.push({ service: '', id: '' });
    document.getElementById('edo-container').innerHTML = renderEditEdo();
    bindDynamicListEvents();
  });

  document.querySelectorAll('.remove-edo').forEach(btn => {
    btn.addEventListener('click', (e) => {
      collectEdoData();
      const index = parseInt(btn.dataset.index); // ИСПРАВЛЕНО
      tempEdo.splice(index, 1);
      document.getElementById('edo-container').innerHTML = renderEditEdo();
      bindDynamicListEvents();
    });
  });
}

async function loadData() {
  console.log("1. Начало загрузки данных. ID:", clientId);
  
  if (!clientId) {
    console.error("2. ОШИБКА: Нет ID клиента в ссылке!");
    container.innerHTML = `<div class="card col-12 text-danger" style="padding: 20px;"><h3>Ошибка</h3><p>ID клиента не передан в ссылке.</p></div>`;
    return;
  }

  try {
    console.log("3. Отправка запроса к Supabase...");
    const { data: cData, error: cError } = await supabase.from('clients').select('*').eq('id', clientId).single();
    
    console.log("4. Ответ от Supabase:", { cData, cError });
    
    if (cError) {
      throw new Error(`Ошибка базы данных: ${cError.message} (Код: ${cError.code})`);
    }
    
    clientData = cData;
    console.log("5. Данные клиента получены успешно:", clientData);

    tempBanks = clientData.banks_data || [];
    tempAddresses = clientData.addresses_data || [];
    tempEdo = clientData.edo_data || [];

    if (tempBanks.length === 0 && (clientData.bank_bik || clientData.account_number)) {
      tempBanks = [{ bank_name: '', bik: clientData.bank_bik || '', account: clientData.account_number || '' }];
    }
    if (tempAddresses.length === 0 && (clientData.legal_address || clientData.actual_address)) {
      tempAddresses = [
        { type: 'Юридический', address: clientData.legal_address || '' },
        { type: 'Фактический', address: clientData.actual_address || '' }
      ];
    }
    if (tempEdo.length === 0 && (clientData.edo_astral || clientData.edo_sbis)) {
      tempEdo = [
        { service: 'Калуга Астрал', id: clientData.edo_astral || '' },
        { service: 'СБИС', id: clientData.edo_sbis || '' }
      ];
    }
    console.log("6. Массивы инициализированы:", { tempBanks, tempAddresses, tempEdo });

    console.log("7. Загрузка заметок...");
    const { data: nData, error: nError } = await supabase.from('client_notes').select('*').eq('client_id', clientId).order('created_at', { ascending: false });
    notesData = nError ? [] : (nData || []);
    console.log("8. Заметки загружены:", notesData);

    console.log("9. Вызов renderClient()...");
    renderClient();
    console.log("10. renderClient() выполнен успешно.");

  } catch (error) {
    console.error("КРИТИЧЕСКАЯ ОШИБКА:", error);
    container.innerHTML = `
      <div class="card col-12" style="border-left: 4px solid var(--danger); padding: 20px;">
        <h3 class="text-danger mb-2">Не удалось загрузить карточку</h3>
        <p class="text-main" style="font-weight: bold; font-size: 1.1rem;">${error.message}</p>
        <p class="text-muted text-sm mt-2">Проверьте консоль браузера (F12) для подробностей.</p>
        <a href="clients.html" class="btn btn-outline mt-4">Вернуться к списку</a>
      </div>
    `;
  }
}

// --- ОБРАБОТЧИКИ КНОПОК ---
const btnEdit = document.getElementById('btn-edit');
const btnSave = document.getElementById('btn-save');
const btnCancel = document.getElementById('btn-cancel');

if (btnEdit) {
  btnEdit.addEventListener('click', () => {
    isEditMode = true;
    btnEdit.style.display = 'none';
    btnSave.style.display = 'inline-flex';
    btnCancel.style.display = 'inline-flex';
    
    // Синхронизация временных массивов с базой при входе в редактирование
    tempBanks = clientData.banks_data || [];
    tempAddresses = clientData.addresses_data || [];
    tempEdo = clientData.edo_data || [];

    // Если в новых массивах пусто, подтягиваем старые поля
    if (tempBanks.length === 0 && (clientData.bank_bik || clientData.account_number)) {
      tempBanks = [{ bank_name: '', bik: clientData.bank_bik || '', account: clientData.account_number || '' }];
    }
    if (tempAddresses.length === 0 && (clientData.legal_address || clientData.actual_address)) {
      tempAddresses = [
        { type: 'Юридический', address: clientData.legal_address || '' },
        { type: 'Фактический', address: clientData.actual_address || '' }
      ];
    }
    if (tempEdo.length === 0 && (clientData.edo_astral || clientData.edo_sbis)) {
      tempEdo = [
        { service: 'Калуга Астрал', id: clientData.edo_astral || '' },
        { service: 'СБИС', id: clientData.edo_sbis || '' }
      ];
    }
    
    renderClient();
  });
}

if (btnCancel) {
  btnCancel.addEventListener('click', () => {
    isEditMode = false;
    btnEdit.style.display = 'inline-flex';
    btnSave.style.display = 'none';
    btnCancel.style.display = 'none';
    renderClient();
  });
}

if (btnSave) {
  btnSave.addEventListener('click', async () => {
    btnSave.disabled = true; 
    btnSave.innerHTML = '<div class="spinner" style="width:16px;height:16px;border-width:2px;border-top-color:white;display:inline-block;vertical-align:middle;margin-right:8px;"></div> Сохранение...';

    try {
      const finalBanks = [];
      document.querySelectorAll('.bank-name').forEach((el, i) => {
        finalBanks.push({
          bank_name: el.value,
          bik: document.querySelectorAll('.bank-bik')[i]?.value || '',
          account: document.querySelectorAll('.bank-account')[i]?.value || ''
        });
      });

      const finalAddresses = [];
      document.querySelectorAll('.addr-type').forEach((el, i) => {
        finalAddresses.push({
          type: el.value,
          address: document.querySelectorAll('.addr-text')[i]?.value || ''
        });
      });

      const finalEdo = [];
      document.querySelectorAll('.edo-service').forEach((el, i) => {
        finalEdo.push({
          service: el.value,
          id: document.querySelectorAll('.edo-id')[i]?.value || ''
        });
      });

      const reqFileInput = document.getElementById('upload-requisites');
      const licFileInput = document.getElementById('upload-license');
      
      let newRequisitesUrl = clientData.requisites_file_url;
      let newLicenseUrl = clientData.license_file_url;

      if (reqFileInput && reqFileInput.files.length > 0) {
        btnSave.innerHTML = '<div class="spinner" style="width:16px;height:16px;border-width:2px;border-top-color:white;display:inline-block;vertical-align:middle;margin-right:8px;"></div> Загрузка реквизитов...';
        newRequisitesUrl = await uploadFile(reqFileInput.files[0], 'requisites');
      }

      if (licFileInput && licFileInput.files.length > 0) {
        btnSave.innerHTML = '<div class="spinner" style="width:16px;height:16px;border-width:2px;border-top-color:white;display:inline-block;vertical-align:middle;margin-right:8px;"></div> Загрузка лицензии...';
        newLicenseUrl = await uploadFile(licFileInput.files[0], 'license');
      }

      const fields = [
        'kind', 'short_name', 'full_name', 'inn', 'kpp', 'ogrn', 
        'registration_date', 'registration_authority', 'tax_type', 'work_start_date',
        'okpo', 'okato', 'oktmo', 'okfs', 'okogu', 'okopf', 'okved',
        'director_role', 'director_name', 'director_birthday', 'director_phone', 'email_1c', 'email_work',
        'tax_office', 'salary_day', 'advance_day'
      ];
      
      const updates = {};
      fields.forEach(f => {
        const el = document.getElementById('edit-' + f);
        if (el) {
          if (f === 'short_name') {
            updates[f] = el.value.trim() || clientData.short_name || 'Без названия';
          } else {
            updates[f] = el.value.trim() || null;
          }
        }
      });

      updates.banks_data = finalBanks.filter(b => b.bank_name || b.bik || b.account);
      updates.addresses_data = finalAddresses.filter(a => a.type || a.address);
      updates.edo_data = finalEdo.filter(e => e.service || e.id);
      
      updates.requisites_file_url = newRequisitesUrl;
      updates.license_file_url = newLicenseUrl;

      const { data, error } = await supabase.from('clients').update(updates).eq('id', clientId).select();
      
      if (error) throw error;

      clientData = { ...clientData, ...updates };
      isEditMode = false;
      btnEdit.style.display = 'inline-flex';
      btnSave.style.display = 'none';
      btnCancel.style.display = 'none';
      renderClient();

    } catch (error) {
      console.error("Ошибка сохранения:", error);
      alert('Ошибка сохранения: ' + error.message);
    } finally {
      btnSave.disabled = false; 
      btnSave.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Сохранить';
    }
  });
}

const btnSaveNote = document.getElementById('btn-save-note');
if (btnSaveNote) {
  btnSaveNote.addEventListener('click', async () => {
    const text = document.getElementById('note-text').value.trim();
    const date = document.getElementById('note-date').value || null;

    if (!text) { alert('Введите текст заметки!'); return; }

    const { data: { user } } = await supabase.auth.getUser();

    const { error } = await supabase.from('client_notes').insert({
      client_id: clientId,
      text: text,
      event_date: date,
      created_by: user.id
    });

    if (error) {
      alert('Ошибка сохранения заметки: ' + error.message);
    } else {
      document.getElementById('note-text').value = '';
      document.getElementById('note-date').value = '';
      document.getElementById('note-modal').classList.remove('active');
      loadData(); 
    }
  });
}

window.copyText = (text, btn) => copyToClipboard(text, btn);

// Запуск
loadData();
