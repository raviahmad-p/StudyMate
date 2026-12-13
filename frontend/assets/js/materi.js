document.addEventListener("DOMContentLoaded", async () => {
  const grid = document.getElementById("materiGrid");
  const status = document.getElementById("materiStatus");
  const filterContainer = document.getElementById("categoryFilters");
  const search = document.getElementById("materiSearch");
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
  let materials = [];
  let activeCategory = "Semua";
  let keyword = "";
  let downloadedIds = new Set();


  const escapeHtml = (value) => String(value || "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));

  const moduleIcons = {
    "MODUL-01": '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="16"/><path d="M24 14v20M14 24h20"/><circle cx="24" cy="24" r="5"/></svg>',
    "MODUL-02": '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="12" width="32" height="24" rx="4"/><path d="M8 20h32M16 20v16M24 20v16M32 20v16"/></svg>',
    "MODUL-03": '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="17"/><path d="M24 7a17 17 0 0 1 0 34M24 7a17 17 0 0 0 0 34M7 24h34"/></svg>',
    "MODUL-04": '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 38V12h28v26H10zM16 38V18h16v20M21 18v-6h6v6"/></svg>',
    "MODUL-05": '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="20" cy="20" r="10"/><path d="M27 27l10 10M20 15v10M15 20h10"/></svg>',
    "MODUL-06": '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="9" width="32" height="12" rx="3"/><rect x="8" y="27" width="32" height="12" rx="3"/><path d="M24 21v6M14 15h20M14 33h20"/></svg>',
    "MODUL-07": '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="3"/><rect x="27" y="27" width="13" height="13" rx="3"/><rect x="27" y="8" width="13" height="13" rx="3"/><path d="M21 14h6M33 21v6M21 34h6"/></svg>',
    "MODUL-08": '<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="9" y="10" width="30" height="24" rx="3"/><path d="M17 39h14M24 34v5M15 17h18M15 23h11"/></svg>'
  };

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
      const title = escapeHtml(item.title);
      const category = escapeHtml(item.category);
      const subCount = Number(item.submaterial_count || 0);
      const visualCategory = {
        "MODUL-01": "Konsep",
        "MODUL-02": "Bisnis",
        "MODUL-03": "Perencanaan",
        "MODUL-04": "Perencanaan",
        "MODUL-05": "Analisis",
        "MODUL-06": "Basis Data",
        "MODUL-07": "Basis Data",
        "MODUL-08": "Desain"
      }[item.code] || category || "Sistem Informasi";
      return `
        <a href="detail-materi.html?id=${encodeURIComponent(item.id)}" class="materi-card">
          <span class="materi-card-icon module-icon-${escapeHtml(item.code || "01")}">${moduleIcons[item.code] || moduleIcons["MODUL-01"]}</span>
          <div class="materi-card-copy">
            <h3>${title}</h3>
            <p class="materi-meta">${escapeHtml(visualCategory)} • ${subCount} submateri • PDF</p>
          </div>
        </a>`;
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

  if (search) {
    search.addEventListener("input", () => {
      keyword = search.value.trim();
      renderMaterials();
    });
  }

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
