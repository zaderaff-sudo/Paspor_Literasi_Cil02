/**
 * ============================================================
 * GURU.JS — LOGIKA PINTU DEPAN 18 GURU KELAS (index.html)
 * ============================================================
 */

const CFG = window.APP_CONFIG;
const SESSION_PIN_KEY = "cil02_guru_pin_session";

window.SyncAwan = {
  show(title = "Menyinkronkan Data...", desc = "Mengambil data terbaru SDN Cililitan 02") {
    const el = document.getElementById("syncAwanOverlay");
    if (!el) return;
    const t = document.getElementById("syncAwanTitle");
    const d = document.getElementById("syncAwanDesc");
    if (t) t.textContent = title;
    if (d) d.textContent = desc;
    el.setAttribute("aria-busy", "true");
    el.classList.remove("is-hidden");
  },
  hide() {
    const el = document.getElementById("syncAwanOverlay");
    if (!el) return;
    el.setAttribute("aria-busy", "false");
    el.classList.add("is-hidden");
  }
};

const DEFAULT_SVGS = {
  jumat: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z" fill="#f59e0b" stroke="#92400e" stroke-width="1.8"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8" stroke="#92400e" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  hari: `<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="18" height="17" rx="3" fill="#dbeafe" stroke="#1d4ed8" stroke-width="1.8"/><path d="M3 9h18M8 2v4M16 2v4" stroke="#1d4ed8" stroke-width="1.8" stroke-linecap="round"/><path d="M8.5 14.5l2.2 2.2 4.8-4.8" stroke="#16a34a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  kamera: `<svg viewBox="0 0 24 24" fill="none"><path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Z" fill="#dbeafe" stroke="#1d4ed8" stroke-width="1.8"/><circle cx="12" cy="13" r="3.5" fill="#ffffff" stroke="#1d4ed8" stroke-width="1.8"/></svg>`,
  buku: `<svg viewBox="0 0 24 24" fill="none"><path d="M2 6.5C2 5.4 2.9 4.5 4 4.5H9.5C10.9 4.5 12 5.6 12 7V19.5C12 18.4 11.1 17.5 10 17.5H4C2.9 17.5 2 16.6 2 15.5V6.5Z" fill="#93c5fd" stroke="#1d4ed8" stroke-width="1.7"/><path d="M22 6.5C22 5.4 21.1 4.5 20 4.5H14.5C13.1 4.5 12 5.6 12 7V19.5C12 18.4 12.9 17.5 14 17.5H20C21.1 17.5 22 16.6 22 15.5V6.5Z" fill="#fde047" stroke="#b45309" stroke-width="1.7"/></svg>`,
  panggung: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 2.5l2.8 5.7 6.3.9-4.5 4.4 1.1 6.2L12 16.8l-5.7 2.9 1.1-6.2-4.5-4.4 6.3-.9L12 2.5Z" fill="#fde047" stroke="#b45309" stroke-width="1.8" stroke-linejoin="round"/></svg>`
};

let appState = {
  loaded: false,
  periods: ["2027-M1"],
  classes: [],
  studentsByClass: {},
  reports: [],
  books: [],
  talents: []
};

let isFirstLoad = true;
let selectedClass = null;
let verifiedPin = sessionStorage.getItem(SESSION_PIN_KEY) || "";
let currentStep = 1;

// Draft isian form wizard kelas yang sedang dibuka
let formDraft = {
  photoBase64: "",
  existingPhotoUrl: "",
  removePhoto: false,
  books: [],
  hasRep: false,
  repType: "",
  repTags: []
};

/* ============================================================
 * INISIALISASI ASET & TEKS DARI CONFIG
 * ============================================================ */
function initBranding() {
  document.getElementById("appTitle").textContent = CFG.APP_TITLE;
  document.getElementById("appSubtitle").textContent = `${CFG.SCHOOL_NAME} • Laporan Mingguan Guru Kelas`;
  document.getElementById("appLogo").src = CFG.ASSETS.LOGO_SEKOLAH;

  renderIcon("iconJumatSlot", CFG.ASSETS.ICON_JUMAT, DEFAULT_SVGS.jumat);
  renderIcon("iconHariSlot", CFG.ASSETS.ICON_HARI, DEFAULT_SVGS.hari);
  renderIcon("iconKameraSlot", CFG.ASSETS.ICON_KAMERA, DEFAULT_SVGS.kamera);
  renderIcon("iconBukuSlot", CFG.ASSETS.ICON_BUKU, DEFAULT_SVGS.buku);
  renderIcon("iconPanggungSlot", CFG.ASSETS.ICON_PANGGUNG, DEFAULT_SVGS.panggung);

  // Render chip cepat alasan hari kosong
  document.getElementById("quickSkipChips").innerHTML = CFG.QUICK_SKIP_REASONS
    .map(r => `<button type="button" class="quick-chip" onclick="pickSkipReason(this, '${esc(r)}')">${esc(r)}</button>`)
    .join("");

  // Render tombol jenis penampilan Jumat
  document.getElementById("repTypeGrid").innerHTML = CFG.REP_TYPES
    .map(t => `
      <button type="button" class="rep-type-btn" data-type="${esc(t.value)}" onclick="selectRepType('${esc(t.value)}')">
        <strong>${esc(t.label)}</strong>
        <span>${esc(t.desc)}</span>
      </button>
    `).join("");

  // Render chip tag bakat
  document.getElementById("talentTagsGrid").innerHTML = CFG.TALENT_TAGS
    .map(tag => `
      <button type="button" class="quick-chip" data-tag="${esc(tag)}" onclick="toggleTalentTag('${esc(tag)}')">
        ${tag === "Rekomendasi Lomba" ? "★ " : ""}${esc(tag)}
      </button>
    `).join("");
}

function renderIcon(elId, customPath, fallbackSvg) {
  const el = document.getElementById(elId);
  if (!el) return;
  if (customPath) {
    el.innerHTML = `<img src="${esc(customPath)}" alt="" />`;
  } else {
    el.innerHTML = fallbackSvg;
  }
}

/* ============================================================
 * UTILITAS
 * ============================================================ */
function esc(str) {
  return String(str || "").replace(/[&<>"']/g, m => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}

function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 3000);
}

function setBanner(type, text, showRetry = false) {
  const b = document.getElementById("statusBanner");
  const txt = document.getElementById("statusText");
  const btn = document.getElementById("retryBtn");
  if (!type) {
    b.className = "status-banner";
    return;
  }
  b.className = "status-banner show " + (type === "error" ? "status-error" : "status-loading");
  txt.textContent = text;
  btn.classList.toggle("hidden", !showRetry);
}

function getCurrentPeriod() {
  return document.getElementById("weekSelector").value || "2027-M1";
}

function getDriveThumb(url) {
  const m = String(url || "").match(/\/d\/([a-zA-Z0-9_-]+)/);
  return m ? `https://drive.google.com/thumbnail?id=${m[1]}&sz=w900` : url;
}

function getReportMap(periode) {
  const map = {};
  appState.reports.forEach(r => {
    if (r.periode === periode) map[r.kelas] = r;
  });
  return map;
}

async function postToGas(payload) {
  const res = await fetch(CFG.API_URL, {
    method: "POST",
    redirect: "follow",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload)
  });
  return await res.json();
}

/* ============================================================
 * MUAT DATA DARI GOOGLE SHEETS
 * ============================================================ */
async function loadData(notify = false) {
  const btn = document.getElementById("refreshBtn");
  btn.disabled = true;
  btn.textContent = "Memuat...";

  if (!appState.loaded) {
    window.SyncAwan?.show(
      "Menyinkronkan Data...",
      "Mengambil data terbaru 18 kelas SDN Cililitan 02"
    );
  } else if (notify) {
    window.SyncAwan?.show(
      "Menyegarkan Data...",
      "Memperbarui status terbaru 18 kelas"
    );
  }

  try {
    const res = await fetch(CFG.API_URL + "?t=" + Date.now(), { method: "GET", redirect: "follow" });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || "Gagal membaca spreadsheet.");

    appState = { loaded: true, ...json.data };
    syncPeriodSelect();
    renderHome();
    setBanner(null);

    if (notify) showToast("Data terbaru berhasil dimuat!");
  } catch (err) {
    setBanner("error", "Belum bisa tersambung: " + err.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = "↻ Muat Ulang";
    window.SyncAwan?.hide();
  }
}

function syncPeriodSelect() {
  const sel = document.getElementById("weekSelector");
  const prev = sel.value;
  const periods = appState.periods.length ? appState.periods : ["2027-M1"];
  sel.innerHTML = periods.map(p => `<option value="${esc(p)}">${esc(p)}</option>`).join("");

  if (!isFirstLoad && periods.includes(prev)) {
    sel.value = prev;
  } else {
    const reported = periods.filter(p => appState.reports.some(r => r.periode === p));
    sel.value = reported.length ? reported[reported.length - 1] : periods[0];
    isFirstLoad = false;
  }
}

/* ============================================================
 * RENDER BERANDA: PROGRESS BAR + KAPSUL JUMAT + 18 KARTU KELAS
 * ============================================================ */
function renderHome() {
  const periode = getCurrentPeriod();
  const reportMap = getReportMap(periode);
  const total = appState.classes.length || 18;
  const doneCount = appState.classes.filter(c => Boolean(reportMap[c.kelas])).length;
  const pct = total ? Math.round((doneCount / total) * 100) : 0;

  document.getElementById("homePeriodLabel").textContent = periode;
  document.getElementById("progressText").textContent = `${doneCount} dari ${total} kelas masuk`;
  document.getElementById("progressFill").style.width = pct + "%";

  const jumatCount = appState.talents.filter(t => t.periode === periode && t.name).length;
  document.getElementById("jumatBtnText").textContent = `Intip Panggung Jumat (${jumatCount} siswa) →`;

  // Kelompokkan 18 kelas per tingkat 1..6 (Chunking psikologi UI)
  const grouped = {};
  appState.classes.forEach(c => {
    const g = String(c.kelas || "1").charAt(0);
    if (!grouped[g]) grouped[g] = [];
    grouped[g].push(c);
  });

  const grades = Object.keys(grouped).sort();
  const container = document.getElementById("classGroupsContainer");

  container.innerHTML = grades.map(g => {
    const tiles = grouped[g].map(c => {
      const r = reportMap[c.kelas];
      const isDone = Boolean(r);
      return `
        <button type="button" class="class-tile grade-${esc(g)}" onclick="onClickClass('${esc(c.kelas)}')">
          <div class="tile-top">
            <span class="tile-code">${esc(c.kelas)}</span>
            <span class="lamp-badge ${isDone ? "is-on" : "is-off"}">
              <span class="lamp-dot"></span>
              ${isDone ? "Sudah" : "Menunggu"}
            </span>
          </div>
          <div class="tile-teacher">${esc(c.wali || "Wali Kelas " + c.kelas)}</div>
          <div class="tile-cta">
            <span>${isDone ? "Ketuk untuk lihat/ubah" : "Ketuk untuk lapor"}</span>
            <span>→</span>
          </div>
        </button>
      `;
    }).join("");

    return `
      <div class="grade-group">
        <div class="grade-label">Kelas ${esc(g)}</div>
        <div class="class-grid-guru">${tiles}</div>
      </div>
    `;
  }).join("");
}

/* ============================================================
 * POPUP INTIP PANGGUNG JUMAT
 * ============================================================ */
function openJumatModal() {
  const periode = getCurrentPeriod();
  const list = appState.talents.filter(t => t.periode === periode && t.name);
  document.getElementById("jumatModalPeriod").textContent = periode;

  const body = document.getElementById("jumatModalBody");
  if (!list.length) {
    body.innerHTML = `<p style="text-align:center;color:var(--muted);padding:18px 0;">Belum ada kelas yang mendaftarkan perwakilan tampil Jumat untuk minggu <b>${esc(periode)}</b>.</p>`;
  } else {
    body.innerHTML = list.map((item, idx) => `
      <div style="display:flex;gap:11px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--border-soft);">
        <span class="class-pill" style="margin-top:2px;">${esc(item.kelas)}</span>
        <div>
          <div style="font-weight:800;font-size:15.5px;">${idx + 1}. ${esc(item.name)}</div>
          <div style="font-size:13.5px;color:var(--muted);">
            <b>${esc(item.type || "Tampil")}</b>${item.title ? ` — "${esc(item.title)}"` : ""}
          </div>
        </div>
      </div>
    `).join("");
  }

  document.getElementById("jumatModal").classList.add("open");
}

function closeJumatModal() {
  document.getElementById("jumatModal").classList.remove("open");
}

/* ============================================================
 * GERBANG PIN 4 DIGIT SAAT KLIK KARTU KELAS
 * ============================================================ */
function onClickClass(kelas) {
  selectedClass = appState.classes.find(c => c.kelas === kelas);
  if (!selectedClass) return;

  // Jika guru sudah memasukkan PIN di sesi tab ini (sangat memudahkan guru rangkap 2 kelas)
  if (verifiedPin) {
    openWizardForSelectedClass();
    return;
  }

  document.getElementById("pinModalTitle").textContent = `Masuk Kelas ${selectedClass.kelas}`;
  document.getElementById("pinModalTeacher").textContent = `Halo, ${selectedClass.wali || "Bapak/Ibu Guru"}!`;
  document.getElementById("pinInput").value = "";
  document.getElementById("pinInput").type = "password";
  document.getElementById("pinErrorMsg").textContent = "";
  document.getElementById("pinModal").classList.add("open");
  setTimeout(() => document.getElementById("pinInput").focus(), 120);
}

function closePinModal() {
  document.getElementById("pinModal").classList.remove("open");
}

function togglePinMask() {
  const inp = document.getElementById("pinInput");
  inp.type = inp.type === "password" ? "text" : "password";
}

async function confirmClassPin() {
  const pin = document.getElementById("pinInput").value.trim();
  const errEl = document.getElementById("pinErrorMsg");
  const btn = document.getElementById("pinSubmitBtn");

  if (!pin) {
    errEl.textContent = "Silakan ketik 4 digit PIN terlebih dahulu.";
    return;
  }

  btn.disabled = true;
  btn.textContent = "Mengecek PIN...";
  errEl.textContent = "";

  try {
    const res = await postToGas({
      action: "verifyTeacher",
      kelas: selectedClass.kelas,
      pin: pin
    });

    // Fallback aman jika Apps Script belum di-update ke Code_v2.gs
    if (!res.ok && String(res.error || "").includes("tidak dikenali")) {
      verifiedPin = pin;
      sessionStorage.setItem(SESSION_PIN_KEY, pin);
      closePinModal();
      openWizardForSelectedClass();
      return;
    }

    if (!res.ok) {
      errEl.textContent = res.error || "PIN belum sesuai. Coba periksa kembali.";
      return;
    }

    verifiedPin = pin;
    sessionStorage.setItem(SESSION_PIN_KEY, pin);
    closePinModal();
    openWizardForSelectedClass();
  } catch (err) {
    errEl.textContent = "Koneksi terganggu, coba tekan lagi.";
  } finally {
    btn.disabled = false;
    btn.textContent = "Masuk Kelas →";
  }
}

document.getElementById("pinInput").addEventListener("keydown", e => {
  if (e.key === "Enter") confirmClassPin();
});

/* ============================================================
 * BUKA WIZARD 3 LANGKAH UNTUK KELAS TERPILIH
 * ============================================================ */
function openWizardForSelectedClass() {
  const periode = getCurrentPeriod();
  const kelas = selectedClass.kelas;
  const existing = getReportMap(periode)[kelas];

  document.getElementById("wizClassCode").textContent = kelas;
  document.getElementById("wizTeacherName").textContent = selectedClass.wali || ("Wali Kelas " + kelas);
  document.getElementById("wizPeriodText").textContent = periode;
  document.getElementById("editNotice").classList.toggle("show", Boolean(existing));

  // Reset draft
  formDraft = {
    photoBase64: "",
    existingPhotoUrl: existing ? (existing.photoUrl || "") : "",
    removePhoto: false,
    books: [],
    hasRep: false,
    repType: "",
    repTags: []
  };

  // Isi Langkah 1
  const activeDays = existing && existing.days.length ? existing.days : ["Sen", "Sel", "Rab", "Kam"];
  document.querySelectorAll('input[name="days"]').forEach(cb => {
    cb.checked = activeDays.includes(cb.value);
  });
  document.getElementById("fAvgStudents").value = existing ? (existing.avgStudents || 30) : (selectedClass.jmlSiswa || 30);
  document.getElementById("fSkipReason").value = existing && existing.skipReason !== "-" ? existing.skipReason : "";
  document.querySelectorAll("#quickSkipChips .quick-chip").forEach(c => c.classList.remove("selected"));

  // Foto
  document.getElementById("fPhoto").value = "";
  const prev = document.getElementById("photoPreview");
  const photoAct = document.getElementById("photoActions");
  if (formDraft.existingPhotoUrl) {
    prev.src = getDriveThumb(formDraft.existingPhotoUrl);
    prev.style.display = "inline-block";
    document.getElementById("photoDropText").textContent = "Foto sudah tersimpan (Sentuh untuk ganti foto baru)";
    photoAct.classList.remove("hidden");
    document.getElementById("photoSizeHint").textContent = "Menggunakan foto minggu ini yang sudah di Drive";
  } else {
    prev.style.display = "none";
    document.getElementById("photoDropText").textContent = "Sentuh di sini untuk Ambil / Pilih Foto";
    photoAct.classList.add("hidden");
  }

  // Isi Langkah 2 (Buku Tamat)
  if (existing) {
    formDraft.books = appState.books
      .filter(b => b.id === existing.id)
      .map(b => ({ student: b.student, title: b.title }));
  }
  document.getElementById("bookStudentSearch").value = "";
  document.getElementById("bookTitleInput").value = "";
  renderAddedBooks();
  renderStudentTapGrid("bookStudentGrid", "bookStudentSearch");

  // Isi Langkah 3 (Perwakilan Jumat)
  const existingTalent = existing ? appState.talents.find(t => t.id === existing.id) : null;
  if (existingTalent && existingTalent.name) {
    setHasRep(true);
    document.getElementById("repStudentSearch").value = existingTalent.name;
    selectRepType(existingTalent.type || "");
    document.getElementById("fRepTitle").value = existingTalent.title || "";
    document.getElementById("fRepNote").value = existingTalent.note || "";
    formDraft.repTags = [...(existingTalent.tags || [])];
  } else {
    setHasRep(false);
    document.getElementById("repStudentSearch").value = "";
    selectRepType("");
    document.getElementById("fRepTitle").value = "";
    document.getElementById("fRepNote").value = "";
    formDraft.repTags = [];
  }
  syncTalentTagButtons();
  renderStudentTapGrid("repStudentGrid", "repStudentSearch");

  // Pindah layar ke Wizard Step 1
  document.getElementById("viewHome").classList.add("hidden");
  document.getElementById("viewSuccess").classList.add("hidden");
  document.getElementById("viewWizard").classList.remove("hidden");
  goStep(1);
}

function backToHome() {
  document.getElementById("viewWizard").classList.add("hidden");
  document.getElementById("viewSuccess").classList.add("hidden");
  document.getElementById("viewHome").classList.remove("hidden");
  renderHome();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function goStep(stepNum) {
  currentStep = stepNum;
  [1, 2, 3].forEach(n => {
    document.getElementById("stepPanel" + n).classList.toggle("hidden", n !== stepNum);
    const nav = document.getElementById("stepNav" + n);
    nav.classList.remove("active", "done");
    if (n === stepNum) nav.classList.add("active");
    else if (n < stepNum) nav.classList.add("done");
  });

  if (stepNum === 3) updateFinalSummary();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ============================================================
 * INTERAKSI LANGKAH 1 (COUNTER, SKIP REASON, KOMPRES FOTO)
 * ============================================================ */
function stepAvg(delta) {
  const inp = document.getElementById("fAvgStudents");
  const next = Math.max(1, Math.min(50, (Number(inp.value) || 0) + delta));
  inp.value = next;
}

function pickSkipReason(btn, text) {
  const inp = document.getElementById("fSkipReason");
  const already = btn.classList.contains("selected");
  document.querySelectorAll("#quickSkipChips .quick-chip").forEach(c => c.classList.remove("selected"));
  if (already) {
    inp.value = "";
  } else {
    btn.classList.add("selected");
    inp.value = text;
  }
}

document.getElementById("fPhoto").addEventListener("change", function (e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function (evt) {
    const img = new Image();
    img.onload = function () {
      const maxW = 960;
      const scale = Math.min(1, maxW / img.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);

      formDraft.photoBase64 = canvas.toDataURL("image/jpeg", 0.72);
      formDraft.removePhoto = false;
      const kb = Math.round((formDraft.photoBase64.length * 3) / 4 / 1024);

      const prev = document.getElementById("photoPreview");
      prev.src = formDraft.photoBase64;
      prev.style.display = "inline-block";
      document.getElementById("photoDropText").textContent = "Foto siap dikirim (Sentuh untuk ganti)";
      document.getElementById("photoActions").classList.remove("hidden");
      document.getElementById("photoSizeHint").textContent = `Ukuran hemat kuota: ~${kb} KB`;
    };
    img.src = evt.target.result;
  };
  reader.readAsDataURL(file);
});

function clearPhoto() {
  formDraft.photoBase64 = "";
  formDraft.existingPhotoUrl = "";
  formDraft.removePhoto = true;
  document.getElementById("fPhoto").value = "";
  document.getElementById("photoPreview").style.display = "none";
  document.getElementById("photoActions").classList.add("hidden");
  document.getElementById("photoDropText").textContent = "Sentuh di sini untuk Ambil / Pilih Foto";
}

/* ============================================================
 * INTERAKSI LANGKAH 2 & 3: TAP-TAP ATAU KETIK NAMA SISWA
 * ============================================================ */
function renderStudentTapGrid(gridId, inputId) {
  if (!selectedClass) return;
  const students = appState.studentsByClass[selectedClass.kelas.toUpperCase()] || [];
  const inputEl = document.getElementById(inputId);
  const query = inputEl.value.trim().toLowerCase();
  const grid = document.getElementById(gridId);

  const filtered = query
    ? students.filter(s => s.nama.toLowerCase().includes(query) || String(s.absen).includes(query))
    : students;

  if (!students.length) {
    grid.innerHTML = `<div style="grid-column:1/-1;font-size:13.5px;color:var(--muted);padding:6px;">Daftar siswa kelas ini belum diisi — silakan ketik nama murid langsung di kotak atas.</div>`;
    return;
  }

  if (!filtered.length) {
    grid.innerHTML = `<div style="grid-column:1/-1;font-size:13.5px;color:var(--muted);padding:6px;">Nama tidak ditemukan di daftar, tapi tetap bisa langsung dipakai dari ketikan Bapak/Ibu.</div>`;
    return;
  }

  grid.innerHTML = filtered.map(s => {
    const isPicked = inputEl.value.trim().toLowerCase() === s.nama.toLowerCase();
    return `
      <button type="button" class="student-tap-btn ${isPicked ? "picked" : ""}" data-student="${esc(s.nama)}" onclick="pickStudentBtn(this, '${inputId}', '${gridId}')">
        <span class="absen-num">${esc(s.absen || "-")}</span>
        <span>${esc(s.nama)}</span>
      </button>
    `;
  }).join("");
}

function pickStudentBtn(btnEl, inputId, gridId) {
  const nama = btnEl.getAttribute("data-student") || "";
  document.getElementById(inputId).value = nama;
  renderStudentTapGrid(gridId, inputId);
  if (inputId === "bookStudentSearch") {
    document.getElementById("bookTitleInput").focus();
  } else {
    updateFinalSummary();
  }
}

document.getElementById("bookStudentSearch").addEventListener("input", () => {
  renderStudentTapGrid("bookStudentGrid", "bookStudentSearch");
});

document.getElementById("repStudentSearch").addEventListener("input", () => {
  renderStudentTapGrid("repStudentGrid", "repStudentSearch");
  updateFinalSummary();
});

function clearBookError() {
  document.getElementById("bookStudentSearch")?.classList.remove("input-error");
  document.getElementById("bookTitleInput")?.classList.remove("input-error");
  const errEl = document.getElementById("bookInputError");
  if (errEl) {
    errEl.textContent = "";
    errEl.classList.add("hidden");
  }
}

document.getElementById("bookTitleInput").addEventListener("input", clearBookError);

function addBookEntry() {
  const studentEl = document.getElementById("bookStudentSearch");
  const titleEl = document.getElementById("bookTitleInput");
  const errEl = document.getElementById("bookInputError");
  const student = studentEl.value.trim();
  const title = titleEl.value.trim();

  clearBookError();

  if (!student) {
    studentEl.classList.add("input-error");
    if (errEl) {
      errEl.textContent = "⚠ Pilih atau ketik nama muridnya dulu ya, Bapak/Ibu.";
      errEl.classList.remove("hidden");
    }
    showToast("Pilih atau ketik nama muridnya terlebih dahulu.");
    studentEl.focus();
    return;
  }

  if (!title) {
    titleEl.classList.add("input-error");
    if (errEl) {
      errEl.textContent = "⚠ Judul bukunya belum diisi ya, Bapak/Ibu.";
      errEl.classList.remove("hidden");
    }
    showToast("Ketik judul buku yang ditamatkan.");
    titleEl.focus();
    return;
  }

  formDraft.books.push({ student, title });
  studentEl.value = "";
  titleEl.value = "";
  renderAddedBooks();
  renderStudentTapGrid("bookStudentGrid", "bookStudentSearch");
  showToast(`✓ ${student} masuk daftar buku tamat!`);
}
function removeBookEntry(idx) {
  formDraft.books.splice(idx, 1);
  renderAddedBooks();
}

function renderAddedBooks() {
  const sec = document.getElementById("addedBooksSection");
  const list = document.getElementById("addedBooksList");
  document.getElementById("addedBooksCount").textContent = formDraft.books.length;

  sec.classList.toggle("hidden", formDraft.books.length === 0);
  list.innerHTML = formDraft.books.map((b, i) => `
    <div class="added-book-item">
      <div>
        <div style="font-weight:800;font-size:15px;">${esc(b.student)}</div>
        <div style="font-size:13.5px;color:var(--muted);">Buku: ${esc(b.title)}</div>
      </div>
      <button type="button" class="btn btn-sm btn-danger-soft" onclick="removeBookEntry(${i})">Hapus</button>
    </div>
  `).join("");
}

/* ============================================================
 * INTERAKSI LANGKAH 3 (TAMPIL JUMAT & RINGKASAN)
 * ============================================================ */
function setHasRep(val) {
  formDraft.hasRep = val;
  document.getElementById("repFormFields").classList.toggle("hidden", !val);
  document.getElementById("btnRepYes").className = "btn " + (val ? "btn-primary" : "");
  document.getElementById("btnRepNo").className = "btn " + (!val ? "btn-primary" : "");
  updateFinalSummary();
}

function selectRepType(typeVal) {
  formDraft.repType = typeVal;
  document.querySelectorAll("#repTypeGrid .rep-type-btn").forEach(btn => {
    btn.classList.toggle("selected", btn.dataset.type === typeVal);
  });
  updateFinalSummary();
}

function toggleTalentTag(tag) {
  const idx = formDraft.repTags.indexOf(tag);
  if (idx >= 0) formDraft.repTags.splice(idx, 1);
  else formDraft.repTags.push(tag);
  syncTalentTagButtons();
}

function syncTalentTagButtons() {
  document.querySelectorAll("#talentTagsGrid .quick-chip").forEach(btn => {
    btn.classList.toggle("amber-selected", formDraft.repTags.includes(btn.dataset.tag));
  });
}

function updateFinalSummary() {
  const days = Array.from(document.querySelectorAll('input[name="days"]:checked')).map(c => c.value);
  const avg = document.getElementById("fAvgStudents").value || 0;
  const hasPhoto = Boolean(formDraft.photoBase64 || (formDraft.existingPhotoUrl && !formDraft.removePhoto));
  const repName = formDraft.hasRep ? document.getElementById("repStudentSearch").value.trim() : "";

  document.getElementById("finalSummaryList").innerHTML = `
    <li>• <b>Kelas:</b> ${esc(selectedClass.kelas)} (${esc(selectedClass.wali || "-")})</li>
    <li>• <b>Hari Baca:</b> ${days.length ? days.join(", ") : "Belum dipilih"} (${days.length} hari) • Sekitar ${esc(avg)} siswa</li>
    <li>• <b>Foto Bukti:</b> ${hasPhoto ? "✓ Sudah terlampir" : "— Belum melampirkan foto"}</li>
    <li>• <b>Murid Tamat Buku:</b> ${formDraft.books.length} catatan buku</li>
    <li>• <b>Tampil Jumat:</b> ${repName ? `${esc(repName)} (${esc(formDraft.repType || "Tampil")})` : "Belum ada perwakilan minggu ini"}</li>
  `;
}

/* ============================================================
 * KIRIM LAPORAN KE APPS SCRIPT
 * ============================================================ */
async function submitReport() {
  const btn = document.getElementById("submitBtn");
  const periode = getCurrentPeriod();
  const days = Array.from(document.querySelectorAll('input[name="days"]:checked')).map(c => c.value);

  // Jaga-jaga kalau guru mengetik di langkah 2 tapi lupa klik "+ Masukkan"
  const pendingBookStudent = document.getElementById("bookStudentSearch").value.trim();
  const pendingBookTitle = document.getElementById("bookTitleInput").value.trim();
  const finalBooks = [...formDraft.books];
  if (pendingBookStudent && pendingBookTitle) {
    finalBooks.push({ student: pendingBookStudent, title: pendingBookTitle });
  }

  const repPayload = formDraft.hasRep
    ? {
        name: document.getElementById("repStudentSearch").value.trim(),
        type: formDraft.repType,
        title: document.getElementById("fRepTitle").value.trim(),
        tags: formDraft.repTags,
        note: document.getElementById("fRepNote").value.trim()
      }
    : { name: "", type: "", title: "", tags: [], note: "" };

  const payload = {
    action: "submitReport",
    periode: periode,
    kelas: selectedClass.kelas,
    pin: verifiedPin,
    teacher: selectedClass.wali || "",
    days: days,
    skipReason: document.getElementById("fSkipReason").value.trim(),
    avgStudents: Number(document.getElementById("fAvgStudents").value) || 0,
    photoBase64: formDraft.photoBase64,
    removePhoto: formDraft.removePhoto,
    books: finalBooks,
    rep: repPayload
  };

  btn.disabled = true;
  btn.textContent = formDraft.photoBase64 ? "Mengunggah foto & menyimpan..." : "Menyimpan laporan...";
  window.SyncAwan?.show(
    "Mengirim Laporan...",
    formDraft.photoBase64
      ? "Mengunggah foto bukti & menyimpan ke Spreadsheet..."
      : "Menyimpan laporan kelas ke Spreadsheet..."
  );

  try {
    const res = await postToGas(payload);
    if (!res.ok) {
      if (String(res.error || "").toLowerCase().includes("pin")) {
        verifiedPin = "";
        sessionStorage.removeItem(SESSION_PIN_KEY);
      }
      throw new Error(res.error || "Gagal menyimpan laporan.");
    }

    document.getElementById("successDetailText").textContent =
      `Laporan Kelas ${selectedClass.kelas} (${periode}) sudah tersimpan rapi di Spreadsheet dan Google Drive. Terima kasih, ${selectedClass.wali || "Bapak/Ibu"}!`;

    document.getElementById("viewWizard").classList.add("hidden");
    document.getElementById("viewSuccess").classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });

    // Segarkan data di latar belakang agar lampu kelas langsung menyala hijau saat kembali
    loadData(false);
  } catch (err) {
    alert("Mohon maaf, gagal menyimpan:\n" + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "✓ Kirim Laporan Sekarang";
    window.SyncAwan?.hide();
  }
}

/* ============================================================
 * EVENT LISTENERS GLOBAL
 * ============================================================ */
document.getElementById("weekSelector").addEventListener("change", () => {
  renderHome();
  if (!document.getElementById("viewWizard").classList.contains("hidden") && selectedClass) {
    openWizardForSelectedClass();
  }
});

["pinModal", "jumatModal"].forEach(id => {
  document.getElementById(id).addEventListener("click", e => {
    if (e.target.id === id) document.getElementById(id).classList.remove("open");
  });
});

// START
initBranding();
loadData(false);
