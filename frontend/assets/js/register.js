const registerForm = document.getElementById("registerForm");
if (registerForm) {
  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const message = document.getElementById("message");
    if (message) {
      message.textContent = "Membuat akun...";
    }

    const formData = new FormData(registerForm);
    try {
      const response = await fetch(`${API_BASE}/register.php`, {
        method: "POST",
        body: formData,
        credentials: "include"
      });

      const rawText = await response.text();
      let result = {};
      try {
        result = JSON.parse(rawText);
      } catch {
        throw new Error(`Respons bukan JSON (${response.status}): ${rawText.slice(0, 120)}`);
      }

      if (!response.ok) {
        throw new Error(result.message || "Registrasi gagal.");
      }

      window.location.href = "dashboard.html";
    } catch (error) {
      if (message) {
        message.textContent = error.message;
      } else {
        alert(error.message);
      }
    }
  });
}