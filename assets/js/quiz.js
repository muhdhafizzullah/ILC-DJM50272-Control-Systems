/**
 * Quiz Engine for DJM50272 - Control Systems
 * 5 multiple-choice questions per topic built strictly from deck content.
 * Instant feedback with one-line explanation and retry capability.
 * Chosen answers and checked results are saved (via DJMTracker) and restored when the topic is reopened.
 */

const DJMQuiz = (function () {
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function detectDisplayTopic(fallbackId) {
    try {
      const p = (window.location.pathname.split('/').pop() || '').toLowerCase();
      if (p === 'bonus-functions.html') return { label: 'Bonus Reference: Functions', logId: 6 };
      const m = p.match(/^topic(\d)\.html$/);
      if (m) return { label: 'Topic ' + m[1], logId: Number(m[1]) };
    } catch (e) {}
    return { label: 'Topic ' + fallbackId, logId: fallbackId };
  }

  return {
    init: function (topicId, quizData) {
      const container = document.getElementById(`quiz-container-${topicId}`);
      if (!container || !Array.isArray(quizData) || quizData.length === 0) return;
      const displayTopic = detectDisplayTopic(topicId);

      let html = `
        <div class="quiz-box">
          <div class="quiz-header">
            <div class="quiz-header-title">${displayTopic.label} • Knowledge Check Quiz</div>
            <div class="quiz-header-badge">${quizData.length} Questions</div>
          </div>
          <div class="quiz-body">
            <div id="quiz-score-${topicId}" class="quiz-score-banner" role="status" aria-live="polite"></div>
            <form id="quiz-form-${topicId}">
      `;

      quizData.forEach((q, idx) => {
        const qNum = idx + 1;
        html += `
          <fieldset class="quiz-item" id="q-item-${topicId}-${qNum}">
            <legend class="quiz-question-text">Q${qNum}. ${escapeHtml(q.question)}</legend>
            <div class="quiz-options">
        `;
        q.options.forEach((opt, optIdx) => {
          const inputId = `q_${topicId}_${qNum}_${optIdx}`;
          html += `
            <label class="quiz-option-label" for="${inputId}">
              <input type="radio" id="${inputId}" name="q_${topicId}_${qNum}" value="${optIdx}">
              <span>${escapeHtml(opt)}</span>
            </label>
          `;
        });
        html += `
            </div>
            <div class="quiz-feedback" id="feedback-${topicId}-${qNum}" role="status"></div>
          </fieldset>
        `;
      });

      html += `
              <div class="quiz-actions">
                <button type="button" class="btn-submit-quiz" id="btn-submit-quiz-${topicId}">Check Answers</button>
                <button type="button" class="btn-retry-quiz" id="btn-retry-quiz-${topicId}" style="display:none;">Retry Quiz</button>
              </div>
            </form>
          </div>
        </div>
      `;

      container.innerHTML = html;

      const submitBtn = document.getElementById(`btn-submit-quiz-${topicId}`);
      const retryBtn = document.getElementById(`btn-retry-quiz-${topicId}`);
      const scoreBanner = document.getElementById(`quiz-score-${topicId}`);
      let quizStartTs = null;

      container.addEventListener('change', () => {
        if (!quizStartTs) quizStartTs = Date.now();
      });

      const hasStore = typeof DJMTracker !== 'undefined' && typeof DJMTracker.getQuizState === 'function';

      function collectAnswers() {
        const answers = {};
        quizData.forEach((q, idx) => {
          const sel = container.querySelector(`input[name="q_${topicId}_${idx + 1}"]:checked`);
          if (sel) answers[String(idx + 1)] = parseInt(sel.value, 10);
        });
        return answers;
      }

      function saveState(submitted) {
        if (hasStore) DJMTracker.setQuizState(topicId, { answers: collectAnswers(), submitted: !!submitted });
      }

      // Grades the current answers and shows feedback. restoring = true when reopening the page.
      function showResults(restoring) {
        let score = 0;
        quizData.forEach((q, idx) => {
          const qNum = idx + 1;
          const selected = container.querySelector(`input[name="q_${topicId}_${qNum}"]:checked`);
          const fb = document.getElementById(`feedback-${topicId}-${qNum}`);

          if (!selected) {
            fb.className = 'quiz-feedback incorrect';
            fb.textContent = 'No answer selected. ' + q.explanation;
            fb.style.display = 'block';
          } else {
            const chosenIdx = parseInt(selected.value, 10);
            if (chosenIdx === q.correct) {
              score++;
              fb.className = 'quiz-feedback correct';
              fb.innerHTML = `<strong>Correct.</strong> ${escapeHtml(q.explanation)}`;
            } else {
              fb.className = 'quiz-feedback incorrect';
              fb.innerHTML = `<strong>Not quite.</strong> ${escapeHtml(q.explanation)}`;
            }
            fb.style.display = 'block';
          }

          container.querySelectorAll(`input[name="q_${topicId}_${qNum}"]`).forEach((r) => {
            r.disabled = true;
          });
        });

        scoreBanner.style.display = 'block';
        if (score === quizData.length) {
          scoreBanner.style.backgroundColor = '#E8F6EC';
          scoreBanner.style.color = '#14532D';
          scoreBanner.style.borderColor = '#86EFAC';
          scoreBanner.innerHTML = `<strong>Score: ${score} / ${quizData.length} (100%).</strong> Well done! You answered every question correctly.`;
        } else {
          scoreBanner.style.backgroundColor = '#FFF8E6';
          scoreBanner.style.color = '#7A5200';
          scoreBanner.style.borderColor = '#E1AB37';
          scoreBanner.innerHTML = `<strong>Score: ${score} / ${quizData.length}.</strong> Review the explanations below and click <em>Retry Quiz</em> to try again.`;
        }
        if (restoring) scoreBanner.innerHTML += ' <em>(Your saved answers from an earlier visit.)</em>';

        submitBtn.style.display = 'none';
        retryBtn.style.display = 'inline-block';
        return score;
      }

      let restoredOnce = false;
      function restoreSaved() {
        if (!hasStore) return;
        const st = DJMTracker.getQuizState(topicId);
        if (!st) return;
        restoredOnce = true;
        quizData.forEach((q, idx) => {
          const v = st.answers[String(idx + 1)];
          if (typeof v !== 'number') return;
          const r = container.querySelector(`input[name="q_${topicId}_${idx + 1}"][value="${v}"]`);
          if (r) r.checked = true;
        });
        if (st.submitted) showResults(true);
      }

      container.addEventListener('change', () => {
        if (!quizStartTs) quizStartTs = Date.now();
        saveState(false);
      });

      submitBtn.addEventListener('click', () => {
        const elapsedSec = quizStartTs ? Math.max(1, Math.round((Date.now() - quizStartTs) / 1000)) : 0;
        const elapsedTxt = `${Math.floor(elapsedSec / 60)}m ${String(elapsedSec % 60).padStart(2, '0')}s`;
        const score = showResults(false);
        saveState(true);
        scoreBanner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

        if (typeof DJMTracker !== 'undefined' && DJMTracker.logRecord) {
          DJMTracker.logRecord('Quiz', displayTopic.logId, `${score}/${quizData.length} | Time: ${elapsedTxt}`, `${displayTopic.label} MCQ Quiz (${elapsedTxt})`);
        }
      });

      retryBtn.addEventListener('click', () => {
        container.querySelectorAll('input[type="radio"]').forEach((r) => {
          r.disabled = false;
          r.checked = false;
        });
        container.querySelectorAll('.quiz-feedback').forEach((f) => {
          f.style.display = 'none';
          f.textContent = '';
        });
        scoreBanner.style.display = 'none';
        retryBtn.style.display = 'none';
        submitBtn.style.display = 'inline-block';
        quizStartTs = null;
        saveState(false);
      });

      // Restore answers saved in this browser, then any saved on the server (other PC / after login)
      restoreSaved();
      if (hasStore && typeof DJMTracker.syncFromServer === 'function') {
        DJMTracker.syncFromServer().then((changed) => {
          if (changed && !restoredOnce && !Object.keys(collectAnswers()).length) restoreSaved();
        });
      }
    }
  };
})();
