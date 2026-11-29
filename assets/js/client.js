import { supabase } from './supabase.js';
import { formatDate, copyToClipboard, maskPhone } from './utils.js';

const urlParams = new URLSearchParams(window.location.search);
const clientId = urlParams.get('id');

let clientData = {};
let isEditMode = false;
let notesData = [];

const container = document.getElementById('client-data-container');

// Безопасное экранирование кавычек для onclick
function escapeQuotes(str) {
  return String(str).replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

// --- РЕНДЕР КАРТОЧКИ ---
function renderClient() {
  // Универсальная функция для поля
  const field = (key, isDate = false, isPhone = false, isSelect = false, options = [], isTextarea = false) => {
    // Безопасное получение значения: если null/undefined - пустая строка
    let rawValue = clientData[key];
    let value = (rawValue === null || rawValue === undefined) ? '' : String(rawValue);
    
    // Для дат в режиме просмотра форматируем
    let displayValue = value;
    if (isDate && value) {
      // Проверяем, похоже ли значение на дату (YYYY-MM-DD)
      if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        displayValue = formatDate(value);
      }
    }
    
    if (isEditMode) {
      if (isSelect) {
        return `<select class="form-control" id="edit-${key}">
          ${options.map(opt => `<option value="${opt}" ${String(value) === String(opt) ? 'selected' : ''}>${opt}</option>`).join('')}
        </select>`;
      }
      if (isTextarea) {
        return `<textarea class="form-control" id="edit-${key}" rows="2">${value}</textarea>`;
      }
      
      // Для input type="date" нужен формат YYYY-MM-DD
      let inputValue = value;
      if (isDate && value && value.includes('.')) {
        // Если пришло в формате DD.MM.YYYY, конвертируем
        const parts = value.split('.');
        if (parts.length === 3) {
          inputValue = `${parts[2]}-${parts[1]}-${parts[0]}`;
        }
      }
      // Если уже YYYY-MM-DD - оставляем как есть
      
      return `<input type="${isDate ? 'date' : 'text'}" class="form-control ${isPhone ? 'phone-input' : ''}" id="edit-${key}" value="${inputValue}">`;
    }
    
    // Режим просмотра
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

    <div class="info-block">
      <div class="info-block-title"><i class="fa-solid fa-building-columns"></i> Банк и адреса</div>
      <div class="info-row"><span class="info-label">БИК</span><span class="info-value">${field('bank_bik')}</span></div>
      <div class="info-row"><span class="info-label">Расчетный счет</span><span class="info-value">${field('account_number')}</span></div>
      <div class="info-row"><span class="info-label">Юр. адрес</span><span class="info-value">${field('legal_address', false, false, false, [], true)}</span></div>
      <div class="info-row"><span class="info-label">Факт. адрес</span><span class="info-value">${field('actual_address', false, false, false, [], true)}</span></div>
      <div class="info-row"><span class="info-label">Налоговая инспекция</span><span class="info-value">${field('tax_office')}</span></div>
    </div>

    <div class="info-block">
      <div class="info-block-title"><i class="fa-solid fa-file-shield"></i> ЭДО и ЗП</div>
      <div class="info-row"><span class="info-label">Калуга Астрал</span><span class="info-value">${field('edo_astral')}</span></div>
      <div class="info-row"><span class="info-label">СБИС</span><span class="info-value">${field('edo_sbis')}</span></div>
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
            ${clientData.requisites_file_url ? '<small class="text-success"><i class="fa-solid fa-check"></i> Файл уже загружен (новый заменит его)</small>' : '<small class="text-muted">Файл не загружен</small>'}
          </div>
          <div style="flex: 1; min-width: 250px; padding: 12px; border: 1px dashed rgba(99,102,241,0.3); border-radius: 8px;">
            <label class="form-label" style="font-weight: 600;">Файл с лицензией</label>
            <input type="file" id="upload-license" class="form-control" accept=".pdf,.doc,.docx" style="margin-bottom: 8px;">
            ${clientData.license_file_url ? '<small class="text-success"><i class="fa-solid fa-check"></i> Файл уже загружен (новый заменит его)</small>' : '<small class="text-muted">Файл не загружен</small>'}
          </div>
        ` : `
          <a href="${clientData.requisites_file_url || '#'}" target="_blank" class="btn btn-outline ${!clientData.requisites_file_url ? 'disabled' : ''}"><i class="fa-solid fa-file-pdf"></i> Реквизиты</a>
          <a href="${clientData.license_file_url || '#'}" target="_blank" class="btn btn-outline ${!clientData.license_file_url ? 'disabled' : ''}"><i class="fa-solid fa-file-contract"></i> Лицензия</a>
        `}
      </div>
      
      <button class="btn btn-primary mb-4" onclick="document.getElementById('note-modal').classList.add('active')"><i class="fa-solid fa-plus"></i> Добавить заметку</button>
      
      <div class="notes-list" id="notes-list"></div>
    </div>

    <!-- НОВЫЙ БЛОК: Кнопки сохранения внизу (появляются только в режиме редактирования) -->
    ${isEditMode ? `
      <div class="info-block" style="background: var(--bg-surface); border: 2px solid var(--primary); position: sticky; bottom: 20px; box-shadow: 0 -4px 20px rgba(0,0,0,0.1); z-index: 10;">
        <div class="d-flex justify-between align-center flex-wrap gap-3">
          <div>
            <h4 style="margin: 0; color: var(--primary);"><i class="fa-solid fa-pen-to-square"></i> Режим редактирования</h4>
            <p class="text-muted text-sm" style="margin: 4px 0 0 0;">Не забудьте сохранить изменения</p>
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
    
    // Привязываем нижние кнопки
    document.getElementById('btn-save-bottom').addEventListener('click', () => {
      document.getElementById('btn-save').click();
    });
    document.getElementById('btn-cancel-bottom').addEventListener('click', () => {
      document.getElementById('btn-cancel').click();
    });
  } else {
    document.getElementById('client-title-header').innerHTML = `${clientData.short_name || 'Карточка клиента'}`;
  }

  renderNotes();
}

// --- РЕНДЕР ЗАМЕТОК ---
function renderNotes() {
  const notesList = document.getElementById('notes-list');
  if (!notesList) return;
  
  if (!notesData || notesData.length === 0) {
    notesList.innerHTML = '<p class="text-muted">Заметок пока нет.</p>';
    return;
  }

  notesList.innerHTML = notesData.map(n => `
    <div class="note-card">
      ${n.event_date ? `<div class="note-date"><i class="fa-regular fa-calendar"></i> Событие: ${formatDate(n.event_date)}</div>` : ''}
      <div class="note-text">${n.text || ''}</div>
      <div class="note-author">Добавлено: ${n.created_at ? formatDate(n.created_at) : ''}</div>
    </div>
  `).join('');
}

// --- ФУНКЦИЯ ЗАГРУЗКИ ФАЙЛА В SUPABASE STORAGE ---
async function uploadFile(file, folder) {
  if (!file) return null;
  
  const fileExt = file.name.split('.').pop();
  const fileName = `${clientId}/${folder}_${Date.now()}.${fileExt}`;
  
  const { error: uploadError } = await supabase.storage
    .from('files')
    .upload(fileName, file, { upsert: true });
  
  if (uploadError) throw uploadError;
  
  const { data } = supabase.storage.from('files').getPublicUrl(fileName);
  return data.publicUrl;
}

// --- ЗАГРУЗКА ДАННЫХ ---
async function loadData() {
  if (!clientId) {
    container.innerHTML = `<div class="card col-12 text-danger" style="padding: 20px;"><h3>Ошибка</h3><p>ID клиента не передан в ссылке.</p></div>`;
    return;
  }

  try {
    const { data: cData, error: cError } = await supabase.from('clients').select('*').eq('id', clientId).single();
    if (cError) throw new Error(`Ошибка базы данных: ${cError.message}`);
    
    clientData = cData;

    const { data: nData, error: nError } = await supabase.from('client_notes').select('*').eq('client_id', clientId).order('created_at', { ascending: false });
    notesData = nError ? [] : (nData || []);

    renderClient();

  } catch (error) {
    console.error("Ошибка загрузки:", error);
    container.innerHTML = `
      <div class="card col-12" style="border-left: 4px solid var(--danger);">
        <h3 class="text-danger mb-2">Не удалось загрузить карточку</h3>
        <p class="text-main">${error.message}</p>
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
        'bank_bik', 'account_number', 'legal_address', 'actual_address', 'tax_office',
        'edo_astral', 'edo_sbis', 'salary_day', 'advance_day'
      ];
      
      const updates = {};
      fields.forEach(f => {
        const el = document.getElementById('edit-' + f);
        if (el) {
          // Для short_name: если пусто, берем старое значение или "Без названия"
          if (f === 'short_name') {
            updates[f] = el.value.trim() || clientData.short_name || 'Без названия';
          } else {
            updates[f] = el.value.trim() || null;
          }
        }
      });

      updates.requisites_file_url = newRequisitesUrl;
      updates.license_file_url = newLicenseUrl;

      // === ОТЛАДКА: Смотрим, что уходит в базу ===
      console.log("ОТПРАВЛЯЕМ В БАЗУ:", updates);
      console.log("Краткое наименование перед отправкой:", updates.short_name);
      // ============================================

      const { data, error } = await supabase.from('clients').update(updates).eq('id', clientId).select();
      
      if (error) throw error;

      // === ОТЛАДКА: Смотрим, что вернула база ===
      console.log("БАЗА ВЕРНУЛА:", data);
      // ==========================================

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
