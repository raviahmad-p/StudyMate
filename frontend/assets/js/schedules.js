document.addEventListener("DOMContentLoaded", async () => {
  const apiBase =
    typeof API_BASE !== "undefined"
      ? API_BASE
      : (() => {
          const frontendSegmentIndex =
            window.location.pathname.indexOf("/frontend/");
          const appBasePath =
            frontendSegmentIndex >= 0
              ? window.location.pathname.slice(0, frontendSegmentIndex)
              : "";
          return `${appBasePath}/backend/api`;
        })();
  const dialog = document.getElementById("scheduleDialog");
  const form = document.getElementById("scheduleForm");
  const materialSelect = document.getElementById("scheduleMaterial");
  const status = document.getElementById("scheduleStatus");
  const formStatus = document.getElementById("scheduleFormStatus");
  const scheduleItems = document.getElementById("scheduleItems");
  const today = new Date();
  const dateKey = (date) => {
    const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return localDate.toISOString().slice(0, 10);
  };
  let schedules = [];
  let materials = [];
  let selectedDate = dateKey(today);
  let editingId = null;

  const escapeHtml = (value) => String(value || "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));

  async function request(url, options = {}) {
    const response = await fetch(url, { credentials: "include", ...options });
    const payload = await response.json();
    if (response.status === 401) {
      window.location.replace("index.html");
      throw new Error("Sesi berakhir.");
    }
    if (!response.ok || !payload.success) throw new Error(payload.message || "Permintaan gagal.");
    return payload;
  }

  function renderWeek() {
    const strip = document.getElementById("weekStrip");
    const monday = new Date(today);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const days = ["MIN", "SEN", "SEL", "RAB", "KAM", "JUM", "SAB"];
    strip.innerHTML = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);
      const key = dateKey(date);
      return `<button type="button" class="day-pill ${key === selectedDate ? "active" : ""}" data-date="${key}">
        <span>${days[date.getDay()]}</span><strong>${date.getDate()}</strong>
      </button>`;
    }).join("");
    strip.querySelectorAll(".day-pill").forEach((button) => {
      button.addEventListener("click", () => {
        selectedDate = button.dataset.date;
        renderWeek();
        renderSchedules();
      });
    });
  }

  function renderSchedules() {
    const list = selectedDate
      ? schedules.filter((item) => item.study_date === selectedDate)
      : schedules.filter((item) => item.study_date >= dateKey(today));
    document.getElementById("scheduleDateHeading").textContent = selectedDate
      ? new Date(`${selectedDate}T00:00:00`).toLocaleDateString("id-ID", { dateStyle: "full" })
      : "Semua jadwal mendatang";

    if (!list.length) {
      scheduleItems.innerHTML = '<p class="empty-state">Belum ada jadwal belajar untuk tanggal ini.</p>';
      return;
    }
    scheduleItems.innerHTML = list.map((item) => `
      <article class="activity-row schedule-record">
        <div class="schedule-record-info" data-time="${escapeHtml((item.study_time || '').slice(0,5))}">
          <strong>${escapeHtml(item.material_title)} · ${escapeHtml(item.title)}</strong>
          <span>${escapeHtml(item.study_date)} · ${escapeHtml(item.study_time)}${item.description ? ` · ${escapeHtml(item.description)}` : ""}</span>
        </div>
        <div class="schedule-record-actions">
          <span class="score-pill">${escapeHtml(item.status)}</span>
          ${item.status !== "Selesai" ? `<button type="button" class="btn-outline-primary complete-schedule-btn" data-id="${item.id}">Tandai selesai</button>` : ""}
          <button type="button" class="btn-outline-primary edit-schedule-btn" data-id="${item.id}">Edit</button>
          <button type="button" class="btn-outline-primary delete-schedule-btn" data-id="${item.id}">Hapus</button>
        </div>
      </article>`).join("");

    scheduleItems.querySelectorAll(".edit-schedule-btn").forEach((button) => {
      button.addEventListener("click", () => openDialog(schedules.find((item) => String(item.id) === button.dataset.id)));
    });
    scheduleItems.querySelectorAll(".delete-schedule-btn").forEach((button) => {
      button.addEventListener("click", () => deleteSchedule(button.dataset.id));
    });
    scheduleItems.querySelectorAll(".complete-schedule-btn").forEach((button) => {
      button.addEventListener("click", () => updateStatus(button.dataset.id, "Selesai"));
    });
  }

  function openDialog(schedule = null) {
    editingId = schedule ? Number(schedule.id) : null;
    document.getElementById("scheduleDialogTitle").textContent = schedule ? "Edit Jadwal Belajar" : "Tambah Jadwal Belajar";
    document.getElementById("saveScheduleBtn").textContent = schedule ? "Simpan Perubahan" : "Simpan Jadwal";
    materialSelect.value = schedule ? String(schedule.material_id) : (materials[0] ? String(materials[0].id) : "");
    document.getElementById("scheduleDate").value = schedule ? schedule.study_date : selectedDate;
    document.getElementById("scheduleTime").value = schedule ? schedule.study_time : "";
    document.getElementById("scheduleTitle").value = schedule ? schedule.title : "";
    document.getElementById("scheduleDescription").value = schedule ? schedule.description : "";
    formStatus.textContent = "";
    dialog.showModal();
  }

  async function deleteSchedule(id) {
    if (!window.confirm("Apakah Anda yakin ingin menghapus jadwal belajar ini?")) return;
    try {
      const payload = await request(`${apiBase}/schedules.php?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      status.textContent = payload.message;
      await loadSchedules();
    } catch (error) {
      status.textContent = error.message || "Jadwal gagal dihapus.";
    }
  }

  async function updateStatus(id, nextStatus) {
    try {
      const payload = await request(`${apiBase}/schedules.php`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: Number(id), status: nextStatus })
      });
      status.textContent = payload.message;
      await loadSchedules();
    } catch (error) {
      status.textContent = error.message || "Status jadwal gagal diperbarui.";
    }
  }

  async function loadSchedules() {
    const payload = await request(`${apiBase}/schedules.php`);
    schedules = payload.data;
    renderSchedules();
  }

  document.getElementById("addScheduleBtn").addEventListener("click", () => {
    if (!materials.length) {
      status.textContent = "Jadwal belum dapat dibuat karena belum ada materi Sistem Informasi yang tersedia.";
      return;
    }
    openDialog();
  });
  document.getElementById("showAllSchedulesBtn").addEventListener("click", () => {
    selectedDate = null;
    renderWeek();
    renderSchedules();
  });
  document.getElementById("cancelScheduleBtn").addEventListener("click", () => dialog.close());
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const body = {
      material_id: Number(materialSelect.value),
      study_date: document.getElementById("scheduleDate").value,
      study_time: document.getElementById("scheduleTime").value,
      title: document.getElementById("scheduleTitle").value.trim(),
      description: document.getElementById("scheduleDescription").value.trim()
    };
    const submit = document.getElementById("saveScheduleBtn");
    submit.disabled = true;
    try {
      const payload = await request(`${apiBase}/schedules.php${editingId ? `?id=${editingId}` : ""}`, {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, id: editingId })
      });
      dialog.close();
      status.textContent = payload.message;
      selectedDate = body.study_date;
      renderWeek();
      await loadSchedules();
    } catch (error) {
      formStatus.textContent = error.message || "Jadwal gagal disimpan.";
    } finally {
      submit.disabled = false;
    }
  });

  try {
    const [materialPayload, schedulePayload] = await Promise.all([
      request(`${apiBase}/materials.php`),
      request(`${apiBase}/schedules.php`)
    ]);
    materials = materialPayload.data;
    schedules = schedulePayload.data;
    materialSelect.innerHTML = materials.length
      ? materials.map((item) => `<option value="${item.id}">${escapeHtml(item.title)}</option>`).join("")
      : '<option value="">Materi belum tersedia</option>';
    document.getElementById("addScheduleBtn").disabled = materials.length === 0;
    renderWeek();
    renderSchedules();
  } catch (error) {
    status.textContent = error.message || "Jadwal belajar gagal dimuat.";
  }
});
