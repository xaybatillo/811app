document.addEventListener('DOMContentLoaded', () => {
    const tg = window.Telegram.WebApp;
    tg.ready();
    tg.expand();

    // 1. MOCK DATA
    const portfolio = [
        { id: 1, title: "Extreme Reels", editor: "#247", price: "150k", cat: "REELS", color: "#ff2a4b" },
        { id: 2, title: "Cine Ads", editor: "#109", price: "450k", cat: "ADS", color: "#00f2fe" },
        { id: 3, title: "Motion Magic", editor: "#312", price: "300k", cat: "MOTION", color: "#f39c12" },
        { id: 4, title: "Fast TikTok", editor: "#805", price: "200k", cat: "REELS", color: "#9b59b6" }
    ];

    // 2. TAB SWITCHING
    const navBtns = document.querySelectorAll('.nav-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    navBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.dataset.tab;
            navBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById(`tab-${target}`).classList.add('active');
        });
    });

    // 3. SHOWCASE RENDERING
    const grid = document.getElementById('showcaseGrid');
    function renderShowcase() {
        grid.innerHTML = portfolio.map(item => `
            <div class="video-card" onclick="selectFromShowcase('${item.editor}')">
                <div style="height:100%; background: linear-gradient(45deg, #131620, ${item.color}33); display:flex; align-items:center; justify-content:center; font-size:30px;">🎬</div>
                <div class="card-overlay">
                    <h4>${item.title}</h4>
                    <p>Editor ${item.editor} • ${item.price}</p>
                </div>
            </div>
        `).join('');
    }

    // 4. CALCULATOR & RISK METER
    const deadlineInput = document.getElementById('deadlineRange');
    const hoursVal = document.getElementById('hoursVal');
    const riskFill = document.getElementById('riskFill');
    const riskText = document.getElementById('riskText');
    const totalPrice = document.getElementById('totalPrice');
    const orderType = document.getElementById('orderType');

    function updateOrder() {
        const hours = deadlineInput.value;
        const typeBase = parseInt(orderType.value);
        hoursVal.innerText = hours;

        // Risk Meter Logic
        let riskColor = '#2ecc71';
        let status = 'SAFE DEADLINE';
        let multiplier = 1;

        if (hours < 12) {
            riskColor = '#ff2a4b';
            status = '🔴 EXTREME RISK (SOS 811)';
            multiplier = 1.8;
        } else if (hours < 24) {
            riskColor = '#f39c12';
            status = '🟡 TIGHT DEADLINE';
            multiplier = 1.3;
        }

        riskFill.style.width = `${(72 - hours) / 72 * 100}%`;
        riskFill.style.backgroundColor = riskColor;
        riskText.innerText = status;
        riskText.style.color = riskColor;

        const finalPrice = Math.round(typeBase * multiplier);
        totalPrice.innerText = finalPrice.toLocaleString() + " UZS";
    }

    deadlineInput.addEventListener('input', updateOrder);
    orderType.addEventListener('change', updateOrder);

    // 5. AI MODERATION SIMULATION
    function moderateText(text) {
        const patterns = [
            /(\+998|90|91|93|94|95|97|98|99|33|88)/g, // Phone
            /@[a-zA-Z0-9_]+/g,                       // Username
            /(t\.me|instagram\.com|link)/gi          // Links
        ];
        return patterns.some(p => p.test(text));
    }

    // 6. ORDERING & ESCROW
    const btnPlaceOrder = document.getElementById('btnPlaceOrder');
    const modal = document.getElementById('modalCheckout');

    btnPlaceOrder.addEventListener('click', () => {
        modal.classList.remove('hidden');
    });

    document.getElementById('confirmPayment').addEventListener('click', () => {
        showToast("✅ To'lov qabul qilindi! Buyurtma Escrowda.");
        modal.classList.add('hidden');
    });

    // 7. UTILS
    function showToast(msg) {
        const toast = document.getElementById('toast');
        toast.innerText = msg;
        toast.classList.remove('hidden');
        setTimeout(() => toast.classList.add('hidden'), 3000);
    }

    window.closeModal = () => modal.classList.add('hidden');

    // INIT
    renderShowcase();
    updateOrder();
});
