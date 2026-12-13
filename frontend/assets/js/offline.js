document.addEventListener("DOMContentLoaded", async () => {
  const list = document.getElementById("offlineMaterialsList");
  const status = document.getElementById("offlineStatus");
  const count = document.querySelector(".offline-list-title");

  try {
    await StudyMateDownloads.registerServiceWorker();
    const materials = await StudyMateDownloads.listDownloadedMaterials();
    if (count) count.textContent = `File tersimpan (${materials.length})`;
    if (materials.length > 0 && status) {
      status.textContent = "✓ Materi siap digunakan offline";
    }

    if (materials.length === 0) {
      list.textContent = "Belum ada materi yang tersimpan. Unduh PDF dari halaman Materi Belajar saat online.";
      return;
    }

    for (const material of materials) {
      const card = document.createElement("section");
      card.className = "quiz-row-card";

      const info = document.createElement("div");
      info.className = "offline-file-info";
      const badge = document.createElement("span");
      badge.className = "offline-pdf-badge";
      badge.textContent = "PDF";
      const copy = document.createElement("div");
      copy.className = "offline-file-copy";
      const title = document.createElement("strong");
      title.textContent = material.title;
      const date = document.createElement("div");
      date.className = "offline-file-date";
      const savedDate = material.downloadedAt ? new Date(material.downloadedAt) : null;
      date.textContent = savedDate && !Number.isNaN(savedDate.getTime())
        ? `PDF • Tersimpan ${savedDate.toLocaleDateString("id-ID")} ${savedDate.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}`
        : "PDF • Tersimpan offline";
      copy.append(title, date);
      info.append(badge, copy);

      const actions = document.createElement("div");
      actions.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;";
      const open = document.createElement("a");
      open.className = "btn-outline-primary";
      open.style.textDecoration = "none";
      open.href = StudyMateDownloads.viewerUrl(material.id);
      open.textContent = "Buka Materi";
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "btn-outline-primary";
      remove.textContent = "Hapus Offline";
      remove.addEventListener("click", async () => {
        remove.disabled = true;
        try {
          await StudyMateDownloads.removeMaterial(material.id);
          card.remove();
          const remaining = await StudyMateDownloads.listDownloadedMaterials();
          if (count) count.textContent = `File tersimpan (${remaining.length})`;
          if (remaining.length === 0) {
            list.textContent = "Belum ada materi yang tersimpan. Unduh PDF dari halaman Materi Belajar saat online.";
          }
          status.textContent = `${material.title} dihapus dari penyimpanan offline.`;
        } catch (error) {
          remove.disabled = false;
          status.textContent = error.message || "Materi gagal dihapus.";
        }
      });

      actions.append(open, remove);
      card.append(info, actions);
      list.appendChild(card);
    }
  } catch (error) {
    status.textContent = error.message || "Daftar materi offline tidak dapat dibuka.";
  }
});
