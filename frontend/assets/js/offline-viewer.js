document.addEventListener("DOMContentLoaded", async () => {
  const status = document.getElementById("viewerStatus");
  const frame = document.getElementById("pdfViewer");
  const id = new URLSearchParams(window.location.search).get("id");

  if (!id || !/^\d+$/.test(id)) {
    status.textContent = "ID materi tidak valid.";
    return;
  }

  try {
    await StudyMateDownloads.registerServiceWorker();
    const materials = await StudyMateDownloads.listDownloadedMaterials();
    const material = materials.find((item) => String(item.id) === id);
    if (!material) {
      status.textContent = "PDF ini belum tersimpan offline. Hubungkan ke internet lalu unduh dari halaman Materi Belajar.";
      return;
    }

    const response = await StudyMateDownloads.getCachedResponse(material.url);
    if (!response) {
      status.textContent = "File PDF tidak ditemukan di penyimpanan offline.";
      return;
    }

    const blob = await response.blob();
    if (blob.type !== "application/pdf" || new TextDecoder().decode(await blob.slice(0, 5).arrayBuffer()) !== "%PDF-") {
      status.textContent = "File tersimpan bukan PDF yang valid.";
      return;
    }

    document.title = `${material.title} - StudyMate`;
    document.getElementById("viewerTitle").textContent = material.title;
    frame.src = URL.createObjectURL(blob);
    status.textContent = "";
  } catch (error) {
    status.textContent = error.message || "Materi gagal dibuka.";
  }
});
