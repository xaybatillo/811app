document.addEventListener('DOMContentLoaded', () => {
  const tg = window.Telegram && window.Telegram.WebApp;
  if (tg) { tg.ready(); tg.expand(); }

  const API = (window.API_BASE || '').replace(/\/$/, '');
  const initData = tg ? tg.initData : '';

  const $ = (id) => document.getElementById(id);
  const fmt = (n) => (Number(n) || 0).toLocaleString('en-US').replace(/,/g, ',') + " so'm";

  async function api(path, opts = {}) {
    const res = await fetch(API + path, {
      ...opts,
      headers: {
        'Content-Type': 'application/json',
        'X-Telegram-Init-Data': initData,
        ...(opts.headers || {}),
      },
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error((data && data.error) || 'Server xatosi');
    return data;
  }

  function showToast(msg) {
    const toast = $('toast');
    toast.innerText = msg;
    toast.classList.remove('hidden');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.add('hidden'), 3200);
  }

  const openModal = (id) => $(id).classList.remove('hidden');
  const closeModal = (id) => $(id).classList.add('hidden');

  // ═══ ROLE SWITCH ═══
  let role = 'client';
  document.querySelectorAll('.role-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.role-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      role = btn.dataset.role;
      $('clientNav').classList.toggle('hidden', role !== 'client');
      $('editorNav').classList.toggle('hidden', role !== 'editor');
      switchTab(role === 'client' ? 'showcase' : 'eportfolio');
      if (role === 'editor') {
        api('/api/me/editor', { method: 'POST' }).catch(() => {});
        loadEditorData();
      }
    });
  });

  // ═══ TABS ═══
  function switchTab(tab) {
    document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach((n) => n.classList.remove('active'));
    const sec = $('tab-' + tab);
    if (sec) { sec.classList.remove('hidden'); sec.classList.add('active'); }
    document.querySelectorAll(`.nav-item[data-tab="${tab}"]`).forEach((n) => n.classList.add('active'));
    if (tab === 'editors') loadEditors();
    if (tab === 'showcase') loadShowcase();
  }
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // ═══ SHOWCASE ═══
  let showcaseItems = [];
  let activeCat = 'ALL';

  function ytThumb(id) { return `https://img.youtube.com/vi/${id}/hqdefault.jpg`; }

  function cardHTML(item, mine = false) {
    const isYt = item.video_type === 'youtube';
    const media = isYt
      ? `<img class="card-thumb" src="${ytThumb(item.youtube_id)}" alt="" loading="lazy">`
      : `<div class="card-thumb card-thumb-video"><svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg></div>`;
    const badge = isYt ? '<span class="card-badge yt">YouTube</span>' : `<span class="card-badge">${item.category}</span>`;
    const del = mine ? `<button class="card-del" data-del="${item.id}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>` : '';
    return `
      <div class="video-card ${isYt ? 'yt-card' : ''}" data-play="${item.id}">
        ${media}${badge}${del}
        <div class="card-play"><svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg></div>
        <div class="card-overlay">
          <h4>${escapeHtml(item.title)}</h4>
          <p>Editor ${item.editor}${item.price ? ' • ' + fmt(item.price) : ''}</p>
        </div>
      </div>`;
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function renderShowcase() {
    const grid = $('showcaseGrid');
    const items = activeCat === 'ALL' ? showcaseItems : showcaseItems.filter((i) => i.category === activeCat);
    if (!items.length) {
      grid.innerHTML = `<div class="empty-state grid-span"><p>Hozircha bu bo'limda ish yo'q</p></div>`;
      return;
    }
    grid.innerHTML = items.map((i) => cardHTML(i)).join('');
  }

  async function loadShowcase() {
    try {
      showcaseItems = await api('/api/showcase');
    } catch {
      showcaseItems = [];
    }
    renderShowcase();
    renderDna();
  }

  document.querySelectorAll('#showcaseFilters .filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#showcaseFilters .filter-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeCat = btn.dataset.cat;
      renderShowcase();
    });
  });

  // ═══ VIDEO PLAYER ═══
  document.addEventListener('click', (e) => {
    const delBtn = e.target.closest('[data-del]');
    if (delBtn) {
      e.stopPropagation();
      deleteWork(Number(delBtn.dataset.del));
      return;
    }
    const card = e.target.closest('[data-play]');
    if (!card) return;
    const id = Number(card.dataset.play);
    const item = showcaseItems.find((i) => i.id === id) || myWorks.find((i) => i.id === id);
    if (!item) return;
    openPlayer(item);
  });

  function openPlayer(item) {
    const wrap = $('playerWrap');
    if (item.video_type === 'youtube') {
      wrap.innerHTML = `<iframe src="https://www.youtube.com/embed/${item.youtube_id}?autoplay=1&playsinline=1" frameborder="0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
    } else {
      wrap.innerHTML = `<video src="${API}${item.video_url}" controls autoplay playsinline></video>`;
    }
    $('playerTitle').innerText = item.title;
    $('playerSub').innerText = `Editor ${item.editor} • ${item.category}${item.price ? ' • ' + fmt(item.price) : ''}`;
    openModal('playerModal');
  }
  $('btnPlayerClose').addEventListener('click', () => {
    $('playerWrap').innerHTML = '';
    closeModal('playerModal');
  });

  // ═══ ORDER FORM ═══
  let orderType = 'Reels / TikTok';
  let budget = 250000;
  const styleTags = new Set();

  document.querySelectorAll('#typeGrid .type-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#typeGrid .type-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      orderType = btn.dataset.type;
    });
  });

  const deadlineInput = $('deadlineInput');
  function updateRisk() {
    const h = Number(deadlineInput.value) || 24;
    let color = '#2ecc71', label = 'SAFE DEADLINE', w = 25;
    if (h < 12) { color = '#ff2a4b'; label = 'EXTREME RISK — SOS 811'; w = 95; }
    else if (h < 24) { color = '#f39c12'; label = 'TIGHT DEADLINE'; w = 60; }
    $('riskFill').style.width = w + '%';
    $('riskFill').style.background = color;
    $('riskLabel').innerText = label;
    $('riskLabel').style.color = color;
  }
  deadlineInput.addEventListener('input', updateRisk);

  document.querySelectorAll('#styleTagWrap .tag').forEach((t) => {
    t.addEventListener('click', () => {
      t.classList.toggle('active');
      const tag = t.dataset.tag;
      styleTags.has(tag) ? styleTags.delete(tag) : styleTags.add(tag);
    });
  });

  const budgetSlider = $('budgetSlider');
  function updateBudget(v) {
    budget = Number(v);
    budgetSlider.value = budget;
    $('budgetDisplay').innerText = fmt(budget);
  }
  budgetSlider.addEventListener('input', () => updateBudget(budgetSlider.value));
  document.querySelectorAll('#budgetPresets .preset').forEach((p) => {
    p.addEventListener('click', () => updateBudget(p.dataset.val));
  });

  // ═══ ORDER + PAYMENT ═══
  let currentOrder = null;
  let payMethod = null;

  $('btnCreateOrder').addEventListener('click', async () => {
    try {
      currentOrder = await api('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          video_type: orderType,
          deadline_hours: Number(deadlineInput.value) || 24,
          tags: [...styleTags],
          budget,
        }),
      });
      $('psSumType').innerText = orderType;
      $('psSumDeadline').innerText = (deadlineInput.value || 24) + ' soat';
      $('psSumEditor').innerText = 'Avto tanlanadi';
      $('psSumTotal').innerText = fmt(budget);
      $('psSumDeposit').innerText = fmt(Math.round(budget * 0.2));
      payMethod = null;
      document.querySelectorAll('#payModal .pay-btn').forEach((b) => b.classList.remove('active'));
      openModal('payModal');
    } catch (e) {
      showToast(e.message);
    }
  });

  document.querySelectorAll('#payModal .pay-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#payModal .pay-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      payMethod = btn.dataset.method;
    });
  });

  $('btnConfirmPay').addEventListener('click', async () => {
    if (!currentOrder) return;
    if (!payMethod) { showToast("To'lov usulini tanlang"); return; }
    try {
      const r = await api(`/api/orders/${currentOrder.id}/pay`, {
        method: 'POST',
        body: JSON.stringify({ method: payMethod, kind: 'deposit' }),
      });
      closeModal('payModal');
      if (r.checkout_url) {
        if (tg) tg.openLink(r.checkout_url); else window.open(r.checkout_url, '_blank');
        showToast("To'lov sahifasi ochildi");
      } else {
        showToast("Buyurtma qabul qilindi! To'lov bo'yicha admin siz bilan bog'lanadi.");
      }
      loadMyOrders();
      switchTab('myorders');
    } catch (e) {
      showToast(e.message);
    }
  });

  $('btnPayClose').addEventListener('click', () => closeModal('payModal'));

  // ═══ MY ORDERS (mijoz) ═══
  const STATUS_UZ = {
    new: "Yangi — to'lov kutilmoqda",
    deposit_paid: 'Avans to\'landi — ishda',
    in_progress: 'Ishda',
    demo: 'Demo tayyor',
    completed: 'Yakunlandi',
    cancelled: 'Bekor qilindi',
  };

  async function loadMyOrders() {
    let orders = [];
    try { orders = await api('/api/my/orders'); } catch {}
    const empty = $('myOrdersEmpty');
    const list = $('myOrdersList');
    if (!orders.length) {
      empty.classList.remove('hidden');
      list.classList.add('hidden');
      return;
    }
    empty.classList.add('hidden');
    list.classList.remove('hidden');
    list.innerHTML = orders.map((o) => `
      <div class="order-card">
        <div class="order-top">
          <span class="order-id">#${o.id}</span>
          <span class="order-status s-${o.status}">${STATUS_UZ[o.status] || o.status}</span>
        </div>
        <div class="order-type">${escapeHtml(o.video_type)}</div>
        <div class="order-meta">${o.deadline_hours} soat • ${fmt(o.budget)} • to'langan: ${fmt(o.paid_amount)}</div>
      </div>
    `).join('');
  }
  $('btnGoOrder').addEventListener('click', () => switchTab('order'));

  // ═══ EDITORS (mijoz) ═══
  async function loadEditors() {
    let editors = [];
    try { editors = await api('/api/editors'); } catch {}
    const list = $('editorsList');
    if (!editors.length) {
      list.innerHTML = `<div class="empty-state"><p>Hozircha montajchilar yo'q</p></div>`;
      return;
    }
    list.innerHTML = editors.map((e) => `
      <div class="editor-card">
        <div class="editor-avatar">${escapeHtml(e.name.replace('Editor #', ''))}</div>
        <div class="editor-info">
          <div class="editor-name">${escapeHtml(e.name)}</div>
          <div class="editor-meta">${e.works} ta ish • ${e.jobs_done} ta buyurtma bajarilgan</div>
        </div>
        <div class="editor-rating ${e.rating == null ? 'new' : ''}">
          ${e.rating == null ? 'Yangi' : `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg> ${e.rating.toFixed(1)}`}
        </div>
      </div>
    `).join('');
  }

  // ═══ STYLE DNA (showcase asosida) ═══
  const dnaSel = new Set();
  function renderDna() {
    const grid = $('dnaGrid');
    if (!showcaseItems.length) {
      grid.innerHTML = `<div class="empty-state grid-span"><p>Namunalar showcase to'lgach chiqadi</p></div>`;
      return;
    }
    grid.innerHTML = showcaseItems.slice(0, 9).map((i) => `
      <div class="dna-item ${dnaSel.has(i.id) ? 'sel' : ''}" data-dna="${i.id}">
        ${i.video_type === 'youtube' ? `<img src="${ytThumb(i.youtube_id)}" alt="">` : `<div class="dna-ph">${i.category}</div>`}
      </div>
    `).join('');
    grid.querySelectorAll('[data-dna]').forEach((el) => {
      el.addEventListener('click', () => {
        const id = Number(el.dataset.dna);
        if (dnaSel.has(id)) dnaSel.delete(id);
        else if (dnaSel.size < 3) dnaSel.add(id);
        $('dnaCounter').innerText = `${dnaSel.size} / 3 tanlangan`;
        renderDna();
        if (dnaSel.size === 3) showDnaResult();
        else $('dnaResult').classList.add('hidden');
      });
    });
  }
  function showDnaResult() {
    const chosen = showcaseItems.filter((i) => dnaSel.has(i.id));
    const cats = [...new Set(chosen.map((c) => c.category))];
    $('dnaTags').innerHTML = cats.map((c) => `<span class="tag active">${c}</span>`).join('');
    $('dnaMatchName').innerText = `Editor ${chosen[0].editor}`;
    $('dnaResult').classList.remove('hidden');
  }
  $('btnDnaReset').addEventListener('click', () => {
    dnaSel.clear();
    $('dnaCounter').innerText = '0 / 3 tanlangan';
    $('dnaResult').classList.add('hidden');
    renderDna();
  });
  $('btnDnaOrder').addEventListener('click', () => switchTab('order'));

  // ═══ EDITOR: PORTFOLIO ═══
  let myWorks = [];
  async function loadMyPortfolio() {
    try { myWorks = await api('/api/my/portfolio'); } catch { myWorks = []; }
    const grid = $('editorPortfolioGrid');
    grid.innerHTML = myWorks.length
      ? myWorks.map((w) => cardHTML(w, true)).join('')
      : `<div class="empty-state grid-span"><p>Portfolio bo'sh. Birinchi ishingizni qo'shing!</p></div>`;
  }

  async function deleteWork(id) {
    try {
      await api(`/api/portfolio/${id}`, { method: 'DELETE' });
      showToast("O'chirildi");
      loadMyPortfolio();
      loadShowcase();
    } catch (e) { showToast(e.message); }
  }

  // Ish qo'shish modali
  let workCat = null;
  let workSrc = 'youtube';

  $('btnAddWork').addEventListener('click', () => {
    $('workTitle').value = '';
    $('workPrice').value = '';
    $('workYoutube').value = '';
    workCat = null;
    document.querySelectorAll('#workCatWrap .tag').forEach((t) => t.classList.remove('active'));
    openModal('workModal');
  });
  $('btnWorkClose').addEventListener('click', () => closeModal('workModal'));

  document.querySelectorAll('#workCatWrap .tag').forEach((t) => {
    t.addEventListener('click', () => {
      document.querySelectorAll('#workCatWrap .tag').forEach((x) => x.classList.remove('active'));
      t.classList.add('active');
      workCat = t.dataset.cat;
    });
  });

  document.querySelectorAll('.source-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.source-tab').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      workSrc = btn.dataset.src;
      $('srcYoutube').classList.toggle('hidden', workSrc !== 'youtube');
      $('srcTelegram').classList.toggle('hidden', workSrc !== 'telegram');
      if (workSrc === 'telegram') checkUpload();
    });
  });

  async function checkUpload() {
    const el = $('uploadStatus');
    el.innerText = 'Tekshirilmoqda...';
    try {
      const up = await api('/api/my/uploads/latest');
      el.innerText = up
        ? `Video topildi (${new Date(up.created_at + 'Z').toLocaleString()}). Saqlash mumkin.`
        : "Video topilmadi. Botga video yuboring, so'ng \"Qayta tekshirish\" bosing.";
      el.classList.toggle('ok', Boolean(up));
    } catch (e) {
      el.innerText = e.message;
    }
  }
  $('btnCheckUpload').addEventListener('click', checkUpload);

  $('btnSaveWork').addEventListener('click', async () => {
    const title = $('workTitle').value.trim();
    if (!title) { showToast('Sarlavha kiriting'); return; }
    if (!workCat) { showToast('Kategoriya tanlang'); return; }
    const body = { title, category: workCat, price: Number($('workPrice').value) || null };
    if (workSrc === 'youtube') {
      body.youtube_url = $('workYoutube').value.trim();
      if (!body.youtube_url) { showToast('YouTube link kiriting'); return; }
    } else {
      body.use_last_upload = true;
    }
    try {
      await api('/api/portfolio', { method: 'POST', body: JSON.stringify(body) });
      closeModal('workModal');
      showToast("Ish qo'shildi — showcase'da ko'rinadi!");
      loadMyPortfolio();
      loadShowcase();
    } catch (e) { showToast(e.message); }
  });

  // ═══ EDITOR: BUYURTMALAR ═══
  async function loadEditorOrders() {
    let orders = [];
    try { orders = await api('/api/editor/orders'); } catch {}
    const list = $('editorOrdersList');
    list.innerHTML = orders.length
      ? orders.map((o) => `
        <div class="order-card">
          <div class="order-top">
            <span class="order-id">#${o.id}</span>
            <span class="order-status s-${o.status}">${STATUS_UZ[o.status] || o.status}</span>
          </div>
          <div class="order-type">${escapeHtml(o.video_type)}</div>
          <div class="order-meta">${o.deadline_hours} soat • ${fmt(o.budget)}</div>
        </div>
      `).join('')
      : `<div class="empty-state"><p>Hozircha sizga biriktirilgan buyurtma yo'q</p></div>`;
  }

  // ═══ EDITOR: DAROMAD ═══
  let earnings = { pending: 0, total_paid: 0, balance: 0, rating: null };
  async function loadEarnings() {
    try { earnings = await api('/api/my/earnings'); } catch {}
    $('editorScore').innerText = earnings.rating == null ? 'Yangi' : `${earnings.rating.toFixed(1)} / 10`;
    $('editorPending').innerText = fmt(earnings.pending);
    $('editorTotal').innerText = fmt(earnings.total_paid);
    $('editorBalance').innerText = fmt(earnings.balance);
    $('scoreWarn').classList.toggle('hidden', !(earnings.rating != null && earnings.rating < 3));
    $('btnWithdraw').disabled = !(earnings.balance > 0);
    loadWithdrawals();
  }

  const WD_UZ = { pending: 'Kutilmoqda', paid: "To'landi", rejected: 'Rad etildi' };
  async function loadWithdrawals() {
    let wds = [];
    try { wds = await api('/api/my/withdrawals'); } catch {}
    $('wdHistory').innerHTML = wds.length
      ? `<div class="wd-title">Yechib olish tarixi</div>` + wds.map((w) => `
        <div class="wd-row">
          <span>${fmt(w.amount)}</span>
          <span class="wd-status wd-${w.status}">${WD_UZ[w.status] || w.status}</span>
        </div>
      `).join('')
      : '';
  }

  $('btnWithdraw').addEventListener('click', () => {
    $('wdBalance').innerText = fmt(earnings.balance);
    $('wdAmount').value = '';
    $('wdCard').value = '';
    openModal('wdModal');
  });
  $('btnWdClose').addEventListener('click', () => closeModal('wdModal'));

  $('wdCard').addEventListener('input', (e) => {
    const d = e.target.value.replace(/\D/g, '').slice(0, 16);
    e.target.value = d.replace(/(\d{4})(?=\d)/g, '$1 ');
  });

  $('btnSendWd').addEventListener('click', async () => {
    try {
      await api('/api/withdrawals', {
        method: 'POST',
        body: JSON.stringify({
          amount: Number($('wdAmount').value),
          card_number: $('wdCard').value.replace(/\s/g, ''),
        }),
      });
      closeModal('wdModal');
      showToast("So'rov yuborildi — admin ko'rib chiqadi");
      loadEarnings();
    } catch (e) { showToast(e.message); }
  });

  // ═══ DEMO / FINAL modallar (mavjud oqim) ═══
  $('btnDemoClose').addEventListener('click', () => closeModal('demoModal'));
  $('btnFinalClose').addEventListener('click', () => closeModal('finalModal'));
  $('btnFeedback').addEventListener('click', () => $('feedbackArea').classList.remove('hidden'));
  $('btnSendFeedback').addEventListener('click', () => {
    const text = $('feedbackText').value;
    const personal = /(\+998|\b9[0-9]\d{7}\b|@[a-zA-Z0-9_]{4,}|t\.me|instagram\.com)/i.test(text);
    $('feedbackError').classList.toggle('hidden', !personal);
    if (!personal) {
      showToast('Feedback yuborildi');
      $('feedbackArea').classList.add('hidden');
      closeModal('demoModal');
    }
  });
  $('btnApprove').addEventListener('click', () => closeModal('demoModal'));

  function loadEditorData() {
    loadMyPortfolio();
    loadEditorOrders();
    loadEarnings();
  }

  // ═══ INIT ═══
  updateRisk();
  updateBudget(budget);
  loadShowcase();
  loadEditors();
  loadMyOrders();
});
