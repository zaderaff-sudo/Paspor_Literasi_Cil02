/**
 * ============================================================
 * PERPUS.JS — LOGIKA RUANG KERJA TIM PERPUS (perpus.html)
 * ============================================================
 */

const CFG = window.APP_CONFIG;
const ADMIN_SESSION_KEY = "cil02_admin_pin_session";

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

let adminPin = sessionStorage.getItem(ADMIN_SESSION_KEY) || "";
let state = {
  loaded: false,
  periods: ["2027-M1"],
  classes: [],
  studentsByClass: {},
  reports: [],
  books: [],
  talents: []
};
let isFirstLoad = true;
let currentFilter = "all";

document.getElementById("appLogo").src = CFG.ASSETS.LOGO_SEKOLAH;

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
 * LOGIN & LOGOUT PIN TIM PERPUS
 * ============================================================ */
async function loginAdmin() {
  const pin = document.getElementById("adminPinInput").value.trim();
  const errEl = document.getElementById("adminPinErr");
  const btn = document.getElementById("adminLoginBtn");

  if (!pin) {
    errEl.textContent = "Masukkan PIN Tim Perpus terlebih dahulu.";
    return;
  }

  btn.disabled = true;
  btn.textContent = "Memeriksa PIN...";
  errEl.textContent = "";

  try {
    const res = await postToGas({ action: "verifyAdmin", pin: pin });
    if (!res.ok) {
      errEl.textContent = res.error || "PIN Tim Perpus salah.";
      return;
    }
    adminPin = pin;
    sessionStorage.setItem(ADMIN_SESSION_KEY, pin);
    showAdminDashboard();
  } catch (err) {
    errEl.textContent = "Koneksi bermasalah: " + err.message;
  } finally {
    btn.disabled = false;
    btn.textContent = "Buka Dashboard Perpus →";
  }
}

function showAdminDashboard() {
  document.getElementById("adminGate").classList.add("hidden");
  document.getElementById("adminDashboard").classList.remove("hidden");
  loadAdminData(false);
}

function logoutAdmin() {
  adminPin = "";
  sessionStorage.removeItem(ADMIN_SESSION_KEY);
  document.getElementById("adminDashboard").classList.add("hidden");
  document.getElementById("adminGate").classList.remove("hidden");
  document.getElementById("adminPinInput").value = "";
}

document.getElementById("adminPinInput").addEventListener("keydown", e => {
  if (e.key === "Enter") loginAdmin();
});

/* ============================================================
 * MUAT DATA LIVE
 * ============================================================ */
async function loadAdminData(notify = false) {
  const btn = document.getElementById("refreshBtn");
  btn.disabled = true;
  btn.textContent = "Memuat...";

  if (!state.loaded) {
    window.SyncAwan?.show(
      "Menyinkronkan Dashboard Perpus...",
      "Mengambil data terbaru 18 kelas SDN Cililitan 02"
    );
  } else if (notify) {
    window.SyncAwan?.show(
      "Menyegarkan Data...",
      "Memperbarui pantauan 18 kelas, buku tamat & bakat"
    );
  }

  try {
    const res = await fetch(CFG.API_URL + "?t=" + Date.now(), { method: "GET", redirect: "follow" });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || "Gagal memuat data.");

    state = { loaded: true, ...json.data };
    syncPeriodDropdown();
    renderAll();
    setBanner(null);
    if (notify) showToast("Data berhasil disegarkan!");
  } catch (err) {
    setBanner("error", "Gagal memuat data: " + err.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = "↻ Segarkan";
    window.SyncAwan?.hide();
  }
}

function syncPeriodDropdown() {
  const sel = document.getElementById("weekSelector");
  const prev = sel.value;
  const periods = state.periods.length ? state.periods : ["2027-M1"];
  sel.innerHTML = periods.map(p => `<option value="${esc(p)}">${esc(p)}</option>`).join("");
  if (!isFirstLoad && periods.includes(prev)) {
    sel.value = prev;
  } else {
    const reported = periods.filter(p => state.reports.some(r => r.periode === p));
    sel.value = reported.length ? reported[reported.length - 1] : periods[0];
    isFirstLoad = false;
  }
}

function getReportMap(periode) {
  const map = {};
  state.reports.forEach(r => {
    if (r.periode === periode) map[r.kelas] = r;
  });
  return map;
}

/* ============================================================
 * RENDER SEMUA PANEL ADMIN
 * ============================================================ */
function renderAll() {
  const periode = getCurrentPeriod();
  document.getElementById("activePeriodLabel").textContent = periode;
  document.getElementById("jumatPeriodLabel").textContent = periode;

  const map = getReportMap(periode);
  const total = state.classes.length || 18;
  const doneList = state.classes.filter(c => Boolean(map[c.kelas]));
  const missingList = state.classes.filter(c => !map[c.kelas]);
  const weekBooks = state.books.filter(b => b.periode === periode);
  const weekTalents = state.talents.filter(t => t.periode === periode && t.name);

  const pct = total ? Math.round((doneList.length / total) * 100) : 0;
  document.getElementById("statDone").textContent = `${doneList.length} / ${total}`;
  document.getElementById("statPercent").textContent = `${pct}% keterlaksanaan`;
  document.getElementById("statMissing").textContent = `${missingList.length} Kelas`;
  document.getElementById("statBooks").textContent = weekBooks.length;
  document.getElementById("statBooksAll").textContent = `Total semester: ${state.books.length} buku`;
  document.getElementById("statReps").textContent = `${weekTalents.length} Siswa`;

  const badgeM = document.getElementById("badgeMissing");
  badgeM.textContent = missingList.length === 0 ? "Lengkap!" : `${missingList.length} Belum`;
  badgeM.className = "pill-count " + (missingList.length === 0 ? "pill-green" : "pill-red");
  document.getElementById("badgeJumat").textContent = weekTalents.length;

  renderAdminGrid(map);
  renderJumat(weekTalents);
  renderBakatAndBooks();
}

function renderAdminGrid(map) {
  const grid = document.getElementById("adminClassGrid");
  const dayKeys = ["Sen", "Sel", "Rab", "Kam", "Jum"];
  const dayShort = ["S", "S", "R", "K", "J"];

  const filtered = state.classes.filter(c => {
    const isDone = Boolean(map[c.kelas]);
    if (currentFilter === "done") return isDone;
    if (currentFilter === "missing") return !isDone;
    return true;
  });

  if (!filtered.length) {
    grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;color:var(--muted);padding:20px;">Tidak ada kelas pada filter ini.</div>`;
    return;
  }

  grid.innerHTML = filtered.map(c => {
    const r = map[c.kelas];
    if (r) {
      const dots = dayKeys.map((d, i) => `<span class="day-dot ${(r.days || []).includes(d) ? "on" : ""}">${dayShort[i]}</span>`).join("");
      const bCount = state.books.filter(b => b.id === r.id).length;
      const hasRep = state.talents.some(t => t.id === r.id && t.name);
      return `
        <div class="admin-card done" onclick="openDetail('${esc(c.kelas)}')">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:17px;">Kelas ${esc(c.kelas)}</strong>
            <span class="status-badge">Sudah</span>
          </div>
          <div style="font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(r.wali || c.wali)}</div>
          <div class="day-dots">${dots}</div>
          <div style="font-size:11.5px;color:var(--muted);">${bCount} buku • ${hasRep ? "✓ Jumat" : "—"} • ${r.photoUrl ? "📷" : "—"}</div>
        </div>
      `;
    } else {
      return `
        <div class="admin-card missing" onclick="showToast('Kelas ${esc(c.kelas)} belum setor. Gunakan tombol Salin Pengingat WA!')">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:17px;">Kelas ${esc(c.kelas)}</strong>
            <span class="status-badge">Belum</span>
          </div>
          <div style="font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(c.wali || "Wali Kelas")}</div>
          <div style="font-size:12px;color:var(--red);font-weight:700;margin-top:6px;">Belum setor minggu ini</div>
        </div>
      `;
    }
  }).join("");
}

function renderJumat(list) {
  const tbody = document.getElementById("jumatTableBody");
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:20px;">Belum ada perwakilan kelas terdaftar.</td></tr>`;
    return;
  }
  tbody.innerHTML = list.map((t, i) => `
    <tr>
      <td><b>${i + 1}</b></td>
      <td><span class="class-pill">${esc(t.kelas)}</span></td>
      <td><b>${esc(t.name)}</b></td>
      <td>${esc(t.type || "-")}</td>
      <td>${esc(t.title || "-")}</td>
    </tr>
  `).join("");
}

function getFilteredTalents() {
  const scope = document.getElementById("bakatScope").value;
  const filter = document.getElementById("talentFilter").value;
  const periode = getCurrentPeriod();

  const scoped = scope === "week" ? state.talents.filter(t => t.periode === periode) : state.talents;
  return scoped.filter(t => {
    if (!t.name) return false;
    if (filter === "ALL") return true;
    if (filter === "LOMBA") return t.rekomendasi === "Ya" || (t.tags || []).includes("Rekomendasi Lomba");
    return t.type === filter;
  });
}

function renderBakatAndBooks() {
  const scope = document.getElementById("bakatScope").value;
  const periode = getCurrentPeriod();
  const query = document.getElementById("bookSearch").value.trim().toLowerCase();

  const talents = getFilteredTalents();
  const tBody = document.getElementById("talentTableBody");
  if (!talents.length) {
    tBody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:20px;">Belum ada data bakat yang cocok.</td></tr>`;
  } else {
    tBody.innerHTML = talents.map(t => {
      const tagsHTML = (t.tags || []).map(tag =>
        `<span class="tag-pill ${tag === "Rekomendasi Lomba" ? "tag-lomba" : ""}">${tag === "Rekomendasi Lomba" ? "★ " : ""}${esc(tag)}</span>`
      ).join("") || "-";
      return `
        <tr>
          <td><b>${esc(t.periode)}</b></td>
          <td><span class="class-pill">${esc(t.kelas)}</span></td>
          <td><b>${esc(t.name)}</b></td>
          <td>${esc(t.type || "-")}</td>
          <td>${tagsHTML}</td>
          <td>${esc(t.note || "-")}</td>
        </tr>
      `;
    }).join("");
  }

  const scopedBooks = scope === "week" ? state.books.filter(b => b.periode === periode) : state.books;

  // Top Pembaca
  const countMap = {};
  scopedBooks.forEach(b => {
    if (!b.student) return;
    const key = b.kelas + "||" + b.student.toLowerCase();
    if (!countMap[key]) countMap[key] = { kelas: b.kelas, name: b.student, count: 0 };
    countMap[key].count++;
  });
  const top = Object.values(countMap).sort((a, b) => b.count - a.count).slice(0, 8);
  const topGrid = document.getElementById("topReadersGrid");
  topGrid.innerHTML = top.length
    ? top.map((r, i) => `
        <div class="reader-card">
          <div style="min-width:0;">
            <div style="font-weight:800;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">#${i + 1} ${esc(r.name)}</div>
            <div style="font-size:12px;color:var(--muted);">Kelas ${esc(r.kelas)}</div>
          </div>
          <span class="reader-count">${r.count} buku</span>
        </div>
      `).join("")
    : `<div style="color:var(--muted);font-size:14px;">Belum ada data buku tamat.</div>`;

  const searched = scopedBooks.filter(b =>
    !query ||
    b.student.toLowerCase().includes(query) ||
    b.kelas.toLowerCase().includes(query) ||
    b.title.toLowerCase().includes(query)
  );
  const bBody = document.getElementById("booksTableBody");
  bBody.innerHTML = searched.length
    ? searched.map(b => `
        <tr>
          <td>${esc(b.periode)}</td>
          <td><span class="class-pill">${esc(b.kelas)}</span></td>
          <td><b>${esc(b.student)}</b></td>
          <td>${esc(b.title)}</td>
        </tr>
      `).join("")
    : `<tr><td colspan="4" style="text-align:center;color:var(--muted);padding:20px;">Belum ada data buku tamat.</td></tr>`;
}

/* ============================================================
 * DETAIL MODAL & HAPUS LAPORAN
 * ============================================================ */
function openDetail(kelas) {
  const periode = getCurrentPeriod();
  const r = getReportMap(periode)[kelas];
  if (!r) return;

  const books = state.books.filter(b => b.id === r.id);
  const talent = state.talents.find(t => t.id === r.id);

  document.getElementById("modalTitle").textContent = `Laporan Kelas ${kelas} (${periode})`;

  const photoHTML = r.photoUrl
    ? `<img src="${esc(getDriveThumb(r.photoUrl))}" class="detail-photo" alt="Foto Kelas ${esc(kelas)}" onerror="this.style.display='none'" />
       <div style="margin-bottom:10px;"><a href="${esc(r.photoUrl)}" target="_blank" rel="noopener" class="btn btn-sm">Buka Foto Asli di Drive ↗</a></div>`
    : `<div style="background:#f8fafc;border:1px dashed #cbd5e1;border-radius:10px;padding:12px;text-align:center;font-size:13px;color:var(--muted);margin:10px 0;">Tidak ada foto yang dilampirkan.</div>`;

  const booksHTML = books.length
    ? `<ul style="padding-left:18px;font-size:14px;">${books.map(b => `<li><b>${esc(b.student)}</b> — ${esc(b.title)}</li>`).join("")}</ul>`
    : `<p style="font-size:13.5px;color:var(--muted);">Belum ada murid tamat buku.</p>`;

  const repHTML = talent && talent.name
    ? `<p style="font-size:14px;"><b>${esc(talent.name)}</b> (${esc(talent.type || "-")}) — <i>"${esc(talent.title || "-")}"</i><br>
       <span style="font-size:13px;color:var(--muted);">Tag: ${esc((talent.tags || []).join(", ") || "-")} | Catatan: ${esc(talent.note || "-")}</span></p>`
    : `<p style="font-size:13.5px;color:var(--muted);">Tidak mengirim perwakilan minggu ini.</p>`;

  document.getElementById("modalBody").innerHTML = `
    <p style="font-size:13.5px;color:var(--muted);margin-bottom:8px;">Wali Kelas: <b>${esc(r.wali)}</b> • ${esc(r.timestamp)}</p>
    <p style="font-size:14px;"><b>Hari Terlaksana:</b> ${(r.days || []).join(", ") || "-"} (${r.jmlHari} hari) • Rata-rata ${r.avgStudents} siswa</p>
    ${r.skipReason && r.skipReason !== "-" ? `<p style="font-size:13.5px;color:var(--amber);"><b>Catatan Hari Kosong:</b> ${esc(r.skipReason)}</p>` : ""}
    ${photoHTML}
    <h4 style="margin-top:12px;font-size:14.5px;">Buku Tamat (${books.length}):</h4>
    ${booksHTML}
    <h4 style="margin-top:12px;font-size:14.5px;">Perwakilan Jumat:</h4>
    ${repHTML}
    <div style="margin-top:18px;padding-top:12px;border-top:1px solid var(--border-soft);display:flex;justify-content:space-between;gap:10px;">
      <button id="btnDeleteReport" class="btn btn-sm btn-danger-soft" onclick="deleteReport('${esc(kelas)}')">🗑 Hapus Laporan Ini</button>
      <button class="btn btn-sm" onclick="closeDetailModal()">Tutup</button>
    </div>
  `;

  document.getElementById("detailModal").classList.add("open");
}

function closeDetailModal() {
  document.getElementById("detailModal").classList.remove("open");
}

async function deleteReport(kelas) {
  if (!confirm(`Yakin ingin menghapus laporan Kelas ${kelas} untuk periode ${getCurrentPeriod()}?`)) return;
  const btn = document.getElementById("btnDeleteReport");
  btn.disabled = true;
  btn.textContent = "Menghapus...";
  window.SyncAwan?.show(
    "Menghapus Laporan...",
    `Memperbarui data Kelas ${kelas} di Spreadsheet...`
  );

  try {
    const res = await postToGas({
      action: "deleteReport",
      periode: getCurrentPeriod(),
      kelas: kelas,
      pin: adminPin
    });
    if (!res.ok) throw new Error(res.error || "Gagal menghapus.");
    closeDetailModal();
    showToast(res.message || "Laporan dihapus.");
    await loadAdminData(false);
  } catch (err) {
    alert("Gagal menghapus: " + err.message);
    btn.disabled = false;
    btn.textContent = "🗑 Hapus Laporan Ini";
  } finally {
    window.SyncAwan?.hide();
  }
}

/* ============================================================
 * SALIN WA, SALIN MC, & EKSPOR CSV BAKAT
 * ============================================================ */
function copyWaReminder() {
  const periode = getCurrentPeriod();
  const map = getReportMap(periode);
  const missing = state.classes.filter(c => !map[c.kelas]);
  const guruUrl = window.location.href.replace(/perpus\.html.*$/i, "");

  let msg = "";
  if (!missing.length) {
    msg = `Alhamdulillah, laporan Paspor Literasi periode ${periode} sudah LENGKAP 18/18 kelas. Terima kasih Bapak/Ibu Guru! — Tim Perpus ${CFG.SCHOOL_NAME}`;
  } else {
    const lines = missing.map(c => `- Kelas ${c.kelas} (${c.wali || "Wali Kelas"})`).join("\n");
    msg = `Assalamu'alaikum / Selamat siang Bapak/Ibu Guru.\n\nMohon izin mengingatkan pengisian Laporan Literasi Mingguan (${periode}) hari ini. Berikut kelas yang belum tercatat masuk:\n\n${lines}\n\nLink pengisian (tinggal pilih kelas): ${guruUrl}\n\nTerima kasih atas kerjasamanya! — Tim Perpus ${CFG.SCHOOL_NAME}`;
  }

  navigator.clipboard.writeText(msg)
    .then(() => showToast("Teks pengingat WA berhasil disalin!"))
    .catch(() => alert(msg));
}

function copyJumatList() {
  const periode = getCurrentPeriod();
  const list = state.talents.filter(t => t.periode === periode && t.name);
  const text = list.length
    ? `DAFTAR TAMPIL LITERASI JUMAT (${periode})\n${CFG.SCHOOL_NAME}\n\n` +
      list.map((t, i) => `${i + 1}. Kelas ${t.kelas} — ${t.name} (${t.type || "Tampil"}: "${t.title || "-"}")`).join("\n")
    : `Belum ada perwakilan tampil Jumat untuk ${periode}.`;

  navigator.clipboard.writeText(text)
    .then(() => showToast("Daftar tampil Jumat disalin untuk MC!"))
    .catch(() => alert(text));
}

function exportTalentsCsv() {
  const rows = getFilteredTalents();
  if (!rows.length) {
    showToast("Belum ada data bakat untuk diunduh.");
    return;
  }
  const header = ["Periode", "Kelas", "Nama_Siswa", "Bidang", "Judul_Karya", "Penilaian", "Rekomendasi_Lomba", "Catatan"];
  const csvLines = [header.join(",")].concat(rows.map(t => [
    t.periode, t.kelas, t.name, t.type, t.title, (t.tags || []).join("; "), t.rekomendasi, t.note
  ].map(v => `"${String(v || "").replace(/"/g, '""')}"`).join(",")));

  const blob = new Blob(["\uFEFF" + csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `Bank_Bakat_Literasi_${getCurrentPeriod()}.csv`;
  a.click();
}

/* ============================================================
 * NAVIGASI TAB & FILTER LISTENERS
 * ============================================================ */
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    const target = btn.dataset.tab;
    document.querySelectorAll(".admin-panel").forEach(p => p.classList.toggle("hidden", p.id !== "tab-" + target));
  });
});

document.querySelectorAll(".filter-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    currentFilter = btn.dataset.filter;
    renderAdminGrid(getReportMap(getCurrentPeriod()));
  });
});

document.getElementById("weekSelector").addEventListener("change", renderAll);
["bakatScope", "talentFilter"].forEach(id => document.getElementById(id).addEventListener("change", renderBakatAndBooks));
document.getElementById("bookSearch").addEventListener("input", renderBakatAndBooks);
document.getElementById("detailModal").addEventListener("click", e => {
  if (e.target.id === "detailModal") closeDetailModal();
});

// Cek sesi login admin
if (adminPin) {
  showAdminDashboard();
}
