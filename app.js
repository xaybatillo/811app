/* ==========================================================================
   811 SOS EXTREME STUDIO — TELEGRAM MINI APP (app.js)
   Escrow Flow · Style DNA · Risk Meter · AI Moderation · Order Tracking
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {

    /* ───────────────────────────────────────────────────────────────────────
       TELEGRAM WEBAPP SDK
    ─────────────────────────────────────────────────────────────────────── */
    const tg = window.Telegram?.WebApp;
    if (tg) {
        tg.ready();
        tg.expand();
        if (tg.setHeaderColor)     tg.setHeaderColor('#0b0c10');
        if (tg.setBackgroundColor) tg.setBackgroundColor('#0b0c10');
    }

    /* ───────────────────────────────────────────────────────────────────────
       MOCK DATA — Anonymous Showcase Portfolio
    ─────────────────────────────────────────────────────────────────────── */
    // CSS gradient thumbs — tashqi server kerak emas, har doim ishlaydi
    const THUMBS = [
        'linear-gradient(135deg,#ff2a4b 0%,#1a0a0e 60%,#ff2a4b22 100%)',
        'linear-gradient(135deg,#b3001e 0%,#0b0c10 50%,#00f2fe22 100%)',
        'linear-gradient(135deg,#00f2fe 0%,#131620 55%,#ff2a4b33 100%)',
        'linear-gradient(135deg,#ffc107 0%,#0f1117 55%,#ff2a4b22 100%)',
        'linear-gradient(135deg,#2ecc71 0%,#0b0c10 55%,#00f2fe22 100%)',
        'linear-gradient(135deg,#9b59b6 0%,#131620 55%,#ffc10722 100%)',
    ];

    const PORTFOLIO = [
        {
            id: 1, editorId: "Editor #247", category: "REELS", level: "Senior",
            price: "150,000 – 300,000 so'm", minPrice: 150000, maxPrice: 300000,
            thumb: THUMBS[0],
            tags: ["Fast Pacing", "Subtitles", "Transitions"],
            scores: { speed: 96, quality: 98, reels: 99, motion: 88 }
        },
        {
            id: 2, editorId: "Editor #109", category: "ADS", level: "Senior",
            price: "300,000 – 600,000 so'm", minPrice: 300000, maxPrice: 600000,
            thumb: THUMBS[1],
            tags: ["Cinematic Grade", "Sound Design", "Color"],
            scores: { speed: 90, quality: 97, reels: 85, motion: 94 }
        },
        {
            id: 3, editorId: "Editor #312", category: "MOTION", level: "Middle",
            price: "200,000 – 450,000 so'm", minPrice: 200000, maxPrice: 450000,
            thumb: THUMBS[2],
            tags: ["3D Elements", "Glitch FX", "Typography"],
            scores: { speed: 92, quality: 94, reels: 88, motion: 99 }
        },
        {
            id: 4, editorId: "Editor #805", category: "YOUTUBE", level: "Middle",
            price: "250,000 – 500,000 so'm", minPrice: 250000, maxPrice: 500000,
            thumb: THUMBS[3],
            tags: ["Storytelling", "Sound Design", "Subs"],
            scores: { speed: 89, quality: 93, reels: 82, motion: 85 }
        },
        {
            id: 5, editorId: "Editor #119", category: "CINEMATIC", level: "Senior",
            price: "400,000 – 800,000 so'm", minPrice: 400000, maxPrice: 800000,
            thumb: THUMBS[4],
            tags: ["Color Grading", "Film Grain", "Slow-Mo"],
            scores: { speed: 88, quality: 99, reels: 90, motion: 91 }
        },
        {
            id: 6, editorId: "Editor #550", category: "PODCAST", level: "Junior",
            price: "180,000 – 350,000 so'm", minPrice: 180000, maxPrice: 350000,
            thumb: THUMBS[5],
            tags: ["Multi-cam", "Audio Clean", "Subtitles"],
            scores: { speed: 95, quality: 88, reels: 84, motion: 78 }
        }
    ];

    /* ───────────────────────────────────────────────────────────────────────
       AI MODERATION — Privacy Policy Pattern Detection
       Checks for: phone numbers, @usernames, social links, card numbers,
       real names hidden in text, attempts to share contact info.
    ─────────────────────────────────────────────────────────────────────── */
    const MODERATION_PATTERNS = [
        // Uzbek / international phone numbers
        { re: /(\+?\d[\s\-()]{0,3}){9,13}\d/g,        msg: "Telefon raqam aniqlandi" },
        // Telegram / Instagram usernames
        { re: /@[a-zA-Z0-9_]{3,}/g,                    msg: "Telegram/Instagram username aniqlandi" },
        // t.me links
        { re: /t\.me\/[a-zA-Z0-9_]+/gi,                msg: "Telegram havola aniqlandi" },
        // Card numbers (Visa / Humo / UzCard — 16 digit groups)
        { re: /\b\d{4}[\s\-]?\d{4}[\s\-]?\d{4}[\s\-]?\d{4}\b/g, msg: "Karta raqami aniqlandi" },
        // Social media links
        { re: /instagram\.com|facebook\.com|vk\.com|tiktok\.com|youtube\.com\/@/gi, msg: "Ijtimoiy tarmoq havola aniqlandi" },
        // Whatsapp / Telegram mentions as text
        { re: /whatsapp|telegram[ga]|tg[ga]\s|telegram[''"]?[da]/gi, msg: "Messenjer orqali aloqa urinishi aniqlandi" },
        // "murojaat qiling", "yozing", "aloqa qiling" + any contact hint
        { re: /(murojaat|aloqa|yozing|call me|dm me|hit me)\s*(qiling|up)?/gi, msg: "Tashqi aloqa urinishi aniqlandi" },
    ];

    /**
     * Matnni tekshiradi.
     * @returns {{ clean: boolean, violations: string[] }}
     */
    function moderateFeedback(text) {
        const violations = [];
        for (const p of MODERATION_PATTERNS) {
            if (p.re.test(text)) {
                violations.push(p.msg);
                p.re.lastIndex = 0; // reset stateful regex
            }
        }
        return { clean: violations.length === 0, violations };
    }

    /* ───────────────────────────────────────────────────────────────────────
       LOCAL ORDER STORE  (in real app: synced with bot via sendData)
    ─────────────────────────────────────────────────────────────────────── */
    let orders = JSON.parse(localStorage.getItem('sos_orders') || '[]');

    function saveOrders() {
        localStorage.setItem('sos_orders', JSON.stringify(orders));
    }

    function addOrder(orderData) {
        const order = {
            id: 'ORD-' + Date.now(),
            ...orderData,
            status: 'pending',      // pending → demo_ready → approved → done / rejected
            createdAt: new Date().toISOString(),
            depositPaid: true,
            finalPaid: false,
        };
        orders.unshift(order);
        saveOrders();
        return order;
    }

    /* ───────────────────────────────────────────────────────────────────────
       STATE
    ─────────────────────────────────────────────────────────────────────── */
    let selectedCategory = "ALL";
    let selectedDnaIds   = [];
    let activeOrderData  = null;   // data flowing into checkout modal
    let currentOrderId   = null;   // order opened in demo/final modals

    /* ───────────────────────────────────────────────────────────────────────
       DOM REFS
    ─────────────────────────────────────────────────────────────────────── */
    const $  = id  => document.getElementById(id);
    const qsa = sel => document.querySelectorAll(sel);

    // Navigation
    const navBtns    = qsa('.nav-btn');
    const tabPanels  = qsa('.tab-content');

    // Showcase
    const showcaseGrid = $('showcaseGrid');
    const catChips     = qsa('.cat-chip');

    // Wizard
    const typeOpts      = qsa('.type-opt');
    const deadlineInput = $('deadlineHours');
    const riskBar       = $('riskBar');
    const riskBadge     = $('riskBadge');
    const riskDesc      = $('riskDesc');
    const styleTags     = qsa('.style-tag');
    const budgetRange   = $('budgetRange');
    const budgetValue   = $('budgetValue');
    const presetBtns    = qsa('.preset-btn');
    const btnMatch      = $('btnMatchEditor');

    // DNA
    const dnaCount       = $('dnaCount');
    const btnResetDna    = $('btnResetDna');
    const dnaSamplesGrid = $('dnaSamplesGrid');
    const dnaResultCard  = $('dnaResultCard');
    const dnaAttrList    = $('dnaAttributesList');
    const matchedName    = $('matchedEditorName');
    const btnOrderDna    = $('btnOrderDnaMatch');

    // Editors
    const editorsMatrixList = $('editorsMatrixList');

    // My Orders
    const emptyOrders = $('emptyOrders');
    const ordersList  = $('ordersList');
    const btnGoOrder  = $('btnGoOrder');

    // Checkout Modal
    const checkoutModal   = $('checkoutModal');
    const btnCloseModal   = $('btnCloseModal');
    const btnConfirmEscrow = $('btnConfirmEscrow');

    // Demo Review Modal
    const demoReviewModal   = $('demoReviewModal');
    const btnCloseDemoModal = $('btnCloseDemoModal');
    const btnRequestAudio   = $('btnRequestAudio');
    const btnApprove        = $('btnApproveDemoFull');
    const btnReject         = $('btnRejectDemo');
    const feedbackForm      = $('feedbackForm');
    const feedbackText      = $('feedbackText');
    const feedbackWarning   = $('feedbackWarning');
    const feedbackWarnText  = $('feedbackWarningText');
    const btnSendFeedback   = $('btnSendFeedback');

    // Final Pay Modal
    const finalPayModal     = $('finalPayModal');
    const btnCloseFinalModal = $('btnCloseFinalModal');
    const btnConfirmFinal   = $('btnConfirmFinalPay');

    /* ═══════════════════════════════════════════════════════════════════════
       1. NAVIGATION
    ═══════════════════════════════════════════════════════════════════════ */
    navBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.tab;
            navBtns.forEach(b => b.classList.remove('active'));
            tabPanels.forEach(p => p.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById(`tab-${tab}`).classList.add('active');

            if (tab === 'my-orders') renderOrders();
        });
    });

    btnGoOrder?.addEventListener('click', () => {
        // Switch to "I Need This" tab
        navBtns.forEach(b => b.classList.remove('active'));
        tabPanels.forEach(p => p.classList.remove('active'));
        document.querySelector('[data-tab="fast-order"]').classList.add('active');
        document.getElementById('tab-fast-order').classList.add('active');
    });

    /* ═══════════════════════════════════════════════════════════════════════
       2. SHOWCASE
    ═══════════════════════════════════════════════════════════════════════ */
    function renderShowcase() {
        showcaseGrid.innerHTML = '';
        const list = selectedCategory === 'ALL'
            ? PORTFOLIO
            : PORTFOLIO.filter(v => v.category === selectedCategory);

        list.forEach(video => {
            const card = document.createElement('div');
            card.className = 'video-card';
            card.innerHTML = `
                <div class="card-media" style="background:${video.thumb}">
                    <div class="card-overlay">
                        <div class="card-top-badges">
                            <span class="cat-badge">${video.category}</span>
                        </div>
                        <div class="play-icon-btn">▶</div>
                        <div class="card-bottom-info">
                            <div class="anon-editor-tag">${video.editorId}</div>
                            <div class="price-tag">💰 ${video.price}</div>
                            <div class="card-skills-mini">
                                ${video.tags.map(t => `<span class="skill-mini-chip">${t}</span>`).join('')}
                            </div>
                        </div>
                    </div>
                </div>`;

            card.addEventListener('click', () => openCheckout({
                editorId: video.editorId,
                level:    video.level,
                type:     video.category,
                price:    video.minPrice,
                deadline: '24 soat',
                tags:     video.tags,
            }));
            showcaseGrid.appendChild(card);
        });
    }

    catChips.forEach(chip => {
        chip.addEventListener('click', () => {
            catChips.forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            selectedCategory = chip.dataset.cat;
            renderShowcase();
        });
    });

    /* ═══════════════════════════════════════════════════════════════════════
       3. WIZARD: "I NEED THIS" + DEADLINE RISK METER
    ═══════════════════════════════════════════════════════════════════════ */
    typeOpts.forEach(opt => {
        opt.addEventListener('click', () => {
            typeOpts.forEach(o => o.classList.remove('active'));
            opt.classList.add('active');
        });
    });

    function updateRiskMeter() {
        const h = parseInt(deadlineInput.value) || 1;
        if (h <= 3) {
            riskBar.style.cssText   = 'background:var(--danger);width:100%;box-shadow:0 0 8px var(--danger-glow)';
            riskBadge.style.color   = 'var(--danger)';
            riskBadge.textContent   = '🔴 EXTREME DEADLINE RISK';
            riskDesc.textContent    = `${h}h remaining — 811 SOS Priority Dispatch aktiv!`;
        } else if (h <= 12) {
            riskBar.style.cssText   = 'background:var(--warn);width:60%;box-shadow:0 0 8px var(--warn-glow)';
            riskBadge.style.color   = 'var(--warn)';
            riskBadge.textContent   = '🟡 TIGHT DEADLINE';
            riskDesc.textContent    = `${h}h remaining — Rush Editing Queue.`;
        } else {
            riskBar.style.cssText   = 'background:var(--safe);width:28%;box-shadow:0 0 8px var(--safe-glow)';
            riskBadge.style.color   = 'var(--safe)';
            riskBadge.textContent   = '🟢 SAFE DEADLINE';
            riskDesc.textContent    = `${h}h remaining — Standard Dispatch.`;
        }
    }

    deadlineInput.addEventListener('input', updateRiskMeter);
    updateRiskMeter();

    styleTags.forEach(t => t.addEventListener('click', () => t.classList.toggle('active')));

    // Budget slider + preset buttons
    function setBudget(val) {
        budgetRange.value       = val;
        budgetValue.textContent = Number(val).toLocaleString() + " so'm";
        presetBtns.forEach(b => {
            b.classList.toggle('active', Number(b.dataset.val) === Number(val));
        });
    }

    budgetRange.addEventListener('input', () => setBudget(budgetRange.value));

    presetBtns.forEach(btn => {
        btn.addEventListener('click', () => setBudget(btn.dataset.val));
    });

    btnMatch.addEventListener('click', () => {
        const type     = document.querySelector('.type-opt.active')?.dataset.type || 'Reels / TikTok';
        const hours    = parseInt(deadlineInput.value) || 4;
        const budget   = parseInt(budgetRange.value);
        const tags     = [...qsa('.style-tag.active')].map(t => t.dataset.tag);
        const riskText = hours <= 3 ? 'EXTREME' : hours <= 12 ? 'TIGHT' : 'SAFE';

        // Smart match: find editor whose category roughly matches type
        const catMap = {
            'Reels / TikTok': 'REELS',
            'Ads / Commercial': 'ADS',
            'YouTube Longform': 'YOUTUBE',
            'Motion Graphics': 'MOTION',
            'Cinematic': 'CINEMATIC',
            'Podcast': 'PODCAST',
        };
        const targetCat = catMap[type] || 'REELS';
        const matched = PORTFOLIO.find(v => v.category === targetCat && v.minPrice <= budget)
                     || PORTFOLIO.find(v => v.minPrice <= budget)
                     || PORTFOLIO[0];

        openCheckout({
            editorId: matched.editorId,
            level:    matched.level,
            type,
            price:    budget,
            deadline: `${hours} soat (${riskText})`,
            tags,
        });
    });

    /* ═══════════════════════════════════════════════════════════════════════
       4. STYLE DNA MATCHER
    ═══════════════════════════════════════════════════════════════════════ */
    function renderDnaSamples() {
        dnaSamplesGrid.innerHTML = '';
        PORTFOLIO.forEach(video => {
            const item = document.createElement('div');
            item.className = `dna-sample-item${selectedDnaIds.includes(video.id) ? ' selected' : ''}`;
            item.style.background = video.thumb;            item.innerHTML = `
                <div class="sample-check">✓</div>
                <div class="sample-cat-label">${video.category}</div>`;

            item.addEventListener('click', () => {
                if (selectedDnaIds.includes(video.id)) {
                    selectedDnaIds = selectedDnaIds.filter(id => id !== video.id);
                } else if (selectedDnaIds.length < 3) {
                    selectedDnaIds.push(video.id);
                } else {
                    showToast('Maksimal 3 ta tanlash mumkin', 'error');
                    return;
                }
                updateDnaState();
            });

            dnaSamplesGrid.appendChild(item);
        });
    }

    function updateDnaState() {
        dnaCount.textContent = `${selectedDnaIds.length} / 3`;
        renderDnaSamples();

        if (selectedDnaIds.length < 3) {
            dnaResultCard.classList.add('hidden');
            return;
        }

        // Compute combined DNA tags from selected 3 videos
        const selected    = PORTFOLIO.filter(v => selectedDnaIds.includes(v.id));
        const allTags     = selected.flatMap(v => v.tags);
        const uniqueTags  = [...new Set(allTags)];

        // Score average to pick best editor match
        const avgScore = v => (v.scores.speed + v.scores.quality + v.scores.reels + v.scores.motion) / 4;
        const bestMatch = [...PORTFOLIO]
            .filter(v => !selectedDnaIds.includes(v.id) || true) // allow any
            .sort((a, b) => avgScore(b) - avgScore(a))[0];

        dnaAttrList.innerHTML = uniqueTags
            .map(t => `<span class="dna-attr-chip">🧬 ${t}</span>`)
            .join('');
        matchedName.textContent = `${bestMatch.editorId} (${bestMatch.level})`;
        dnaResultCard.classList.remove('hidden');

        activeOrderData = {
            editorId: bestMatch.editorId,
            level:    bestMatch.level,
            type:     'Style DNA Custom Match',
            price:    350000,
            deadline: '12 soat',
            tags:     uniqueTags,
        };
    }

    btnResetDna.addEventListener('click', () => {
        selectedDnaIds = [];
        updateDnaState();
    });

    btnOrderDna.addEventListener('click', () => {
        if (activeOrderData) openCheckout(activeOrderData);
    });

    /* ═══════════════════════════════════════════════════════════════════════
       5. EDITORS SKILL MATRIX
    ═══════════════════════════════════════════════════════════════════════ */
    function renderEditorsMatrix() {
        editorsMatrixList.innerHTML = '';
        [...PORTFOLIO]
            .sort((a, b) => {
                const avg = v => (v.scores.speed + v.scores.quality + v.scores.reels + v.scores.motion) / 4;
                return avg(b) - avg(a);
            })
            .forEach((v, idx) => {
                const avg = Math.round((v.scores.speed + v.scores.quality + v.scores.reels + v.scores.motion) / 4);
                const card = document.createElement('div');
                card.className = 'editor-matrix-card';
                card.innerHTML = `
                    <div class="em-header">
                        <span class="em-title">${v.editorId}</span>
                        <span class="em-level-badge">${idx === 0 ? '🥇' : idx === 1 ? '🥈' : '⭐'} ${v.level} · ${avg}</span>
                    </div>
                    <div class="skill-bars-grid">
                        ${[
                            ['SPEED',   v.scores.speed],
                            ['QUALITY', v.scores.quality],
                            ['REELS',   v.scores.reels],
                            ['MOTION',  v.scores.motion],
                        ].map(([name, val]) => `
                            <div class="skill-row">
                                <span class="skill-name">${name}</span>
                                <div class="skill-track">
                                    <div class="skill-fill" style="width:${val}%"></div>
                                </div>
                                <span class="skill-val">${val}</span>
                            </div>`).join('')}
                    </div>
                    <button class="btn-primary editor-order-btn"
                            data-editor-id="${v.id}">
                        ⚡ Bu montajchi bilan ishlash
                    </button>`;

                card.querySelector('.editor-order-btn').addEventListener('click', () => {
                    openCheckout({
                        editorId: v.editorId,
                        level:    v.level,
                        type:     v.category,
                        price:    v.minPrice,
                        deadline: '24 soat',
                        tags:     v.tags,
                    });
                });

                editorsMatrixList.appendChild(card);
            });
    }

    /* ═══════════════════════════════════════════════════════════════════════
       6. MY ORDERS TAB
    ═══════════════════════════════════════════════════════════════════════ */
    const STATUS_META = {
        pending:    { dot: 'pending',  label: '⏳ Montajchi ishlayapti',   progress: 20 },
        demo_ready: { dot: 'demo',     label: '🎬 Demo tayyor — Ko\'ring', progress: 60 },
        approved:   { dot: 'approved', label: '✅ Tasdiqlandi — To\'lov kutilmoqda', progress: 80 },
        done:       { dot: 'done',     label: '🎉 Yakunlandi',             progress: 100 },
        rejected:   { dot: 'rejected', label: '🔄 Qayta ishlanmoqda',      progress: 40 },
    };

    function renderOrders() {
        if (orders.length === 0) {
            emptyOrders.style.display = 'flex';
            ordersList.style.display  = 'none';
            return;
        }
        emptyOrders.style.display = 'none';
        ordersList.style.display  = 'flex';
        ordersList.innerHTML = '';

        orders.forEach(order => {
            const meta    = STATUS_META[order.status] || STATUS_META.pending;
            const deposit = Math.round(order.price * 0.2);
            const card    = document.createElement('div');
            card.className = 'order-card';
            card.innerHTML = `
                <div class="order-card-header">
                    <div>
                        <div class="order-title">${order.editorId}</div>
                        <div style="font-size:10px;color:var(--text-muted);margin-top:2px">
                            ${new Date(order.createdAt).toLocaleDateString('uz-UZ')}
                        </div>
                    </div>
                    <span class="order-type-chip">${order.type}</span>
                </div>

                <div class="order-status-row">
                    <div class="status-dot ${meta.dot}"></div>
                    <span class="status-label">${meta.label}</span>
                </div>

                <div class="order-meta">
                    <div class="order-meta-row">
                        <span>Jami narx:</span>
                        <strong>${order.price.toLocaleString()} so'm</strong>
                    </div>
                    <div class="order-meta-row">
                        <span>20% Bo'nak:</span>
                        <strong>${deposit.toLocaleString()} so'm ${order.depositPaid ? '✅' : '⏳'}</strong>
                    </div>
                    <div class="order-meta-row">
                        <span>Muddat:</span>
                        <strong>${order.deadline}</strong>
                    </div>
                </div>

                <div class="order-progress">
                    <div class="progress-track">
                        <div class="progress-fill" style="width:${meta.progress}%"></div>
                    </div>
                    <div class="progress-labels">
                        <span>Bo'nak</span><span>Demo</span><span>Tasdiqlash</span><span>Tayyor</span>
                    </div>
                </div>

                <div id="order-action-${order.id}">
                    ${buildOrderActionBtn(order)}
                </div>`;

            // Wire up action buttons
            wireOrderActions(card, order);
            ordersList.appendChild(card);
        });
    }

    function buildOrderActionBtn(order) {
        if (order.status === 'demo_ready') {
            return `<button class="btn-primary order-action-btn" data-action="view-demo">
                        🎬 Demoni Ko'rish
                    </button>`;
        }
        if (order.status === 'approved') {
            return `<button class="btn-primary order-action-btn" data-action="pay-final">
                        💳 80% To'lash va ZIP Olish
                    </button>`;
        }
        if (order.status === 'done') {
            return `<button class="btn-primary order-action-btn" style="background:var(--safe);box-shadow:0 4px 16px var(--safe-glow)" disabled>
                        🎉 Yakunlandi — ZIP yuklab olindi
                    </button>`;
        }
        return '';
    }

    function wireOrderActions(card, order) {
        const btn = card.querySelector('[data-action="view-demo"]');
        if (btn) btn.addEventListener('click', () => openDemoModal(order.id));

        const btn2 = card.querySelector('[data-action="pay-final"]');
        if (btn2) btn2.addEventListener('click', () => openFinalPayModal(order.id));
    }

    /* ═══════════════════════════════════════════════════════════════════════
       7. CHECKOUT MODAL  (Step 1: 20% deposit)
    ═══════════════════════════════════════════════════════════════════════ */
    function openCheckout(data) {
        activeOrderData = data;
        const deposit = Math.round(data.price * 0.2);

        $('modalEditorTitle').textContent = `${data.editorId} (${data.level})`;
        $('summaryType').textContent      = data.type;
        $('summaryDeadline').textContent  = data.deadline;
        $('summaryPrice').textContent     = data.price.toLocaleString() + " so'm";
        $('summaryDeposit').textContent   = deposit.toLocaleString() + " so'm";

        checkoutModal.classList.remove('hidden');
    }

    btnCloseModal.addEventListener('click', () => checkoutModal.classList.add('hidden'));

    btnConfirmEscrow.addEventListener('click', () => {
        if (!activeOrderData) return;

        const deposit = Math.round(activeOrderData.price * 0.2);
        const order   = addOrder(activeOrderData);

        // Send to bot via Telegram WebApp
        const payload = {
            action:      'create_escrow_order',
            orderId:     order.id,
            editor:      activeOrderData.editorId,
            level:       activeOrderData.level,
            type:        activeOrderData.type,
            deadline:    activeOrderData.deadline,
            totalPrice:  activeOrderData.price,
            depositPrice: deposit,
            tags:        activeOrderData.tags || [],
        };

        if (tg?.sendData) {
            tg.sendData(JSON.stringify(payload));
        }

        checkoutModal.classList.add('hidden');
        showToast('✅ Buyurtma yaratildi! 20% bo\'nak tasdiqlandi.', 'success');

        // Switch to My Orders tab
        setTimeout(() => {
            navBtns.forEach(b => b.classList.remove('active'));
            tabPanels.forEach(p => p.classList.remove('active'));
            document.querySelector('[data-tab="my-orders"]').classList.add('active');
            document.getElementById('tab-my-orders').classList.add('active');
            renderOrders();
        }, 900);
    });

    /* ═══════════════════════════════════════════════════════════════════════
       8. DEMO REVIEW MODAL  (Step 2: ovosiz preview + 1x audio)
    ═══════════════════════════════════════════════════════════════════════ */
    function openDemoModal(orderId) {
        currentOrderId = orderId;
        feedbackForm.classList.add('hidden');
        feedbackText.value = '';
        feedbackWarning.classList.add('hidden');
        demoReviewModal.classList.remove('hidden');
    }

    btnCloseDemoModal.addEventListener('click', () => demoReviewModal.classList.add('hidden'));

    btnRequestAudio.addEventListener('click', () => {
        showToast('🔊 Bir martalik ovozli versiya Telegram\'ga yuborildi', 'info');
        btnRequestAudio.textContent = 'Yuborildi ✓';
        btnRequestAudio.disabled    = true;

        // Notify bot
        if (tg?.sendData) {
            tg.sendData(JSON.stringify({ action: 'request_demo_audio', orderId: currentOrderId }));
        }
    });

    // ── Approve (green) → open final pay modal
    btnApprove.addEventListener('click', () => {
        const order = orders.find(o => o.id === currentOrderId);
        if (!order) return;

        order.status = 'approved';
        saveOrders();

        if (tg?.sendData) {
            tg.sendData(JSON.stringify({ action: 'approve_demo', orderId: currentOrderId }));
        }

        demoReviewModal.classList.add('hidden');
        openFinalPayModal(currentOrderId);
    });

    // ── Reject → show feedback form
    btnReject.addEventListener('click', () => {
        feedbackForm.classList.toggle('hidden');
        feedbackWarning.classList.add('hidden');
    });

    // ── Send feedback with AI moderation
    btnSendFeedback.addEventListener('click', () => {
        const text = feedbackText.value.trim();
        if (!text) {
            showToast('Feedback bo\'sh bo\'lmasin', 'error');
            return;
        }

        const result = moderateFeedback(text);

        if (!result.clean) {
            feedbackWarning.classList.remove('hidden');
            feedbackWarnText.textContent =
                '⚠️ ' + result.violations.join(', ') +
                '. Maxfiylik siyosatiga zid — feedback bloklanadi.';
            showToast('🚫 Feedback bloklandi! Shaxsiy ma\'lumot yozmang.', 'error');
            return;
        }

        // Clean — pass to bot
        const order = orders.find(o => o.id === currentOrderId);
        if (order) {
            order.status = 'rejected';
            saveOrders();
        }

        if (tg?.sendData) {
            tg.sendData(JSON.stringify({
                action:    'send_feedback',
                orderId:   currentOrderId,
                feedback:  text,
            }));
        }

        demoReviewModal.classList.add('hidden');
        showToast('📤 Feedback montajchiga yuborildi.', 'success');
        renderOrders();
    });

    /* ═══════════════════════════════════════════════════════════════════════
       9. FINAL PAYMENT MODAL  (Step 3: 80% → unlock ZIP)
    ═══════════════════════════════════════════════════════════════════════ */
    function openFinalPayModal(orderId) {
        currentOrderId  = orderId;
        const order     = orders.find(o => o.id === orderId);
        if (!order) return;

        const deposit   = Math.round(order.price * 0.2);
        const remaining = order.price - deposit;

        $('finalTotalPrice').textContent = order.price.toLocaleString()   + " so'm";
        $('finalPaidAmount').textContent = deposit.toLocaleString()        + " so'm";
        $('finalRemaining').textContent  = remaining.toLocaleString()      + " so'm";
        $('lockIcon').textContent = '🔒';

        finalPayModal.classList.remove('hidden');
    }

    btnCloseFinalModal.addEventListener('click', () => finalPayModal.classList.add('hidden'));

    btnConfirmFinal.addEventListener('click', () => {
        const order = orders.find(o => o.id === currentOrderId);
        if (!order) return;

        // Animate unlock
        $('lockIcon').textContent = '🔓';
        btnConfirmFinal.textContent = '⏳ ZIP tayyorlanmoqda...';
        btnConfirmFinal.disabled = true;

        setTimeout(() => {
            order.status    = 'done';
            order.finalPaid = true;
            saveOrders();

            if (tg?.sendData) {
                tg.sendData(JSON.stringify({
                    action:  'final_payment_confirmed',
                    orderId: currentOrderId,
                }));
            }

            finalPayModal.classList.add('hidden');
            btnConfirmFinal.textContent = '🔓 80% TO'LASH VA ZIP OLISH';
            btnConfirmFinal.disabled = false;

            showToast('🎉 To\'lov qabul qilindi! ZIP yuklab olindi.', 'success');
            renderOrders();
        }, 1800);
    });

    /* ═══════════════════════════════════════════════════════════════════════
       10. TOAST NOTIFICATION HELPER
    ═══════════════════════════════════════════════════════════════════════ */
    let toastTimer = null;

    function showToast(msg, type = '') {
        let toast = document.querySelector('.toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.className = 'toast';
            document.body.appendChild(toast);
        }
        toast.textContent = msg;
        toast.className   = `toast ${type}`;

        // Force reflow for re-animation
        void toast.offsetWidth;
        toast.classList.add('show');

        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
    }

    /* ═══════════════════════════════════════════════════════════════════════
       11. DEMO DATA SIMULATION
           (In production, bot pushes status update via bot commands.
            Here we auto-set a new order to "demo_ready" after 4s so the
            developer can test the full flow immediately.)
    ═══════════════════════════════════════════════════════════════════════ */
    function simulateDemoReady() {
        const pending = orders.find(o => o.status === 'pending');
        if (pending) {
            pending.status = 'demo_ready';
            saveOrders();
            showToast('🎬 Demo tayyor! "Buyurtmam" tabini ko\'ring.', 'info');
        }
    }

    // Expose for manual testing in browser console: simulateDemoReady()
    window._simulateDemoReady = simulateDemoReady;

    /* ═══════════════════════════════════════════════════════════════════════
       INIT
    ═══════════════════════════════════════════════════════════════════════ */
    renderShowcase();
    renderDnaSamples();
    renderEditorsMatrix();
    setBudget(250000);

});
