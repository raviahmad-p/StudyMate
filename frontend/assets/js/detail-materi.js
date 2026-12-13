document.addEventListener("DOMContentLoaded", async () => {
  const params = new URLSearchParams(window.location.search);
  const escapeHtml = (value) => String(value || "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
  const createModulePdfBlob = (material) => {
    const pdfLines = [
      material.title || "Materi Pembelajaran",
      "",
      material.summary || material.about || "Materi pembelajaran Sistem Informasi.",
      "",
      "Submateri:"
    ];
    (material.submaterials || []).forEach((submaterial, index) => {
      pdfLines.push(`${index + 1}. ${submaterial.title}`);
      if (submaterial.summary) pdfLines.push(`   ${submaterial.summary}`);
    });
    pdfLines.push("", "Rangkuman:");
    (material.submaterials || []).forEach((submaterial) => {
      if (submaterial.summary_text) pdfLines.push(`- ${submaterial.summary_text}`);
    });

    const wrappedLines = [];
    pdfLines.forEach((line) => {
      const text = String(line || "");
      if (text.length <= 84) {
        wrappedLines.push(text);
      } else {
        for (let index = 0; index < text.length; index += 84) {
          wrappedLines.push(text.slice(index, index + 84));
        }
      }
    });

    const escapePdfText = (text) => text
      .replace(/\\/g, "\\\\")
      .replace(/\(/g, "\\(")
      .replace(/\)/g, "\\)");

    let stream = "BT\n/F1 11 Tf\n48 780 Td\n";
    wrappedLines.forEach((line, index) => {
      if (index > 0) stream += "0 -15 Td\n";
      stream += `(${escapePdfText(line)}) Tj\n`;
    });
    stream += "ET";

    const objects = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"
    ];

    let pdf = "%PDF-1.4\n";
    const offsets = [0];
    objects.forEach((object, index) => {
      offsets.push(pdf.length);
      pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    });
    const xrefOffset = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += "0000000000 65535 f \n";
    offsets.slice(1).forEach((offset) => {
      pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
    });
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
    return new Blob([pdf], { type: "application/pdf" });
  };

  const downloadBlob = (blob, title) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeTitle = String(title || "materi")
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
      .replace(/\s+/g, "_");
    link.href = url;
    link.download = `${safeTitle}.pdf`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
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
      metaSummary.textContent = `${material.submaterial_count || 0} submateri • PDF • Materi pembelajaran`;
    }
    const modulePoster = document.querySelector(".module-poster");
    if (modulePoster) {
      modulePoster.classList.add("has-module-icon");
      modulePoster.dataset.moduleCode = material.code || "";
      let iconHost = modulePoster.querySelector(".module-detail-icon");
      if (!iconHost) {
        iconHost = document.createElement("div");
        iconHost.className = "module-detail-icon";
        modulePoster.insertBefore(iconHost, modulePoster.lastElementChild);
      }
      iconHost.innerHTML = moduleIcons[material.code] || moduleIcons["MODUL-01"];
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

    await StudyMateDownloads.registerServiceWorker();
    if (await StudyMateDownloads.isOfflineMaterial(material.id)) {
      offlineButton.textContent = "✓ Tersimpan untuk offline";
    }

    if (!material.has_file) {
      downloadButton.disabled = false;
      downloadButton.textContent = "Unduh PDF";
    }

    const offlineSave = async () => {
      offlineButton.disabled = true;
      status.textContent = "Menyimpan modul untuk offline...";
      try {
        await StudyMateDownloads.saveOfflineMaterial(material);
        offlineButton.textContent = "✓ Tersimpan untuk offline";
        status.textContent = "Modul dan submateri berhasil tersimpan untuk offline.";
      } catch (error) {
        status.textContent = error.message || "Modul gagal disimpan untuk offline.";
      } finally {
        offlineButton.disabled = false;
      }
    };

    const download = async () => {
      downloadButton.disabled = true;
      status.textContent = "Memeriksa dan mengunduh PDF...";
      try {
        if (material.has_file) {
          const result = await StudyMateDownloads.downloadMaterial(material);
          status.textContent = result.alreadySaved
            ? "Materi ini sudah tersimpan offline; tidak diunduh ulang."
            : "PDF berhasil diunduh dan disimpan untuk offline.";
          if (!result.alreadySaved) offlineButton.textContent = "✓ Tersimpan untuk offline";
        } else {
          const blob = createModulePdfBlob(material);
          downloadBlob(blob, material.title);
          await StudyMateDownloads.savePdfOffline(material, blob);
          offlineButton.textContent = "✓ Tersimpan untuk offline";
          status.textContent = "PDF modul berhasil dibuat dan disimpan untuk offline.";
        }
      } catch (error) {
        status.textContent = error.message || "Download gagal.";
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
