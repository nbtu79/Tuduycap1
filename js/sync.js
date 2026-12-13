// Google Sheets & Apps Script Cloud Sync Helper
window.SheetSync = {
  DEFAULT_SHEET_ID: '1Dz8Sb7yGLZCUQwuaGpbC8HcvWD9wwppOeg0npd-nZqY',
  URL_KEY: 'mathquest_sync_url',

  getSyncUrl() {
    return localStorage.getItem(this.URL_KEY) || '';
  },

  setSyncUrl(url) {
    localStorage.setItem(this.URL_KEY, (url || '').trim());
  },

  renderVisualCode(code) {
    if (!code) return '';
    if (code.startsWith('seq:') && typeof svgSequence === 'function') {
      return svgSequence(code.slice(4).split('|'));
    }
    if (code.startsWith('balance:') && typeof svgBalance === 'function') {
      const [l, r] = code.slice(8).split('||');
      return svgBalance(l || '', r || '');
    }
    if (code.startsWith('tri:') && typeof svgTrianglesSplit === 'function') {
      return svgTrianglesSplit(Number(code.slice(4)) || 2);
    }
    if (code.startsWith('grid:') && typeof svgGridSquares === 'function') {
      const [c, r] = code.slice(5).split('x').map(Number);
      return svgGridSquares(c || 3, r || 2);
    }
    if (code.startsWith('clock:') && typeof svgClock === 'function') {
      const [h, m] = code.slice(6).split(':').map(Number);
      return svgClock(h || 3, m || 0);
    }
    return '';
  },

  async fetchQuestionsFromAppsScript(url) {
    if (!url) return null;
    try {
      const sep = url.includes('?') ? '&' : '?';
      const res = await fetch(`${url}${sep}action=questions`);
      const data = await res.json();
      if (!data.ok || !Array.isArray(data.questions) || !data.questions.length) return null;

      // Rebuild CURRICULUM structure from flat rows while preserving grade metadata
      const gradeMap = {};
      CURRICULUM.forEach((g) => {
        gradeMap[g.grade] = { ...g, stages: [] };
      });

      const stageLookup = {};
      data.questions.forEach((row) => {
        const gNum = Number(row.grade);
        if (!gradeMap[gNum]) return;
        const stId = row.stage_id;
        if (!stageLookup[stId]) {
          stageLookup[stId] = {
            id: stId,
            icon: row.stage_icon || '⭐',
            title: { vi: row.stage_title_vi, en: row.stage_title_en },
            desc: { vi: row.stage_desc_vi, en: row.stage_desc_en },
            rewardBadge: { vi: row.reward_badge_vi, en: row.reward_badge_en },
            questions: []
          };
          gradeMap[gNum].stages.push(stageLookup[stId]);
        }
        stageLookup[stId].questions.push({
          type: { vi: row.type_vi, en: row.type_en },
          prompt: { vi: row.prompt_vi, en: row.prompt_en },
          visual: this.renderVisualCode(row.visual_code),
          hint: { vi: row.hint_vi, en: row.hint_en },
          options: [row.opt_a, row.opt_b, row.opt_c, row.opt_d].map((x) => String(x)),
          answer: Number(row.answer_index) || 0,
          explain: { vi: row.explain_vi, en: row.explain_en }
        });
      });

      return Object.values(gradeMap).filter((g) => g.stages.length > 0);
    } catch {
      return null;
    }
  },

  async saveProgress(state) {
    const url = this.getSyncUrl();
    if (!url) return false;
    try {
      await fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'progress',
          student_name: state.name,
          avatar: state.avatar,
          stars: state.stars,
          streak: state.streak,
          last_study_date: state.lastStudyDate || '',
          questions_solved: state.questionsSolved,
          stages_cleared: Object.keys(state.stageProgress || {}).length,
          stage_progress: state.stageProgress || {}
        })
      });
      return true;
    } catch {
      return false;
    }
  },

  async sendFeedback(payload) {
    const url = this.getSyncUrl();
    // Save locally as backup log
    try {
      const log = JSON.parse(localStorage.getItem('mathquest_feedback_log') || '[]');
      log.push({ ...payload, created_at: new Date().toISOString() });
      localStorage.setItem('mathquest_feedback_log', JSON.stringify(log));
    } catch {}

    if (!url) return { sentToCloud: false };
    try {
      await fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'feedback', ...payload })
      });
      return { sentToCloud: true };
    } catch {
      return { sentToCloud: false };
    }
  },

  async login(username, password) {
    const url = this.getSyncUrl();
    if (!url) return null;
    try {
      const sep = url.includes('?') ? '&' : '?';
      const res = await fetch(`${url}${sep}action=login&username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}`);
      return await res.json();
    } catch {
      return null;
    }
  },

  async listUsers() {
    const url = this.getSyncUrl();
    if (!url) return null;
    try {
      const sep = url.includes('?') ? '&' : '?';
      const res = await fetch(`${url}${sep}action=list_users`);
      const data = await res.json();
      return data.ok ? data.users : null;
    } catch {
      return null;
    }
  },

  async createUser(userObj) {
    const url = this.getSyncUrl();
    if (!url) return false;
    try {
      await fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create_user', ...userObj })
      });
      return true;
    } catch {
      return false;
    }
  },

  async toggleUser(username) {
    const url = this.getSyncUrl();
    if (!url) return false;
    try {
      await fetch(url, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle_user', username })
      });
      return true;
    } catch {
      return false;
    }
  }
};
