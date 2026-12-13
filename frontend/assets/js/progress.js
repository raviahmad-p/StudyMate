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
  const status = document.getElementById("progressStatus");
  const list = document.getElementById("progressMaterialList");
  const escapeHtml = (value) => String(value || "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));

  try {
    let response;
    try {
      response = await fetch(`${apiBase}/progress.php`, { credentials: "include" });
    } catch (error) {
      throw new Error("Tidak dapat menghubungi API progres. Pastikan Apache dan MySQL XAMPP berjalan.");
    }
    const payload = await response.json();
    if (response.status === 401) {
      window.location.replace("index.html");
      return;
    }
    if (!response.ok || !payload.success) {
      throw new Error(payload.message || "Progres belajar gagal dimuat.");
    }

    const { stats, materials } = payload.data;
    document.getElementById("progressPercent").textContent = `${stats.progress_percent}%`;
    document.getElementById("progressSummary").textContent =
      `Selesai: ${stats.submaterial_completed} dari ${stats.submaterial_total} submateri · ${stats.studied_materials} modul selesai.`;
    document.getElementById("progressBar").style.width = `${stats.progress_percent}%`;
    document.getElementById("progressMaterials").textContent =
      `${stats.studied_materials} dari ${stats.total_materials}`;
    document.getElementById("progressQuizCount").textContent =
      `${stats.submaterial_completed * 15} menit`;
    document.getElementById("progressQuizAverage").textContent =
      `${stats.quiz_attempts} kuis`;
    document.getElementById("achievementMaterials").textContent =
      `${stats.studied_materials} materi selesai`;
    document.getElementById("achievementQuiz").textContent =
      stats.quiz_average !== null && stats.quiz_average >= 85
        ? "Nilai di atas 85"
        : "Mulai raih nilai terbaik";
    list.innerHTML = materials.length
      ? materials.map((material) => `
          <div class="activity-row">
            <div><strong>${escapeHtml(material.title)}</strong><span>${escapeHtml(material.category)}</span></div>
            <div style="text-align:right;">
              <span class="score-pill">${material.progress_percent}% selesai</span>
              <div style="font-size:0.72rem;color:var(--text-muted);margin-top:4px;">${material.submaterial_completed}/${material.submaterial_count} submateri</div>
            </div>
          </div>`).join("")
      : '<p class="empty-state">Belum ada materi pembelajaran untuk dihitung dalam progres.</p>';
  } catch (error) {
    status.textContent = error.message || "Progres belajar gagal dimuat.";
    list.innerHTML = "";
  }
});
