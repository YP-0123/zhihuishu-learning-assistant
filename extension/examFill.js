(() => {
  'use strict';
  if (globalThis.__studyExamFillLoaded) return;
  globalThis.__studyExamFillLoaded = true;

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const norm = s => String(s == null ? '' : s).normalize('NFKC').replace(/\s+/g, ' ').trim();
  const tight = s => norm(s).replace(/\s/g, '');
  const judge = s => (s === '正确' ? '对' : s === '错误' ? '错' : s);

  function findRecord(qtext, recs) {
    const qt = tight(qtext);
    let best = null, bestLen = 0;
    for (const r of recs) {
      const st = tight(r.stem);
      if (st.length < 6) continue;
      if (qt.includes(st) && st.length > bestLen) { best = r; bestLen = st.length; }
    }
    return best;
  }

  function answerIdx(rec, optTexts) {
    const out = [];
    const cores = optTexts.map(o => tight(o).replace(/^[A-Z]/, ''));
    for (const a of rec.answers) {
      const na = tight(a), ja = judge(na);
      if (!na) return null;
      let idx = cores.findIndex(c => c === na || judge(c) === ja);
      if (idx < 0) idx = optTexts.findIndex(o => tight(o) === na || judge(tight(o)) === ja);
      if (idx < 0) idx = cores.findIndex(c => c.includes(na) || na.includes(c));
      if (idx < 0) idx = optTexts.findIndex(o => { const ot = tight(o); return ot.includes(na) || na.includes(ot); });
      if (idx < 0) return null;
      if (!out.includes(idx)) out.push(idx);
    }
    return out.length ? out : null;
  }

  globalThis.studyExamFill = { findRecord, answerIdx, norm, tight };

  if (location.hostname !== 'examloop.zhihuishu.com') return;

  const box = document.createElement('div');
  box.id = 'study-exam-fill';
  box.style.cssText = 'position:fixed;left:12px;top:12px;z-index:2147483647;background:#123f52;color:#fff;padding:8px 10px;border-radius:8px;font:13px/1.55 system-ui;max-width:420px;box-shadow:0 3px 16px #0123';
  const btn = document.createElement('button');
  btn.textContent = '去答题';
  btn.style.cssText = 'padding:5px 14px;border-radius:6px;background:#0d7a6f;color:#fff;border:none;cursor:pointer;font:inherit';
  const out = document.createElement('div');
  out.style.cssText = 'margin-top:4px;white-space:pre-wrap;font-size:12px';
  out.textContent = '题库填答 · 无答案的题留空 · 不自动提交';
  box.append(btn, out);
  (document.body || document.documentElement).append(box);

  const visible = el => !!el && typeof el.getClientRects === 'function' && el.getClientRects().length > 0;

  function optionLabels() {
    return [...document.querySelectorAll('label')].filter(l => {
      if (!visible(l)) return false;
      const f = l.firstElementChild;
      return !!f && /^[A-Z]$/.test(norm(f.textContent || ''));
    });
  }

  function questionGroups() {
    const map = new Map();
    for (const lab of optionLabels()) {
      let root = lab.parentElement;
      let guard = 0;
      while (root && root !== document.documentElement && guard++ < 10) {
        if (/单选题|多选题|判断题/.test(root.innerText || '')) break;
        root = root.parentElement;
      }
      if (!root) root = lab.parentElement;
      if (!map.has(root)) map.set(root, []);
      map.get(root).push(lab);
    }
    return [...map.entries()].map(([root, labels]) => ({
      root, labels,
      qtext: norm(root.innerText || ''),
      optText: labels.map(l => norm(l.innerText || ''))
    }));
  }

  function isSelected(lab) {
    const f = lab.firstElementChild;
    return !!(f && /bg-mainBg/.test(String(f.className || '')));
  }

  async function settle(lab, want) {
    for (let k = 0; k < 15; k++) { await sleep(100); if (isSelected(lab) === want) return true; }
    return isSelected(lab) === want;
  }

  async function fillQuestion(q, rec) {
    const idxs = answerIdx(rec, q.optText);
    if (!idxs) return 'no-option';
    const multi = /多选题/.test(q.qtext);
    if (!multi) {
      const want = idxs[0];
      const cur = q.labels.findIndex(l => isSelected(l));
      if (cur !== want) {
        q.labels[want].click();
        if (!(await settle(q.labels[want], true))) { q.labels[want].click(); await settle(q.labels[want], true); }
      }
      return 'ok';
    }
    for (let i = 0; i < q.labels.length; i++) {
      const want = idxs.includes(i);
      if (isSelected(q.labels[i]) === want) continue;
      q.labels[i].click();
      if (!(await settle(q.labels[i], want))) { q.labels[i].click(); await settle(q.labels[i], want); }
    }
    return 'ok';
  }

  function nextButton() {
    return [...document.querySelectorAll('button')].find(b => visible(b) && norm(b.textContent) === '下一题' && !b.disabled) || null;
  }

  const coreOpt = t => norm(t).replace(/^[A-Z]\s*/, '');

  function qMeta(q) {
    const m = q.qtext.match(/^(\d+)\s*[、.．]\s*(单选题|多选题|判断题)/);
    const type = m ? m[2] : (/多选题/.test(q.qtext) ? '多选题' : /判断题/.test(q.qtext) ? '判断题' : '单选题');
    let stem = q.qtext;
    if (q.optText.length) { const oi = q.qtext.indexOf(q.optText[0]); if (oi > 0) stem = q.qtext.slice(0, oi); }
    stem = stem.replace(/^\s*\d+\s*[、.．]\s*(单选题|多选题|判断题)\s*(（\s*\d+(?:\.\d+)?\s*分\s*）)?\s*/, '').trim();
    return { num: m ? m[1] : '', type, stem };
  }

  let running = false;
  async function run() {
    if (running) return;
    running = true; btn.disabled = true;
    try {
      const course = location.pathname.split('/')[3];
      if (!/^\d+$/.test(course || '')) { out.textContent = '未识别到考试页面'; return; }
      out.textContent = '读取题库答案 …';
      let resp = null;
      try { resp = await chrome.runtime.sendMessage({ op: 'examAnswers', course }); } catch (e) { resp = null; }
      const recs = resp && resp.value;
      if (!Array.isArray(recs) || !recs.length) { out.textContent = '题库里没有可用答案'; return; }

      let filled = 0, unknown = 0, failed = 0, steps = 0, recorded = 0;
      const pending = [];
      const flushRecords = async () => {
        if (!pending.length) return;
        try { const sr = await chrome.runtime.sendMessage({ op: 'examSave', course, examName: '期末考试', examTestId: location.pathname.split('/')[2], qs: pending.splice(0) }); recorded += (sr && sr.value) || 0; } catch (e) {}
      };
      const seen = new Set();
      const pageSig = qs => {
        if (qs.length) return qs.map(q => q.qtext.slice(0, 300)).join('||');
        let t = document.body ? (document.body.innerText || '') : '';
        const ot = out.textContent || '';
        if (ot) t = t.split(ot).join('');
        return 'noopt:' + norm(t).slice(0, 200);
      };
      for (let step = 0; step < 300; step++) {
        steps = step + 1;
        const qs = questionGroups();
        const sig = pageSig(qs);
        if (seen.has(sig)) break;
        seen.add(sig);
        if (!qs.length) { unknown++; out.textContent = '第' + steps + '步：非选择题或未加载，跳过（未提交）'; }
        for (const q of qs) {
          const meta = qMeta(q);
          const rec = findRecord(q.qtext, recs);
          pending.push({ num: meta.num, type: meta.type, stem: rec ? rec.stem : meta.stem, options: q.optText.map(coreOpt), answers: rec ? rec.answers : [], analysis: rec ? (rec.analysis || '') : '' });
          if (!rec) { unknown++; continue; }
          const r = await fillQuestion(q, rec);
          if (r === 'ok') filled++; else failed++;
        }
        await flushRecords();
        out.textContent = '已填 ' + filled + ' 题 · 无答案留空 ' + unknown + ' 题 · 失败 ' + failed + ' · 已记录 ' + recorded + ' 题（期末考试） · 第' + steps + '步（未提交）';
        const nb = nextButton();
        if (!nb) break;
        nb.click();
        await sleep(900);
        for (let k = 0; k < 30; k++) {
          const nq = questionGroups();
          if (pageSig(nq) !== sig) break;
          await sleep(200);
        }
      }
      await flushRecords();
      out.textContent = '去答题完成：有答案已填 ' + filled + ' 题，无答案留空 ' + unknown + ' 题' + (failed ? '，匹配失败 ' + failed + ' 题' : '') + '。已记录期末考试题目 ' + recorded + ' 题。未提交，请自查后自行提交。';
    } catch (e) {
      out.textContent = '去答题出错：' + (e && e.message || e);
    } finally {
      running = false; btn.disabled = false;
    }
  }

  btn.onclick = run;
})();