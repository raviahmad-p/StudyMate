document.addEventListener("DOMContentLoaded", async () => {
  const params = new URLSearchParams(window.location.search);
  const requestedId = params.get("id");
  const status = document.getElementById("detailDownloadStatus");
  const downloadButton = document.getElementById("downloadDetailBtn");
  const offlineButton = document.getElementById("saveOfflineBtn");
  const apiBase = typeof API_BASE !== "undefined" ? API_BASE : "/StudyMate/StudyMate-main/backend/api";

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
    document.getElementById("detailTitle").textContent = material.title;
    document.getElementById("detailCategory").textContent = material.category.toUpperCase();
    document.getElementById("detailMeta").textContent = [material.code, material.meta_label]
      .filter(Boolean)
      .join(" · ") || "Materi pembelajaran";
    document.getElementById("detailAbout").textContent = material.about || material.summary || "Deskripsi materi belum tersedia.";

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

    if (!material.has_file) {
      downloadButton.disabled = true;
      offlineButton.disabled = true;
      status.textContent = "File PDF untuk materi ini belum tersedia.";
      return;
    }

    await StudyMateDownloads.registerServiceWorker();
    if (await StudyMateDownloads.hasMaterial(material.id)) {
      offlineButton.textContent = "✓ Tersimpan untuk offline";
    }

    const download = async () => {
      downloadButton.disabled = true;
      offlineButton.disabled = true;
      status.textContent = "Memeriksa dan mengunduh PDF...";
      try {
        const result = await StudyMateDownloads.downloadMaterial(material);
        status.textContent = result.alreadySaved
          ? "Materi ini sudah tersimpan offline; tidak diunduh ulang."
          : "PDF berhasil diunduh dan disimpan untuk offline.";
        if (!result.alreadySaved) offlineButton.textContent = "✓ Tersimpan untuk offline";
      } catch (error) {
        status.textContent = error.message || "Download gagal.";
      } finally {
        downloadButton.disabled = false;
        offlineButton.disabled = false;
      }
    };

    downloadButton.addEventListener("click", download);
    offlineButton.addEventListener("click", download);
  } catch (error) {
    status.textContent = error.message || "Materi tidak dapat dimuat.";
    downloadButton.disabled = true;
    offlineButton.disabled = true;
  }
});
