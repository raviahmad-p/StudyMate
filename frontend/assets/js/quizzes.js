document.addEventListener("DOMContentLoaded", async () => {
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
  const quizList = document.getElementById("quizList");
  const historyList = document.getElementById("quizHistory");
  const status = document.getElementById("quizStatus");
  const dialog = document.getElementById("quizDialog");
  const quizForm = document.getElementById("quizForm");
  let quizzes = [];
  let activeQuizId = null;
  let activeModule = "Semua";
  let activeQuestions = [];
  let activeAnswers = {};
  let activeQuestionIndex = 0;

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

  function renderQuizList() {
    const filtered = activeModule === "Semua"
      ? quizzes
      : quizzes.filter((quiz) => quiz.material_title === activeModule);
    if (filtered.length) {
      quizList.innerHTML = filtered.map((quiz) => `
        <article class="quiz-row-card">
          <div>
            <strong>${escapeHtml(quiz.title)}</strong>
            <div class="quiz-card-meta">${escapeHtml(quiz.material_title)} · ${escapeHtml(quiz.question_count)} soal${Number(quiz.duration_minutes) > 0 ? ` · ${escapeHtml(quiz.duration_minutes)} menit` : ""}</div>
          </div>
          <button type="button" class="btn-primary start-quiz-btn" data-id="${quiz.id}">${quiz.attempts > 0 ? "Lihat Hasil" : "Mulai Kuis"}</button>
        </article>`).join("");
      quizList.querySelectorAll(".start-quiz-btn").forEach((button) => {
        button.addEventListener("click", () => startQuiz(button.dataset.id));
      });
    } else {
      quizList.innerHTML = '<p class="empty-state">Belum ada kuis untuk modul yang dipilih.</p>';
    }
  }

  async function loadData() {
    const [quizPayload, historyPayload] = await Promise.all([
      request(`${apiBase}/quizzes.php`),
      request(`${apiBase}/quizzes.php?history=1`)
    ]);
    quizzes = quizPayload.data;
    const history = historyPayload.data;
    const moduleFilter = document.getElementById("quizModuleFilter");
    const modules = [...new Set(quizzes.map((quiz) => quiz.material_title).filter(Boolean))];
    moduleFilter.innerHTML = [
      '<button type="button" class="filter-pill active" data-module="Semua">Semua Modul</button>',
      ...modules.map((moduleTitle) => `<button type="button" class="filter-pill" data-module="${escapeHtml(moduleTitle)}">${escapeHtml(moduleTitle)}</button>`)
    ].join("");
    moduleFilter.querySelectorAll(".filter-pill").forEach((button) => {
      button.addEventListener("click", () => {
        moduleFilter.querySelectorAll(".filter-pill").forEach((pill) => pill.classList.remove("active"));
        button.classList.add("active");
        activeModule = button.dataset.module;
        renderQuizList();
      });
    });
    document.getElementById("availableQuizCount").textContent = quizzes.length;
    document.getElementById("completedQuizCount").textContent = history.length;
    document.getElementById("quizAverageScore").textContent = history.length
      ? `${Math.round(history.reduce((total, result) => total + Number(result.score), 0) / history.length)}/100`
      : "Belum ada nilai";

    renderQuizList();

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
      activeQuestions = payload.data.questions;
      activeAnswers = {};
      activeQuestionIndex = 0;
      document.getElementById("quizDialogTitle").textContent = payload.data.quiz.title;
      document.getElementById("quizDialogMeta").textContent =
        `${payload.data.quiz.material_title || "Sistem Informasi"} · ${activeQuestions.length} SOAL`;
      document.getElementById("quizFormStatus").textContent = "";
      document.getElementById("quizResult").hidden = true;
      quizForm.hidden = false;
      document.getElementById("submitQuizBtn").disabled = false;
      renderActiveQuestion();
      document.body.classList.add("quiz-taking");
      dialog.showModal();
    } catch (error) {
      status.textContent = error.message || "Kuis gagal dibuka.";
    }
  }

  function renderActiveQuestion() {
    const question = activeQuestions[activeQuestionIndex];
    if (!question) return;
    const letters = ["A", "B", "C", "D"];
    const options = letters.map((letter) => {
      const isSelected = activeAnswers[question.id] === letter;
      return `
        <label class="quiz-option ${isSelected ? "selected" : ""}">
          <input type="radio" name="question-${question.id}" value="${letter}" ${isSelected ? "checked" : ""} />
          <span class="quiz-option-letter">${letter}</span>
          <span class="quiz-option-text">${escapeHtml(question[`option_${letter.toLowerCase()}`])}</span>
        </label>`;
    }).join("");
    document.getElementById("quizQuestions").innerHTML = `
      <fieldset class="quiz-question">
        <legend><span>Nomor ${activeQuestionIndex + 1}</span>${escapeHtml(question.question_text)}</legend>
        <div class="quiz-options">${options}</div>
      </fieldset>`;

    document.querySelectorAll("#quizQuestions input[type='radio']").forEach((input) => {
      input.addEventListener("change", () => {
        activeAnswers[question.id] = input.value;
        document.querySelectorAll("#quizQuestions .quiz-option").forEach((label) => label.classList.remove("selected"));
        input.closest(".quiz-option").classList.add("selected");
        document.getElementById("quizFormStatus").textContent = "";
      });
    });

    const current = activeQuestionIndex + 1;
    document.getElementById("quizProgressText").textContent = `${current} / ${activeQuestions.length}`;
    document.getElementById("quizProgressBar").style.width = `${(current / activeQuestions.length) * 100}%`;
    document.getElementById("previousQuizBtn").disabled = activeQuestionIndex === 0;
    const isLast = activeQuestionIndex === activeQuestions.length - 1;
    document.getElementById("nextQuizBtn").hidden = isLast;
    document.getElementById("submitQuizBtn").hidden = !isLast;
  }

  document.getElementById("previousQuizBtn").addEventListener("click", () => {
    if (activeQuestionIndex > 0) {
      activeQuestionIndex--;
      renderActiveQuestion();
    }
  });

  document.getElementById("nextQuizBtn").addEventListener("click", () => {
    const question = activeQuestions[activeQuestionIndex];
    if (!activeAnswers[question.id]) {
      document.getElementById("quizFormStatus").textContent = "Pilih satu jawaban sebelum melanjutkan.";
      return;
    }
    if (activeQuestionIndex < activeQuestions.length - 1) {
      activeQuestionIndex++;
      renderActiveQuestion();
    }
  });

  quizForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const unanswered = activeQuestions.filter((question) => !activeAnswers[question.id]);
    if (unanswered.length) {
      activeQuestionIndex = activeQuestions.findIndex((question) => !activeAnswers[question.id]);
      renderActiveQuestion();
      document.getElementById("quizFormStatus").textContent =
        `Masih ada ${unanswered.length} soal yang belum dijawab.`;
      return;
    }

    const submit = document.getElementById("submitQuizBtn");
    submit.disabled = true;
    try {
      const payload = await request(`${apiBase}/quizzes.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quiz_id: activeQuizId, answers: activeAnswers })
      });
      quizForm.hidden = true;
      document.getElementById("quizResult").hidden = false;
      document.getElementById("quizScoreValue").textContent = payload.data.score;
      document.getElementById("quizResultMessage").textContent =
        payload.data.score >= 70 ? "Nilai Kamu Baik!" : "Terus Tingkatkan Pemahaman";
      document.getElementById("quizResultSummary").textContent =
        `${payload.data.correct_answers} dari ${payload.data.total_questions} jawaban benar`;

      const wrongAnswers = payload.data.corrections.filter((item) => !item.is_correct);
      document.getElementById("quizCorrectionList").innerHTML = wrongAnswers.length
        ? `<h3>Jawaban yang perlu dikoreksi (${wrongAnswers.length})</h3>` + wrongAnswers.map((item) => {
            const questionNumber = payload.data.corrections.indexOf(item) + 1;
            return `
              <article class="quiz-correction-item wrong">
                <div class="quiz-correction-top"><strong>Soal ${questionNumber}</strong><span>Salah</span></div>
                <p class="quiz-correction-question">${escapeHtml(item.question_text)}</p>
                <p><strong>Jawaban kamu:</strong> ${escapeHtml(item.selected_option)} — ${escapeHtml(item.selected_answer)}</p>
                <p class="quiz-correct-answer"><strong>Jawaban benar:</strong> ${escapeHtml(item.correct_option)} — ${escapeHtml(item.correct_answer)}</p>
                ${item.explanation ? `<p class="quiz-explanation">${escapeHtml(item.explanation)}</p>` : ""}
              </article>`;
          }).join("")
        : '<div class="quiz-correction-item correct"><strong>Semua jawaban benar.</strong><p>Pemahaman kamu sudah tepat untuk kuis ini.</p></div>';
    } catch (error) {
      document.getElementById("quizFormStatus").textContent = error.message || "Jawaban kuis gagal disimpan.";
      submit.disabled = false;
    }
  });

  document.getElementById("cancelQuizBtn").addEventListener("click", () => {
    dialog.close();
    document.body.classList.remove("quiz-taking");
  });
  document.getElementById("closeQuizResultBtn").addEventListener("click", async () => {
    dialog.close();
    document.body.classList.remove("quiz-taking");
    try {
      await loadData();
    } catch (error) {
      status.textContent = error.message || "Riwayat nilai gagal diperbarui.";
    }
  });
  dialog.addEventListener("close", () => document.body.classList.remove("quiz-taking"));

  try {
    await loadData();
  } catch (error) {
    status.textContent = error.message || "Kuis gagal dimuat.";
  }
});
