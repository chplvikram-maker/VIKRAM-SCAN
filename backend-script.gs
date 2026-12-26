/**
 * GOOGLE APPS SCRIPT BACKEND (Live Multi-User Sync)
 *
 * HOW TO UPDATE (keeps the SAME Web App URL):
 * 1. In your Google Sheet, go to Extensions > Apps Script
 * 2. Replace ALL code with this script and click Save
 * 3. Click Deploy > Manage deployments
 * 4. Click Edit (pencil icon) on your active Web App deployment
 * 5. Change Version to "New version" and click Deploy
 */

function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var action = String(params.action || '').trim();

    if (action === 'get_product') {
      return getProduct(params.barcode);
    }

    if (action === 'get_all_history') {
      return getHistory('');
    }

    if (action === 'get_history') {
      return getHistory(params.username);
    }

    if (action === 'get_products') {
      return getProducts();
    }

    if (action === 'ping') {
      return response({
        success: true,
        supportsAllHistory: true,
        serverTime: new Date().toISOString()
      });
    }

    return response({ success: false, error: 'Invalid action' });
  } catch (err) {
    return response({
      success: false,
      error: err && err.message ? err.message : String(err)
    });
  }
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var data = JSON.parse(raw);
    var action = String(data.action || '').trim();

    if (action === 'submit_entry') {
      return submitEntry(data);
    }

    if (action === 'update_last_entry') {
      return updateLastEntry(data);
    }

    return response({ success: false, error: 'Invalid action' });
  } catch (err) {
    return response({
      success: false,
      error: err && err.message ? err.message : String(err)
    });
  }
}

function getMasterSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('MASTER') || ss.getSheetByName('Master');
  if (!sheet) {
    var sheets = ss.getSheets();
    if (sheets.length > 0) sheet = sheets[0];
  }
  return sheet;
}

function getProducts() {
  var sheet = getMasterSheet();
  if (!sheet) {
    return response({ success: false, error: 'No sheets found in spreadsheet' });
  }

  var values = sheet.getDataRange().getValues();
  var products = [];

  for (var i = 1; i < values.length; i++) {
    var barcodeValue = values[i][0];
    var nameValue = values[i][1];
    if (barcodeValue === undefined || barcodeValue === null || String(barcodeValue).trim() === '') {
      continue;
    }

    var rawPcs = values[i][4];
    var parsedPcs = (rawPcs !== undefined && rawPcs !== null && rawPcs !== '') ? Number(rawPcs) : undefined;

    products.push({
      barcode: String(barcodeValue).trim(),
      name: String(nameValue || 'Unnamed Product').trim(),
      category: String(values[i][2] || 'Default').trim(),
      uom: String(values[i][3] || 'PCS').trim(),
      pcsPerBox: (parsedPcs && !isNaN(parsedPcs) && parsedPcs > 0) ? parsedPcs : undefined
    });
  }

  return response({
    success: true,
    products: products,
    serverTime: new Date().toISOString()
  });
}

function getProduct(barcode) {
  var sheet = getMasterSheet();
  if (!sheet) {
    return response({ success: false, error: 'No sheets found in spreadsheet' });
  }

  var values = sheet.getDataRange().getValues();
  var searchBarcode = String(barcode || '').trim().toLowerCase();

  for (var i = 1; i < values.length; i++) {
    var cellValue = values[i][0];
    if (cellValue === undefined || cellValue === null || cellValue === '') continue;

    var rowBarcode = String(cellValue).trim().toLowerCase();
    if (rowBarcode === searchBarcode) {
      var rawPcs = values[i][4];
      var parsedPcs = (rawPcs !== undefined && rawPcs !== null && rawPcs !== '') ? Number(rawPcs) : undefined;
      return response({
        success: true,
        product: {
          barcode: String(values[i][0]).trim(),
          name: String(values[i][1] || 'Unnamed Product').trim(),
          category: String(values[i][2] || 'Default').trim(),
          uom: String(values[i][3] || 'PCS').trim(),
          pcsPerBox: (parsedPcs && !isNaN(parsedPcs) && parsedPcs > 0) ? parsedPcs : undefined
        }
      });
    }
  }

  return response({
    success: false,
    error: 'Barcode ' + barcode + ' not found in sheet "' + sheet.getName() + '"'
  });
}

function getOrCreateStockSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('STOCK_ENTRY');

  if (!sheet) {
    sheet = ss.insertSheet('STOCK_ENTRY');
    sheet.appendRow([
      'Date', 'Barcode', 'Name', 'Category', 'Quantity', 'UOM', 'Type', 'Username', 'Remarks', 'DeviceInfo', 'Location'
    ]);
    sheet.getRange(1, 1, 1, 11).setFontWeight('bold').setBackground('#f3f3f3');
    sheet.setFrozenRows(1);
  }

  return sheet;
}

function normalizeDateIso(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return value.toISOString();
  }
  if (value !== undefined && value !== null && String(value).trim() !== '') {
    var parsed = new Date(value);
    if (!isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
    return String(value);
  }
  return new Date().toISOString();
}

function submitEntry(data) {
  var lock = LockService.getScriptLock();
  var hasLock = lock.tryLock(10000);
  if (!hasLock) {
    return response({ success: false, error: 'Server busy, please retry' });
  }

  try {
    var sheet = getOrCreateStockSheet();
    var timestamp = new Date();
    var entryType = String(data.type || 'IN').trim().toUpperCase();
    if (entryType !== 'IN' && entryType !== 'OUT' && entryType !== 'AUDIT') {
      entryType = 'IN';
    }
    var qty = Number(data.quantity);
    if (isNaN(qty)) qty = 0;

    sheet.appendRow([
      timestamp,
      String(data.barcode || '').trim(),
      String(data.name || '').trim(),
      String(data.category || 'General').trim(),
      qty,
      String(data.uom || 'PCS').trim(),
      entryType,
      String(data.username || '').trim(),
      String(data.remarks || '').trim(),
      String(data.deviceInfo || '').trim(),
      String(data.location || '').trim().toUpperCase()
    ]);

    var newRowNumber = sheet.getLastRow();
    SpreadsheetApp.flush();

    return response({
      success: true,
      id: 'row-' + newRowNumber,
      supportsAllHistory: true,
      serverTime: timestamp.toISOString()
    });
  } finally {
    lock.releaseLock();
  }
}

function getHistory(username) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('STOCK_ENTRY');
  var serverTime = new Date().toISOString();
  if (!sheet) {
    return response({
      success: true,
      history: [],
      totalRows: 0,
      supportsAllHistory: true,
      serverTime: serverTime
    });
  }

  var values = sheet.getDataRange().getValues();
  if (values.length < 2) {
    return response({
      success: true,
      history: [],
      totalRows: 0,
      supportsAllHistory: true,
      serverTime: serverTime
    });
  }

  var targetUser = String(username || '').trim().toLowerCase();
  var includeAll = targetUser === '' || targetUser === 'all' || targetUser === '*';
  var history = [];

  // Read newest -> oldest without any 5-row limit so all users' live stock is accurate
  for (var i = values.length - 1; i >= 1; i--) {
    var row = values[i];
    var barcode = String(row[1] || '').trim();
    var name = String(row[2] || '').trim();
    if (!barcode && !name) continue;

    var rowUser = String(row[7] || '').trim();
    if (!includeAll && rowUser.toLowerCase() !== targetUser) {
      continue;
    }

    var entryType = String(row[6] || 'IN').trim().toUpperCase();
    if (entryType !== 'IN' && entryType !== 'OUT' && entryType !== 'AUDIT') {
      entryType = 'IN';
    }

    var qty = Number(row[4]);
    if (isNaN(qty)) qty = 0;

    history.push({
      id: 'row-' + (i + 1),
      date: normalizeDateIso(row[0]),
      barcode: barcode,
      name: name,
      category: String(row[3] || 'General').trim(),
      quantity: qty,
      uom: String(row[5] || 'PCS').trim(),
      type: entryType,
      username: rowUser,
      remarks: String(row[8] || '').trim(),
      deviceInfo: String(row[9] || '').trim(),
      location: String(row[10] || '').trim().toUpperCase()
    });
  }

  return response({
    success: true,
    history: history,
    totalRows: history.length,
    supportsAllHistory: true,
    serverTime: serverTime
  });
}

function updateLastEntry(data) {
  var lock = LockService.getScriptLock();
  var hasLock = lock.tryLock(10000);
  if (!hasLock) {
    return response({ success: false, error: 'Server busy, please retry' });
  }

  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('STOCK_ENTRY');
    if (!sheet) {
      return response({ success: false, error: 'No entries to update' });
    }

    var lastRow = sheet.getLastRow();
    if (lastRow < 2) {
      return response({ success: false, error: 'No entries to update' });
    }

    var reqUser = String(data.username || '').trim().toLowerCase();
    var targetRow = -1;

    // 1. If exact row ID (e.g. "row-42") is provided, verify ownership and update it
    if (data.id && String(data.id).indexOf('row-') === 0) {
      var candidate = parseInt(String(data.id).slice(4), 10);
      if (!isNaN(candidate) && candidate >= 2 && candidate <= lastRow) {
        var rowOwner = String(sheet.getRange(candidate, 8).getValue() || '').trim().toLowerCase();
        if (rowOwner === reqUser) {
          targetRow = candidate;
        }
      }
    }

    // 2. Otherwise find this user's most recent row (safe when multiple users submit together)
    if (targetRow === -1) {
      var owners = sheet.getRange(2, 8, lastRow - 1, 1).getValues();
      for (var i = owners.length - 1; i >= 0; i--) {
        if (String(owners[i][0] || '').trim().toLowerCase() === reqUser) {
          targetRow = i + 2;
          break;
        }
      }
    }

    if (targetRow === -1) {
      return response({ success: false, error: 'No entry found for your user' });
    }

    var entryType = String(data.type || 'IN').trim().toUpperCase();
    if (entryType !== 'IN' && entryType !== 'OUT' && entryType !== 'AUDIT') {
      entryType = 'IN';
    }
    var qty = Number(data.quantity);
    if (isNaN(qty)) qty = 0;

    sheet.getRange(targetRow, 5).setValue(qty);
    sheet.getRange(targetRow, 7).setValue(entryType);
    sheet.getRange(targetRow, 9).setValue(String(data.remarks || '').trim());
    sheet.getRange(targetRow, 10).setValue(String(data.deviceInfo || '').trim());
    sheet.getRange(targetRow, 11).setValue(String(data.location || '').trim().toUpperCase());

    SpreadsheetApp.flush();

    return response({
      success: true,
      id: 'row-' + targetRow,
      supportsAllHistory: true,
      serverTime: new Date().toISOString()
    });
  } finally {
    lock.releaseLock();
  }
}

function response(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
