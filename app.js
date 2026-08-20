/* ============================================================
   811 SOS STUDIO — Mini App Logic
   To'lov flow · Ball tizimi · Feedback limit · AI Moderation
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {

  /* ── Telegram SDK ─────────────────────────────────────── */
  const tg = window.Telegram?.WebApp;
  if (tg) {
    tg.ready();
    tg.expand();
    if (tg.setHeaderColor)     tg.setHeaderColor('#050505');
    if (tg.setBackgroundColor) tg.setBackgroundColor('#050505');
  }

  /* ── Portfolio data ───────────────────────────────────── */
  // Gradient thumbs — tashqi server kerak emas
  const BG = [
    '#1a0a0a', '#100808', '#0f0a0a',
    '#0d0808', '#120909', '#0e0909',
  ];

  const PORTFOLIO = [
    {
      id:1, editorId:'Editor #247', cat:'REELS', level:'Senior',
      price:'150,000 – 300,000', minPrice:150000, maxPrice:300000,
      bg: BG[0], tags:['Fast Pacing','Subtitles','Transitions'],
      scores:{ speed:96, quality:98, reels:99, motion:88 }, rating:8.7
    },
    {
      id:2, editorId:'Editor #109', cat:'ADS', level:'Senior',
      price:'300,000 – 600,000', minPrice:300000, maxPrice:600000,
      bg: BG[1], tags:['Cinematic Grade','Sound Design','Color'],
      scores:{ speed:90, quality:97, reels:85, motion:94 }, rating:9.1
    },
    {
      id:3, editorId:'Editor #312', cat:'MOTION', level:'Middle',
      price:'200,000 – 450,000', minPrice:200000, maxPrice:450000,
      bg: BG[2], tags:['3D Elements','Glitch FX','Typography'],
      scores:{ speed:92, quality:94, reels:88, motion:99 }, rating:7.8
    },
    {
      id:4, editorId:'Editor #805', cat:'YOUTUBE', level:'Middle',
      price:'250,000 – 500,000', minPrice:250000, maxPrice:500000,
      bg: BG[3], tags:['Storytelling','Sound Design','Subs'],
      scores:{ speed:89, quality:93, reels:82, motion:85 }, rating:8.2
    },
    {
      id:5, editorId:'Editor #119', cat:'CINEMATIC', level:'Senior',
      price:'400,000 – 800,000', minPrice:400000, maxPrice:800000,
      bg: BG[4], tags:['Color Grading','Film Grain','Slow-Mo'],
      scores:{ speed:88, quality:99, reels:90, motion:91 }, rating:9.4
    },
    {
      id:6, editorId:'Editor #550', cat:'PODCAST', level:'Junior',
      price:'180,000 – 350,000', minPrice:180000, maxPrice:350000,
      bg: BG[5], tags:['Multi-cam','Audio Clean','Subtitles'],
      scores:{ speed:95, quality:88, reels:84, motion:78 }, rating:6.9
    },
  ];

  /* ── To'lov URL lari ──────────────────────────────────── */
  // O'zingizning karta/merchant raqamingizni shu yerga yozing
  const PAY_LINKS = {
    payme:  'https://payme.uz/payform/?amount=AMOUNT',
    click:  'https://my.click.uz/services/pay?service_id=0&merchant_id=0&amount=AMOUNT',
    uzum:   'https://uzumbank.uz/pay?amount=AMOUNT',
    paynet: 'https://paynet.uz/pay?amount=AMOUNT',
  };

  /* ── AI Moderation patterns ───────────────────────────── */
  const MOD = [
    { re:/(\+?\d[\s\-()\u2013]{0,3}){9,13}\d/g,              msg:'Telefon raqam' },
    { re:/@[a-zA-Z0-9_]{3,}/g,                               msg:'Username' },
    { re:/t\.me\/[a-zA-Z0-9_]+/gi,                           msg:'Telegram link' },
    { re:/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,    msg:'Karta raqami' },
    { re:/instagram\.com|facebook\.com|vk\.com|tiktok\.com/gi,msg:'Ijtimoiy tarmoq' },
    { re:/whatsapp|telegramga|tgga\s|telegram[da]/gi,         msg:'Messenjer' },
    { re:/(murojaat|aloqa qiling|call me|dm me)/gi,           msg:'Tashqi aloqa' },
  ];

  function moderate(text) {
    const v = [];
    for (const p of MOD) {
      p.re.lastIndex = 0;
      if (p.re.test(text)) v.push(p.msg);
    }
    return { clean: v.length === 0, violations: v };
  }

  /* ── Local orders store ───────────────────────────────── */
  let orders = [];
  try { orders = JSON.parse(localStorage.getItem('sos_orders') || '[]'); } catch(e) {}

  function saveOrders() {
    try { localStorage.setItem('sos_orders', JSON.stringify(orders)); } catch(e) {}
  }

  function addOrder(data) {
    const o = {
      id: 'ORD-' + Date.now(),
      ...data,
      status: 'pending',
      feedbackUsed: 0,
      depositPaid: false,
      finalPaid: false,
      createdAt: new Date().toISOString(),
    };
    orders.unshift(o);
    saveOrders();
    return o;
  }

  /* ── State ────────────────────────────────────────────── */
  let currentRole     = 'client';
  let showcaseCat     = 'ALL';
  let dnaSelected     = [];
  let activeOrder     = null;   // checkout ga ketayotgan order data
  let activeOrderId   = null;   // demo/final modal uchun
  let selectedMethod  = null;   // to'lov usuli
  let selectedFinalMethod = null;
  let budgetVal       = 250000;

  /* ── DOM shortcuts ────────────────────────────────────── */
  const gel  = id  => document.getElementById(id);
  const qsa  = sel => document.querySelectorAll(sel);

  /* ══════════════════════════════════════════════════════
     ROLE SWITCHER
  ══════════════════════════════════════════════════════ */
  qsa('.role-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      currentRole = btn.dataset.role;
      qsa('.role-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      if (currentRole === 'client') {
        gel('clientNav').classList.remove('hidden');
        gel('editorNav').classList.add('hidden');
        switchTab('showcase', 'client');
      } else {
        gel('clientNav').classList.add('hidden');
        gel('editorNav').classList.remove('hidden');
        switchTab('eportfolio', 'editor');
      }
    });
  });

  /* ══════════════════════════════════════════════════════
     NAVIGATION
  ══════════════════════════════════════════════════════ */
  function switchTab(tabId, role) {
    const nav = role === 'client' ? '#clientNav' : '#editorNav';
    qsa(nav + ' .nav-item').forEach(b => b.classList.remove('active'));
    const btn = document.querySelector(`${nav} [data-tab="${tabId}"]`);
    if (btn) btn.classList.add('active');

    qsa('.tab').forEach(t => {
      t.classList.remove('active');
      if (!t.id.startsWith('tab-e') && role === 'editor') t.classList.add('hidden');
      if (!t.id.startsWith('tab-') && role === 'client') t.classList.add('hidden');
    });

    const target = gel('tab-' + tabId);
    if (target) {
      target.classList.remove('hidden');
      target.classList.add('active');
    }

    if (tabId === 'myorders') renderMyOrders();
    if (tabId === 'eorders') renderEditorOrders();
  }

  qsa('#clientNav .nav-item').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab, 'client'));
  });

  qsa('#editorNav .nav-item').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab, 'editor'));
  });

  gel('btnGoOrder').addEventListener('click', () => switchTab('order', 'client'));

  /* ══════════════════════════════════════════════════════
     SHOWCASE
  ══════════════════════════════════════════════════════ */
  function renderShowcase() {
    const grid = gel('showcaseGrid');
    grid.innerHTML = '';
    const list = showcaseCat === 'ALL'
      ? PORTFOLIO
      : PORTFOLIO.filter(v => v.cat === showcaseCat);

    list.forEach(v => {
      const card = document.createElement('div');
      card.className = 'port-card';

      // Rating rangi
      const ratingColor = v.rating >= 8 ? '#22c55e' : v.rating >= 5 ? '#f59e0b' : '#f87171';

      card.innerHTML = `
        <div class="port-thumb" style="background:${v.bg}">
          <div class="port-thumb-inner">
            <div class="port-play">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="white">
                <polygon points="5 3 19 12 5 21 5 3"/>
              </svg>
            </div>
          </div>
        </div>
        <div class="port-body">
          <span class="port-cat">${v.cat}</span>
          <div class="port-editor">${v.editorId}</div>
          <div class="port-price">${v.price} so'm</div>
          <div style="display:flex;align-items:center;gap:4px;margin-top:4px">
            <span style="font-size:10px;font-weight:800;color:${ratingColor}">${v.rating}/10</span>
            <span style="font-size:9px;color:var(--gray-2)">${v.level}</span>
          </div>
          <div class="port-tags">${v.tags.map(t => `<span class="port-tag">${t}</span>`).join('')}</div>
        </div>`;

      card.addEventListener('click', () => openPayModal({
        editorId: v.editorId,
        level:    v.level,
        type:     v.cat,
        price:    v.minPrice,
        deadline: '24 soat',
      }));

      grid.appendChild(card);
    });
  }

  gel('showcaseFilters').addEventListener('click', e => {
    const btn = e.target.closest('.filter-btn');
    if (!btn) return;
    qsa('#showcaseFilters .filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    showcaseCat = btn.dataset.cat;
    renderShowcase();
  });

  /* ══════════════════════════════════════════════════════
     ORDER FORM — Type, Deadline, Tags, Budget
  ══════════════════════════════════════════════════════ */

  // Video turi
  qsa('#typeGrid .type-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      qsa('#typeGrid .type-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  // Deadline risk meter
  const deadlineInput = gel('deadlineInput');
  const riskFill      = gel('riskFill');
  const riskLabel     = gel('riskLabel');

  function updateRisk() {
    const h = parseInt(deadlineInput.value) || 1;
    if (h <= 3) {
      riskFill.style.cssText  = 'width:100%;background:#f87171';
      riskLabel.style.color   = '#f87171';
      riskLabel.textContent   = 'EXTREME — SOS 811 PRIORITY';
    } else if (h <= 12) {
      riskFill.style.cssText  = 'width:60%;background:#f59e0b';
      riskLabel.style.color   = '#f59e0b';
      riskLabel.textContent   = 'TIGHT DEADLINE';
    } else {
      riskFill.style.cssText  = 'width:25%;background:#22c55e';
      riskLabel.style.color   = '#22c55e';
      riskLabel.textContent   = 'SAFE DEADLINE';
    }
  }
  deadlineInput.addEventListener('input', updateRisk);
  updateRisk();

  // Style tags
  qsa('#styleTagWrap .tag').forEach(t => {
    t.addEventListener('click', () => t.classList.toggle('active'));
  });

  // Budget slider + presets
  const budgetSlider  = gel('budgetSlider');
  const budgetDisplay = gel('budgetDisplay');
  const budgetPresets = gel('budgetPresets');

  function setBudget(val) {
    budgetVal = Number(val);
    budgetSlider.value      = budgetVal;
    budgetDisplay.textContent = budgetVal.toLocaleString('uz-UZ') + " so'm";
    qsa('#budgetPresets .preset').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.val) === budgetVal);
    });
  }

  budgetSlider.addEventListener('input', () => setBudget(budgetSlider.value));
  budgetPresets.addEventListener('click', e => {
    const btn = e.target.closest('.preset');
    if (btn) setBudget(btn.dataset.val);
  });
  setBudget(250000);

  // Buyurtma berish
  gel('btnCreateOrder').addEventListener('click', () => {
    const type     = document.querySelector('#typeGrid .type-btn.active')?.dataset.type || 'Reels / TikTok';
    const hours    = parseInt(deadlineInput.value) || 24;
    const riskText = hours <= 3 ? 'EXTREME' : hours <= 12 ? 'TIGHT' : 'SAFE';
    const tags     = [...qsa('#styleTagWrap .tag.active')].map(t => t.dataset.tag);

    // Smart match: narxga mos editor
    const catMap = {
      'Reels / TikTok': 'REELS', 'Ads / Commercial': 'ADS',
      'YouTube Longform': 'YOUTUBE', 'Motion Graphics': 'MOTION',
      'Cinematic': 'CINEMATIC', 'Podcast': 'PODCAST',
    };
    const targetCat = catMap[type] || 'REELS';
    const matched = PORTFOLIO.find(v => v.cat === targetCat && v.minPrice <= budgetVal)
                 || PORTFOLIO.find(v => v.minPrice <= budgetVal)
                 || PORTFOLIO[0];

    openPayModal({
      editorId: matched.editorId,
      level:    matched.level,
      type,
      price:    budgetVal,
      deadline: `${hours} soat (${riskText})`,
      tags,
    });
  });

  /* ══════════════════════════════════════════════════════
     STYLE DNA
  ══════════════════════════════════════════════════════ */
  function renderDnaGrid() {
    const grid = gel('dnaGrid');
    grid.innerHTML = '';
    PORTFOLIO.forEach(v => {
      const item = document.createElement('div');
      item.className = 'dna-item' + (dnaSelected.includes(v.id) ? ' selected' : '');
      item.innerHTML = `
        <div class="dna-item-inner" style="background:${v.bg}">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="white">
            <polygon points="5 3 19 12 5 21 5 3"/>
          </svg>
        </div>
        <div class="dna-check">✓</div>
        <div class="dna-cat">${v.cat}</div>`;

      item.addEventListener('click', () => {
        if (dnaSelected.includes(v.id)) {
          dnaSelected = dnaSelected.filter(id => id !== v.id);
        } else if (dnaSelected.length < 3) {
          dnaSelected.push(v.id);
        } else {
          showToast('Maksimal 3 ta', 'err'); return;
        }
        updateDna();
      });

      grid.appendChild(item);
    });
  }

  function updateDna() {
    gel('dnaCounter').textContent = dnaSelected.length + ' / 3 tanlangan';
    renderDnaGrid();

    if (dnaSelected.length < 3) {
      gel('dnaResult').classList.add('hidden');
      return;
    }

    const chosen  = PORTFOLIO.filter(v => dnaSelected.includes(v.id));
    const allTags = [...new Set(chosen.flatMap(v => v.tags))];
    const best    = [...PORTFOLIO].sort((a,b) =>
      (b.scores.speed+b.scores.quality+b.scores.reels+b.scores.motion) -
      (a.scores.speed+a.scores.quality+a.scores.reels+a.scores.motion)
    )[0];

    gel('dnaTags').innerHTML = allTags.map(t => `<span class="dna-tag">${t}</span>`).join('');
    gel('dnaMatchName').textContent = best.editorId;
    gel('dnaResult').classList.remove('hidden');

    activeOrder = {
      editorId: best.editorId, level: best.level,
      type: 'Style DNA Match', price: 350000,
      deadline: '12 soat', tags: allTags,
    };
  }

  gel('btnDnaReset').addEventListener('click', () => {
    dnaSelected = [];
    updateDna();
  });

  gel('btnDnaOrder').addEventListener('click', () => {
    if (activeOrder) openPayModal(activeOrder);
  });

  /* ══════════════════════════════════════════════════════
     EDITORS MATRIX
  ══════════════════════════════════════════════════════ */
  function renderEditors() {
    const list = gel('editorsList');
    list.innerHTML = '';

    [...PORTFOLIO]
      .sort((a,b) => b.rating - a.rating)
      .forEach((v, idx) => {
        const ratingColor = v.rating >= 8 ? '#22c55e' : v.rating >= 5 ? '#f59e0b' : '#f87171';
        const rank = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '';
        const card = document.createElement('div');
        card.className = 'editor-card';
        card.innerHTML = `
          <div class="editor-card-head">
            <div class="editor-card-name">${rank} ${v.editorId}</div>
            <span class="editor-badge">${v.level}</span>
          </div>
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:12px">
            <span style="font-size:13px;font-weight:900;color:${ratingColor}">${v.rating}/10</span>
            <span style="font-size:10px;color:var(--gray-2)">${v.price} so'm</span>
          </div>
          <div class="skill-list">
            ${[['SPEED',v.scores.speed],['QUALITY',v.scores.quality],['REELS',v.scores.reels],['MOTION',v.scores.motion]]
              .map(([n,val]) => `
                <div class="skill-row">
                  <span class="skill-name">${n}</span>
                  <div class="skill-track"><div class="skill-fill" style="width:${val}%"></div></div>
                  <span class="skill-val">${val}</span>
                </div>`).join('')}
          </div>
          <div class="editor-card-footer">
            <button class="cta-btn" style="margin-top:12px" data-eid="${v.id}">
              Bu editor bilan ishlash
            </button>
          </div>`;

        card.querySelector('[data-eid]').addEventListener('click', () => {
          openPayModal({
            editorId: v.editorId, level: v.level,
            type: v.cat, price: v.minPrice, deadline: '24 soat',
          });
        });

        list.appendChild(card);
      });
  }

  /* ══════════════════════════════════════════════════════
     MY ORDERS
  ══════════════════════════════════════════════════════ */
  const STATUS = {
    pending:  { dot:'s-pending',  label:'Kutilmoqda',    prog:15 },
    demo_ready:{ dot:'s-demo',    label:'Demo tayyor',   prog:55 },
    approved: { dot:'s-approved', label:'Tasdiqlandi',   prog:80 },
    revision: { dot:'s-revision', label:'Qayta ishlash', prog:40 },
    done:     { dot:'s-done',     label:'Yakunlandi',    prog:100 },
  };

  function renderMyOrders() {
    if (orders.length === 0) {
      gel('myOrdersEmpty').classList.remove('hidden');
      gel('myOrdersList').classList.add('hidden');
      return;
    }
    gel('myOrdersEmpty').classList.add('hidden');
    gel('myOrdersList').classList.remove('hidden');

    const list = gel('myOrdersList');
    list.innerHTML = '';

    orders.forEach(o => {
      const st      = STATUS[o.status] || STATUS.pending;
      const deposit = Math.round(o.price * 0.2);
      const remain  = o.price - deposit;
      const date    = new Date(o.createdAt).toLocaleDateString('uz-UZ');
      const card    = document.createElement('div');
      card.className = 'order-card';
      card.innerHTML = `
        <div class="order-card-head">
          <div>
            <div class="order-card-name">${o.editorId}</div>
            <div class="order-card-date">${date}</div>
          </div>
          <div class="status-pill">
            <div class="status-dot ${st.dot}"></div>${st.label}
          </div>
        </div>
        <div class="order-meta">
          <div class="order-meta-row"><span>Tur:</span><strong>${o.type}</strong></div>
          <div class="order-meta-row"><span>Muddat:</span><strong>${o.deadline}</strong></div>
          <div class="order-meta-row"><span>Narx:</span><strong>${o.price.toLocaleString()} so'm</strong></div>
          <div class="order-meta-row"><span>20% Avans:</span><strong>${deposit.toLocaleString()} so'm ${o.depositPaid?'✓':''}</strong></div>
          <div class="order-meta-row"><span>Qoldi (80%):</span><strong>${remain.toLocaleString()} so'm</strong></div>
        </div>
        <div class="order-progress">
          <div class="prog-track"><div class="prog-fill" style="width:${st.prog}%"></div></div>
          <div class="prog-steps"><span>Avans</span><span>Demo</span><span>Tasdiqlash</span><span>Tayyor</span></div>
        </div>
        <div id="oa-${o.id}">${buildOrderAction(o)}</div>`;

      wireOrderActions(card, o);
      list.appendChild(card);
    });
  }

  function buildOrderAction(o) {
    if (o.status === 'demo_ready') {
      return `<button class="cta-btn" data-action="demo">DEMONI KO'RISH</button>`;
    }
    if (o.status === 'approved') {
      return `<button class="cta-btn" data-action="final">80% TO'LASH — ZIP OLISH</button>`;
    }
    if (o.status === 'done') {
      return `<button class="cta-btn" style="opacity:.5" disabled>YAKUNLANDI ✓</button>`;
    }
    return '';
  }

  function wireOrderActions(card, o) {
    const demoBtn  = card.querySelector('[data-action="demo"]');
    const finalBtn = card.querySelector('[data-action="final"]');
    if (demoBtn)  demoBtn.addEventListener('click',  () => openDemoModal(o.id));
    if (finalBtn) finalBtn.addEventListener('click', () => openFinalModal(o.id));
  }

  /* ══════════════════════════════════════════════════════
     EDITOR: PORTFOLIO YUKLASH (mock)
  ══════════════════════════════════════════════════════ */
  gel('btnAddWork').addEventListener('click', () => {
    if (tg?.sendData) {
      tg.sendData(JSON.stringify({ action: 'editor_add_work' }));
    }
    showToast('Bot orqali video yuklang', 'ok');
  });

  function renderEditorPortfolio() {
    const grid = gel('editorPortfolioGrid');
    grid.innerHTML = '';
    // Mock: 2 ta ish
    PORTFOLIO.slice(0,2).forEach(v => {
      const card = document.createElement('div');
      card.className = 'port-card';
      card.innerHTML = `
        <div class="port-thumb" style="background:${v.bg}">
          <div class="port-thumb-inner">
            <div class="port-play">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="white"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            </div>
          </div>
        </div>
        <div class="port-body">
          <span class="port-cat">${v.cat}</span>
          <div class="port-editor">${v.editorId}</div>
          <div class="port-tags">${v.tags.map(t => `<span class="port-tag">${t}</span>`).join('')}</div>
        </div>`;
      grid.appendChild(card);
    });
  }

  function renderEditorOrders() {
    const list = gel('editorOrdersList');
    list.innerHTML = '';
    // Editor uchun pending buyurtmalar
    const edOrders = orders.filter(o => o.status === 'pending' || o.status === 'revision');
    if (edOrders.length === 0) {
      list.innerHTML = `<div class="empty-state"><p>Hozircha faol buyurtma yo'q</p></div>`;
      return;
    }
    edOrders.forEach(o => {
      const card = document.createElement('div');
      card.className = 'order-card';
      card.innerHTML = `
        <div class="order-card-head">
          <div class="order-card-name">${o.type}</div>
          <div class="status-pill"><div class="status-dot s-pending"></div>Aktiv</div>
        </div>
        <div class="order-meta">
          <div class="order-meta-row"><span>Muddat:</span><strong>${o.deadline}</strong></div>
          <div class="order-meta-row"><span>Narx:</span><strong>${o.price.toLocaleString()} so'm</strong></div>
          ${o.status === 'revision'
            ? `<div class="order-meta-row"><span>Feedback:</span><strong style="color:#f59e0b">${o.feedbackText || '—'}</strong></div>`
            : ''}
        </div>
        <button class="cta-btn" style="margin-top:8px" data-upload="${o.id}">
          Demo yuklash → /upload_demo ${o.id}
        </button>`;
      list.appendChild(card);
    });
  }

  /* ══════════════════════════════════════════════════════
     PAY MODAL  (20% avans)
  ══════════════════════════════════════════════════════ */
  function openPayModal(data) {
    activeOrder    = data;
    selectedMethod = null;
    const deposit  = Math.round(data.price * 0.2);

    gel('psSumType').textContent    = data.type;
    gel('psSumDeadline').textContent = data.deadline;
    gel('psSumEditor').textContent  = `${data.editorId} (${data.level})`;
    gel('psSumTotal').textContent   = data.price.toLocaleString() + " so'm";
    gel('psSumDeposit').textContent = deposit.toLocaleString() + " so'm";
    gel('payModal').classList.remove('hidden');

    qsa('#payModal .pay-btn').forEach(b => b.classList.remove('active'));
  }

  gel('btnPayClose').addEventListener('click', () => gel('payModal').classList.add('hidden'));

  // To'lov usuli tanlash
  qsa('#payModal .pay-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.final) return;
      qsa('#payModal .pay-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedMethod = btn.dataset.method;
    });
  });

  gel('btnConfirmPay').addEventListener('click', () => {
    if (!selectedMethod) {
      showToast("To'lov usulini tanlang", 'err'); return;
    }
    if (!activeOrder) return;

    const deposit = Math.round(activeOrder.price * 0.2);
    const amount  = deposit * 100; // tiyin
    const url     = (PAY_LINKS[selectedMethod] || '#').replace('AMOUNT', amount);

    // Buyurtmani saqlash
    const order = addOrder({ ...activeOrder, payMethod: selectedMethod });

    // Bot ga xabar
    if (tg?.sendData) {
      tg.sendData(JSON.stringify({
        action:      'create_escrow_order',
        orderId:     order.id,
        editor:      order.editorId,
        type:        order.type,
        deadline:    order.deadline,
        totalPrice:  order.price,
        depositPrice: deposit,
        payMethod:   selectedMethod,
        tags:        order.tags || [],
      }));
    }

    gel('payModal').classList.add('hidden');
    showToast("To'lov sahifasi ochilmoqda...", 'ok');

    // To'lov ilovasiga yo'naltirish
    setTimeout(() => {
      window.open(url, '_blank');
    }, 600);

    // My orders ga o'tish
    setTimeout(() => {
      switchTab('myorders', 'client');
    }, 1200);
  });

  /* ══════════════════════════════════════════════════════
     DEMO MODAL  (Feedback limit: max 2)
  ══════════════════════════════════════════════════════ */
  function openDemoModal(orderId) {
    activeOrderId = orderId;
    const order   = orders.find(o => o.id === orderId);
    if (!order) return;

    const left = 2 - (order.feedbackUsed || 0);
    gel('feedbackLeft').textContent = left + ' / 2';
    gel('feedbackArea').classList.add('hidden');
    gel('feedbackError').classList.add('hidden');
    gel('feedbackText').value = '';
    gel('demoModal').classList.remove('hidden');

    // Feedback tugmasi: limit tugaganda disable
    gel('btnFeedback').disabled = left <= 0;
    gel('btnFeedback').textContent = left <= 0
      ? 'Feedback imkoniyati tugadi'
      : 'Feedback yuborish';
  }

  gel('btnDemoClose').addEventListener('click', () => gel('demoModal').classList.add('hidden'));

  // ROZIMAN — 80% to'lovga o'tish
  gel('btnApprove').addEventListener('click', () => {
    const order = orders.find(o => o.id === activeOrderId);
    if (!order) return;
    order.status = 'approved';
    saveOrders();

    if (tg?.sendData) {
      tg.sendData(JSON.stringify({ action: 'approve_demo', orderId: activeOrderId }));
    }

    gel('demoModal').classList.add('hidden');
    openFinalModal(activeOrderId);
  });

  // Feedback tugmasini bosish
  gel('btnFeedback').addEventListener('click', () => {
    const order = orders.find(o => o.id === activeOrderId);
    if (!order || (order.feedbackUsed || 0) >= 2) {
      showToast('Feedback imkoniyati tugadi', 'err'); return;
    }
    gel('feedbackArea').classList.toggle('hidden');
  });

  // Feedback yuborish (AI moderation bilan)
  gel('btnSendFeedback').addEventListener('click', () => {
    const text  = gel('feedbackText').value.trim();
    if (!text) { showToast("Matn kiriting", 'err'); return; }

    const result = moderate(text);

    if (!result.clean) {
      gel('feedbackError').classList.remove('hidden');
      gel('feedbackErrorText').textContent =
        result.violations.join(', ') + ' — shaxsiy ma\'lumot taqiqlanadi.';
      if (tg?.sendData) {
        tg.sendData(JSON.stringify({
          action: 'feedback_blocked', orderId: activeOrderId,
          violations: result.violations,
        }));
      }
      return;
    }

    // Feedback tozalandi — yuborish
    const order = orders.find(o => o.id === activeOrderId);
    if (!order) return;

    order.feedbackUsed = (order.feedbackUsed || 0) + 1;
    order.status       = 'revision';
    order.feedbackText = text;
    saveOrders();

    if (tg?.sendData) {
      tg.sendData(JSON.stringify({
        action:   'send_feedback',
        orderId:  activeOrderId,
        feedback: text,
        attempt:  order.feedbackUsed,
      }));
    }

    gel('demoModal').classList.add('hidden');
    showToast('Feedback yuborildi ✓', 'ok');
    renderMyOrders();
  });

  /* ══════════════════════════════════════════════════════
     FINAL MODAL  (80% to'lov → ZIP)
  ══════════════════════════════════════════════════════ */
  function openFinalModal(orderId) {
    activeOrderId       = orderId;
    selectedFinalMethod = null;
    const order = orders.find(o => o.id === orderId);
    if (!order) return;

    const deposit = Math.round(order.price * 0.2);
    const remain  = order.price - deposit;

    gel('finalTotal').textContent  = order.price.toLocaleString()  + " so'm";
    gel('finalPaid').textContent   = deposit.toLocaleString()       + " so'm";
    gel('finalRemain').textContent = remain.toLocaleString()        + " so'm";
    gel('unlockBox').querySelector('.unlock-sub').textContent =
      "To'lovdan so'ng avtomatik unlock";
    gel('finalModal').classList.remove('hidden');

    qsa('#finalModal .pay-btn').forEach(b => b.classList.remove('active'));
  }

  gel('btnFinalClose').addEventListener('click', () => gel('finalModal').classList.add('hidden'));

  qsa('#finalModal .pay-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      qsa('#finalModal .pay-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectedFinalMethod = btn.dataset.method;
    });
  });

  gel('btnConfirmFinal').addEventListener('click', () => {
    if (!selectedFinalMethod) {
      showToast("To'lov usulini tanlang", 'err'); return;
    }
    const order = orders.find(o => o.id === activeOrderId);
    if (!order) return;

    const deposit = Math.round(order.price * 0.2);
    const remain  = order.price - deposit;
    const amount  = remain * 100;
    const url     = (PAY_LINKS[selectedFinalMethod] || '#').replace('AMOUNT', amount);

    order.status    = 'done';
    order.finalPaid = true;
    saveOrders();

    if (tg?.sendData) {
      tg.sendData(JSON.stringify({
        action:   'final_payment_confirmed',
        orderId:  activeOrderId,
        payMethod: selectedFinalMethod,
      }));
    }

    // Unlock animatsiya
    gel('unlockBox').querySelector('svg').outerHTML =
      `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
        <path d="M7 11V7a5 5 0 0 1 9.9-1"/>
      </svg>`;
    gel('unlockBox').querySelector('.unlock-sub').textContent = 'Yuklab olinyapti...';
    gel('unlockBox').style.borderColor = '#22c55e';
    gel('unlockBox').style.borderStyle = 'solid';

    setTimeout(() => {
      window.open(url, '_blank');
      gel('finalModal').classList.add('hidden');
      showToast('ZIP fayl yuborildi ✓', 'ok');
      renderMyOrders();
    }, 1000);
  });

  /* ══════════════════════════════════════════════════════
     TOAST
  ══════════════════════════════════════════════════════ */
  let toastTimer = null;

  function showToast(msg, type = '') {
    const t = gel('toast');
    t.textContent = msg;
    t.className   = 'toast ' + type;
    void t.offsetWidth;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 3000);
  }

  /* ══════════════════════════════════════════════════════
     INIT
  ══════════════════════════════════════════════════════ */
  renderShowcase();
  renderDnaGrid();
  renderEditors();
  renderEditorPortfolio();

  // Editor earnings mock
  gel('editorScore').textContent   = '8.4 / 10';
  gel('editorPending').textContent = '320,000 so\'m';
  gel('editorTotal').textContent   = '1,240,000 so\'m';

  // Score warning (3 dan past bo'lsa)
  const mockScore = 8.4;
  if (mockScore < 3) gel('scoreWarn').classList.remove('hidden');

  // Dev helper: simulatsiya
  window._setDemoReady = (idx = 0) => {
    if (orders[idx]) {
      orders[idx].status = 'demo_ready';
      saveOrders();
      showToast('Demo tayyor!', 'ok');
    }
  };

});
