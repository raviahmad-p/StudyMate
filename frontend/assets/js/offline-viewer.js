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

    if (material.kind === "module") {
      const payload = await response.json();
      document.title = `${payload.title} - StudyMate`;
      document.getElementById("viewerTitle").textContent = payload.title;
      frame.hidden = true;
      const content = document.createElement("section");
      content.style.cssText = "max-width:900px;margin:0 auto;padding:24px;border:1px solid #edf2f8;border-radius:12px;background:#fff;";
      content.innerHTML = `<h2>${payload.title}</h2><p>${payload.summary || ""}</p>${payload.submaterials.map((item) => `
        <article style="margin-top:16px;padding-bottom:12px;border-bottom:1px solid #edf2f8;">
          <h3>${item.title}</h3>
          <p>${item.summary || ""}</p>
          ${item.content ? `<div>${item.content.replace(/\n/g,"<br>")}</div>` : ""}
          ${item.example_text ? `<h4>Contoh penerapan</h4><p>${item.example_text}</p>` : ""}
          ${item.summary_text ? `<h4>Rangkuman</h4><p>${item.summary_text}</p>` : ""}
        </article>`).join("")}`;
      frame.insertAdjacentElement("afterend", content);
      status.textContent = "Modul berhasil dibuka dari penyimpanan offline.";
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
