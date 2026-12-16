document.addEventListener("DOMContentLoaded", async () => {
  const params = new URLSearchParams(window.location.search);
  const escapeHtml = (value) => String(value || "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
  const requestedId = params.get("id");
  const status = document.getElementById("detailDownloadStatus");
  const downloadButton = document.getElementById("downloadDetailBtn");
  const offlineButton = document.getElementById("saveOfflineBtn");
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

  if (!requestedId) {
    status.textContent = "ID materi tidak ditemukan.";
    downloadButton.disabled = true;
    offlineButton.disabled = true;
    return;
  }

  try {
    const response = await fetch(`${apiBase}/materials.php?id=${encodeURIComponent(requestedId)}`, {
      credentials: "include"
    });
    const payload = await response.json();
    if (response.status === 401) {
      window.location.replace("index.html");
      return;
    }
    if (!response.ok || !payload.success) {
      throw new Error(payload.message || "Materi tidak dapat dimuat.");
    }

    const material = payload.data;
    document.title = `${material.title} - StudyMate`;
    const detailPageTitle = document.getElementById("detailPageTitle");
    const detailPageSubtitle = document.getElementById("detailPageSubtitle");
    if (detailPageTitle) detailPageTitle.textContent = material.title;
    if (detailPageSubtitle) detailPageSubtitle.textContent = "Pelajari prinsip dasar " + material.title;
    const detailSubmaterials = document.getElementById("detailSubmaterials");
    if (detailPageTitle && detailSubmaterials) {
      detailPageTitle.classList.add("detail-module-title-link");
      detailPageTitle.addEventListener("click", () => {
        detailSubmaterials.hidden = false;
        detailSubmaterials.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
    const detailTitle = document.getElementById("detailTitle");
    const detailCategory = document.getElementById("detailCategory");
    const detailMeta = document.getElementById("detailMeta");
    if (detailTitle) detailTitle.textContent = material.title;
    if (detailCategory) detailCategory.textContent = material.category.toUpperCase();
    if (detailMeta) {
      detailMeta.textContent = [material.code, material.meta_label]
        .filter(Boolean)
        .join(" · ") || "Materi pembelajaran";
    }
    const metaSummary = document.getElementById("detailMetaSummary");
    if (metaSummary) {
      metaSummary.textContent = `${material.submaterial_count || 0} topik belajar • Presentasi PDF`;
    }
    const modulePoster = document.querySelector(".module-poster");
    if (modulePoster) {
      const moduleCode = /^MODUL-(\d{2})$/.exec(String(material.code || ""));
      const moduleNumber = moduleCode ? moduleCode[1] : "01";
      const coverImage = document.getElementById("detailCoverImage");
      if (coverImage) {
        coverImage.src = `assets/img/module-covers/cover-modul-${moduleNumber}.svg`;
        coverImage.alt = `Ilustrasi ${material.title}`;
      }
    }
    const detailAbout = document.getElementById("detailAbout");
    if (detailAbout) {
      detailAbout.textContent = material.about || material.summary || "Deskripsi materi belum tersedia.";
    }

    const topics = document.getElementById("detailTopics");
    topics.replaceChildren();
    if (Array.isArray(material.topics) && material.topics.length) {
      material.topics.forEach((topic) => {
        const item = document.createElement("li");
        item.textContent = topic;
        topics.appendChild(item);
      });
    } else {
      const item = document.createElement("li");
      item.textContent = "Rincian topik materi belum tersedia.";
      topics.appendChild(item);
    }

    const submaterialList = document.getElementById("submaterialList");
    const submaterialProgress = document.getElementById("submaterialProgress");
    const submaterials = Array.isArray(material.submaterials) ? material.submaterials : [];
    if (submaterialProgress) submaterialProgress.innerHTML = `
      <strong>Progres submateri: ${material.submaterial_completed || 0}/${material.submaterial_count || submaterials.length}</strong>
      <div class="progress-track"><div class="progress-fill" style="width:${material.progress_percent || 0}%"></div></div>`;

    if (submaterialList) submaterialList.innerHTML = submaterials.length
      ? submaterials.map((submaterial) => `
          <article class="submaterial-card">
            <button type="button" class="submaterial-toggle" data-submaterial-id="${submaterial.id}">
              <strong>${escapeHtml(submaterial.title)}</strong>
              <span>${submaterial.is_studied ? "Sudah dipelajari" : "Belum dipelajari"}</span>
            </button>
            <div class="submaterial-content" hidden>
              <p>${escapeHtml(submaterial.summary || "")}</p>
              <div>${escapeHtml(submaterial.content || "").replace(/\n/g, "<br>")}</div>
              ${submaterial.example_text ? `<h4>Contoh penerapan</h4><p>${escapeHtml(submaterial.example_text)}</p>` : ""}
              ${submaterial.summary_text ? `<h4>Rangkuman</h4><p>${escapeHtml(submaterial.summary_text)}</p>` : ""}
              <button type="button" class="btn-primary submaterial-mark-btn" data-submaterial-id="${submaterial.id}" data-studied="${submaterial.is_studied ? "true" : "false"}">
                ${submaterial.is_studied ? "Batalkan status dipelajari" : "Tandai Sudah Dipelajari"}
              </button>
            </div>
          </article>`).join("")
      : '<p class="materi-meta">Submateri belum tersedia.</p>';

    if (submaterialList) submaterialList.querySelectorAll(".submaterial-toggle").forEach((button) => {
      button.addEventListener("click", () => {
        const card = button.closest(".submaterial-card");
        const content = card.querySelector(".submaterial-content");
        content.hidden = !content.hidden;
      });
    });

    if (submaterialList) submaterialList.querySelectorAll(".submaterial-mark-btn").forEach((button) => {
      button.addEventListener("click", async () => {
        const isStudied = button.dataset.studied !== "true";
        button.disabled = true;
        try {
          const response = await fetch(`${apiBase}/materials.php`, {
            method: "PATCH",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              submaterial_id: Number(button.dataset.submaterialId),
              is_studied: isStudied
            })
          });
          const payload = await response.json();
          if (!response.ok || !payload.success) throw new Error(payload.message || "Status submateri gagal diperbarui.");
          status.textContent = payload.message;
          window.location.reload();
        } catch (error) {
          status.textContent = error.message || "Status submateri gagal diperbarui.";
          button.disabled = false;
        }
      });
    });

    try {
      await StudyMateDownloads.registerServiceWorker();
    } catch (error) {
      status.textContent = error.message || "Penyimpanan offline tidak tersedia pada browser ini.";
    }
    const pdfViewer = document.getElementById("modulePdfViewer");
    const materialPdfUrl = await StudyMateDownloads.getMaterialUrl(material.id);
    let pdfObjectUrl = null;
    const showPresentation = async () => {
      if (!pdfViewer) return;
      const cachedPdf = await StudyMateDownloads.getCachedResponse(materialPdfUrl);
      if (cachedPdf) {
        if (pdfObjectUrl) URL.revokeObjectURL(pdfObjectUrl);
        pdfObjectUrl = URL.createObjectURL(await cachedPdf.blob());
        pdfViewer.src = pdfObjectUrl;
      } else {
        pdfViewer.src = `${materialPdfUrl}&inline=1`;
      }
    };
    await showPresentation();
    if (await StudyMateDownloads.isPdfOffline(material.id)) {
      offlineButton.textContent = "✓ PDF tersimpan offline";
    }

    const offlineSave = async () => {
      offlineButton.disabled = true;
      status.textContent = "Menyimpan PDF untuk offline...";
      try {
        const result = await StudyMateDownloads.saveMaterialOffline(material);
        await showPresentation();
        offlineButton.textContent = "✓ PDF tersimpan offline";
        status.textContent = result.alreadySaved
          ? "PDF modul ini sudah tersedia untuk offline."
          : "PDF modul berhasil disimpan untuk dibaca offline.";
      } catch (error) {
        status.textContent = error.message || "PDF gagal disimpan untuk offline.";
      } finally {
        offlineButton.disabled = false;
      }
    };

    const download = async () => {
      downloadButton.disabled = true;
      status.textContent = "Menyiapkan PDF...";
      try {
        const result = await StudyMateDownloads.downloadMaterial(material);
        await showPresentation();
        offlineButton.textContent = "✓ PDF tersimpan offline";
        status.textContent = result.alreadySaved
          ? "PDF sudah tersimpan offline dan berhasil diunduh."
          : "File PDF berhasil diunduh dan disimpan untuk offline.";
      } catch (error) {
        status.textContent = error.message || "PDF gagal diunduh.";
      } finally {
        downloadButton.disabled = false;
      }
    };

    downloadButton.addEventListener("click", download);
    offlineButton.addEventListener("click", offlineSave);

    const showSubmaterialsButton = document.getElementById("showSubmaterialsBtn");
    if (showSubmaterialsButton && detailSubmaterials) {
      showSubmaterialsButton.addEventListener("click", () => {
        detailSubmaterials.hidden = false;
        detailSubmaterials.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  } catch (error) {
    status.textContent = error.message || "Materi tidak dapat dimuat.";
    downloadButton.disabled = true;
    offlineButton.disabled = true;
  }
});
