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
  const fallbackMaterials = [
    { id: 1, code: "MODUL-01", title: "Sistem Informasi", category: "Dasar Sistem", summary: "Memahami konsep data, informasi, dan komponen sistem informasi.", submaterial_count: 1 },
    { id: 2, code: "MODUL-02", title: "SI untuk Bisnis", category: "Penerapan", summary: "Mengetahui peran teknologi informasi dalam mendukung proses bisnis.", submaterial_count: 1 },
    { id: 3, code: "MODUL-03", title: "PBL dan SDLC", category: "Pengembangan", summary: "Mempelajari siklus pengembangan sistem dan pendekatan PBL.", submaterial_count: 1 },
    { id: 4, code: "MODUL-04", title: "User Requirements", category: "Analisis", summary: "Mengidentifikasi kebutuhan pengguna dan membuat spesifikasi sistem.", submaterial_count: 1 },
    { id: 5, code: "MODUL-05", title: "Dataflow Diagram (DFD)", category: "Pemodelan", summary: "Memodelkan aliran data dalam proses dan antarmuka sistem.", submaterial_count: 1 },
    { id: 6, code: "MODUL-06", title: "Entity Relationship Diagram (ERD)", category: "Pemodelan", summary: "Merancang struktur data dan hubungan antar entitas.", submaterial_count: 1 },
    { id: 7, code: "MODUL-07", title: "Testing", category: "Pengujian", summary: "Memahami jenis pengujian dan strategi menjamin kualitas sistem.", submaterial_count: 1 }
  ];
  let materials = [...fallbackMaterials];
  let activeCategory = "Semua";
  let keyword = "";
  const escapeHtml = (value) => String(value || "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));

  const moduleCovers = {
    "MODUL-01": "assets/img/module-covers/cover-modul-01.svg",
    "MODUL-02": "assets/img/module-covers/cover-modul-02.svg",
    "MODUL-03": "assets/img/module-covers/cover-modul-03.svg",
    "MODUL-04": "assets/img/module-covers/cover-modul-04.svg",
    "MODUL-05": "assets/img/module-covers/cover-modul-05.svg",
    "MODUL-06": "assets/img/module-covers/cover-modul-06.svg",
    "MODUL-07": "assets/img/module-covers/cover-modul-07.svg"
  };

  async function loadMaterials() {
    const response = await fetch(`${apiBase}/materials.php`, { credentials: "include" });
    const payload = await response.json();
    if (response.status === 401) {
      materials = [...fallbackMaterials];
      return;
    }
    if (!response.ok || !payload.success) {
      throw new Error(payload.message || "Materi belajar gagal dimuat.");
    }
    materials = Array.isArray(payload.data) ? payload.data : [...fallbackMaterials];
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
      grid.innerHTML = '<div class="materi-empty"><span aria-hidden="true">⌕</span><strong>Modul tidak ditemukan</strong><p>Coba kata kunci atau kategori yang berbeda.</p></div>';
      return;
    }

    grid.innerHTML = filtered.map((item) => {
      const title = escapeHtml(item.title);
      const category = escapeHtml(item.category);
      const code = String(item.code || "");
      const moduleNumber = escapeHtml(code.replace("MODUL-", "") || "00");
      const iconClass = escapeHtml(code.replace(/[^A-Z0-9-]/g, ""));
      const cover = moduleCovers[item.code] || moduleCovers["MODUL-01"];
      const summary = escapeHtml(item.summary || "Buka materi untuk melihat ringkasan dan topik pembelajaran.");
      const topicCount = Number(item.submaterial_count || (Array.isArray(item.topics) ? item.topics.length : 0));
      return `
        <a href="detail-materi.html?id=${encodeURIComponent(item.id)}" class="materi-card module-card ${iconClass}">
          <div class="module-card-cover">
            <img class="module-cover-image" src="${cover}" alt="" loading="lazy" decoding="async" />
            <div class="module-card-topline"><span>MODUL ${moduleNumber}</span><span class="module-file-pill">PDF</span></div>
          </div>
          <div class="materi-card-copy">
            <span class="module-card-category">${category}</span>
            <h3>${title}</h3>
            <p class="materi-card-description">${summary}</p>
          </div>
          <span class="module-card-footer"><span>${topicCount} topik belajar</span><span class="module-card-link">Buka modul <b aria-hidden="true">↗</b></span></span>
        </a>`;
    }).join("");
    const countLabel = document.getElementById("materiModuleCount");
    if (countLabel) countLabel.textContent = String(materials.length).padStart(2, "0");
  }

  if (search) {
    search.addEventListener("input", () => {
      keyword = search.value.trim();
      renderMaterials();
    });
  }

  try {
    await StudyMateDownloads.registerServiceWorker();
    await loadMaterials();
    renderFilters();
    renderMaterials();
  } catch (error) {
    status.textContent = "";
    materials = [...fallbackMaterials];
    renderFilters();
    renderMaterials();
  }
});
