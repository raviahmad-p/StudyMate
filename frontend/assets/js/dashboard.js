
/* =========================================
   STUDYMATE - DASHBOARD JAVASCRIPT
========================================= */

// MEMUAT DATA PROFIL PENGGUNA
async function loadProfile() {
  try {
    const response = await fetch(`${API_BASE}/me.php`, {
      credentials: "include"
    });

    // Jika belum login, kembali ke halaman login
    if (!response.ok) {
      window.location.href = "index.html";
      return;
    }

    const result = await response.json();

    if (result.user) {
      const name = result.user.name;

      // Menampilkan nama pada halaman dashboard
      const welcomeTitle = document.getElementById("welcomeTitle");
      const profileName = document.getElementById("profileName");
      const profileInitial = document.getElementById("profileInitial");

      if (welcomeTitle) {
        welcomeTitle.textContent = `Halo, ${name}!`;
      }

      if (profileName) {
        profileName.textContent = name;
      }

      // Menampilkan huruf pertama nama pengguna
      if (profileInitial) {
        profileInitial.textContent = name.charAt(0).toUpperCase();
      }
    }

  } catch (error) {
    console.error("Gagal memuat profil:", error);

    const welcomeTitle = document.getElementById("welcomeTitle");

    if (welcomeTitle) {
      welcomeTitle.textContent = "Halo!";
    }
  }
}


// =========================================
// LOGOUT / KELUAR
// =========================================

const logoutButton = document.getElementById("logoutButton");

logoutButton?.addEventListener("click", async () => {
  try {
    await fetch(`${API_BASE}/logout.php`, {
      method: "POST",
      credentials: "include"
    });
  } catch (error) {
    console.error("Gagal logout:", error);
  }

  window.location.href = "index.html";
});


// =========================================
// MENU MOBILE
// =========================================

const mobileMenu = document.querySelector(".mobile-menu");
const sidebar = document.querySelector(".sidebar");

mobileMenu?.addEventListener("click", () => {
  sidebar?.classList.toggle("sidebar-open");
});


// =========================================
// MENJALANKAN DASHBOARD
// =========================================

loadProfile();
