const registerForm = document.getElementById("registerForm");
if (registerForm) {
  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const message = document.getElementById("message");
    message.textContent = "Membuat akun...";
    const formData = new FormData(registerForm);
    try {
      const response = await fetch(`${API_BASE}/register.php`, {
        method: "POST", body: formData, credentials: "include"
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Registrasi gagal.");
      window.location.href = "dashboard.html";
    } catch (error) {
      message.textContent = error.message;
    }
  });
}
