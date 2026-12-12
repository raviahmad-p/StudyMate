document.addEventListener("DOMContentLoaded", async () => {
  const grid = document.getElementById("materiGrid");
  const status = document.getElementById("materiStatus");
  const filterContainer = document.getElementById("categoryFilters");
  const search = document.getElementById("materiSearch");
  const apiBase = typeof API_BASE !== "undefined" ? API_BASE : "/StudyMate/StudyMate-main/backend/api";
  let materials = [];
  let activeCategory = "Semua";
  let keyword = "";
  let downloadedIds = new Set();

  const escapeHtml = (value) => String(value || "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));

  async function loadMaterials() {
    const response = await fetch(`${apiBase}/materials.php`, { credentials: "include" });
    const payload = await response.json();
    if (response.status === 401) {
      window.location.replace("index.html");
      return;
    }
    if (!response.ok || !payload.success) {
      throw new Error(payload.message || "Materi belajar gagal dimuat.");
    }
    materials = payload.data;
  }

  function renderFilters() {
    const categories = [...new Set(materials.map((item) => item.category).filter(Boolean))];
    filterContainer.innerHTML = [
      '<button type="button" class="filter-pill active" data-filter="Semua">Semua</button>',
      ...categories.map((category) =>
        `<button type="button" class="filter-pill" data-filter="${escapeHtml(category)}">${escapeHtml(category)}</button>`
      )
    ].join("");

    filterContainer.querySelectorAll(".filter-pill").forEach((button) => {
      button.addEventListener("click", () => {
        filterContainer.querySelectorAll(".filter-pill").forEach((pill) => pill.classList.remove("active"));
        button.classList.add("active");
        activeCategory = button.dataset.filter;
        renderMaterials();
      });
    });
  }

  function renderMaterials() {
    const filtered = materials.filter((item) => {
      const matchCategory = activeCategory === "Semua" || item.category === activeCategory;
      const text = `${item.title} ${item.summary || ""} ${item.category || ""}`.toLocaleLowerCase();
      return matchCategory && text.includes(keyword.toLocaleLowerCase());
    });

    if (!filtered.length) {
      grid.innerHTML = '<div class="card-panel"><p>Belum ada materi pembelajaran Sistem Informasi yang tersedia.</p></div>';
      return;
    }

    grid.innerHTML = filtered.map((item) => {
      const downloaded = downloadedIds.has(String(item.id));
      const title = escapeHtml(item.title);
      const category = escapeHtml(item.category);
      const summary = escapeHtml(item.summary || "Deskripsi materi belum tersedia.");
      const fileButton = item.has_file
        ? `<button type="button" class="btn-primary download-material-btn" data-material-id="${item.id}">${downloaded ? "✓ Tersimpan offline" : "⬇️ Download PDF"}</button>`
        : '<button type="button" class="btn-primary" disabled title="PDF belum tersedia">PDF belum tersedia</button>';

      return `
        <article class="materi-card">
          <div class="materi-thumb">
            <span style="font-size:0.72rem;font-weight:700;opacity:0.9;">${category || "SISTEM INFORMASI"}</span>
            <strong style="font-size:0.95rem;">${escapeHtml(item.code || "Materi")}</strong>
          </div>
          <div style="margin-top:12px;">
            <span class="score-pill">${category || "Sistem Informasi"}</span>
            <h3 style="margin-top:8px;">${title}</h3>
            <p class="materi-meta">${summary}</p>
            <p class="materi-meta">${item.is_studied ? "Sudah dipelajari" : "Belum dipelajari"}</p>
          </div>
          <div style="display:grid;gap:8px;">
            <a href="detail-materi.html?id=${encodeURIComponent(item.id)}" class="btn-outline-primary" style="text-align:center;text-decoration:none;">Buka Materi</a>
            ${fileButton}
            <a href="${StudyMateDownloads.viewerUrl(item.id)}" class="btn-outline-primary offline-open-btn" style="text-align:center;text-decoration:none;${downloaded ? "" : "display:none;"}">Buka Offline</a>
            <button type="button" class="btn-outline-primary material-progress-btn" data-material-id="${item.id}" data-studied="${item.is_studied ? "true" : "false"}">
              ${item.is_studied ? "Tandai belum dipelajari" : "Tandai sudah dipelajari"}
            </button>
          </div>
        </article>`;
    }).join("");

    grid.querySelectorAll(".download-material-btn").forEach((button) => {
      button.addEventListener("click", async () => {
        const material = materials.find((item) => String(item.id) === button.dataset.materialId);
        button.disabled = true;
        try {
          const result = await StudyMateDownloads.downloadMaterial(material);
          if (!result.alreadySaved) downloadedIds.add(String(material.id));
          status.textContent = result.alreadySaved
            ? `${material.title} sudah tersedia offline.`
            : `${material.title} berhasil diunduh dan disimpan untuk offline.`;
          renderMaterials();
        } catch (error) {
          status.textContent = error.message || "Download gagal.";
          button.disabled = false;
        }
      });
    });

    grid.querySelectorAll(".material-progress-btn").forEach((button) => {
      button.addEventListener("click", async () => {
        const material = materials.find((item) => String(item.id) === button.dataset.materialId);
        const isStudied = button.dataset.studied !== "true";
        button.disabled = true;
        try {
          const response = await fetch(`${apiBase}/materials.php`, {
            method: "PATCH",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: material.id, is_studied: isStudied })
          });
          if (response.status === 401) {
            window.location.replace("index.html");
            return;
          }
          const payload = await response.json();
          if (!response.ok || !payload.success) throw new Error(payload.message || "Status materi gagal diperbarui.");
          material.is_studied = isStudied;
          status.textContent = payload.message;
          renderMaterials();
        } catch (error) {
          status.textContent = error.message || "Status materi gagal diperbarui.";
          button.disabled = false;
        }
      });
    });
  }

  search.addEventListener("input", () => {
    keyword = search.value.trim();
    renderMaterials();
  });

  try {
    await StudyMateDownloads.registerServiceWorker();
    downloadedIds = new Set((await StudyMateDownloads.listDownloadedMaterials()).map((item) => String(item.id)));
    await loadMaterials();
    renderFilters();
    renderMaterials();
  } catch (error) {
    status.textContent = error.message || "Materi belajar gagal dimuat.";
    grid.innerHTML = "";
  }
});
