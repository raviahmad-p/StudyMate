const registerForm = document.getElementById("registerForm");
if (registerForm) {
  document.querySelectorAll(".password-toggle").forEach((button) => {
    button.onclick = (event) => {
      event.preventDefault();
      event.stopPropagation();

      const input = document.getElementById(button.dataset.passwordTarget);
      if (!input) return;

      const willShowPassword = input.getAttribute("type") !== "text";
      input.setAttribute("type", willShowPassword ? "text" : "password");
      button.textContent = willShowPassword ? "Sembunyikan" : "Tampilkan";
      button.setAttribute("aria-pressed", String(willShowPassword));
      button.setAttribute(
        "aria-label",
        willShowPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
      );
      input.focus();
    };
  });

  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const message = document.getElementById("message");
    const password = document.getElementById("regPassword");
    const confirmPassword = document.getElementById("regConfirmPassword");

    if (password && confirmPassword && password.value !== confirmPassword.value) {
      if (message) {
        message.textContent = "Kata sandi dan ulangi kata sandi tidak sama.";
      }
      confirmPassword.focus();
      return;
    }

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