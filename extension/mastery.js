(() => {
  'use strict';
  if (globalThis.__studyAutoMasteryLoaded) return;
  globalThis.__studyAutoMasteryLoaded = true;

  const isCourse = location.hostname === 'ai-smart-course-student-pro.zhihuishu.com';
  const isPractice = location.hostname === 'studentexamcomh5.zhihuishu.com';
  if (!isCourse && !isPractice) return;

  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const norm = s => String(s == null ? '' : s).normalize('NFKC').replace(/\s+/g, ' ').trim();

  const box = document.createElement('div');
  box.id = 'study-auto-mastery';
  box.style.cssText = 'position:fixed;left:12px;top:12px;z-index:2147483647;background:#123f52;color:#fff;padding:6px 10px;border-radius:8px;font:12px/1.5 system-ui;max-width:360px;white-space:pre-wrap';
  (document.body || document.documentElement).append(box);
  const logBox = document.createElement('div');
  logBox.id = 'study-auto-mastery-log';
  logBox.style.cssText = 'position:fixed;left:12px;top:64px;z-index:2147483647;background:#fffbe6;color:#5a4a00;padding:4px 8px;border-radius:6px;font:11px/1.4 monospace;max-width:420px;white-space:pre-wrap';
  (document.body || document.documentElement).append(logBox);
  let hist = [];
  try { hist = JSON.parse(sessionStorage.getItem('study-auto-log') || '[]'); } catch (_) {}
  if (!Array.isArray(hist)) hist = [];
  const log = s => {
    hist.push(new Date().toLocaleTimeString('zh-CN', { hour12: false }) + ' ' + s);
    if (hist.length > 40) hist.shift();
    try { sessionStorage.setItem('study-auto-log', JSON.stringify(hist)); } catch (_) {}
    logBox.textContent = hist.slice(-14).join('\n');
  };
  logBox.textContent = hist.slice(-14).join('\n');
  let phaseTag = '';
  const say = s => { box.textContent = '自动提分 · ' + (phaseTag ? phaseTag + ' ' : '') + s; };
  say('待命');

  const send = (op, extra) => chrome.runtime.sendMessage(Object.assign({ op }, extra || {})).then(r => r && r.value, () => null);
  const getState = () => send('autoGet');
  const setState = st => send('autoSet', { state: st });

  function parseRoute(path) {
    let m;
    if ((m = path.match(/^\/singleCourse\/knowledgeStudy\/(\d+)\/(\d+)/))) return { kind: 'catalog', course: m[1], classId: m[2] };
    if ((m = path.match(/^\/learnPage\/(\d+)\/(\d+)\/(\d+)/))) return { kind: 'learn', course: m[1], pointId: m[2], classId: m[3] };
    if ((m = path.match(/^\/masteryHistory\/(\d+)\/(\d+)\/(\d+)/))) return { kind: 'history', course: m[1], classId: m[2], pointId: m[3] };
    if ((m = path.match(/^\/examPreview\/(\d+)\/(\d+)\/(\d+)\/(\d+)\/(\d+)/))) return { kind: 'preview', course: m[1], paperId: m[2], pointId: m[4], classId: m[5] };
    if ((m = path.match(/^\/point\/(\d+)\/(\d+)\/(\d+)\/(\d+)\/(\d+)/))) return { kind: 'result', course: m[1], paperId: m[2], pointId: m[4], classId: m[5] };
    return null;
  }

  function masteryOf(value) {
    const s = String(value || '').normalize('NFKC');
    if (/免考知识点|无练习题/.test(s)) return null;
    const part = s.split('学习进度')[0];
    const m = part.match(/(\d+(?:\.\d+)?)\s*%\s*掌握度/) || part.match(/掌握度\s*:?\s*(\d+(?:\.\d+)?)\s*%/);
    return m && Number(m[1]) <= 100 ? Number(m[1]) : null;
  }
  function progressOf(el) {
    const v = el.querySelector('.progress-num') ? el.querySelector('.progress-num').textContent : '';
    const m = v.match(/(\d+(?:\.\d+)?)\s*%/);
    return m ? Number(m[1]) : null;
  }
  function pickNext(items, tried) {
    return items.find(x => x.score !== null && x.score < 90 && x.progress === 100 && (tried || []).indexOf(x.id) < 0) || null;
  }
  function matchAnswers(q, recs) {
    const nstem = norm(q.stem);
    let rec = recs.find(r => norm(r.stem) === nstem);
    if (!rec) rec = recs.find(r => norm(r.stem).includes(nstem) || nstem.includes(norm(r.stem)));
    if (!rec) return null;
    const idxs = [];
    for (const a of rec.answers) {
      const na = norm(a);
      let i = q.options.findIndex(o => norm(o) === na);
      if (i < 0) i = q.options.findIndex(o => { const no = norm(o); return no.includes(na) || na.includes(no); });
      if (i < 0) return null;
      if (idxs.indexOf(i) < 0) idxs.push(i);
    }
    return idxs.length ? idxs : null;
  }

  function visibleQ() { return [...document.querySelectorAll('.questionContent')].find(e => e.getClientRects().length) || null; }
  function extQ() { return globalThis.QBank ? globalThis.QBank.extract(document) : null; }
  function getNumbers() {
    return [...document.querySelectorAll('.font-sec-style-node')].filter(e => /^\d+$/.test(e.textContent.trim()) && e.getClientRects().length);
  }
  function optionEls() {
    const el = visibleQ();
    return el ? [...el.querySelectorAll('li .stem,.checkbox-views .el-checkbox__label pre')] : [];
  }
  async function selectOptions(q, idxs) {
    const els = optionEls();
    if (els.length !== q.options.length) throw Error('选项数量不一致 ' + els.length + '/' + q.options.length);
    if (/多选|不定项/.test(q.type)) {
      for (const i of idxs) {
        const el = els[i];
        const lab = el.closest('label');
        const inp = lab ? lab.querySelector('input[type=checkbox]') : null;
        if (!inp) { el.click(); await sleep(150); continue; }
        if (inp.checked) continue;
        inp.click();
        await sleep(150);
        if (!inp.checked) { el.click(); await sleep(150); log('fallback label.click ' + i); }
        if (!inp.checked) { inp.checked = true; inp.dispatchEvent(new Event('change', { bubbles: true })); await sleep(150); log('fallback change ' + i); }
        log('multi ' + i + ' checked=' + inp.checked);
      }
      log('multi final ' + [...document.querySelectorAll('.checkbox-views input[type=checkbox]')].map(x => x.checked ? 1 : 0).join('') + ' cls ' + [...document.querySelectorAll('.checkbox-views .el-checkbox__input')].map(x => x.className.includes('is-checked') ? 1 : 0).join(''));
    } else for (const i of idxs) { els[i].click(); await sleep(50); }
  }
  async function clickRandom(q) {
    const many = /多选|不定项/.test(q.type);
    let idxs;
    if (many) {
      idxs = q.options.map((_, i) => i).filter(() => Math.random() < 0.5);
      if (!idxs.length) idxs = [Math.floor(Math.random() * q.options.length)];
    } else idxs = [Math.floor(Math.random() * q.options.length)];
    await selectOptions(q, idxs);
  }
  async function clickByRecord(q, recs) {
    const idxs = matchAnswers(q, recs);
    if (!idxs) return false;
    await selectOptions(q, idxs);
    return true;
  }

  async function goNumber(num) {
    for (let k = 0; k < 24; k++) {
      const q = extQ();
      if (q && String(q.num) === String(num)) return;
      const n = getNumbers().find(e => e.textContent.trim() === String(num));
      if (n) n.click();
      await sleep(250);
    }
    throw Error('无法切到第' + num + '题');
  }
  async function stableQuestion(num) {
    let prev = '';
    for (let i = 0; i < 40; i++) {
      await sleep(200);
      const q = extQ();
      if (!q || String(q.num) !== String(num)) { prev = ''; continue; }
      const sig = JSON.stringify([q.stem, q.options, q.answers, q.analysis]);
      if (sig === prev) return q;
      prev = sig;
    }
    return null;
  }
  function progressPct() {
    const m = document.body.innerText.match(/答题进度\s*\n?\s*(\d+(?:\.\d+)?)\s*%/);
    return m ? Number(m[1]) : null;
  }
  function clickText(txt) {
    const els = [...document.querySelectorAll('button,a,div,span,p')].filter(e => e.children.length === 0 && norm(e.textContent) === txt && e.getClientRects().length);
    if (!els.length) return false;
    els.sort((a, b) => { const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return ra.width * ra.height - rb.width * rb.height; });
    els[0].click();
    return true;
  }
  function pageMastery() {
    const m = document.body.innerText.match(/(\d+(?:\.\d+)?)\s*%\s*\n?\s*掌握度/);
    return m ? Number(m[1]) : null;
  }

  async function catalogStep(st) {
    const cards = [...document.querySelectorAll('.item-content[knowledgeid]')];
    if (!cards.length) {
      if (!st.catalogBlankAt) { st.catalogBlankAt = Date.now(); await setState(st); }
      const waited = Date.now() - (st.catalogBlankAt || 0);
      if (waited > 8000 && (st.catalogReloads || 0) < 3 && Date.now() - (st.lastReloadAt || 0) > 15000) {
        st.catalogReloads = (st.catalogReloads || 0) + 1; st.lastReloadAt = Date.now(); await setState(st);
        say('目录空白，刷新重试…'); location.reload(); return;
      }
      say('等待目录加载…'); return;
    }
    st.catalogBlankAt = 0; st.catalogReloads = 0;
    const items = cards.map(e => ({
      e, id: e.getAttribute('knowledgeid'),
      name: norm(e.querySelector('.item-title') ? e.querySelector('.item-title').textContent : ''),
      score: masteryOf(e.innerText || e.textContent),
      progress: progressOf(e)
    })).filter(x => x.id);
    if (!items.some(x => x.score !== null)) { say('读取目录掌握度…'); return; }
    const next = pickNext(items, st.tried);
    if (!next) {
      st.phase = 'done'; st.active = false; st.finishedAt = Date.now();
      await setState(st);
      say('本轮完成：已达标 ' + (st.tried || []).length + ' 个；仍低分 ' + items.filter(x => x.score !== null && x.score < 90).length + ' 个');
      return;
    }
    st.phase = 'learn'; st.pointId = next.id; st.pointName = next.name; st.attempt = null; st.learnClicks = 0; st.actionAt = 0; st.answerRounds = 0; st.lastLogged = '';
    await setState(st);
    log('选点 ' + next.name + ' ' + next.score);
    say('进入 ' + next.name + ' · ' + next.score + '%');
    next.e.click();
  }

  async function learnStep(st) {
    if (st.actionAt && Date.now() - st.actionAt < 3500) return;
    const btn = [...document.querySelectorAll('button')].find(b => b.getClientRects().length && norm(b.textContent) === '去提升' && !b.disabled);
    if (!btn) { say('等待「去提升」按钮…'); return; }
    if ((st.learnClicks || 0) >= 3) { say('已点「去提升」3 次，等待页面…'); return; }
    st.learnClicks = (st.learnClicks || 0) + 1;
    st.phase = 'answering'; st.attempt = 'random'; st.actionAt = Date.now();
    await setState(st);
    log('去提升 click ' + st.learnClicks);
    say('点击「去提升」（' + st.learnClicks + '/3）→ 随机答题');
    btn.click();
  }

  async function historyStep(st) {
    if (st.actionAt && Date.now() - st.actionAt < 4000) return;
    const btn = document.querySelector('.mastery-title .improve-btn');
    if (!btn || !btn.getClientRects().length) { say('等待历史页「去提升 →」…'); return; }
    if (!st.attempt) st.attempt = 'random';
    st.phase = 'answering'; st.actionAt = Date.now();
    await setState(st);
    log('history 去提升');
    say('历史页「去提升 →」');
    btn.click();
  }

  async function resultStep(st) {
    if (st.actionAt && Date.now() - st.actionAt < 2500) return;
    const score = pageMastery();
    if (score === null) { say('读取成绩页掌握度…'); return; }
    if (st.lastLogged !== score + '/' + st.attempt) { st.lastLogged = score + '/' + st.attempt; log('成绩 ' + score + ' attempt=' + st.attempt); }
    if (score < 90) {
      if (st.resultObs !== score) { st.resultObs = score; st.resultObsAt = Date.now(); await setState(st); log('成绩观察 ' + score); return; }
      if (Date.now() - (st.resultObsAt || 0) < 4000) { say('成绩确认中 ' + score + '%'); return; }
      if (Date.now() - (st.resultReloadAt || 0) > 8000) {
        st.resultReloadAt = Date.now(); st.resultObs = null; st.resultObsAt = 0;
        await setState(st);
        log('成绩 ' + score + '% < 90 → 刷新成绩页重读');
        location.reload();
        return;
      }
    }
    const catalog = '/singleCourse/knowledgeStudy/' + st.course + '/' + st.classId;
    if (score >= 90) {
      st.tried = Array.from(new Set([...(st.tried || []), st.pointId]));
      st.lastResult = score;
      st.phase = 'catalog'; st.attempt = null; st.actionAt = 0; st.answerRounds = 0;
      await setState(st);
      say('达标 ' + score + '% → 回目录继续');
      location.assign(catalog); return;
    }
    if (st.attempt === 'answer') st.answerRounds = (st.answerRounds || 0) + 1;
    if ((st.answerRounds || 0) > 12) {
      st.tried = Array.from(new Set([...(st.tried || []), st.pointId]));
      st.lastResult = score;
      st.phase = 'catalog'; st.attempt = null; st.actionAt = 0; st.answerRounds = 0;
      await setState(st);
      say('多次重答仍 ' + score + '% → 本轮跳过');
      location.assign(catalog); return;
    }
    if (!clickText('查看作答记录与解析')) { say('成绩 ' + score + '%，等待解析入口…'); return; }
    st.phase = 'preview'; st.actionAt = Date.now(); st.lastScore = score;
    await setState(st);
    say('成绩 ' + score + '% → 查看解析（重答循环' + (st.answerRounds || 0) + '）');
  }

  let previewBusy = false;
  async function previewStep(st) {
    if (previewBusy) return;
    if (st.actionAt && Date.now() - st.actionAt < 1500) return;
    previewBusy = true;
    let n = 0, err = '';
    try { n = await globalThis.studyPreview.collect(); log('collect ' + n); } catch (e) { n = false; err = (e && e.message) || String(e); log('collect err ' + err); }
    finally { previewBusy = false; }
    if (err) {
      st.previewErrors = (st.previewErrors || 0) + 1;
      if (st.previewErrors >= 2 && Date.now() - (st.previewReloadAt || 0) > 4000) {
        st.previewReloadAt = Date.now(); st.previewErrors = 0;
        await setState(st); log('preview 出错，刷新页面重试'); location.reload();
      } else await setState(st);
      say('解析读取失败：' + err.slice(0, 60));
      return;
    }
    if (n === false) {
      if (!globalThis.__falseDiag || Date.now() - globalThis.__falseDiag > 3000) {
        globalThis.__falseDiag = Date.now();
        const b = document.body.innerText;
        const nn = [...document.querySelectorAll('.exam-item')].filter(e => e.getClientRects().length).length;
        const segs = b.split('答题卡').slice(1).map(s => s.split('\n').map(x => x.trim()).filter(x => /^\d+$/.test(x)));
        log('FALSE nn=' + nn + ' segs=' + JSON.stringify(segs).slice(0, 160) + ' tail=' + JSON.stringify(b.slice(-140)));
      }
    }
    if (!(n > 0)) { say('核对解析与答题卡…'); return; }
    st.phase = 'answering'; st.attempt = 'answer'; st.actionAt = Date.now();
    await setState(st);
    if (!clickText('重新答题')) {
      st.phase = 'preview'; await setState(st);
      say('已收集 ' + n + ' 道参考答案，等待「重新答题」…'); return;
    }
    say('已收集 ' + n + ' 道参考答案 → 重新答题');
  }

  let working = false;
  async function doAnswers(st, nums) {
    const mode = st.attempt === 'random' ? 'random' : 'answer';
    let recs = null;
    if (mode === 'answer') {
      recs = await send('autoAnswers', { course: st.course });
      log('autoAnswers ' + (Array.isArray(recs) ? recs.length : JSON.stringify(recs).slice(0, 80)));
      if (!Array.isArray(recs) || !recs.length) throw Error('题库里没有答案，无法按答案作答 recs=' + JSON.stringify(recs).slice(0, 120));
    }
    log('作答 ' + mode + ' nums=' + nums.join(','));
    say('开始' + (mode === 'random' ? '随机' : '按答案') + '作答 · ' + nums.length + ' 题');
    let missing = 0;
    for (let i = 0; i < nums.length; i++) {
      await goNumber(nums[i]);
      const q = await stableQuestion(nums[i]);
      if (!q) throw Error('第' + nums[i] + '题未稳定');
      if (mode === 'random') await clickRandom(q);
      else if (!(await clickByRecord(q, recs))) { missing++; log('无答案→随机 第' + nums[i] + '题'); await clickRandom(q); }
      else log('答第' + nums[i] + '题 ' + JSON.stringify(matchAnswers(q, recs).map(k => q.options[k])).slice(0, 80));
      await sleep(120);
      if (/多选|不定项/.test(q.type)) {
        log('postcls ' + [...document.querySelectorAll('.checkbox-views .el-checkbox__input')].map(x => x.className.includes('is-checked') ? 1 : 0).join('') + ' checked ' + [...document.querySelectorAll('.checkbox-views input[type=checkbox]')].map(x => x.checked ? 1 : 0).join(''));
        try { const vv = (optionEls()[0].closest('label') || optionEls()[0]).__vueParentComponent; log('vue3 ' + (vv ? ('modelValue=' + JSON.stringify(vv.props ? vv.props.modelValue : undefined).slice(0, 80)) : 'none')); } catch (e) {}
      }
      if (i < nums.length - 1 && clickText('下一题')) {
        for (let k = 0; k < 15; k++) { await sleep(200); const nq = extQ(); if (nq && String(nq.num) === String(nums[i + 1])) break; }
        log('next→' + (extQ() ? extQ().num : '?'));
      }
    }
    if (missing) log('本轮缺答案 ' + missing + ' 题（已随机）');
    await sleep(600);
    let pct = progressPct();
    log('pct after loop ' + pct);
    if (pct !== 100) {
      await goNumber(nums[0]);
      await sleep(600);
      pct = progressPct();
      log('pct after return ' + pct);
    }
    if (pct !== 100 && nums.length > 1) { say('答题进度 ' + pct + '%，未满 100，停止本轮'); return; }
    if (pct !== 100 && nums.length === 1) log('单题卷：进度 ' + pct + '%，仍提交');
    st.phase = 'result'; st.actionAt = Date.now();
    await setState(st);
    log('提交 ' + nums.length + '题');
    if (!clickText('提交作业')) throw Error('找不到提交作业按钮');
    say('已填完 100%，提交…');
  }

  async function practiceTick(st) {
    if (working) return;
    if (st.phase === 'result' && /studentReviewTestOrExam/.test(location.pathname)) {
      const pct = progressPct();
      if (pct === 100 && extQ() && Date.now() - (st.actionAt || 0) > 5000) {
        working = true;
        try { if (clickText('提交作业')) { log('恢复：补点提交作业'); say('恢复提交…'); } }
        finally { working = false; }
      }
      return;
    }
    if (st.phase !== 'answering') return;
    const course = location.pathname.split('/')[5];
    if (!/^\d+$/.test(course || '') || course !== st.course) return;
    if (!extQ() || !getNumbers().length) { say('等待练习题目加载…'); return; }
    if (globalThis.__studyCapture) {
      const cs = globalThis.__studyCapture();
      if (cs && (cs.scan || cs.working)) { say('等待整组收录…'); return; }
    }
    working = true;
    try { await doAnswers(st, getNumbers().map(e => e.textContent.trim())); }
    catch (e) { say('答题异常：' + (e && e.message || e)); }
    finally { working = false; }
  }

  async function courseTick(st) {
    const rt = parseRoute(location.pathname);
    if (!rt || rt.course !== st.course) return;
    if (rt.kind === 'catalog' && st.phase === 'catalog') return catalogStep(st);
    if (rt.kind === 'learn' && st.phase === 'learn' && st.pointId === rt.pointId) return learnStep(st);
    if (rt.kind === 'history' && (st.phase === 'learn' || st.phase === 'answering') && st.pointId === rt.pointId) return historyStep(st);
    if (rt.kind === 'result' && st.phase === 'result') return resultStep(st);
    if (rt.kind === 'preview' && st.phase === 'preview') return previewStep(st);
  }

  let busy = false;
  async function tick() {
    if (busy) return;
    busy = true;
    try {
      const st = await getState();
      if (st) phaseTag = '[' + (st.phase || '') + '/' + (st.attempt || '-') + ']';
      if (!st || !st.active) return;
      if (isCourse) await courseTick(st); else await practiceTick(st);
    } catch (e) {
      const msg = (e && e.message) || String(e);
      say('异常 ' + msg);
      if (/context invalidated|上下文失效/i.test(msg) && !globalThis.__studyInvalidatedReload) {
        globalThis.__studyInvalidatedReload = true;
        setTimeout(() => location.reload(), 1500);
      }
    }
    finally { busy = false; }
  }
  setInterval(tick, 800);
  tick();

  async function start(course, classId) {
    const st = { active: true, phase: 'catalog', course: String(course), classId: String(classId), pointId: null, pointName: '', attempt: null, tried: [], startedAt: Date.now(), actionAt: 0, learnClicks: 0, catalogBlankAt: 0, catalogReloads: 0 };
    await setState(st);
    say('已启动：查找掌握度<90 且必学完成的知识点');
    const catalog = '/singleCourse/knowledgeStudy/' + course + '/' + classId;
    if (location.pathname !== catalog) location.assign(catalog);
  }

  globalThis.studyMastery = { start, parseRoute, masteryOf, pickNext, matchAnswers };
})();