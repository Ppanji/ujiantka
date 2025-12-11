
/**
 * KONFIGURASI NAMA SHEET
 */
const SHEET_EXAMS = 'Exams';
const SHEET_ATTEMPTS = 'Attempts';
const SHEET_LIVE = 'LiveProgress';
const SHEET_USERS = 'Users';     // Untuk Guru / Admin
const SHEET_STUDENTS = 'Students'; // Untuk Siswa (username, password, name, classId)
const SHEET_CONFIG = 'Config';     // Konfigurasi aplikasi (appName, schoolName)

/**
 * STRUKTUR HEADER KOLOM
 */
const HEADERS = {
  [SHEET_EXAMS]: ['id', 'title', 'classGrade', 'date', 'startTime', 'endTime', 'durationMinutes', 'token', 'status', 'questions', 'areResultsPublished', 'randomizeQuestions', 'randomizeOptions'],
  [SHEET_ATTEMPTS]: ['examId', 'studentName', 'answers', 'score', 'submittedAt', 'violationCount'],
  [SHEET_LIVE]: ['examId', 'studentName', 'answeredCount', 'totalQuestions', 'lastActive', 'status', 'violationCount'],
  [SHEET_USERS]: ['username', 'password', 'name', 'role'],
  [SHEET_STUDENTS]: ['username', 'password', 'name', 'classId']
};

/**
 * ENTRY POINT: GET REQUEST
 */
function doGet(e) {
  const action = e.parameter.action;
  
  try {
    if (action === 'GET_EXAMS') {
      const data = getSheetData(SHEET_EXAMS);
      const parsedData = data.map(item => {
        // Parse questions safely
        let questions = [];
        if (item.questions) {
          try {
            const parsed = JSON.parse(item.questions);
            questions = Array.isArray(parsed) ? parsed : [];
          } catch (e) {
            questions = [];
          }
        }
        
        return {
          ...item,
          id: String(item.id || ''),
          title: String(item.title || ''),
          classGrade: String(item.classGrade || ''),
          date: String(item.date || ''),
          startTime: String(item.startTime || ''),
          endTime: String(item.endTime || ''),
          token: String(item.token || ''),
          status: String(item.status || 'DRAFT'),
          questions: questions,
          durationMinutes: Number(item.durationMinutes || 0),
          areResultsPublished: parseBoolean(item.areResultsPublished),
          randomizeQuestions: parseBoolean(item.randomizeQuestions),
          randomizeOptions: parseBoolean(item.randomizeOptions)
        };
      });
      return responseJSON({ success: true, data: parsedData });
    }
    
    if (action === 'GET_ATTEMPTS') {
      const data = getSheetData(SHEET_ATTEMPTS);
      const parsedData = data.map(item => {
        // Parse answers safely
        let answers = {};
        if (item.answers) {
          try {
            const parsed = JSON.parse(item.answers);
            answers = typeof parsed === 'object' && parsed !== null ? parsed : {};
          } catch (e) {
            answers = {};
          }
        }
        
        return {
          ...item,
          examId: String(item.examId || ''),
          studentName: String(item.studentName || ''),
          answers: answers,
          score: Number(item.score || 0),
          isSubmitted: true, // All attempts in database are submitted
          submittedAt: String(item.submittedAt || ''),
          violationCount: Number(item.violationCount || 0)
        };
      });
      return responseJSON({ success: true, data: parsedData });
    }

    if (action === 'GET_LIVE_PROGRESS') {
      const data = getSheetData(SHEET_LIVE);
      const parsedData = data.map(item => ({
        ...item,
        examId: String(item.examId),
        answeredCount: Number(item.answeredCount || 0),
        totalQuestions: Number(item.totalQuestions || 0),
        violationCount: Number(item.violationCount || 0),
        status: String(item.status || 'WORKING'),
        lastActive: String(item.lastActive || new Date().toISOString())
      }));
      return responseJSON({ success: true, data: parsedData });
    }

    if (action === 'GET_CLASS_IDS') {
      const students = getSheetData(SHEET_STUDENTS);
      // Get unique classIds, filter out empty/null values, and sort
      const classIds = [...new Set(students.map(s => String(s.classId || '').trim()).filter(c => c !== ''))].sort();
      return responseJSON({ success: true, data: classIds });
    }

    if (action === 'GET_CONFIG') {
      const config = getConfig();
      return responseJSON({ success: true, data: config });
    }

    return responseJSON({ success: false, message: 'Invalid action' });

  } catch (err) {
    return responseJSON({ success: false, message: err.toString() });
  }
}

function parseBoolean(val) {
  return String(val).toUpperCase() === 'TRUE' || val === true;
}

/**
 * Input validation & sanitization helpers
 */
function sanitizeString(input, maxLength = 1000) {
  if (typeof input !== 'string') return '';
  return String(input).trim().substring(0, maxLength);
}

function validateId(id) {
  if (!id || typeof id !== 'string') return false;
  const sanitized = sanitizeString(id, 100);
  // Allow alphanumeric, dash, underscore
  return /^[a-zA-Z0-9_-]+$/.test(sanitized);
}

function validateUsername(username) {
  if (!username || typeof username !== 'string') return false;
  const sanitized = sanitizeString(username, 50);
  return sanitized.length >= 3 && sanitized.length <= 50 && /^[a-zA-Z0-9_]+$/.test(sanitized);
}

function validatePassword(password) {
  if (!password || typeof password !== 'string') return false;
  return password.length >= 3 && password.length <= 200;
}

function validateExamData(examData) {
  if (!examData || typeof examData !== 'object') return false;
  
  // Required fields
  if (!examData.title || typeof examData.title !== 'string') return false;
  if (sanitizeString(examData.title, 200).length === 0) return false;
  
  // Validate ID if present
  if (examData.id && !validateId(examData.id)) return false;
  
  // Validate token
  if (examData.token && typeof examData.token === 'string') {
    const token = sanitizeString(examData.token, 50);
    if (token.length > 0 && !/^[A-Z0-9]+$/.test(token)) return false;
  }
  
  // Validate duration
  if (examData.durationMinutes !== undefined) {
    const duration = Number(examData.durationMinutes);
    if (isNaN(duration) || duration < 1 || duration > 600) return false;
  }
  
  return true;
}

/**
 * ENTRY POINT: POST REQUEST
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  
  try {
    lock.waitLock(30000); 
  } catch (e) {
    return responseJSON({ 
      success: false, 
      message: 'Server sibuk. Coba lagi.' 
    });
  }

  try {
    initializeSheet(); 

    // Parse and validate request
    let params;
    try {
      params = JSON.parse(e.postData.contents);
    } catch (parseErr) {
      return responseJSON({ success: false, message: 'Invalid request format' });
    }
    
    if (!params || typeof params !== 'object') {
      return responseJSON({ success: false, message: 'Invalid request' });
    }
    
    const action = sanitizeString(params.action || '', 50);
    const payload = params.data || {};

    if (!action) {
      return responseJSON({ success: false, message: 'Action required' });
    }

    // Input validation per action
    if (action === 'LOGIN') {
      if (!validateUsername(payload.username) || !validatePassword(payload.password)) {
        return responseJSON({ success: false, message: 'Username/Password salah.' });
      }
      const user = authenticateUser(payload.username, payload.password);
      if (user) {
        return responseJSON({ success: true, data: user });
      } else {
        return responseJSON({ success: false, message: 'Username/Password salah.' });
      }
    }

    if (action === 'SAVE_EXAM') {
      if (!validateExamData(payload)) {
        return responseJSON({ success: false, message: 'Invalid exam data' });
      }
      try {
        saveExam(payload);
        return responseJSON({ success: true, message: 'Exam saved', data: payload });
      } catch (err) {
        return responseJSON({ success: false, message: 'Error saving exam: ' + err.toString() });
      }
    }

    if (action === 'DELETE_EXAM') {
      if (!validateId(payload.id)) {
        return responseJSON({ success: false, message: 'Invalid exam ID' });
      }
      deleteRowById(SHEET_EXAMS, payload.id);
      return responseJSON({ success: true, message: 'Exam deleted' });
    }

    if (action === 'SUBMIT_ATTEMPT') {
      if (!validateId(payload.examId) || !sanitizeString(payload.studentName || '', 100)) {
        return responseJSON({ success: false, message: 'Invalid attempt data' });
      }
      appendRow(SHEET_ATTEMPTS, {
        examId: sanitizeString(payload.examId, 100),
        studentName: sanitizeString(payload.studentName || '', 100),
        answers: JSON.stringify(payload.answers || {}),
        score: Math.max(0, Math.min(100, Number(payload.score || 0))),
        submittedAt: String(payload.submittedAt || new Date().toISOString()),
        violationCount: Math.max(0, Math.min(100, Number(payload.violationCount || 0)))
      });
      return responseJSON({ success: true, message: 'Attempt submitted' });
    }
    
    if (action === 'UPDATE_SCORE') {
      if (!validateId(payload.examId) || !sanitizeString(payload.studentName || '', 100)) {
        return responseJSON({ success: false, message: 'Invalid score update data' });
      }
      const newScore = Math.max(0, Math.min(100, Number(payload.newScore || 0)));
      updateStudentScore(payload.examId, payload.studentName, newScore);
      return responseJSON({ success: true, message: 'Score updated' });
    }

    if (action === 'UPDATE_PROGRESS') {
      if (!validateId(payload.examId) || !sanitizeString(payload.studentName || '', 100)) {
        return responseJSON({ success: false, message: 'Invalid progress data' });
      }
      updateLiveProgress(payload);
      return responseJSON({ success: true, message: 'Progress updated' });
    }

    if (action === 'RESET_STUDENT_ATTEMPT') {
      if (!validateId(payload.examId) || !sanitizeString(payload.studentName || '', 100)) {
        return responseJSON({ success: false, message: 'Invalid reset data' });
      }
      resetStudentAttempt(payload.examId, payload.studentName);
      return responseJSON({ success: true, message: 'Student reset successful' });
    }

    if (action === 'RESET_SYSTEM') {
      // Only allow if explicitly requested (no validation needed, but log it)
      clearSheetContent(SHEET_EXAMS);
      clearSheetContent(SHEET_ATTEMPTS);
      clearSheetContent(SHEET_LIVE);
      return responseJSON({ success: true, message: 'System reset' });
    }

    if (action === 'UPLOAD_IMAGE') {
      if (!payload.base64Data || typeof payload.base64Data !== 'string') {
        return responseJSON({ success: false, message: 'Invalid image data' });
      }
      if (!payload.fileName || typeof payload.fileName !== 'string') {
        return responseJSON({ success: false, message: 'Invalid filename' });
      }
      const fileName = sanitizeString(payload.fileName, 100);
      // Validate filename extension
      if (!/\.(jpg|jpeg|png|gif|webp)$/i.test(fileName)) {
        return responseJSON({ success: false, message: 'Invalid file type' });
      }
      const url = saveImageToDrive(payload.base64Data, fileName);
      return responseJSON({ success: true, data: { url } });
    }

    return responseJSON({ success: false, message: 'Invalid action' });

  } catch (err) {
    // Don't expose internal error details
    return responseJSON({ success: false, message: 'Server error occurred' });
  } finally {
    lock.releaseLock();
  }
}

/**
 * HELPER: Save Image
 */
function saveImageToDrive(base64Data, fileName) {
  const FOLDER_NAME = "IPA_EXAM_ASSETS";
  const folders = DriveApp.getFoldersByName(FOLDER_NAME);
  let folder;
  if (folders.hasNext()) {
    folder = folders.next();
  } else {
    folder = DriveApp.createFolder(FOLDER_NAME);
    folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  }

  const splitData = base64Data.split(',');
  const contentType = splitData[0].split(':')[1].split(';')[0];
  const bytes = Utilities.base64Decode(splitData[1]);
  const blob = Utilities.newBlob(bytes, contentType, fileName);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return "https://lh3.googleusercontent.com/d/" + file.getId();
}

/**
 * CORE DATABASE FUNCTIONS
 */

function initializeSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetNames = [SHEET_EXAMS, SHEET_ATTEMPTS, SHEET_LIVE, SHEET_USERS, SHEET_STUDENTS];

  sheetNames.forEach(name => {
    let sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
    }
    const definedHeaders = HEADERS[name];
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(definedHeaders);
      if (name === SHEET_USERS) {
        // Hash default password
        const hashedAdminPassword = hashPassword('admin123');
        sheet.appendRow(['admin', hashedAdminPassword, 'Pak Guru', 'GURU']);
      }
      if (name === SHEET_STUDENTS) {
        // Hash default password
        const hashedStudentPassword = hashPassword('siswa123');
        sheet.appendRow(['siswa1', hashedStudentPassword, 'Budi Santoso', 'VIII A']);
      }
    }
  });
}

function getSheetData(sheetName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];

  const rows = sheet.getDataRange().getValues();
  if (rows.length < 2) return [];

  const headers = rows[0]; 
  const data = rows.slice(1);

  return data.map(row => {
    let obj = {};
    headers.forEach((header, index) => {
      const key = String(header).trim();
      obj[key] = (index < row.length) ? row[index] : "";
    });
    return obj;
  });
}

/**
 * Hash password menggunakan SHA-256
 * Note: Untuk migrasi, password lama (plain text) akan tetap bisa login
 * Setelah user login pertama kali, password akan di-hash otomatis
 */
function hashPassword(password) {
  if (!password) return '';
  const rawHash = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(password),
    Utilities.Charset.UTF_8
  );
  return rawHash.map(function(byte) {
    return ('0' + (byte & 0xFF).toString(16)).slice(-2);
  }).join('');
}

/**
 * Verify password (support both hashed and plain text for migration)
 */
function verifyPassword(inputPassword, storedPassword) {
  if (!inputPassword || !storedPassword) return false;
  
  // Check if stored password is hashed (64 chars for SHA-256 hex)
  if (storedPassword.length === 64) {
    // Compare hashed passwords
    return hashPassword(inputPassword) === storedPassword;
  } else {
    // Legacy: plain text comparison (for migration)
    return String(inputPassword).trim() === String(storedPassword).trim();
  }
}

/**
 * Update password to hashed version (for migration)
 */
function updatePasswordToHash(sheetName, username, newHashedPassword) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet) return false;
    
    const data = sheet.getDataRange().getValues();
    const headers = data[0];
    const usernameCol = headers.indexOf('username');
    const passwordCol = headers.indexOf('password');
    
    if (usernameCol < 0 || passwordCol < 0) return false;
    
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][usernameCol]).trim() === String(username).trim()) {
        sheet.getRange(i + 1, passwordCol + 1).setValue(newHashedPassword);
        return true;
      }
    }
    return false;
  } catch (e) {
    return false;
  }
}

function authenticateUser(username, password) {
  const trimmedUsername = String(username || '').trim();
  const trimmedPassword = String(password || '').trim();
  
  // Input validation
  if (!trimmedUsername || !trimmedPassword) {
    return null;
  }
  
  // Sanitize: prevent injection attempts
  if (trimmedUsername.length > 100 || trimmedPassword.length > 200) {
    return null;
  }
  
  const users = getSheetData(SHEET_USERS);
  const foundUser = users.find(u => String(u.username).trim() === trimmedUsername);
  
  if (foundUser) {
    const passwordMatch = verifyPassword(trimmedPassword, String(foundUser.password || ''));
    if (passwordMatch) {
      // Auto-migrate: if password was plain text, hash it now
      if (String(foundUser.password).length !== 64) {
        const hashedPassword = hashPassword(trimmedPassword);
        updatePasswordToHash(SHEET_USERS, trimmedUsername, hashedPassword);
      }
      return { username: foundUser.username, name: foundUser.name, role: 'GURU' };
    }
  }

  const students = getSheetData(SHEET_STUDENTS);
  const foundStudent = students.find(s => String(s.username).trim() === trimmedUsername);
  
  if (foundStudent) {
    const passwordMatch = verifyPassword(trimmedPassword, String(foundStudent.password || ''));
    if (passwordMatch) {
      // Auto-migrate: if password was plain text, hash it now
      if (String(foundStudent.password).length !== 64) {
        const hashedPassword = hashPassword(trimmedPassword);
        updatePasswordToHash(SHEET_STUDENTS, trimmedUsername, hashedPassword);
      }
      return { username: foundStudent.username, name: foundStudent.name, role: 'SISWA', classId: foundStudent.classId };
    }
  }

  return null;
}

function saveExam(examData) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_EXAMS);
  
  // Ensure sheet exists and has headers
  if (!sheet) {
    throw new Error('Sheet Exams tidak ditemukan');
  }
  
  const data = sheet.getDataRange().getValues();
  
  // If sheet is empty, initialize headers
  if (data.length === 0 || !data[0] || data[0].length === 0) {
    const headers = HEADERS[SHEET_EXAMS];
    sheet.appendRow(headers);
    data.push(headers);
  }
  
  const headers = data[0];
  
  // Validate that we have the expected headers
  if (!headers || headers.length === 0) {
    throw new Error('Headers tidak ditemukan di sheet Exams');
  }

  // Map data according to current headers
  const rowData = headers.map(key => {
    if (key === 'questions') {
      // Ensure questions is always an array and stringify it
      return JSON.stringify(examData.questions || []);
    }
    if (['randomizeQuestions', 'randomizeOptions', 'areResultsPublished'].includes(key)) {
      // Handle boolean values properly (true/false/undefined)
      return examData[key] === true || examData[key] === 'true';
    }
    // Handle durationMinutes as number
    if (key === 'durationMinutes') {
      return Number(examData[key] || 0);
    }
    // Return value or empty string for other fields
    return examData[key] !== undefined && examData[key] !== null ? String(examData[key]) : ""; 
  });

  // Find ID column index (usually 0, but safest to find)
  let idIndex = headers.indexOf('id');
  if (idIndex === -1) idIndex = 0; // Fallback

  // Get fresh data after potential header initialization
  const currentData = sheet.getDataRange().getValues();
  let rowIndex = -1;
  
  // Start from row 1 (skip header row 0)
  for (let i = 1; i < currentData.length; i++) {
    if (String(currentData[i][idIndex]) == String(examData.id)) {
      rowIndex = i + 1; // +1 because sheet rows are 1-indexed
      break;
    }
  }

  if (rowIndex > 0) {
    // Update existing row
    sheet.getRange(rowIndex, 1, 1, rowData.length).setValues([rowData]);
  } else {
    // Append new row
    sheet.appendRow(rowData);
  }
}

function deleteRowById(sheetName, id) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  const data = sheet.getDataRange().getValues();
  // Delete by ID in first column
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) == String(id)) {
      sheet.deleteRow(i + 1);
      break;
    }
  }
}

/**
 * RESET ATTEMPT - BRUTE FORCE METHOD
 * Ignore headers, target columns 0 (ExamID) and 1 (StudentName) directly.
 */
function resetStudentAttempt(examId, studentName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  
  // Normalize Inputs
  const targetExamId = String(examId).toLowerCase().trim();
  const targetStudentName = String(studentName).toLowerCase().trim();
  
  // Define sheets to clean
  const targets = [SHEET_ATTEMPTS, SHEET_LIVE];

  targets.forEach(sheetName => {
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet) return;

    const data = sheet.getDataRange().getValues();
    if (data.length <= 1) return; // Empty sheet

    // Loop backwards to allow deletion
    for (let i = data.length - 1; i >= 1; i--) {
      // FORCE CHECK COLUMN 0 AND 1
      // Column A is always ExamID, Column B is always StudentName in this app structure
      const rowExamId = String(data[i][0] || "").toLowerCase().trim();
      const rowName = String(data[i][1] || "").toLowerCase().trim();

      // Debug check (will appear in your Apps Script executions)
      if (rowExamId === targetExamId && rowName === targetStudentName) {
        sheet.deleteRow(i + 1);
      }
    }
  });
}

function appendRow(sheetName, dataObj) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  const currentHeaders = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const rowData = currentHeaders.map(key => {
    const value = dataObj[key];
    // Handle undefined/null values
    if (value === undefined || value === null) return "";
    // Return value as-is (already formatted by caller)
    return value;
  });
  sheet.appendRow(rowData);
}

function updateLiveProgress(progressData) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_LIVE);
  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  
  // Map data according to headers with proper type conversion
  const rowData = headers.map(key => {
    if (key === 'examId') return String(progressData.examId || '');
    if (key === 'studentName') return String(progressData.studentName || '');
    if (key === 'answeredCount') return Number(progressData.answeredCount || 0);
    if (key === 'totalQuestions') return Number(progressData.totalQuestions || 0);
    if (key === 'violationCount') return Number(progressData.violationCount || 0);
    if (key === 'status') return String(progressData.status || 'WORKING');
    if (key === 'lastActive') return String(progressData.lastActive || new Date().toISOString());
    return progressData[key] !== undefined ? progressData[key] : "";
  });
  
  // Force check columns 0 and 1 for matching
  let rowIndex = -1;
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][0]) == String(progressData.examId) && 
        String(data[i][1]).toLowerCase().trim() === String(progressData.studentName).toLowerCase().trim()) {
      rowIndex = i + 1;
      break;
    }
  }

  if (rowIndex > 0) {
    sheet.getRange(rowIndex, 1, 1, rowData.length).setValues([rowData]);
  } else {
    sheet.appendRow(rowData);
  }
}

function updateStudentScore(examId, studentName, newScore) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_ATTEMPTS);
  const data = sheet.getDataRange().getValues();
  const headers = data[0];

  const idxScore = headers.indexOf('score');
  if (idxScore === -1) return;

  for (let i = 1; i < data.length; i++) {
    // Force check columns 0 and 1
    if (String(data[i][0]) == String(examId) && 
        String(data[i][1]).toLowerCase().trim() === String(studentName).toLowerCase().trim()) {
      sheet.getRange(i + 1, idxScore + 1).setValue(newScore);
      break;
    }
  }
}

function clearSheetContent(sheetName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) sheet.deleteRows(2, lastRow - 1);
}

function responseJSON(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

/**
 * Get or initialize Config sheet
 * Returns config object with appName and schoolName
 */
function getConfig() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_CONFIG);
  
  // Create sheet if doesn't exist
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_CONFIG);
    sheet.appendRow(['key', 'value']);
    sheet.appendRow(['appName', 'IPA Exam Room']);
    sheet.appendRow(['schoolName', 'SMP PGII 1 Bandung']);
  }
  
  // Get data
  const data = sheet.getDataRange().getValues();
  
  if (data.length < 2) {
    // Initialize with defaults
    if (data.length === 0) {
      sheet.appendRow(['key', 'value']);
    }
    const hasAppName = data.some(row => String(row[0] || '').trim().toLowerCase() === 'appname');
    const hasSchoolName = data.some(row => String(row[0] || '').trim().toLowerCase() === 'schoolname');
    
    if (!hasAppName) {
      sheet.appendRow(['appName', 'IPA Exam Room']);
    }
    if (!hasSchoolName) {
      sheet.appendRow(['schoolName', 'SMP PGII 1 Bandung']);
    }
    // Re-fetch after initialization
    const newData = sheet.getDataRange().getValues();
    return parseConfigData(newData);
  }
  
  return parseConfigData(data);
}

/**
 * Parse config data from sheet rows
 */
function parseConfigData(data) {
  const config = {
    appName: 'IPA Exam Room',
    schoolName: 'SMP PGII 1 Bandung'
  };
  
  // Skip header row (index 0)
  for (let i = 1; i < data.length; i++) {
    const key = String(data[i][0] || '').trim().toLowerCase();
    const value = String(data[i][1] || '').trim();
    
    // Case-insensitive key matching
    if (key === 'appname' && value) {
      config.appName = value;
    } else if (key === 'schoolname' && value) {
      config.schoolName = value;
    }
  }
  
  return config;
}
