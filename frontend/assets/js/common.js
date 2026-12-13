document.addEventListener("DOMContentLoaded", async () => {
  const menuBtn = document.getElementById("profileMenuBtn");
  const dropdown = document.getElementById("profileDropdown");
  if (menuBtn && dropdown) {
    menuBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      dropdown.classList.toggle("open");
    });
    document.addEventListener("click", () => dropdown.classList.remove("open"));
  }

  const apiBase =
    typeof API_BASE !== "undefined"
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
      const photoPath = user.profile_photo || "";
      let photoUrl = "";
      if (photoPath) {
        if (/^https?:\/\//i.test(photoPath)) {
          photoUrl = photoPath;
        } else {
          const frontendIndex = window.location.pathname.indexOf("/frontend/");
          const appBasePath = frontendIndex >= 0
            ? window.location.pathname.slice(0, frontendIndex)
            : "";
          photoUrl = `${appBasePath}/${String(photoPath).replace(/^\/+/, "")}`;
        }
      }

      if (photoUrl) {
        element.textContent = "";
        element.style.backgroundImage = `url("${photoUrl}")`;
        element.style.backgroundSize = "cover";
        element.style.backgroundPosition = "center";
      } else {
        element.textContent = initials || "SM";
        element.style.removeProperty("background-image");
      }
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
