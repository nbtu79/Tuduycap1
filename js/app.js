(function () {
  const ACCOUNTS_KEY = 'mathquest_accounts_v1';
  const PROGRESS_KEY = 'mathquest_users_v1';
  const ACTIVE_USER_KEY = 'mathquest_active_user_v1';
  const ROUND_SIZE = 5;

  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  async function sha256(str) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  function defaultAccounts() {
    return [
      {
        username: 'admin',
        pwHash: '10b50bd497a5200fb46e4b2264f8e33b5bf5cf100ca3f9584d9223710673cf21',
        role: 'admin',
        student_name: 'Quản trị viên',
        parent_contact: 'Admin',
        grade: 1,
        avatar: 'svg:dora-spider',
        status: 'active'
      },
      {
        username: 'bean',
        pwHash: '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92',
        role: 'student',
        student_name: 'Bé An',
        parent_contact: 'Mẹ Lan',
        grade: 2,
        avatar: 'svg:astro-cat',
        status: 'active'
      },
      { username: 'hocsinh1', pwHash: '88bbb5e07f2ab8c07160ff2af69f648b9a982d0b37b0a0f266d45442916743d1', role: 'student', student_name: 'Học sinh Lớp 1', parent_contact: '', grade: 1, avatar: '🦊', status: 'active' },
      { username: 'hocsinh2', pwHash: '729436b0114ab87dcae052cad8595b84fdc52c9b19f91d99d2c572b0c8d2b854', role: 'student', student_name: 'Học sinh Lớp 2', parent_contact: '', grade: 2, avatar: 'svg:wise-owl', status: 'active' },
      { username: 'hocsinh3', pwHash: '76b402d3a40985efe0fc5ce7bfeea3e1259878aa74cb699d5e079783cb832dc4', role: 'student', student_name: 'Học sinh Lớp 3', parent_contact: '', grade: 3, avatar: 'svg:astro-cat', status: 'active' },
      { username: 'hocsinh4', pwHash: 'f75a2be1275929447a62e7268d3dd2dd11baebb6c06ee33995a78d06313962a7', role: 'student', student_name: 'Học sinh Lớp 4', parent_contact: '', grade: 4, avatar: 'svg:math-bot', status: 'active' },
      { username: 'hocsinh5', pwHash: '86924df815026c98c88ad94c1877a6748d70bc93c8cac3af542d30548095c84e', role: 'student', student_name: 'Học sinh Lớp 5', parent_contact: '', grade: 5, avatar: 'svg:genius-dragon', status: 'active' }
    ];
  }

  function loadAccounts() {
    const defaults = defaultAccounts();
    try {
      const raw = localStorage.getItem(ACCOUNTS_KEY);
      if (!raw) {
        localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(defaults));
        return defaults;
      }
      const parsed = JSON.parse(raw);
      let changed = false;
      defaults.forEach((d) => {
        if (!parsed.some((p) => p.username === d.username)) {
          parsed.push(d);
          changed = true;
        }
      });
      if (changed) localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(parsed));
      return parsed;
    } catch {
      return defaults;
    }
  }

  function saveAccounts(accs) {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accs));
  }

  function createProfile(userObj) {
    return {
      id: userObj.username,
      username: userObj.username,
      role: userObj.role || 'student',
      name: userObj.student_name || 'Bé Yêu',
      parentContact: userObj.parent_contact || '',
      avatar: userObj.avatar || '🦊',
      lang: 'bi',
      sound: true,
      selectedGrade: Number(userObj.grade) || 1,
      stars: 0,
      questionsSolved: 0,
      streak: 1,
      lastStudyDate: null,
      dailyDate: getTodayKey(),
      dailyStagesDone: 0,
      dailyBonusClaimed: false,
      stageProgress: {}
    };
  }

  function loadProfiles() {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveProfiles(list) {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(list));
  }

  let accounts = loadAccounts();
  let profiles = loadProfiles();
  let activeUsername = localStorage.getItem(ACTIVE_USER_KEY);
  let state = profiles.find((u) => u.username === activeUsername) || null;

  if (state) {
    const today = getTodayKey();
    if (state.dailyDate !== today) {
      state.dailyDate = today;
      state.dailyStagesDone = 0;
      state.dailyBonusClaimed = false;
    }
  }

  function saveState() {
    if (!state) return;
    const idx = profiles.findIndex((u) => u.username === state.username);
    if (idx >= 0) profiles[idx] = state;
    else profiles.push(state);
    saveProfiles(profiles);
    localStorage.setItem(ACTIVE_USER_KEY, state.username);
  }

  let quizSession = null;
  let parentUnlocked = false;
  let gateExpected = 41;
  let selectedLevel = 'all';

  const $ = (id) => document.getElementById(id);

  function showView(viewId) {
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    $(viewId).classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderLoginView() {
    I18N.applyStaticUI();
    $('login-error').textContent = '';
    $('login-username').value = '';
    $('login-password').value = '';
    $('header-avatar').textContent = '🦉';
    $('header-name').textContent = 'Đăng nhập';
    $('star-count').textContent = '0';
    $('streak-count').textContent = '1';
    showView('view-login');
  }

  function updateHeaderAndBanner() {
    if (!state) return;
    I18N.lang = state.lang;
    I18N.applyStaticUI();

    $('star-count').textContent = state.stars;
    $('streak-count').textContent = state.streak;
    $('header-avatar').innerHTML = renderAvatarHTML(state.avatar, 24);
    $('header-name').textContent = state.role === 'admin' ? `${state.name} (Admin)` : state.name;
    $('hero-buddy-icon').innerHTML = renderAvatarHTML(state.avatar, 56);
    $('buddy-speech').textContent = I18N.t('buddyGreeting', { name: state.name });
    $('sound-icon').textContent = state.sound ? '🔊' : '🔇';
    SoundFX.enabled = state.sound;

    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.lang === state.lang);
    });

    const done = state.dailyStagesDone >= 1;
    $('daily-progress-fill').style.width = done ? '100%' : '0%';
    $('daily-progress-text').textContent = done ? '1/1 ✅' : '0/1';
    $('daily-mission-text').textContent = done
      ? I18N.t('dailyMissionDone')
      : I18N.t('dailyMissionDesc');
  }

  function renderGradeTabs() {
    if (!state) return;
    const container = $('grade-tabs');
    container.innerHTML = '';
    CURRICULUM.forEach((g) => {
      const btn = document.createElement('button');
      btn.className = `grade-tab ${g.grade === state.selectedGrade ? 'active' : ''}`;
      btn.innerHTML = `
        <span class="grade-tab-num">${I18N.pickInline(g.tabTitle)}</span>
        <span class="grade-tab-sub">${I18N.pickInline(g.tabSub)}</span>
      `;
      btn.addEventListener('click', () => {
        SoundFX.click();
        state.selectedGrade = g.grade;
        saveState();
        renderGradeTabs();
        renderStages();
      });
      container.appendChild(btn);
    });
  }

  function renderStages() {
    if (!state) return;
    const gradeObj = CURRICULUM.find((g) => g.grade === state.selectedGrade) || CURRICULUM[0];
    $('current-grade-title').innerHTML = I18N.pickInline(gradeObj.title);
    $('current-grade-desc').innerHTML = I18N.pickInline(gradeObj.desc);

    let totalGradeStars = 0;
    const maxGradeStars = gradeObj.stages.length * 3;
    const grid = $('stages-grid');
    grid.innerHTML = '';

    gradeObj.stages.forEach((stage) => {
      const prog = state.stageProgress[stage.id];
      const earnedStars = prog ? prog.stars : 0;
      const doneCount = prog && prog.solvedCount ? Math.min(prog.solvedCount, stage.questions.length) : 0;
      totalGradeStars += earnedStars;

      const stageLevel = stage.level || 'medium';
      if (selectedLevel !== 'all' && stageLevel !== selectedLevel) return;

      const lvlLabel = stageLevel === 'easy'
        ? '🌱 Dễ / Easy'
        : stageLevel === 'hard'
          ? '🔥 Khó / Hard'
          : '⚡ Trung bình / Medium';

      const starStr = '⭐'.repeat(earnedStars) + '☆'.repeat(3 - earnedStars);
      const card = document.createElement('div');
      card.className = `stage-card ${earnedStars > 0 ? 'completed' : ''}`;
      card.innerHTML = `
        <div class="stage-top">
          <span class="stage-icon">${stage.icon}</span>
          <span class="stage-stars">${starStr}</span>
        </div>
        <span class="level-pill ${stageLevel}">${lvlLabel}</span>
        <div class="stage-title">${I18N.pickInline(stage.title)}</div>
        <div class="stage-desc">${I18N.pickInline(stage.desc)} <br/><small>(${doneCount}/${stage.questions.length} câu)</small></div>
        <div class="stage-reward-tag">🎖️ ${I18N.pickInline(stage.rewardBadge)}</div>
        <button class="btn-primary start-stage-btn">
          ${earnedStars > 0 ? '🔄 ' + I18N.t('replayStage') : '🚀 ' + I18N.t('startStage')}
        </button>
      `;
      card.querySelector('.start-stage-btn').addEventListener('click', () => {
        SoundFX.click();
        startStage(gradeObj, stage);
      });
      grid.appendChild(card);
    });

    $('grade-stars-earned').textContent = totalGradeStars;
    $('grade-stars-total').textContent = maxGradeStars;
  }

  function startStage(gradeObj, stage) {
    const prev = state.stageProgress[stage.id] || {};
    const offset = prev.offset || 0;
    const pool = stage.questions;
    const roundQuestions = [];
    for (let i = 0; i < Math.min(ROUND_SIZE, pool.length); i++) {
      roundQuestions.push(pool[(offset + i) % pool.length]);
    }

    quizSession = {
      gradeObj,
      stage,
      questions: roundQuestions,
      index: 0,
      correctCount: 0,
      combo: 0,
      starsEarned: 0,
      answered: false,
      chestOpened: false
    };
    showView('view-quiz');
    renderQuestion();
  }

  function renderQuestion() {
    const { gradeObj, stage, questions, index } = quizSession;
    const q = questions[index];
    const total = questions.length;
    quizSession.answered = false;

    $('quiz-stage-label').textContent = `${I18N.pickInline(gradeObj.tabTitle)} • ${I18N.pickInline(stage.title)}`;
    $('quiz-q-counter').textContent = `${index + 1} / ${total}`;
    $('quiz-progress-fill').style.width = `${(index / total) * 100}%`;

    const comboBadge = $('combo-badge');
    if (quizSession.combo >= 2) {
      comboBadge.style.display = 'inline-block';
      comboBadge.textContent = `🔥 x${quizSession.combo}`;
    } else {
      comboBadge.style.display = 'none';
    }

    $('q-type-tag').innerHTML = I18N.pickInline(q.type);
    $('question-prompt').innerHTML = I18N.pick(q.prompt);
    $('question-visual').innerHTML = q.visual || '';
    $('hint-box').style.display = 'none';
    $('hint-box').innerHTML = `💡 ${I18N.pick(q.hint)}`;
    $('feedback-panel').style.display = 'none';

    const optGrid = $('options-grid');
    optGrid.innerHTML = '';
    const letters = ['A', 'B', 'C', 'D'];
    q.options.forEach((opt, idx) => {
      const btn = document.createElement('button');
      btn.className = 'option-btn';
      btn.innerHTML = `
        <span class="option-letter">${letters[idx]}</span>
        <span class="option-text">${I18N.pickInline(opt)}</span>
      `;
      btn.addEventListener('click', () => handleAnswer(idx, btn));
      optGrid.appendChild(btn);
    });
  }

  function handleAnswer(selectedIdx, clickedBtn) {
    if (quizSession.answered) return;
    quizSession.answered = true;

    const q = quizSession.questions[quizSession.index];
    const isCorrect = selectedIdx === q.answer;
    const buttons = document.querySelectorAll('#options-grid .option-btn');

    buttons.forEach((b, idx) => {
      b.disabled = true;
      if (idx === q.answer) b.classList.add('correct');
    });

    if (isCorrect) {
      quizSession.correctCount += 1;
      quizSession.combo += 1;
      SoundFX.correct(quizSession.combo);
      const bonus = quizSession.combo >= 2 ? 4 : 3;
      quizSession.starsEarned += bonus;
      state.questionsSolved += 1;
    } else {
      SoundFX.wrong();
      clickedBtn.classList.add('wrong');
      quizSession.combo = 0;
    }

    const fb = $('feedback-panel');
    fb.className = `feedback-panel ${isCorrect ? 'is-correct' : 'is-wrong'}`;
    $('feedback-header').textContent = isCorrect ? I18N.t('correctTitle') : I18N.t('wrongTitle');
    $('feedback-explain').innerHTML = I18N.pick(q.explain);
    fb.style.display = 'block';

    const isLast = quizSession.index === quizSession.questions.length - 1;
    $('btn-next-q').querySelector('span').textContent = isLast
      ? I18N.t('finishStage')
      : I18N.t('nextQuestion');

    $('quiz-progress-fill').style.width = `${((quizSession.index + 1) / quizSession.questions.length) * 100}%`;
    saveState();
  }

  function finishStage() {
    const total = quizSession.questions.length;
    const ratio = quizSession.correctCount / total;
    const stageStars = ratio === 1 ? 3 : ratio >= 0.75 ? 2 : 1;

    const prev = state.stageProgress[quizSession.stage.id] || {};
    const bestStars = prev.stars ? Math.max(prev.stars, stageStars) : stageStars;
    const nextOffset = ((prev.offset || 0) + total) % quizSession.stage.questions.length;
    const solvedCount = Math.min(quizSession.stage.questions.length, (prev.solvedCount || 0) + total);

    state.stageProgress[quizSession.stage.id] = {
      stars: bestStars,
      bestScore: Math.max(prev.bestScore || 0, quizSession.correctCount),
      offset: nextOffset,
      solvedCount
    };

    const today = getTodayKey();
    if (state.lastStudyDate !== today) {
      if (state.lastStudyDate) {
        const prevDate = new Date(state.lastStudyDate);
        const curDate = new Date(today);
        const diffDays = Math.round((curDate - prevDate) / (1000 * 60 * 60 * 24));
        state.streak = diffDays === 1 ? state.streak + 1 : 1;
      } else {
        state.streak = 1;
      }
      state.lastStudyDate = today;
    }

    state.dailyStagesDone += 1;
    let totalEarned = quizSession.starsEarned + stageStars * 2;
    if (!state.dailyBonusClaimed && state.dailyStagesDone >= 1) {
      state.dailyBonusClaimed = true;
      totalEarned += 20;
    }

    state.stars += totalEarned;
    saveState();
    updateHeaderAndBanner();
    if (window.SheetSync) SheetSync.saveProgress(state);

    $('result-stars').textContent = '⭐'.repeat(stageStars) + '☆'.repeat(3 - stageStars);
    $('result-title').textContent =
      I18N.lang === 'en'
        ? `Awesome! ${quizSession.stage.title.en} Cleared!`
        : `Tuyệt vời! Hoàn thành ${quizSession.stage.title.vi}!`;
    $('result-subtitle').textContent =
      I18N.lang === 'en'
        ? `You answered ${quizSession.correctCount}/${total} thinking questions correctly!`
        : `Con trả lời đúng ${quizSession.correctCount}/${total} câu hỏi tư duy!`;

    $('earned-stars-val').textContent = `+${totalEarned}`;
    $('earned-accuracy-val').textContent = `${Math.round(ratio * 100)}%`;

    $('chest-box').style.display = 'block';
    $('chest-reward-reveal').style.display = 'none';

    SoundFX.fanfare();
    launchConfetti();
    showView('view-stage-result');
  }

  function openTreasureChest() {
    if (!quizSession || quizSession.chestOpened) return;
    quizSession.chestOpened = true;
    SoundFX.chestOpen();
    launchConfetti();

    const unlockedList = COMPANIONS.filter((c) => state.stars >= c.reqStars);
    const topCompanion = unlockedList[unlockedList.length - 1] || COMPANIONS[0];
    const bonusStars = 5;
    state.stars += bonusStars;
    saveState();
    updateHeaderAndBanner();
    if (window.SheetSync) SheetSync.saveProgress(state);

    $('chest-box').style.display = 'none';
    $('chest-reward-reveal').style.display = 'block';
    $('unlocked-sticker-icon').textContent = topCompanion.icon;
    $('unlocked-sticker-name').textContent = `${I18N.pickInline(topCompanion.name)} (+${bonusStars} ⭐)`;
  }

  function renderRewardsRoom() {
    const sGrid = $('stickers-grid');
    sGrid.innerHTML = '';
    COMPANIONS.forEach((c) => {
      const unlocked = state.stars >= c.reqStars;
      const selected = state.avatar === c.icon;
      const card = document.createElement('div');
      card.className = `sticker-card ${unlocked ? '' : 'locked'} ${selected ? 'selected' : ''}`;
      card.innerHTML = `
        <span class="sticker-emoji">${c.icon}</span>
        <span class="sticker-name">${I18N.pickInline(c.name)}</span>
        <span class="sticker-req">${unlocked ? (selected ? '✅ Active' : '🔓 Unlocked') : `🔒 ${c.reqStars} ⭐`}</span>
      `;
      if (unlocked) {
        card.addEventListener('click', () => {
          SoundFX.click();
          state.avatar = c.icon;
          saveState();
          updateHeaderAndBanner();
          renderRewardsRoom();
        });
      }
      sGrid.appendChild(card);
    });

    const mList = $('milestones-list');
    mList.innerHTML = '';
    CURRICULUM.forEach((g) => {
      g.stages.forEach((st) => {
        const prog = state.stageProgress[st.id];
        const done = prog && prog.stars > 0;
        const row = document.createElement('div');
        row.className = `milestone-row ${done ? 'done' : ''}`;
        row.innerHTML = `
          <div>
            <strong>${st.icon} ${I18N.pickInline(g.tabTitle)}:</strong>
            <span>${I18N.pickInline(st.rewardBadge)}</span>
          </div>
          <span>${done ? '⭐'.repeat(prog.stars) : '🔒'}</span>
        `;
        mList.appendChild(row);
      });
    });
  }

  async function renderAdminUsersTable() {
    const tbody = $('admin-users-tbody');
    if (!tbody) return;
    const remote = await SheetSync.listUsers();
    if (remote && remote.length) {
      accounts = remote;
      saveAccounts(accounts);
    }
    tbody.innerHTML = '';
    accounts.forEach((acc) => {
      const tr = document.createElement('tr');
      const isActive = acc.status === 'active';
      tr.innerHTML = `
        <td><code>${acc.username}</code></td>
        <td>
          <code class="pw-mask" data-pw="${acc.password || '🔒 (Mã hóa)'}">••••••</code>
          <button type="button" class="btn-secondary small toggle-pw-btn" style="padding:2px 6px;font-size:0.75rem;" title="Hiện/Ẩn mật khẩu">👁️</button>
        </td>
        <td>${renderAvatarHTML(acc.avatar, 22)} ${acc.student_name}</td>
        <td>Lớp ${acc.grade}</td>
        <td><span class="status-badge ${isActive ? 'active' : 'locked'}">${isActive ? 'Hoạt động' : 'Đã khóa'}</span></td>
        <td>
          ${acc.role === 'admin' ? '👑 Admin' : `<button type="button" class="btn-secondary small toggle-acc-btn">${isActive ? '🔒 Khóa' : '🔓 Mở'}</button>`}
        </td>
      `;
      const pwBtn = tr.querySelector('.toggle-pw-btn');
      const pwEl = tr.querySelector('.pw-mask');
      if (pwBtn && pwEl) {
        pwBtn.addEventListener('click', () => {
          const masked = pwEl.textContent === '••••••';
          pwEl.textContent = masked ? pwEl.dataset.pw : '••••••';
        });
      }
      const toggleBtn = tr.querySelector('.toggle-acc-btn');
      if (toggleBtn) {
        toggleBtn.addEventListener('click', async () => {
          acc.status = acc.status === 'active' ? 'locked' : 'active';
          saveAccounts(accounts);
          await SheetSync.toggleUser(acc.username);
          renderAdminUsersTable();
        });
      }
      tbody.appendChild(tr);
    });
  }

  function renderParentDashboard() {
    if (!state) return;
    $('parent-student-meta').innerHTML = `Tài khoản: ${state.username} • ${renderAvatarHTML(state.avatar, 20)} ${state.name} • Lớp ${state.selectedGrade}`;
    $('p-sum-stars').textContent = `${state.stars} ⭐`;
    $('p-sum-solved').textContent = `${state.questionsSolved} / 500`;
    $('p-sum-streak').textContent = `${state.streak} 🔥`;

    const bars = $('parent-grade-bars');
    bars.innerHTML = '';
    CURRICULUM.forEach((g) => {
      let totalQ = 0;
      let solvedQ = 0;
      g.stages.forEach((st) => {
        totalQ += st.questions.length;
        const p = state.stageProgress[st.id];
        if (p && p.solvedCount) solvedQ += Math.min(p.solvedCount, st.questions.length);
      });
      const pct = totalQ ? Math.round((solvedQ / totalQ) * 100) : 0;
      const row = document.createElement('div');
      row.className = 'gp-row';
      row.innerHTML = `
        <div class="gp-head">
          <span>${I18N.pickInline(g.tabTitle)}</span>
          <span>${solvedQ} / ${totalQ} câu (${pct}%)</span>
        </div>
        <div class="gp-bar"><div class="gp-fill" style="width:${pct}%"></div></div>
      `;
      bars.appendChild(row);
    });

    const admPanel = $('admin-users-panel');
    if (state.role === 'admin') {
      admPanel.style.display = 'block';
      renderAdminUsersTable();
    } else {
      admPanel.style.display = 'none';
    }

    showView('view-parent');
  }

  function openParentTab() {
    if (state && state.role === 'admin') {
      renderParentDashboard();
      return;
    }
    if (parentUnlocked) {
      renderParentDashboard();
      return;
    }
    const a = Math.floor(Math.random() * 15) + 11;
    const b = Math.floor(Math.random() * 15) + 12;
    gateExpected = a + b;
    $('gate-question').textContent = `${a} + ${b} = ?`;
    $('gate-answer').value = '';
    $('gate-error').textContent = '';
    $('parent-gate-modal').style.display = 'grid';
  }

  function openProfileModal() {
    if (!state) return;
    $('input-child-name').value = state.name;
    const totalStages = CURRICULUM.reduce((acc, g) => acc + g.stages.length, 0);
    const clearedStages = Object.keys(state.stageProgress).length;
    $('sum-stages').textContent = `${clearedStages} / ${totalStages}`;
    $('sum-questions').textContent = state.questionsSolved;
    $('sum-stars').textContent = `${state.stars} ⭐`;

    // Render recognizable avatar picker grid
    const avatarGrid = $('profile-avatar-grid');
    if (avatarGrid && window.STUDENT_AVATARS) {
      avatarGrid.innerHTML = '';
      STUDENT_AVATARS.forEach((av) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `avatar-choice-btn ${state.avatar === av.icon ? 'active' : ''}`;
        btn.style.background = av.bg;
        btn.innerHTML = `
          <span class="avatar-choice-icon">${renderAvatarHTML(av.icon, 38)}</span>
          <span class="avatar-choice-lbl">${I18N.pickInline(av.label)}</span>
        `;
        btn.addEventListener('click', () => {
          SoundFX.click();
          state.avatar = av.icon;
          saveState();
          updateHeaderAndBanner();
          if (window.SheetSync) SheetSync.saveProgress(state);
          openProfileModal();
        });
        avatarGrid.appendChild(btn);
      });
    }

    if (window.SheetSync && $('input-sync-url')) {
      $('input-sync-url').value = SheetSync.getSyncUrl();
      $('sync-status').textContent = SheetSync.getSyncUrl()
        ? '✅ Đã kết nối Google Sheet / Connected'
        : 'ℹ️ Đang lưu cục bộ (LocalStorage)';
    }
    $('profile-modal').style.display = 'grid';
  }

  function bindEvents() {
    $('form-user-login').addEventListener('submit', async (e) => {
      e.preventDefault();
      SoundFX.click();
      const uname = $('login-username').value.trim().toLowerCase();
      const pass = $('login-password').value;
      $('login-error').textContent = '⏳ Đang kiểm tra...';

      let userObj = null;
      const remoteRes = await SheetSync.login(uname, pass);
      if (remoteRes) {
        if (!remoteRes.ok) {
          $('login-error').textContent = remoteRes.error || 'Đăng nhập thất bại!';
          return;
        }
        userObj = remoteRes.user;
      } else {
        const inputHash = await sha256(pass);
        const found = accounts.find(
          (a) => a.username.toLowerCase() === uname && (a.pwHash ? a.pwHash === inputHash : a.password === pass)
        );
        if (!found) {
          $('login-error').textContent = 'Sai tên đăng nhập hoặc mật khẩu!';
          return;
        }
        if (found.status !== 'active') {
          $('login-error').textContent = 'Tài khoản này đang bị tạm khóa!';
          return;
        }
        userObj = found;
      }

      let existingProf = profiles.find((p) => p.username === userObj.username);
      if (!existingProf) {
        existingProf = createProfile(userObj);
      } else {
        existingProf.role = userObj.role || existingProf.role;
      }
      if (remoteRes && remoteRes.progress) {
        existingProf.stars = Math.max(existingProf.stars, remoteRes.progress.stars || 0);
        existingProf.questionsSolved = Math.max(existingProf.questionsSolved, remoteRes.progress.questions_solved || 0);
      }

      state = existingProf;
      parentUnlocked = state.role === 'admin';
      saveState();
      updateHeaderAndBanner();
      renderGradeTabs();
      renderStages();
      showView('view-home');
    });

    $('form-admin-create-user').addEventListener('submit', async (e) => {
      e.preventDefault();
      SoundFX.click();
      const username = $('adm-username').value.trim().toLowerCase();
      const password = $('adm-password').value.trim();
      const student_name = $('adm-name').value.trim();
      const grade = Number($('adm-grade').value) || 1;
      if (!username || !password || !student_name) return;

      if (accounts.some((a) => a.username.toLowerCase() === username)) {
        $('adm-create-status').textContent = '⚠️ Username này đã tồn tại!';
        return;
      }

      const newAcc = {
        username,
        password,
        role: 'student',
        student_name,
        parent_contact: '',
        grade,
        avatar: '🦊',
        status: 'active'
      };
      accounts.push(newAcc);
      saveAccounts(accounts);
      await SheetSync.createUser(newAcc);

      $('adm-username').value = '';
      $('adm-password').value = '';
      $('adm-name').value = '';
      $('adm-create-status').textContent = `✅ Đã cấp: ${username} / ${password}`;
      renderAdminUsersTable();
    });

    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        if (!state) return;
        state.lang = btn.dataset.lang;
        saveState();
        updateHeaderAndBanner();
        renderGradeTabs();
        renderStages();
        if ($('view-quiz').classList.contains('active') && quizSession) renderQuestion();
        if ($('view-rewards').classList.contains('active')) renderRewardsRoom();
        if ($('view-parent').classList.contains('active')) renderParentDashboard();
      });
    });

    $('btn-home').addEventListener('click', () => {
      if (!state) return;
      SoundFX.click();
      showView('view-home');
      renderGradeTabs();
      renderStages();
    });

    $('btn-sound').addEventListener('click', () => {
      if (!state) return;
      state.sound = !state.sound;
      saveState();
      updateHeaderAndBanner();
      if (state.sound) SoundFX.click();
    });

    $('btn-rewards').addEventListener('click', () => {
      if (!state) return;
      SoundFX.click();
      renderRewardsRoom();
      showView('view-rewards');
    });

    $('btn-rewards-back').addEventListener('click', () => {
      SoundFX.click();
      showView('view-home');
    });

    $('btn-parent-tab').addEventListener('click', () => {
      if (!state) return;
      SoundFX.click();
      openParentTab();
    });

    $('btn-close-gate').addEventListener('click', () => {
      $('parent-gate-modal').style.display = 'none';
    });

    $('btn-verify-gate').addEventListener('click', () => {
      const val = Number($('gate-answer').value);
      if (val === gateExpected) {
        parentUnlocked = true;
        $('parent-gate-modal').style.display = 'none';
        renderParentDashboard();
      } else {
        $('gate-error').textContent = 'Chưa đúng rồi, vui lòng thử lại!';
      }
    });

    $('btn-parent-back').addEventListener('click', () => {
      SoundFX.click();
      showView('view-home');
    });

    $('btn-switch-user').addEventListener('click', () => {
      SoundFX.click();
      localStorage.removeItem(ACTIVE_USER_KEY);
      state = null;
      parentUnlocked = false;
      renderLoginView();
    });

    $('btn-export-backup').addEventListener('click', () => {
      if (!state) return;
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `mathquest_${state.username}.json`;
      a.click();
    });

    $('form-feedback').addEventListener('submit', async (e) => {
      e.preventDefault();
      SoundFX.click();
      const payload = {
        type: $('fb-type').value,
        grade: $('fb-grade').value,
        message: $('fb-message').value.trim(),
        sender_name: state ? state.name : 'Phụ huynh',
        contact: $('fb-contact').value.trim()
      };
      if (!payload.message) return;
      $('fb-status').textContent = '⏳ Đang gửi phản hồi...';
      const res = await SheetSync.sendFeedback(payload);
      $('fb-message').value = '';
      $('fb-status').textContent = res.sentToCloud
        ? '✅ Đã gửi phản hồi trực tiếp về Google Sheet của tác giả! Cảm ơn bạn!'
        : '✅ Đã ghi nhận phản hồi! (Gắn Apps Script URL trong Hồ sơ để gửi trực tiếp về Sheet)';
    });

    $('btn-quit-quiz').addEventListener('click', () => {
      SoundFX.click();
      showView('view-home');
      renderStages();
    });

    $('btn-hint').addEventListener('click', () => {
      SoundFX.click();
      const box = $('hint-box');
      box.style.display = box.style.display === 'none' ? 'block' : 'none';
    });

    if ($('btn-speak-q')) {
      $('btn-speak-q').addEventListener('click', () => {
        if (!quizSession || !state) return;
        const q = quizSession.questions[quizSession.index];
        SoundFX.speak(q.prompt.vi, q.prompt.en, state.lang);
      });
    }

    document.querySelectorAll('#level-filter-bar .level-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        SoundFX.click();
        selectedLevel = btn.dataset.level;
        document.querySelectorAll('#level-filter-bar .level-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        renderStages();
      });
    });

    $('btn-next-q').addEventListener('click', () => {
      SoundFX.click();
      if (quizSession.index < quizSession.questions.length - 1) {
        quizSession.index += 1;
        renderQuestion();
      } else {
        finishStage();
      }
    });

    $('btn-open-chest').addEventListener('click', openTreasureChest);

    $('btn-replay-stage').addEventListener('click', () => {
      SoundFX.click();
      startStage(quizSession.gradeObj, quizSession.stage);
    });

    $('btn-result-home').addEventListener('click', () => {
      SoundFX.click();
      showView('view-home');
      renderGradeTabs();
      renderStages();
    });

    $('btn-profile').addEventListener('click', () => {
      if (!state) return;
      SoundFX.click();
      openProfileModal();
    });

    $('btn-close-profile').addEventListener('click', () => {
      $('profile-modal').style.display = 'none';
    });

    $('btn-save-name').addEventListener('click', () => {
      const val = $('input-child-name').value.trim();
      if (val && state) {
        state.name = val;
        saveState();
        updateHeaderAndBanner();
      }
      $('profile-modal').style.display = 'none';
    });

    if ($('btn-save-sync')) {
      $('btn-save-sync').addEventListener('click', async () => {
        if (!window.SheetSync) return;
        const url = $('input-sync-url').value.trim();
        SheetSync.setSyncUrl(url);
        if (!url) {
          $('sync-status').textContent = 'ℹ️ Đã tắt đồng bộ đám mây.';
          return;
        }
        $('sync-status').textContent = '⏳ Đang đồng bộ với Google Sheet...';
        const remoteCurriculum = await SheetSync.fetchQuestionsFromAppsScript(url);
        if (remoteCurriculum) {
          window.CURRICULUM = remoteCurriculum;
          renderGradeTabs();
          renderStages();
          await SheetSync.saveProgress(state);
          $('sync-status').textContent = '✅ Đã tải câu hỏi & đồng bộ tiến trình lên Sheet!';
        } else {
          await SheetSync.saveProgress(state);
          $('sync-status').textContent = '✅ Đã lưu URL đồng bộ!';
        }
      });
    }

    $('btn-reset-progress').addEventListener('click', () => {
      if (!state) return;
      const msg =
        state.lang === 'en'
          ? 'Reset all stars and stage progress for this student?'
          : 'Đặt lại toàn bộ sao thưởng và tiến trình của bé này?';
      if (confirm(msg)) {
        state = createProfile({
          username: state.username,
          role: state.role,
          student_name: state.name,
          parent_contact: state.parentContact,
          grade: state.selectedGrade,
          avatar: state.avatar
        });
        saveState();
        updateHeaderAndBanner();
        renderGradeTabs();
        renderStages();
        $('profile-modal').style.display = 'none';
        showView('view-home');
      }
    });
  }

  // Boot
  bindEvents();
  if (!state) {
    renderLoginView();
  } else {
    updateHeaderAndBanner();
    renderGradeTabs();
    renderStages();
    showView('view-home');
  }
})();
