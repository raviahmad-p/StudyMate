const StudyMateAPI = {
  async request(endpoint, options = {}) {
    const base =
      typeof STUDYMATE_CONFIG !== "undefined" && STUDYMATE_CONFIG.apiBaseUrl
        ? STUDYMATE_CONFIG.apiBaseUrl
        : typeof API_BASE_URL !== "undefined"
          ? API_BASE_URL
          : (() => {
              const frontendSegmentIndex =
                window.location.pathname.indexOf("/frontend/");
              const appBasePath =
                frontendSegmentIndex >= 0
                  ? window.location.pathname.slice(0, frontendSegmentIndex)
                  : "";
              return `${appBasePath}/backend/api`;
            })();

    const cleanEndpoint = endpoint.replace(/^\/+/, "");
    const url = `${base.replace(/\/+$/, "")}/${cleanEndpoint}`;

    const fetchOptions = {
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {})
      },
      ...options
    };

    const response = await fetch(url, fetchOptions);
    const rawText = await response.text();
    let data = {};

    try {
      data = JSON.parse(rawText);
    } catch {
      const error = new Error("Respons server bukan JSON valid: " + rawText.slice(0, 200));
      error.status = response.status;
      throw error;
    }

    if (!response.ok || data.success === false) {
      const error = new Error(data.message || "Permintaan API gagal.");
      error.status = response.status;
      error.data = data;
      throw error;
    }

    return data;
  }
};