document.addEventListener("DOMContentLoaded", async () => {
  const list = document.getElementById("offlineMaterialsList");
  const status = document.getElementById("offlineStatus");
  const count = document.getElementById("offlineCount");

  try {
    await StudyMateDownloads.registerServiceWorker();
    const materials = await StudyMateDownloads.listDownloadedMaterials();
    count.textContent = `File tersimpan (${materials.length})`;

    if (materials.length === 0) {
      list.textContent = "Belum ada materi yang tersimpan. Unduh PDF dari halaman Materi Belajar saat online.";
      return;
    }

    for (const material of materials) {
      const card = document.createElement("section");
      card.className = "quiz-row-card";

      const info = document.createElement("div");
      const title = document.createElement("strong");
      title.style.fontSize = "0.96rem";
      title.textContent = material.title;
      const date = document.createElement("div");
      date.style.cssText = "font-size:0.82rem;color:var(--text-muted);margin-top:3px;";
      date.textContent = `PDF tersimpan ${new Date(material.downloadedAt).toLocaleString()}`;
      info.append(title, date);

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
          count.textContent = `File tersimpan (${remaining.length})`;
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
