document.addEventListener("DOMContentLoaded", () => {
  const notesList = document.getElementById("notesList");
  const notesStatus = document.getElementById("notesStatus");
  const searchInput = document.getElementById("noteSearch");
  const titleInput = document.getElementById("noteTitleInput");
  const tagInput = document.getElementById("noteTagInput");
  const materialSelect = document.getElementById("noteMaterialSelect");
  const contentInput = document.getElementById("noteContentInput");
  const saveButton = document.getElementById("saveNoteBtn");
  const newButton = document.getElementById("newNoteBtn");
  const editorPanel = document.getElementById("notesEditorPanel");
  const cancelNewButton = document.getElementById("cancelNewNoteBtn");
  const saveStatus = document.getElementById("noteSaveStatus");
  const deleteDialog = document.getElementById("deleteNoteDialog");
  const cancelDeleteButton = document.getElementById("cancelDeleteNoteBtn");
  const confirmDeleteButton = document.getElementById("confirmDeleteNoteBtn");
  const editDialog = document.getElementById("editNoteDialog");
  const editTitleInput = document.getElementById("editNoteTitleInput");
  const editTagInput = document.getElementById("editNoteTagInput");
  const editMaterialSelect = document.getElementById("editNoteMaterialSelect");
  const editContentInput = document.getElementById("editNoteContentInput");
  const editStatus = document.getElementById("editNoteStatus");
  const cancelEditButton = document.getElementById("cancelEditNoteBtn");
  const saveEditButton = document.getElementById("saveEditNoteBtn");

  let notes = [];
  let activeNoteId = null;
  let pendingDeleteNoteId = null;
  let pendingEditNoteId = null;
  let noteKeyword = "";
  let materials = [];

  function setStatus(message) {
    notesStatus.textContent = message;
  }

  function setEditor(note) {
    const enabled = Boolean(note);
    titleInput.disabled = !enabled;
    tagInput.disabled = !enabled;
    materialSelect.disabled = !enabled || materials.length === 0;
    contentInput.disabled = !enabled;
    saveButton.disabled = !enabled;

    titleInput.value = note ? note.title : "";
    tagInput.value = note ? note.tag : "";
    materialSelect.value = note && note.material_id ? String(note.material_id) : "";
    contentInput.value = note ? note.content || "" : "";
    saveStatus.textContent = note && note.updated_at
      ? `Terakhir diperbarui: ${new Date(note.updated_at.replace(" ", "T")).toLocaleString()}`
      : "";
  }

  if (editorPanel) {
    editorPanel.hidden = true;
  }

  function getPreview(content) {
    return (content || "").trim();
  }

  function getMaterialTitle(materialId) {
    const material = materials.find((item) => String(item.id) === String(materialId));
    return material ? material.title : null;
  }

  function openEditDialog(note) {
    pendingEditNoteId = note.id;
    editTitleInput.value = note.title || "";
    editTagInput.value = note.tag || "";
    editMaterialSelect.value = note.material_id ? String(note.material_id) : "";
    editContentInput.value = note.content || "";
    editStatus.textContent = "";
    editDialog.showModal();
    editTitleInput.focus();
  }

  function renderNotesList() {
    notesList.replaceChildren();
    const keyword = noteKeyword.toLocaleLowerCase();
    const filtered = notes.filter((note) =>
      [note.title, note.tag, note.content]
        .some((value) => String(value || "").toLocaleLowerCase().includes(keyword))
    );

    if (filtered.length === 0) {
      const empty = document.createElement("p");
      empty.className = "notes-empty-state";
      empty.textContent = notes.length === 0
        ? "Belum ada catatan belajar"
        : "Tidak ada catatan yang cocok dengan pencarian.";
      notesList.appendChild(empty);
      return;
    }

    filtered.forEach((note) => {
      const card = document.createElement("article");
      card.className = `note-list-item${String(note.id) === String(activeNoteId) ? " active" : ""}`;

      const header = document.createElement("div");
      header.className = "note-list-item-header";
      const title = document.createElement("button");
      title.type = "button";
      title.className = "note-open-btn note-list-item-title";
      title.style.fontSize = "0.92rem";
      title.textContent = note.title;
      title.setAttribute("aria-label", `Buka catatan ${note.title}`);
      title.addEventListener("click", () => selectNote(note.id));

      const actions = document.createElement("div");
      actions.className = "note-list-item-actions";
      const tag = document.createElement("span");
      tag.className = "score-pill";
      tag.textContent = note.tag || "Umum";

      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.className = "note-edit-btn";
      editButton.setAttribute("aria-label", `Edit catatan ${note.title}`);
      editButton.innerHTML = '<span aria-hidden="true">✏️</span> Edit';
      editButton.addEventListener("click", (event) => {
        event.stopPropagation();
        openEditDialog(note);
      });

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "note-delete-btn";
      deleteButton.setAttribute("aria-label", `Hapus catatan ${note.title}`);
      deleteButton.innerHTML = '<span aria-hidden="true">🗑️</span> Hapus';
      deleteButton.addEventListener("click", (event) => {
        event.stopPropagation();
        pendingDeleteNoteId = note.id;
        if (typeof deleteDialog.showModal === "function") {
          deleteDialog.showModal();
        } else {
          setStatus("Browser tidak mendukung dialog konfirmasi penghapusan.");
          pendingDeleteNoteId = null;
        }
      });

      actions.append(tag, editButton, deleteButton);
      header.append(title, actions);

      const updated = document.createElement("small");
      updated.className = "note-updated-at";
      const createdAt = note.created_at
        ? new Date(note.created_at.replace(" ", "T")).toLocaleString()
        : "";
      const updatedAt = note.updated_at
        ? new Date(note.updated_at.replace(" ", "T")).toLocaleString()
        : "";
      updated.textContent = [
        createdAt ? `Dibuat ${createdAt}` : "",
        updatedAt ? `Diperbarui ${updatedAt}` : ""
      ].filter(Boolean).join(" · ");

      const preview = document.createElement("p");
      preview.className = "note-content-preview";
      preview.textContent = getPreview(note.content) || "Belum ada isi catatan.";

      card.append(header, updated);
      if (note.material_title) {
        const materialLabel = document.createElement("small");
        materialLabel.className = "note-associated-material";
        materialLabel.textContent = `Materi: ${note.material_title}`;
        card.appendChild(materialLabel);
      }
      card.appendChild(preview);
      notesList.appendChild(card);
    });
  }

  function selectNote(id) {
    const note = notes.find((item) => String(item.id) === String(id));
    if (!note) return;
    activeNoteId = note.id;
    setEditor(note);
    if (editorPanel) editorPanel.hidden = true;
    renderNotesList();
  }

  function handleApiError(error) {
    if (error.status === 401) {
      window.location.replace("index.html");
      return;
    }
    setStatus(error.message || "Terjadi kesalahan saat mengelola catatan.");
  }

  async function loadNotes() {
    try {
      const result = await StudyMateAPI.request("notes.php", { method: "GET" });
      notes = result.data || [];
      if (notes.length > 0) {
        const selected = notes.find((note) => String(note.id) === String(activeNoteId)) || notes[0];
        selectNote(selected.id);
      } else {
        activeNoteId = null;
        setEditor(null);
        if (editorPanel) editorPanel.hidden = true;
      }
      renderNotesList();
    } catch (error) {
      handleApiError(error);
      if (error.status !== 401) {
        notesList.textContent = error.message || "Catatan gagal dimuat.";
      }
    }
  }

  async function loadMaterials() {
    try {
      const result = await StudyMateAPI.request("materials.php", { method: "GET" });
      materials = result.data || [];
      const options = materials.map((material) => {
        const option = document.createElement("option");
        option.value = String(material.id);
        option.textContent = material.title;
        return option;
      });
      for (const select of [materialSelect, editMaterialSelect]) {
        select.replaceChildren(new Option("Tidak terhubung ke materi", ""));
        options.forEach((option) => select.appendChild(option.cloneNode(true)));
      }
    } catch (error) {
      handleApiError(error);
    }
  }

  saveButton.addEventListener("click", async () => {
    const payload = {
      title: titleInput.value.trim(),
      tag: tagInput.value.trim() || "Umum",
      material_id: materialSelect.value ? Number(materialSelect.value) : null,
      material_title: getMaterialTitle(materialSelect.value),
      content: contentInput.value
    };
    if (!payload.title) {
      setStatus("Judul catatan wajib diisi.");
      titleInput.focus();
      return;
    }

    saveButton.disabled = true;
    setStatus("");

    try {
      if (activeNoteId === null) {
        const result = await StudyMateAPI.request("notes.php", {
          method: "POST",
          body: JSON.stringify(payload)
        });
        notes.unshift({ ...result.data, material_id: payload.material_id, material_title: payload.material_title });
        activeNoteId = result.data.id;
      } else {
        await StudyMateAPI.request("notes.php", {
          method: "PUT",
          body: JSON.stringify({ ...payload, id: activeNoteId })
        });
      }

      await loadNotes();
      const saved = notes.find((note) => String(note.id) === String(activeNoteId));
      if (saved) setEditor(saved);
      renderNotesList();
      saveStatus.textContent = "✓ Catatan tersimpan";
      setStatus("");
      if (editorPanel) editorPanel.hidden = true;
    } catch (error) {
      handleApiError(error);
    } finally {
      saveButton.disabled = false;
    }
  });

  newButton.addEventListener("click", () => {
    activeNoteId = null;
    setEditor({ title: "", tag: "Umum", material_id: null, content: "" });
    if (editorPanel) editorPanel.hidden = false;
    renderNotesList();
    setStatus("Tulis judul dan isi catatan, lalu simpan.");
    titleInput.focus();
  });

  if (cancelNewButton) {
    cancelNewButton.addEventListener("click", () => {
      activeNoteId = null;
      setEditor(null);
      setStatus("");
    });
  }

  searchInput.addEventListener("input", (event) => {
    noteKeyword = event.target.value;
    renderNotesList();
  });

  cancelDeleteButton.addEventListener("click", () => {
    pendingDeleteNoteId = null;
    deleteDialog.close();
  });

  deleteDialog.addEventListener("cancel", () => {
    pendingDeleteNoteId = null;
  });

  cancelEditButton.addEventListener("click", () => {
    pendingEditNoteId = null;
    editDialog.close();
  });

  editDialog.addEventListener("cancel", () => {
    pendingEditNoteId = null;
  });

  saveEditButton.addEventListener("click", async () => {
    if (pendingEditNoteId === null) return;
    const title = editTitleInput.value.trim();
    if (!title) {
      editStatus.textContent = "Judul catatan wajib diisi.";
      editTitleInput.focus();
      return;
    }

    const editedId = pendingEditNoteId;
    const payload = {
      id: editedId,
      title,
      tag: editTagInput.value.trim() || "Umum",
      material_id: editMaterialSelect.value ? Number(editMaterialSelect.value) : null,
      material_title: getMaterialTitle(editMaterialSelect.value),
      content: editContentInput.value
    };
    saveEditButton.disabled = true;
    editStatus.textContent = "Menyimpan perubahan...";

    try {
      await StudyMateAPI.request("notes.php", {
        method: "PUT",
        body: JSON.stringify(payload)
      });

      await loadNotes();
      const editedNote = notes.find((note) => String(note.id) === String(editedId));
      if (String(activeNoteId) === String(editedId) && editedNote) setEditor(editedNote);
      pendingEditNoteId = null;
      editDialog.close();
      renderNotesList();
      setStatus("Catatan berhasil diperbarui");
    } catch (error) {
      if (error.status === 401) {
        window.location.replace("index.html");
        return;
      }
      editStatus.textContent = error.message || "Catatan gagal diperbarui.";
    } finally {
      saveEditButton.disabled = false;
    }
  });

  confirmDeleteButton.addEventListener("click", async () => {
    if (pendingDeleteNoteId === null) return;
    const deletedId = pendingDeleteNoteId;
    confirmDeleteButton.disabled = true;

    try {
      const result = await StudyMateAPI.request("notes.php", {
        method: "DELETE",
        body: JSON.stringify({ id: deletedId })
      });

      notes = notes.filter((note) => String(note.id) !== String(deletedId));
      pendingDeleteNoteId = null;
      deleteDialog.close();
      if (String(activeNoteId) === String(deletedId)) {
        activeNoteId = notes.length > 0 ? notes[0].id : null;
        setEditor(notes[0] || null);
      }
      renderNotesList();
      setStatus(result.message || "Catatan berhasil dihapus");
    } catch (error) {
      pendingDeleteNoteId = null;
      deleteDialog.close();
      handleApiError(error);
    } finally {
      confirmDeleteButton.disabled = false;
    }
  });

  setEditor(null);
  loadMaterials().then(loadNotes);
});
