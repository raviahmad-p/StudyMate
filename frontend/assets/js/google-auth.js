document.addEventListener("DOMContentLoaded", () => {
  if (typeof GOOGLE_CLIENT_ID === "undefined") return;

  const renderGoogleButton = () => {
    const button = document.getElementById("googleSignInButton");
    if (!button || typeof google === "undefined" || !google.accounts?.id) return;

    google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: handleGoogleCredential,
      ux_mode: "popup"
    });

    google.accounts.id.renderButton(button, {
      type: "standard",
      theme: "outline",
      size: "large",
      text: document.getElementById("registerForm") ? "signup_with" : "signin_with",
      shape: "pill",
      width: 300,
      locale: "id"
    });
  };

  async function handleGoogleCredential(response) {
    const message = document.getElementById("googleMessage");
    if (message) message.textContent = "Memproses akun Google...";

    try {
      const result = await StudyMateAPI.request("google-auth.php", {
        method: "POST",
        body: JSON.stringify({ credential: response.credential })
      });

      if (message) message.textContent = result.message || "Login Google berhasil!";
      window.location.href = "dashboard.html";
    } catch (error) {
      if (message) {
        message.textContent = error.message || "Login Google gagal.";
      }
    }
  }

  if (typeof google !== "undefined" && google.accounts?.id) {
    renderGoogleButton();
  } else {
    window.addEventListener("load", renderGoogleButton);
  }
});
