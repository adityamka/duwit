// Pasang melalui Ekstensi > Apps Script di spreadsheet pribadi.
function siapkanDuwit() {
  const file = SpreadsheetApp.getActiveSpreadsheet();
  const props = PropertiesService.getScriptProperties();
  const key = props.getProperty('key') || (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  props.setProperties({key, file: file.getId()});
  SpreadsheetApp.getUi().alert('Salin kode pribadi ini ke Duwit. Jangan bagikan kepada siapa pun.\n\n' + key);
}

function doPost(e) {
  function result(status) {
    return ContentService.createTextOutput(JSON.stringify({status})).setMimeType(ContentService.MimeType.JSON);
  }
  const props = PropertiesService.getScriptProperties();
  const lock = LockService.getScriptLock();
  try {
    const data = JSON.parse(e.postData.contents);
    if (!data.key || data.key !== props.getProperty('key')) return result('key');
    if (!/^[a-f0-9-]{36}$/i.test(data.book) || !Number.isSafeInteger(data.revision) || data.revision < 0 ||
        !Array.isArray(data.rows) || data.rows.length > 20000) return result('format');
    function safe(value) {
      if (typeof value !== 'string' || value.length > 1000) throw new Error('text');
      return /^[\s]*[=+@'-]/.test(value) ? "'" + value : value;
    }
    const ids = new Set();
    const rows = data.rows.map(r => {
      if (!/^\d{4}-\d\d-\d\d$/.test(r.date) || !Number.isSafeInteger(r.value) || !r.value ||
          Math.abs(r.value)>999999999999 || !/^[a-f0-9-]{36}$/i.test(r.id) || ids.has(r.id)) throw new Error('row');
      ids.add(r.id);
      return [r.date,safe(r.title),safe(r.category),Math.max(0,r.value),Math.max(0,-r.value),safe(r.member),r.id];
    });
    lock.waitLock(10000);
    const owner = props.getProperty('book');
    if (owner && owner !== data.book) return result('device');
    const previous = Number(props.getProperty('revision') || '-1');
    if (previous > data.revision) return result('older');
    const file = SpreadsheetApp.openById(props.getProperty('file'));
    const sheet = file.getSheetByName('Transaksi') || file.insertSheet('Transaksi');
    const header = ['Tanggal','Keterangan','Kategori','Masuk','Keluar','Anggota','ID Duwit'];
    const existing = sheet.getLastRow();
    if (existing && (!owner || sheet.getLastColumn() !== 7 ||
      JSON.stringify(sheet.getRange(1,1,1,7).getValues()[0]) !== JSON.stringify(header))) return result('occupied');
    if (!owner) props.setProperty('book',data.book);
    const table = [header].concat(rows);
    while (table.length < existing) table.push(['','','','','','','']);
    if (sheet.getMaxRows() < table.length) sheet.insertRowsAfter(sheet.getMaxRows(), table.length - sheet.getMaxRows());
    sheet.getRange(1,1,table.length,7).setValues(table);
    if (!existing) {
      sheet.setFrozenRows(1);
      sheet.getRange('A1:G1').setFontWeight('bold').setBackground('#065846').setFontColor('#ffffff');
      sheet.getRange('D2:E').setNumberFormat('#,##0');
      sheet.setColumnWidth(2,220);
    }
    SpreadsheetApp.flush();
    props.setProperty('revision', String(data.revision));
    return result('ok');
  } catch (err) { return result('failed'); }
  finally { if (lock.hasLock()) lock.releaseLock(); }
}
