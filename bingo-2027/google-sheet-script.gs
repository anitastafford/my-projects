/**
 * Bingo 2027 sign-ups: saves each postcard as a row in this Google Sheet.
 * Paste into Extensions > Apps Script, then deploy as a web app.
 * @OnlyCurrentDoc
 */
var HEADINGS = ['Sent', 'First name', 'Book 1', 'Book 2', 'Book 3', 'Movie 1', 'Movie 2', 'Movie 3', 'Postcard ID', 'Song 1', 'Song 2', 'Song 3'];
var FIELDS = ['first', 'book1', 'book2', 'book3', 'movie1', 'movie2', 'movie3'];
var SONGS = ['song1', 'song2', 'song3']; // after the ID, so rows saved before songs were added still line up
var ID_COLUMN = HEADINGS.indexOf('Postcard ID') + 1;

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    var data = JSON.parse(e.postData.contents);
    var id = clean(data.id);
    var answers = FIELDS.map(function (f) { return clean(data[f]); });
    var songs = SONGS.map(function (f) { return clean(data[f]); });
    if (!id || answers.indexOf('') !== -1) return reply({ ok: false, error: 'incomplete' });

    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADINGS);
      sheet.setFrozenRows(1);
    } else if (sheet.getRange(1, HEADINGS.length).getValue() === '') {
      sheet.getRange(1, 1, 1, HEADINGS.length).setValues([HEADINGS]); // adds the song headings to an older sheet
    }

    // The same postcard sent again (a retry or a changed answer) replaces its own row.
    var last = sheet.getLastRow(), row = last + 1;
    if (last > 1) {
      var ids = sheet.getRange(2, ID_COLUMN, last - 1, 1).getValues();
      for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) row = i + 2;
    }
    if (row > 500) return reply({ ok: false, error: 'full' });

    sheet.getRange(row, 1).setValue(new Date());
    // Plain text, so a title like 1984 or 1917 stays exactly as typed.
    sheet.getRange(row, 2, 1, HEADINGS.length - 1).setNumberFormat('@').setValues([answers.concat(id, songs)]);
    SpreadsheetApp.flush();
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: 'failed' });
  } finally {
    lock.releaseLock();
  }
}

function clean(value) {
  var text = String(value == null ? '' : value).trim().slice(0, 200);
  return text.charAt(0) === '=' ? ' ' + text : text; // never let an answer run as a formula
}

function reply(result) {
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}
