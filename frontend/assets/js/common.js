document.addEventListener("DOMContentLoaded", async () => {
  const apiBase = typeof API_BASE !== "undefined" ? API_BASE : "/StudyMate/StudyMate-main/backend/api";

  try {
    const response = await fetch(`${apiBase}/me.php`, { credentials: "include" });
    if (response.status === 401) {
      window.location.replace("index.html");
      return;
    }
    if (!response.ok) {
      throw new Error("Data akun tidak dapat dimuat.");
    }

    const payload = await response.json();
    const user = payload.user;
    if (!user || !user.name) {
      throw new Error("Data akun tidak tersedia.");
    }

    window.STUDYMATE_USER_ID = String(user.id);
    localStorage.setItem("studymate_offline_user_id", String(user.id));
    const initials = user.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toLocaleUpperCase())
      .join("");

    document.querySelectorAll(".profile-meta strong").forEach((element) => {
      element.textContent = user.name;
    });
    document.querySelectorAll(".avatar-badge").forEach((element) => {
      element.textContent = initials || "SM";
    });
    document.querySelectorAll(".profile-meta small").forEach((element) => {
      element.textContent = user.role || "Mahasiswa";
    });

    const greeting = document.getElementById("greetingTitle");
    if (greeting) greeting.textContent = `Halo, ${user.name}!`;

    document.querySelectorAll("#logoutBtn").forEach((button) => {
      button.addEventListener("click", async () => {
        await fetch(`${apiBase}/logout.php`, { method: "POST", credentials: "include" });
        window.location.replace("index.html");
      });
    });
  } catch (error) {
    const status = document.querySelector("[data-session-status]");
    if (status) status.textContent = error.message || "Sesi pengguna tidak dapat diverifikasi.";
  }
});
