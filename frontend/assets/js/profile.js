document.addEventListener("DOMContentLoaded", async () => {
  const form = document.getElementById("profileInfoForm");
  const editButton = document.getElementById("toggleEditProfileBtn");
  const saveButton = document.getElementById("saveProfileBtn");
  const status = document.getElementById("profileStatus");
  const photoInput = document.getElementById("profilePhotoInput");
  const avatarImage = document.getElementById("profileAvatarImage");
  const avatarBox = document.getElementById("profileAvatarLg");
  const fields = ["profName", "profEmail", "profMajor", "profCampus"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  if (!form || !editButton || !saveButton || !status) return;

  let savedProfile = null;

  const getPhotoUrl = (photoPath) => {
    if (!photoPath) return "";
    if (/^https?:\/\//i.test(photoPath)) return photoPath;
    const frontendIndex = window.location.pathname.indexOf("/frontend/");
    const appBasePath = frontendIndex >= 0
      ? window.location.pathname.slice(0, frontendIndex)
      : "";
    return `${appBasePath}/${String(photoPath).replace(/^\/+/, "")}`;
  };

  const setEditing = (editing) => {
    fields.forEach((field) => {
      field.readOnly = !editing;
    });
    saveButton.hidden = !editing;
    editButton.textContent = editing ? "Batal" : "Edit Profile";
    status.textContent = "";
  };

  const renderProfile = (user) => {
    document.getElementById("profileDisplayName").textContent = user.name || "";
    document.getElementById("profileDisplayEmail").textContent = user.email || "";
    document.getElementById("profileRole").textContent = user.role || "";
    const photoUrl = getPhotoUrl(user.profile_photo);
    const topbarName = document.getElementById("topbarUserName");
    const topbarInitials = document.getElementById("topbarInitials");
    if (topbarName) topbarName.textContent = user.name || "Mahasiswa";
    if (topbarInitials) {
      const initials = (user.name || "")
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0].toLocaleUpperCase())
        .join("") || "SM";
      if (photoUrl) {
        topbarInitials.textContent = "";
        topbarInitials.style.backgroundImage = `url("${photoUrl}")`;
        topbarInitials.style.backgroundSize = "cover";
        topbarInitials.style.backgroundPosition = "center";
      } else {
        topbarInitials.textContent = initials;
        topbarInitials.style.removeProperty("background-image");
      }
    }
    if (avatarImage && avatarBox) {
      if (photoUrl) {
        avatarImage.src = photoUrl;
        avatarImage.hidden = false;
        avatarBox.classList.add("has-photo");
      } else {
        avatarImage.removeAttribute("src");
        avatarImage.hidden = true;
        avatarBox.classList.remove("has-photo");
      }
    }

    document.getElementById("profName").value = user.name || "";
    document.getElementById("profEmail").value = user.email || "";
    document.getElementById("profMajor").value = user.prodi || "";
    document.getElementById("profCampus").value = user.campus || "";
  };

  if (photoInput) {
    photoInput.addEventListener("change", async () => {
      const file = photoInput.files && photoInput.files[0];
      if (!file) return;

      if (file.size > 2 * 1024 * 1024) {
        status.textContent = "Ukuran foto maksimal 2 MB.";
        photoInput.value = "";
        return;
      }

      const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
      if (!allowedTypes.includes(file.type)) {
        status.textContent = "Format foto hanya JPG, PNG, atau WebP.";
        photoInput.value = "";
        return;
      }

      const previewUrl = URL.createObjectURL(file);
      if (avatarImage && avatarBox) {
        avatarImage.src = previewUrl;
        avatarImage.hidden = false;
        avatarBox.classList.add("has-photo");
      }

      const formData = new FormData();
      formData.append("profile_photo", file);
      status.textContent = "Mengunggah foto profil...";

      try {
        const response = await fetch(`${API_BASE}/profile.php`, {
          method: "POST",
          credentials: "include",
          body: formData
        });
        const result = await response.json();
        if (!response.ok || result.success === false) {
          throw new Error(result.message || "Foto profil gagal diunggah.");
        }
        savedProfile = result.user;
        renderProfile(savedProfile);
        status.textContent = result.message || "Foto profil berhasil diperbarui.";
      } catch (error) {
        if (avatarImage && savedProfile) renderProfile(savedProfile);
        status.textContent = error.message || "Foto profil gagal diperbarui.";
      } finally {
        URL.revokeObjectURL(previewUrl);
        photoInput.value = "";
      }
    });
  }

  try {
    const result = await StudyMateAPI.request("profile.php", { method: "GET" });
    savedProfile = result.user;
    renderProfile(savedProfile);
  } catch (error) {
    if (error.status === 401) {
      window.location.replace("index.html");
      return;
    }
    status.textContent = error.message || "Profil gagal dimuat.";
    editButton.disabled = true;
  }

  editButton.addEventListener("click", () => {
    if (!savedProfile) return;

    if (saveButton.hidden) {
      setEditing(true);
      return;
    }

    renderProfile(savedProfile);
    setEditing(false);
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    saveButton.disabled = true;
    status.textContent = "Menyimpan perubahan...";

    try {
      const result = await StudyMateAPI.request("profile.php", {
        method: "PUT",
        body: JSON.stringify({
          name: document.getElementById("profName").value.trim(),
          email: document.getElementById("profEmail").value.trim(),
          prodi: document.getElementById("profMajor").value.trim(),
          campus: document.getElementById("profCampus").value.trim()
        })
      });

      savedProfile = result.user;
      renderProfile(savedProfile);
      setEditing(false);
      status.textContent = result.message || "Profil berhasil diperbarui.";
    } catch (error) {
      if (error.status === 401) {
        window.location.replace("index.html");
        return;
      }
      status.textContent = error.message || "Profil gagal diperbarui.";
    } finally {
      saveButton.disabled = false;
    }
  });
});
