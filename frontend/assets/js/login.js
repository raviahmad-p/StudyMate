const loginForm = document.getElementById("loginForm");
if (loginForm) {
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const message = document.getElementById("message");
    message.textContent = "Memproses...";
    const formData = new FormData(loginForm);
    try {
      const response = await fetch(`${API_BASE}/login.php`, {
        method: "POST", body: formData, credentials: "include"
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Login gagal.");
      window.location.href = "dashboard.html";
    } catch (error) {
      message.textContent = error.message;
    }
  });
}
