// Google Apps Script for MathQuest Kids (Toán học cấp 1)
// Supports: Questions, Users (Admin & Student Login), Progress Sync, and Community Feedback.

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'questions';
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  if (action === 'questions') {
    var sheet = ss.getSheetByName('Questions');
    var data = sheet.getDataRange().getValues();
    var headers = data[0];
    var rows = [];
    for (var i = 1; i < data.length; i++) {
      var row = {};
      for (var j = 0; j < headers.length; j++) {
        row[headers[j]] = data[i][j];
      }
      rows.push(row);
    }
    return jsonOut({ ok: true, questions: rows });
  }

  if (action === 'list_users') {
    var uSheet = ss.getSheetByName('Users');
    if (!uSheet) return jsonOut({ ok: true, users: [] });
    var uData = uSheet.getDataRange().getValues();
    var list = [];
    for (var r = 1; r < uData.length; r++) {
      list.push({
        username: String(uData[r][0]),
        password: String(uData[r][1]),
        role: String(uData[r][2] || 'student'),
        student_name: String(uData[r][3] || ''),
        parent_contact: String(uData[r][4] || ''),
        grade: Number(uData[r][5]) || 1,
        avatar: String(uData[r][6] || '🦊'),
        status: String(uData[r][7] || 'active'),
        created_at: String(uData[r][8] || ''),
        notes: String(uData[r][9] || '')
      });
    }
    return jsonOut({ ok: true, users: list });
  }

  if (action === 'login') {
    var uname = String((e && e.parameter && e.parameter.username) || '').trim().toLowerCase();
    var pass = String((e && e.parameter && e.parameter.password) || '');
    var uSheet = ss.getSheetByName('Users');
    if (!uSheet) return jsonOut({ ok: false, error: 'Users sheet not found' });
    var uData = uSheet.getDataRange().getValues();
    for (var r = 1; r < uData.length; r++) {
      if (String(uData[r][0]).trim().toLowerCase() === uname && String(uData[r][1]) === pass) {
        if (String(uData[r][7]).trim().toLowerCase() !== 'active') {
          return jsonOut({ ok: false, error: 'Tài khoản đang tạm khóa / Account locked' });
        }
        var userObj = {
          username: String(uData[r][0]).trim(),
          role: String(uData[r][2] || 'student'),
          student_name: String(uData[r][3] || 'Bé Yêu'),
          parent_contact: String(uData[r][4] || ''),
          grade: Number(uData[r][5]) || 1,
          avatar: String(uData[r][6] || '🦊')
        };
        // Also fetch saved progress if any
        var pSheet = ss.getSheetByName('Progress');
        var progress = null;
        if (pSheet) {
          var pData = pSheet.getDataRange().getValues();
          for (var p = 1; p < pData.length; p++) {
            if (String(pData[p][1]).trim() === userObj.student_name) {
              progress = {
                stars: Number(pData[p][3]) || 0,
                streak: Number(pData[p][4]) || 1,
                last_study_date: pData[p][5] || '',
                questions_solved: Number(pData[p][6]) || 0,
                stage_progress: JSON.parse(pData[p][8] || '{}')
              };
              break;
            }
          }
        }
        return jsonOut({ ok: true, user: userObj, progress: progress });
      }
    }
    return jsonOut({ ok: false, error: 'Sai tên đăng nhập hoặc mật khẩu / Invalid credentials' });
  }

  return jsonOut({ ok: false, error: 'Unknown action' });
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents);
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (body.action === 'create_user') {
      var uSheet = ss.getSheetByName('Users');
      if (!uSheet) uSheet = ss.insertSheet('Users');
      uSheet.appendRow([
        String(body.username || '').trim(),
        String(body.password || ''),
        body.role || 'student',
        body.student_name || 'Bé Yêu',
        body.parent_contact || '',
        Number(body.grade) || 1,
        body.avatar || '🦊',
        'active',
        new Date().toISOString().slice(0, 10),
        body.notes || ''
      ]);
      return jsonOut({ ok: true });
    }

    if (body.action === 'toggle_user') {
      var uSheet = ss.getSheetByName('Users');
      if (!uSheet) return jsonOut({ ok: false });
      var uData = uSheet.getDataRange().getValues();
      var target = String(body.username || '').trim().toLowerCase();
      for (var r = 1; r < uData.length; r++) {
        if (String(uData[r][0]).trim().toLowerCase() === target) {
          var nextStatus = String(uData[r][7]).trim() === 'active' ? 'locked' : 'active';
          uSheet.getRange(r + 1, 8).setValue(nextStatus);
          return jsonOut({ ok: true, status: nextStatus });
        }
      }
      return jsonOut({ ok: false, error: 'User not found' });
    }

    if (body.action === 'feedback') {
      var fSheet = ss.getSheetByName('Feedback');
      if (!fSheet) fSheet = ss.insertSheet('Feedback');
      fSheet.appendRow([
        new Date().toISOString(),
        body.type || 'Góp ý',
        body.sender_name || 'Phụ huynh',
        body.contact || '',
        body.grade || '',
        body.message || ''
      ]);
      return jsonOut({ ok: true });
    }

    // Default: save student progress
    var pSheet = ss.getSheetByName('Progress');
    if (!pSheet) pSheet = ss.insertSheet('Progress');
    var pData = pSheet.getDataRange().getValues();
    var name = String(body.student_name || 'Bé Yêu').trim();
    var rowValues = [
      new Date().toISOString(),
      name,
      body.avatar || '🦊',
      Number(body.stars) || 0,
      Number(body.streak) || 1,
      body.last_study_date || '',
      Number(body.questions_solved) || 0,
      Number(body.stages_cleared) || 0,
      JSON.stringify(body.stage_progress || {})
    ];

    var foundRow = -1;
    for (var r = 1; r < pData.length; r++) {
      if (String(pData[r][1]).trim() === name) {
        foundRow = r + 1;
        break;
      }
    }

    if (foundRow > 0) {
      pSheet.getRange(foundRow, 1, 1, rowValues.length).setValues([rowValues]);
    } else {
      pSheet.appendRow(rowValues);
    }

    return jsonOut({ ok: true });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}
