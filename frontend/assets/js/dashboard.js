document.addEventListener("DOMContentLoaded", async () => {
  const menuBtn = document.getElementById("profileMenuBtn");
  const dropdown = document.getElementById("profileDropdown");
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

  if (menuBtn && dropdown) {
    menuBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      dropdown.classList.toggle("open");
    });
    document.addEventListener("click", () => dropdown.classList.remove("open"));
  }

  const activities = document.getElementById("recentActivitiesList");
  const schedules = document.getElementById("todayScheduleList");
  const setEmpty = (element, text) => {
    element.innerHTML = `<p class="empty-state">${text}</p>`;
  };

  try {
    const response = await fetch(`${apiBase}/dashboard-summary.php`, { credentials: "include" });
    const payload = await response.json();
    if (response.status === 401) {
      window.location.replace("index.html");
      return;
    }
    if (!response.ok || !payload.success) {
      throw new Error(payload.message || "Ringkasan dashboard gagal dimuat.");
    }

    const { stats, upcoming_schedules: upcoming, recent_quiz_results: results } = payload.data;
    document.getElementById("progressPercentLabel").textContent = `${stats.progress_percent}%`;
    document.getElementById("progressDetailLabel").textContent =
      `Materi selesai: ${stats.studied_materials}/${stats.total_materials}`;
    document.getElementById("progressBarFill").style.width = `${stats.progress_percent}%`;
    [
      ["dashboardMaterialsCount", stats.total_materials],
      ["dashboardNotesCount", stats.notes],
      ["dashboardQuizCount", stats.quiz_attempts],
      [
        "dashboardAverageScore",
        stats.quiz_average === null ? "Belum ada nilai" : `${stats.quiz_average}/100`
      ]
    ].forEach(([elementId, value]) => {
      const element = document.getElementById(elementId);
      if (element) element.textContent = value;
    });

    if (upcoming.length) {
      schedules.innerHTML = upcoming.map((item) => `
        <div class="schedule-item">
          <small>${escapeHtml(item.study_date)} · ${escapeHtml(item.study_time)}</small>
          <strong>${escapeHtml(item.material_title)}</strong>
          <span>${escapeHtml(item.title)}</span>
        </div>`).join("");
    } else {
      setEmpty(schedules, "Belum ada jadwal belajar mendatang.");
    }

    if (results.length) {
      activities.innerHTML = results.map((item) => `
        <div class="activity-row">
          <div>
            <strong>${escapeHtml(item.quiz_title)}</strong>
            <span>${escapeHtml(item.material_title)} · ${escapeHtml(item.completed_at)}</span>
          </div>
          <span class="score-pill">Nilai ${escapeHtml(item.score)}</span>
        </div>`).join("");
    } else {
      setEmpty(activities, "Belum ada hasil kuis tersimpan.");
    }
  } catch (error) {
    const status = document.getElementById("dashboardStatus");
    status.textContent = error.message || "Ringkasan dashboard gagal dimuat.";
  }
});

function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}
