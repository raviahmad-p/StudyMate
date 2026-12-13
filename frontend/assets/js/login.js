document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("loginForm") || document.querySelector("form");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const emailInput =
      document.getElementById("loginEmail") ||
      form.querySelector('input[type="email"]') ||
      form.querySelector('input[name="email"]');
    const passwordInput =
      document.getElementById("loginPassword") ||
      form.querySelector('input[type="password"]') ||
      form.querySelector('input[name="password"]');

    const email = emailInput ? emailInput.value.trim() : "";
    const password = passwordInput ? passwordInput.value : "";

    if (!email || !password) {
      alert("Mohon masukkan email dan kata sandi.");
      return;
    }

    const baseUrl =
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

    const endpoint = `${baseUrl.replace(/\/+$/, "")}/login.php`;

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, password })
      });

      const rawText = await response.text();
      let data = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        alert("Respons server bukan JSON valid:\n" + rawText.slice(0, 250));
        return;
      }

      if (!response.ok || data.success === false) {
        alert(data.message || "Login gagal.");
        return;
      }

      window.location.href = "dashboard.html";
    } catch (err) {
      alert("Gagal menghubungi server: " + err.message);
    }
  });
});