/**
 * ============================================================
 * PASPOR LITERASI CIL02 — BACKEND GOOGLE APPS SCRIPT (v2)
 * Pembaruan v2:
 * - Mendukung PIN 4 digit seragam untuk semua guru (GURU_PIN)
 * - Tambah aksi verifyTeacher untuk gerbang PIN saat pilih kelas
 * - Tetap menerima PIN khusus per kelas di Master_Kelas maupun ADMIN_PIN
 * ============================================================
 */

const CONFIG = {
  FOLDER_FOTO_NAME: "Foto_Bukti_Mingguan",
  GROUP_FOTO_BY: "MINGGU", // "MINGGU" (2027-M1) atau "KELAS" (1A, 3C)
  GURU_PIN: "0202",        // PIN 4 digit seragam semua guru kelas (silakan ubah sesuai kesepakatan)
  ADMIN_PIN: "2027",       // PIN 4 digit khusus Tim Perpus (silakan ubah sesuai kesepakatan)
  TIMEZONE: "Asia/Jakarta"
};

const SHEETS = {
  KELAS: "Master_Kelas",
  SISWA: "Master_Siswa",
  LAPORAN: "Laporan_Mingguan",
  BUKU: "Log_Buku_Tamat",
  BAKAT: "Bank_Bakat_Jumat",
  REKAP: "Rekap_Akreditasi"
};

function doGet(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const data = buildDashboardPayload_(ss);
    return jsonResponse_({ ok: true, data: data });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const payload = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const action = payload.action || "submitReport";
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === "verifyAdmin") {
      const valid = String(payload.pin || "").trim() === String(CONFIG.ADMIN_PIN);
      return jsonResponse_({ ok: valid, error: valid ? "" : "PIN Tim Perpus salah." });
    }

    if (action === "verifyTeacher") {
      const kelas = String(payload.kelas || "").trim().toUpperCase();
      const pinInput = String(payload.pin || "").trim();
      const kelasInfo = findKelasInfo_(ss, kelas);
      const valid = isTeacherPinValid_(pinInput, kelasInfo);
      return jsonResponse_({ ok: valid, error: valid ? "" : "PIN Guru salah. Hubungi Tim Perpus jika lupa." });
    }

    if (action === "submitReport") {
      const res = handleSubmitReport_(ss, payload);
      return jsonResponse_(res);
    }

    if (action === "deleteReport") {
      const res = handleDeleteReport_(ss, payload);
      return jsonResponse_(res);
    }

    return jsonResponse_({ ok: false, error: "Aksi tidak dikenali: " + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}

function isTeacherPinValid_(pinInput, kelasInfo) {
  if (!pinInput) return false;
  if (pinInput === String(CONFIG.GURU_PIN)) return true;
  if (pinInput === String(CONFIG.ADMIN_PIN)) return true;
  if (kelasInfo && kelasInfo.pin && pinInput === String(kelasInfo.pin)) return true;
  return false;
}

function handleSubmitReport_(ss, p) {
  const periode = String(p.periode || "").trim();
  const kelas = String(p.kelas || "").trim().toUpperCase();
  const pinInput = String(p.pin || "").trim();

  if (!periode || !kelas) throw new Error("Periode dan Kelas wajib diisi.");

  const kelasInfo = findKelasInfo_(ss, kelas);
  if (!kelasInfo) throw new Error("Kelas " + kelas + " tidak ditemukan di Master_Kelas.");

  if (!isTeacherPinValid_(pinInput, kelasInfo)) {
    throw new Error("PIN Guru salah. Cek kembali PIN 4 digit atau hubungi Tim Perpus.");
  }

  const now = new Date();
  const timestamp = Utilities.formatDate(now, CONFIG.TIMEZONE, "dd/MM/yyyy HH:mm");
  const tanggal = Utilities.formatDate(now, CONFIG.TIMEZONE, "dd/MM/yyyy");
  const idLaporan = periode + "_" + kelas;

  const shLap = getSheet_(ss, SHEETS.LAPORAN);
  const lapRows = shLap.getDataRange().getValues();
  let existingRowIndex = -1;
  let existingPhotoUrl = "";

  for (let i = 1; i < lapRows.length; i++) {
    if (String(lapRows[i][0]).trim() === idLaporan) {
      existingRowIndex = i + 1;
      existingPhotoUrl = String(lapRows[i][9] || "");
      break;
    }
  }

  let photoUrl = p.removePhoto ? "" : existingPhotoUrl;
  if (p.photoBase64) {
    photoUrl = savePhotoToDrive_(ss, periode, kelas, p.photoBase64);
  }

  const daysArr = Array.isArray(p.days) ? p.days : [];
  const newLapRow = [
    idLaporan,
    timestamp,
    periode,
    kelas,
    String(p.teacher || kelasInfo.wali || "").trim(),
    daysArr.join(", "),
    daysArr.length,
    String(p.skipReason || "").trim() || "-",
    Number(p.avgStudents) || 0,
    photoUrl
  ];

  if (existingRowIndex > 0) {
    shLap.getRange(existingRowIndex, 1, 1, newLapRow.length).setValues([newLapRow]);
  } else {
    shLap.appendRow(newLapRow);
  }

  const shBuku = getSheet_(ss, SHEETS.BUKU);
  deleteRowsById_(shBuku, idLaporan);
  const books = Array.isArray(p.books) ? p.books : [];
  const bookRows = books
    .map(b => ({ student: String(b.student || "").trim(), title: String(b.title || "").trim() }))
    .filter(b => b.student || b.title)
    .map(b => [idLaporan, tanggal, periode, kelas, b.student, b.title]);

  if (bookRows.length > 0) {
    shBuku.getRange(shBuku.getLastRow() + 1, 1, bookRows.length, 6).setValues(bookRows);
  }

  const shBakat = getSheet_(ss, SHEETS.BAKAT);
  deleteRowsById_(shBakat, idLaporan);
  const rep = p.rep || {};
  const repName = String(rep.name || "").trim();
  if (repName) {
    const tagsArr = Array.isArray(rep.tags) ? rep.tags : [];
    const isRekom = tagsArr.indexOf("Rekomendasi Lomba") !== -1 ? "Ya" : "Tidak";
    shBakat.appendRow([
      idLaporan, tanggal, periode, kelas, repName,
      String(rep.type || "").trim(),
      String(rep.title || "").trim(),
      tagsArr.join(", "),
      isRekom,
      String(rep.note || "").trim()
    ]);
  }

  return {
    ok: true,
    idLaporan: idLaporan,
    photoUrl: photoUrl,
    message: existingRowIndex > 0
      ? "Laporan Kelas " + kelas + " berhasil diperbarui."
      : "Laporan Kelas " + kelas + " berhasil disimpan."
  };
}

function handleDeleteReport_(ss, p) {
  if (String(p.pin || "").trim() !== String(CONFIG.ADMIN_PIN)) {
    throw new Error("Hapus laporan hanya bisa dilakukan dengan PIN Tim Perpus.");
  }
  const idLaporan = String(p.periode || "").trim() + "_" + String(p.kelas || "").trim().toUpperCase();
  deleteRowsById_(getSheet_(ss, SHEETS.LAPORAN), idLaporan);
  deleteRowsById_(getSheet_(ss, SHEETS.BUKU), idLaporan);
  deleteRowsById_(getSheet_(ss, SHEETS.BAKAT), idLaporan);
  return { ok: true, message: "Laporan " + idLaporan + " berhasil dihapus." };
}

function savePhotoToDrive_(ss, periode, kelas, dataUrl) {
  const rootFolder = getOrCreatePhotoFolder_(ss);
  const subName = CONFIG.GROUP_FOTO_BY === "KELAS" ? ("Kelas_" + kelas) : periode;
  const subIter = rootFolder.getFoldersByName(subName);
  const targetFolder = subIter.hasNext() ? subIter.next() : rootFolder.createFolder(subName);

  let mimeType = "image/jpeg";
  let base64Body = dataUrl;
  const match = String(dataUrl).match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (match) {
    mimeType = match[1];
    base64Body = match[2];
  }

  const ext = mimeType.indexOf("png") !== -1 ? "png" : "jpg";
  const fileName = periode + "_" + kelas + "." + ext;
  const existingFiles = targetFolder.getFilesByName(fileName);
  while (existingFiles.hasNext()) existingFiles.next().setTrashed(true);

  const blob = Utilities.newBlob(Utilities.base64Decode(base64Body), mimeType, fileName);
  const file = targetFolder.createFile(blob);
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
  return "https://drive.google.com/file/d/" + file.getId() + "/view";
}

function getOrCreatePhotoFolder_(ss) {
  const ssFile = DriveApp.getFileById(ss.getId());
  const parents = ssFile.getParents();
  let parentFolder = null;
  if (parents.hasNext()) {
    parentFolder = parents.next();
    const sibling = parentFolder.getFoldersByName(CONFIG.FOLDER_FOTO_NAME);
    if (sibling.hasNext()) return sibling.next();
  }
  const globalSearch = DriveApp.getFoldersByName(CONFIG.FOLDER_FOTO_NAME);
  if (globalSearch.hasNext()) return globalSearch.next();
  return parentFolder
    ? parentFolder.createFolder(CONFIG.FOLDER_FOTO_NAME)
    : DriveApp.createFolder(CONFIG.FOLDER_FOTO_NAME);
}

function buildDashboardPayload_(ss) {
  const kelasValues = getSheet_(ss, SHEETS.KELAS).getDataRange().getValues();
  const classes = [];
  for (let i = 1; i < kelasValues.length; i++) {
    const k = String(kelasValues[i][0] || "").trim();
    if (!k) continue;
    classes.push({
      kelas: k,
      wali: String(kelasValues[i][1] || "").trim(),
      jmlSiswa: Number(kelasValues[i][2]) || 0,
      jenjang: String(kelasValues[i][3] || "").trim()
    });
  }

  const siswaValues = getSheet_(ss, SHEETS.SISWA).getDataRange().getValues();
  const studentsByClass = {};
  for (let i = 1; i < siswaValues.length; i++) {
    const k = String(siswaValues[i][0] || "").trim().toUpperCase();
    const nama = String(siswaValues[i][2] || "").trim();
    if (!k || !nama) continue;
    if (!studentsByClass[k]) studentsByClass[k] = [];
    studentsByClass[k].push({
      absen: siswaValues[i][1],
      nama: nama,
      noInduk: String(siswaValues[i][3] || "").trim()
    });
  }

  const shRekap = getSheet_(ss, SHEETS.REKAP);
  const rekapHeader = shRekap.getRange(1, 1, 1, shRekap.getLastColumn()).getValues()[0];
  const periods = rekapHeader.map(v => String(v || "").trim()).filter(v => /^\d{4}-M\d+$/i.test(v));
  if (periods.length === 0) periods.push("2027-M1");

  const lapValues = getSheet_(ss, SHEETS.LAPORAN).getDataRange().getValues();
  const reports = [];
  for (let i = 1; i < lapValues.length; i++) {
    const id = String(lapValues[i][0] || "").trim();
    if (!id) continue;
    reports.push({
      id: id,
      timestamp: formatCellDate_(lapValues[i][1]),
      periode: String(lapValues[i][2] || "").trim(),
      kelas: String(lapValues[i][3] || "").trim(),
      wali: String(lapValues[i][4] || "").trim(),
      days: String(lapValues[i][5] || "").split(",").map(s => s.trim()).filter(Boolean),
      jmlHari: Number(lapValues[i][6]) || 0,
      skipReason: String(lapValues[i][7] || "").trim(),
      avgStudents: Number(lapValues[i][8]) || 0,
      photoUrl: String(lapValues[i][9] || "").trim()
    });
  }

  const bukuValues = getSheet_(ss, SHEETS.BUKU).getDataRange().getValues();
  const books = [];
  for (let i = 1; i < bukuValues.length; i++) {
    const id = String(bukuValues[i][0] || "").trim();
    if (!id) continue;
    books.push({
      id: id,
      tanggal: formatCellDate_(bukuValues[i][1]),
      periode: String(bukuValues[i][2] || "").trim(),
      kelas: String(bukuValues[i][3] || "").trim(),
      student: String(bukuValues[i][4] || "").trim(),
      title: String(bukuValues[i][5] || "").trim()
    });
  }

  const bakatValues = getSheet_(ss, SHEETS.BAKAT).getDataRange().getValues();
  const talents = [];
  for (let i = 1; i < bakatValues.length; i++) {
    const id = String(bakatValues[i][0] || "").trim();
    if (!id) continue;
    talents.push({
      id: id,
      tanggal: formatCellDate_(bakatValues[i][1]),
      periode: String(bakatValues[i][2] || "").trim(),
      kelas: String(bakatValues[i][3] || "").trim(),
      name: String(bakatValues[i][4] || "").trim(),
      type: String(bakatValues[i][5] || "").trim(),
      title: String(bakatValues[i][6] || "").trim(),
      tags: String(bakatValues[i][7] || "").split(",").map(s => s.trim()).filter(Boolean),
      rekomendasi: String(bakatValues[i][8] || "").trim(),
      note: String(bakatValues[i][9] || "").trim()
    });
  }

  return { periods, classes, studentsByClass, reports, books, talents };
}

function findKelasInfo_(ss, kelas) {
  const rows = getSheet_(ss, SHEETS.KELAS).getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0] || "").trim().toUpperCase() === kelas) {
      return {
        kelas: kelas,
        wali: String(rows[i][1] || "").trim(),
        jmlSiswa: Number(rows[i][2]) || 0,
        jenjang: String(rows[i][3] || "").trim(),
        pin: String(rows[i][4] || "").trim()
      };
    }
  }
  return null;
}

function deleteRowsById_(sheet, idLaporan) {
  const vals = sheet.getDataRange().getValues();
  for (let i = vals.length - 1; i >= 1; i--) {
    if (String(vals[i][0] || "").trim() === idLaporan) sheet.deleteRow(i + 1);
  }
}

function getSheet_(ss, name) {
  const sh = ss.getSheetByName(name);
  if (!sh) throw new Error("Tab '" + name + "' tidak ditemukan.");
  return sh;
}

function formatCellDate_(val) {
  if (val instanceof Date) return Utilities.formatDate(val, CONFIG.TIMEZONE, "dd/MM/yyyy HH:mm");
  return String(val || "").trim();
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function testSetup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const folder = getOrCreatePhotoFolder_(ss);
  const payload = buildDashboardPayload_(ss);
  Logger.log("OK v2! Folder: " + folder.getName() + " | Kelas: " + payload.classes.length);
}
