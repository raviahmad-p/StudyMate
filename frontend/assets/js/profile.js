document.addEventListener("DOMContentLoaded", async () => {
  const form = document.getElementById("profileInfoForm");
  const editButton = document.getElementById("toggleEditProfileBtn");
  const saveButton = document.getElementById("saveProfileBtn");
  const status = document.getElementById("profileStatus");
  const fields = ["profName", "profEmail", "profMajor", "profCampus"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  if (!form || !editButton || !saveButton || !status) return;

  let savedProfile = null;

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
    document.getElementById("profileAvatarLg").textContent = (user.name || "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toLocaleUpperCase())
      .join("");

    document.getElementById("profName").value = user.name || "";
    document.getElementById("profEmail").value = user.email || "";
    document.getElementById("profMajor").value = user.prodi || "";
    document.getElementById("profCampus").value = user.campus || "";
  };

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
