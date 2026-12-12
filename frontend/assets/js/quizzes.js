document.addEventListener("DOMContentLoaded", async () => {
  const apiBase = typeof API_BASE !== "undefined" ? API_BASE : "/StudyMate/StudyMate-main/backend/api";
  const quizList = document.getElementById("quizList");
  const historyList = document.getElementById("quizHistory");
  const status = document.getElementById("quizStatus");
  const dialog = document.getElementById("quizDialog");
  const quizForm = document.getElementById("quizForm");
  let quizzes = [];
  let activeQuizId = null;

  const escapeHtml = (value) => String(value || "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));

  async function request(url, options = {}) {
    const response = await fetch(url, { credentials: "include", ...options });
    const payload = await response.json();
    if (response.status === 401) {
      window.location.replace("index.html");
      throw new Error("Sesi berakhir.");
    }
    if (!response.ok || !payload.success) throw new Error(payload.message || "Permintaan gagal.");
    return payload;
  }

  async function loadData() {
    const [quizPayload, historyPayload] = await Promise.all([
      request(`${apiBase}/quizzes.php`),
      request(`${apiBase}/quizzes.php?history=1`)
    ]);
    quizzes = quizPayload.data;
    const history = historyPayload.data;
    document.getElementById("availableQuizCount").textContent = quizzes.length;
    document.getElementById("completedQuizCount").textContent = history.length;
    document.getElementById("quizAverageScore").textContent = history.length
      ? `${Math.round(history.reduce((total, result) => total + Number(result.score), 0) / history.length)}/100`
      : "Belum ada nilai";

    if (quizzes.length) {
      quizList.innerHTML = quizzes.map((quiz) => `
        <article class="quiz-row-card">
          <div>
            <strong>${escapeHtml(quiz.title)}</strong>
            <div class="quiz-card-meta">${escapeHtml(quiz.material_title)} · ${escapeHtml(quiz.question_count)} soal${Number(quiz.duration_minutes) > 0 ? ` · ${escapeHtml(quiz.duration_minutes)} menit` : ""}</div>
          </div>
          <button type="button" class="btn-primary start-quiz-btn" data-id="${quiz.id}">Mulai Kuis</button>
        </article>`).join("");
      quizList.querySelectorAll(".start-quiz-btn").forEach((button) => {
        button.addEventListener("click", () => startQuiz(button.dataset.id));
      });
    } else {
      quizList.innerHTML = '<p class="empty-state">Belum ada kuis Sistem Informasi yang tersedia.</p>';
    }

    if (history.length) {
      historyList.innerHTML = history.map((result) => `
        <div class="activity-row">
          <div><strong>${escapeHtml(result.quiz_title)}</strong><span>${escapeHtml(result.material_title)} · ${escapeHtml(result.completed_at)}</span></div>
          <span class="score-pill">Nilai ${escapeHtml(result.score)}/100</span>
        </div>`).join("");
    } else {
      historyList.innerHTML = '<p class="empty-state">Belum ada riwayat nilai kuis.</p>';
    }
  }

  async function startQuiz(id) {
    try {
      const payload = await request(`${apiBase}/quizzes.php?id=${encodeURIComponent(id)}`);
      activeQuizId = Number(payload.data.quiz.id);
      document.getElementById("quizDialogTitle").textContent = payload.data.quiz.title;
      document.getElementById("quizFormStatus").textContent = "";
      document.getElementById("quizResult").hidden = true;
      quizForm.hidden = false;
      document.getElementById("submitQuizBtn").disabled = false;
      const letters = ["A", "B", "C", "D"];
      document.getElementById("quizQuestions").innerHTML = payload.data.questions.map((question, index) => {
        const options = letters.map((letter) => `
          <label class="quiz-option">
            <input type="radio" name="question-${question.id}" value="${letter}" required />
            <span>${escapeHtml(question[`option_${letter.toLowerCase()}`])}</span>
          </label>`).join("");
        return `<fieldset class="quiz-question"><legend>${index + 1}. ${escapeHtml(question.question_text)}</legend>${options}</fieldset>`;
      }).join("");
      dialog.showModal();
    } catch (error) {
      status.textContent = error.message || "Kuis gagal dibuka.";
    }
  }

  quizForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const answers = {};
    for (const question of document.querySelectorAll("#quizQuestions fieldset")) {
      const selected = quizForm.querySelector(`input[name="${CSS.escape(question.querySelector("input").name)}"]:checked`);
      if (!selected) {
        document.getElementById("quizFormStatus").textContent = "Jawab semua soal sebelum mengirim kuis.";
        return;
      }
      answers[selected.name.replace("question-", "")] = selected.value;
    }

    const submit = document.getElementById("submitQuizBtn");
    submit.disabled = true;
    try {
      const payload = await request(`${apiBase}/quizzes.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quiz_id: activeQuizId, answers })
      });
      quizForm.hidden = true;
      document.getElementById("quizResult").hidden = false;
      document.getElementById("quizResultMessage").textContent =
        `Nilai kamu ${payload.data.score}/100 (${payload.data.correct_answers} dari ${payload.data.total_questions} jawaban benar).`;
    } catch (error) {
      document.getElementById("quizFormStatus").textContent = error.message || "Jawaban kuis gagal disimpan.";
      submit.disabled = false;
    }
  });

  document.getElementById("cancelQuizBtn").addEventListener("click", () => dialog.close());
  document.getElementById("closeQuizResultBtn").addEventListener("click", async () => {
    dialog.close();
    try {
      await loadData();
    } catch (error) {
      status.textContent = error.message || "Riwayat nilai gagal diperbarui.";
    }
  });

  try {
    await loadData();
  } catch (error) {
    status.textContent = error.message || "Kuis gagal dimuat.";
  }
});
