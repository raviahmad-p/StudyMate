document.addEventListener("DOMContentLoaded", async () => {
  const apiBase = typeof API_BASE !== "undefined" ? API_BASE : "/StudyMate/StudyMate-main/backend/api";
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
      `Selesai: ${stats.studied_materials} · Belum selesai: ${stats.total_materials - stats.studied_materials} dari ${stats.total_materials} materi tersedia.`;
    document.getElementById("progressBar").style.width = `${stats.progress_percent}%`;
    document.getElementById("progressMaterials").textContent =
      `${stats.studied_materials} dari ${stats.total_materials}`;
    document.getElementById("progressQuizCount").textContent = stats.quiz_attempts;
    document.getElementById("progressQuizAverage").textContent =
      stats.quiz_average === null ? "Belum ada nilai" : `${stats.quiz_average}/100`;
    list.innerHTML = materials.length
      ? materials.map((material) => `
          <div class="activity-row">
            <div><strong>${escapeHtml(material.title)}</strong><span>${escapeHtml(material.category)}</span></div>
            <span class="score-pill">${material.is_studied ? "Sudah dipelajari" : "Belum dipelajari"}</span>
          </div>`).join("")
      : '<p class="empty-state">Belum ada materi pembelajaran untuk dihitung dalam progres.</p>';
  } catch (error) {
    status.textContent = error.message || "Progres belajar gagal dimuat.";
    list.innerHTML = "";
  }
});
