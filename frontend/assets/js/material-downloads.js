(function () {
  const CACHE_NAME = "studymate-material-pdfs-v2";
  let currentUserId = null;

  async function initializeUser() {
    if (currentUserId) return currentUserId;
    if (navigator.onLine) {
      const base = typeof API_BASE !== "undefined"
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
      const response = await fetch(`${base.replace(/\/+$/, "")}/me.php`, { credentials: "same-origin" });
      if (response.status === 401) {
        window.location.replace("index.html");
        throw new Error("Silakan login terlebih dahulu.");
      }
      if (!response.ok) throw new Error("Identitas akun tidak dapat diverifikasi.");
      const payload = await response.json();
      currentUserId = String(payload.user.id);
      localStorage.setItem("studymate_offline_user_id", currentUserId);
      return currentUserId;
    }

    currentUserId = localStorage.getItem("studymate_offline_user_id");
    if (!currentUserId) throw new Error("Akun offline tidak tersedia pada perangkat ini.");
    return currentUserId;
  }

  async function getApiUrl(id) {
    const userId = await initializeUser();
    const base = typeof API_BASE !== "undefined"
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
    return `${base.replace(/\/+$/, "")}/download-material.php?id=${encodeURIComponent(id)}&offline_user=${encodeURIComponent(userId)}`;
  }

  async function getStorageKey() {
    return `studymate_downloaded_materials_v1_${await initializeUser()}`;
  }

  async function getStoredMaterials() {
    const raw = localStorage.getItem(await getStorageKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  }

  async function storeMaterials(materials) {
    localStorage.setItem(await getStorageKey(), JSON.stringify(materials));
  }

  function makeFilename(title) {
    const safeTitle = title
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
      .replace(/\s+/g, "_")
      .replace(/^\.+|\.+$/g, "")
      .slice(0, 100);
    return `${safeTitle || "materi"}.pdf`;
  }

  function saveBlob(blob, filename) {
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = filename;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
  }

  async function fetchPdfBlob(url) {
    let response;
    try {
      response = await fetch(url, { credentials: "same-origin" });
    } catch (error) {
      if (!navigator.onLine) {
        throw new Error("Tidak ada koneksi internet dan materi belum tersimpan offline.");
      }
      throw error;
    }

    if (!response.ok) {
      let message = "Materi gagal diunduh.";
      try {
        const errorData = await response.clone().json();
        if (errorData.message) message = errorData.message;
      } catch {
        if (!navigator.onLine) message = "Tidak ada koneksi internet dan materi belum tersimpan offline.";
      }
      throw new Error(message);
    }

    const contentType = response.headers.get("Content-Type") || "";
    const bytes = await response.arrayBuffer();
    const signature = new TextDecoder().decode(bytes.slice(0, 5));
    if (!contentType.toLowerCase().includes("application/pdf") || signature !== "%PDF-") {
      throw new Error("Server tidak mengirim file PDF yang valid.");
    }
    return new Blob([bytes], { type: "application/pdf" });
  }

  async function rememberPdfOffline(material, url) {
    const materials = (await getStoredMaterials()).filter((item) => String(item.id) !== String(material.id));
    materials.push({
      id: material.id,
      title: material.title,
      url,
      kind: "pdf",
      downloadedAt: new Date().toISOString()
    });
    await storeMaterials(materials);
  }

  async function cachePdfOffline(material, url, blob) {
    const cache = await getCache();
    await cache.put(url, new Response(blob.slice(0), {
      status: 200,
      headers: { "Content-Type": "application/pdf" }
    }));
    await rememberPdfOffline(material, url);
  }

  async function getCache() {
    if (!("caches" in window)) {
      throw new Error("Browser ini tidak mendukung penyimpanan offline.");
    }
    return caches.open(CACHE_NAME);
  }

  async function hasMaterial(id) {
    const cache = await getCache();
    return Boolean(await cache.match(await getApiUrl(id)));
  }

  async function downloadMaterial(material) {
    const url = await getApiUrl(material.id);
    const cache = await getCache();
    const cachedResponse = await cache.match(url);

    if (cachedResponse) {
      saveBlob(await cachedResponse.blob(), makeFilename(material.title));
      return { alreadySaved: true };
    }

    const blob = await fetchPdfBlob(url);
    try {
      await cachePdfOffline(material, url, blob);
    } catch (error) {
      saveBlob(blob, makeFilename(material.title));
      throw new Error("File berhasil diunduh, tetapi gagal disimpan untuk akses offline. Periksa ruang penyimpanan browser.");
    }

    saveBlob(blob, makeFilename(material.title));
    return { alreadySaved: false };
  }

  async function saveMaterialOffline(material) {
    const url = await getApiUrl(material.id);
    const cache = await getCache();
    const cachedResponse = await cache.match(url);
    if (cachedResponse) {
      await rememberPdfOffline(material, url);
      return { alreadySaved: true };
    }

    const blob = await fetchPdfBlob(url);
    await cachePdfOffline(material, url, blob);
    return { alreadySaved: false };
  }

  async function listDownloadedMaterials() {
    const stored = await getStoredMaterials();
    const cache = await getCache();
    const available = [];

    for (const item of stored) {
      const response = await cache.match(item.url || await getApiUrl(item.id));
      if (response) {
        available.push({ ...item, url: item.url || await getApiUrl(item.id) });
      }
    }

    if (available.length !== stored.length) await storeMaterials(available);
    return available;
  }

  async function removeMaterial(id) {
    const cache = await getCache();
    const stored = await getStoredMaterials();
    const item = stored.find((entry) => String(entry.id) === String(id));
    if (item && item.url) {
      await cache.delete(item.url);
    } else {
      await cache.delete(await getApiUrl(id));
    }
    await storeMaterials(stored.filter((entry) => String(entry.id) !== String(id)));
  }

  async function saveOfflineMaterial(material) {
    await initializeUser();
    const cache = await getCache();
    const frontendIndex = window.location.pathname.indexOf("/frontend/");
    const appBasePath = frontendIndex >= 0
      ? window.location.pathname.slice(0, frontendIndex)
      : "";
    const url = `${window.location.origin}${appBasePath}/frontend/offline-module-${material.id}.json`;
    const payload = JSON.stringify({
      id: material.id,
      title: material.title,
      summary: material.summary || material.about || "",
      submaterials: material.submaterials || [],
      topics: material.topics || [],
      downloadedAt: new Date().toISOString()
    });
    await cache.put(url, new Response(payload, {
      status: 200,
      headers: { "Content-Type": "application/json" }
    }));
    const materials = (await getStoredMaterials()).filter((item) => String(item.id) !== String(material.id));
    materials.push({
      id: material.id,
      title: material.title,
      url,
      kind: "module",
      downloadedAt: new Date().toISOString()
    });
    await storeMaterials(materials);
  }

  async function savePdfOffline(material, blob) {
    const url = await getApiUrl(material.id);
    await cachePdfOffline(material, url, blob);
  }

  async function isPdfOffline(id) {
    const cache = await getCache();
    return Boolean(await cache.match(await getApiUrl(id)));
  }

  async function isOfflineMaterial(id) {
    const materials = await getStoredMaterials();
    return materials.some((item) => String(item.id) === String(id));
  }

  function viewerUrl(id) {
    return `materi-offline.html?id=${encodeURIComponent(id)}`;
  }

  async function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    await navigator.serviceWorker.register("service-worker.js", { scope: "./" });
  }

  window.StudyMateDownloads = {
    initializeUser,
    getMaterialUrl: getApiUrl,
    getCachedResponse: async (url) => (await getCache()).match(url),
    downloadMaterial,
    saveMaterialOffline,
    hasMaterial,
    listDownloadedMaterials,
    removeMaterial,
    saveOfflineMaterial,
    savePdfOffline,
    isOfflineMaterial,
    isPdfOffline,
    viewerUrl,
    registerServiceWorker
  };
})();
