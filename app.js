/**
 * Hwa-inance App Logic
 * Handles Data, Visualization, Chat Bot, and Recommendations
 */

// --- 1. MOCK DATA LAYER ---
const REPORT_DATA = {
    month: "2026-01",
    totalIncome: 5000000, // 5M KRW
    breakdown: [
        { id: "fixed", label: "고정비", value: 2500000, color: "bg-fixed", type: "minus" },
        { id: "variable", label: "변동비", value: 1800000, color: "bg-variable", type: "minus", alert: true },
        { id: "oneoff", label: "일회성", value: 700000, color: "bg-oneoff", type: "minus" }
    ],
    surplus: 0, // Calculated dynamically
    details: [
        { name: "식비/외식", amount: 800000, category: "variable", trend: "up", change: 200000 },
        { name: "주택담보대출", amount: 1200000, category: "fixed", trend: "flat", change: 0 },
        { name: "보험료", amount: 300000, category: "fixed", trend: "flat", change: 0 },
        { name: "쇼핑/패션", amount: 400000, category: "variable", trend: "down", change: -50000 },
        { name: "기타부대비용", amount: 600000, category: "variable", trend: "flat", change: 0 },
        { name: "경조사비", amount: 700000, category: "oneoff", trend: "up", change: 700000, alert: true } // Alert triggered
    ]
};

// Calculate initial surplus
const totalExpenses = REPORT_DATA.breakdown.reduce((acc, item) => acc + item.value, 0);
REPORT_DATA.surplus = REPORT_DATA.totalIncome - totalExpenses;

// --- 2. CORE APP STATE ---
const STATE = {
    currentPage: 'home-page',
    chatHistory: [],
    selectedPurpose: null,
    riskLevel: 60
};

// --- 3. DOM ELEMENTS ---
const pages = {
    home: document.getElementById('home-page'),
    chat: document.getElementById('chat-page'),
    action: document.getElementById('action-page')
};
const chartContainer = document.getElementById('waterfall-chart');
const expenseList = document.getElementById('expense-list');
const chatViewport = document.getElementById('chat-viewport');
const chatInput = document.getElementById('chat-input');
const suggestionChips = document.getElementById('suggestion-chips');

// --- 4. INITIALIZATION ---
document.addEventListener('DOMContentLoaded', () => {
    // Splash Screen Logic (Manual Start)
    const startBtn = document.getElementById('start-btn');
    const splash = document.getElementById('splash-screen');

    if (startBtn && splash) {
        startBtn.addEventListener('click', () => {
            splash.classList.add('fade-out');
            setTimeout(() => {
                splash.style.display = 'none';
            }, 800); // Wait for opacity transition
        });
    }

    initHomePage();
    setupNavigation();
});

function initHomePage() {
    renderWaterfall();
    renderDrillDown();
}

// --- 5. WATERFALL CHART RENDERER ---
function renderWaterfall() {
    chartContainer.innerHTML = '';

    // Scale factor: Max width is Total Income
    const maxVal = REPORT_DATA.totalIncome;

    // 1. Income Bar (Full width)
    createBarRow("수입", REPORT_DATA.totalIncome, 0, "bg-income", maxVal);

    let currentOffset = 0; // Starts from 0 (or from max if we visualize decrease? No, standard waterfall: start from accumulated)

    /* 
       Waterfall Logic:
       Income starts at [0, Total].
       Expenses start at [Total - Expense, Expense].
       Wait, simple waterfall:
       Income: starts 0, height Income.
       Fixed: starts (Income - Fixed), height Fixed.
       Variable: starts (Income - Fixed - Variable), height Variable.
       ...
       Surplus: starts 0, height Surplus.
    */

    let currentLevel = REPORT_DATA.totalIncome; // Start content at the top

    REPORT_DATA.breakdown.forEach(item => {
        // const startPos = currentLevel - item.value; // Old Waterfall
        const startPos = 0; // Left align requested
        createBarRow(item.label, item.value, startPos, item.color, maxVal);
        // currentLevel = startPos;
    });

    // Surplus Bar
    createBarRow("잉여금", REPORT_DATA.surplus, 0, "bg-surplus", maxVal);
}

function createBarRow(label, value, offsetValue, colorClass, maxValue) {
    const row = document.createElement('div');
    row.className = 'chart-bar-row';

    const labelEl = document.createElement('div');
    labelEl.className = 'bar-label';
    labelEl.textContent = label;

    const track = document.createElement('div');
    track.className = 'bar-track';

    const segment = document.createElement('div');
    segment.className = `bar-value-seg ${colorClass}`;

    // Calculate percentages
    const widthPct = (value / maxValue) * 100;
    const marginPct = (offsetValue / maxValue) * 100;

    segment.style.width = widthPct + '%';
    segment.style.left = marginPct + '%'; // Position based on waterfall logic

    const valueText = document.createElement('div');
    valueText.className = 'bar-value-text';
    valueText.textContent = formatCurrency(value);

    track.appendChild(segment);
    row.append(labelEl, track, valueText);

    chartContainer.appendChild(row);
}

function renderDrillDown() {
    expenseList.innerHTML = '';
    REPORT_DATA.details.forEach(item => {
        const li = document.createElement('li');
        li.className = 'expense-item';

        const upDown = item.trend === 'up' ? '▲' : (item.trend === 'down' ? '▼' : '-');
        const color = item.trend === 'up' ? 'text-danger' : (item.trend === 'down' ? 'text-success' : 'text-muted');
        const alertBadge = item.alert ? '<span class="badge-alert"></span>' : '';

        li.innerHTML = `
            <div class="item-info">
                <h4>${item.name}${alertBadge}</h4>
                <p>전월 대비 ${upDown} ${formatCurrency(Math.abs(item.change))} (${item.category})</p>
            </div>
            <div class="item-amount">
                <span class="val">${formatCurrency(item.amount)}</span>
            </div>
        `;
        expenseList.appendChild(li);
    });
}

// --- 6. NAVIGATION & TRANSITIONS ---
function setupNavigation() {
    // Navigate functions
    const nav = (target) => {
        // Hide all
        Object.values(pages).forEach(p => {
            p.classList.remove('active');
            p.classList.add('hidden');
        });

        // Show target
        const targetPage = document.getElementById(target);
        targetPage.classList.remove('hidden');
        setTimeout(() => targetPage.classList.add('active'), 10);

        // Logic triggers
        if (target === 'chat-page' && STATE.chatHistory.length === 0) {
            initChat();
        }
        if (target === 'action-page') {
            initActionPage();
        }
    };

    document.querySelectorAll('[data-target]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const target = btn.dataset.target || e.currentTarget.dataset.target; // Handle icon clicks
            nav(target);
        });
    });

    // Special Trigger
    document.getElementById('analyze-trigger').addEventListener('click', () => {
        nav('chat-page');
    });
}

// --- 7. CHAT LOGIC (MOCK RAG) ---
function initChat() {
    const questions = [
        "💸 식비가 왜 늘었어?",
        "💰 잉여금 50만원 활용법",
        "📈 평균 저축률은?"
    ];

    suggestionChips.innerHTML = '';
    questions.forEach(q => {
        const chip = document.createElement('div');
        chip.className = 'chip';
        chip.textContent = q;
        chip.onclick = () => handleUserMessage(q);
        suggestionChips.appendChild(chip);
    });
}

function handleUserMessage(msg) {
    if (!msg.trim()) return;

    // Add User Message
    addMessage(msg, 'user');
    chatInput.value = '';

    // Simulate RAG Latency and Typing
    showTypingIndicator();

    setTimeout(() => {
        removeTypingIndicator();
        generateAIResponse(msg);
    }, 1500); // 1.5s delay
}

document.getElementById('send-btn').addEventListener('click', () => {
    handleUserMessage(chatInput.value);
});
chatInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') handleUserMessage(chatInput.value);
});

function addMessage(text, sender, html = false) {
    const msgDiv = document.createElement('div');
    msgDiv.className = `chat-message ${sender}`;
    msgDiv.innerHTML = `<div class="message-content">${html ? text : escapeHtml(text)}</div>`;
    chatViewport.appendChild(msgDiv);
    chatViewport.scrollTop = chatViewport.scrollHeight;
}

function generateAIResponse(query) {
    let responseText = "";
    let citation = "";
    let navAction = null;

    if (query.includes("식비")) {
        responseText = "이번 달 식비가 <strong>80만원</strong>으로, 평소보다 20만원(33%) 증가했습니다. <br>주말 배달 건수가 <strong>4건</strong> 늘어난 것이 주요 원인입니다.";
        citation = "카드 승인 내역 (2026.01.01~)";
    }
    else if (query.includes("잉여") || query.includes("활용")) {
        responseText = "현재 잉여자금 흐름이 불안정합니다. <br>안전하게 관리하려면 <strong>단기 유동성 자금(CMA)</strong>으로 분류하는 것을 추천합니다. 바로 설정해볼까요?";
        citation = "Hwa-inance 자산 배분 가이드 v2.1";
        navAction = "action-page";
    }
    else {
        responseText = "죄송합니다. 관련 재무 데이터를 찾을 수 없습니다. <br>상담원을 연결해 드릴까요?";
        citation = "고객 대응 매뉴얼 Sec.4";
    }

    // Build HTML
    let finalHtml = responseText;
    if (citation) {
        finalHtml += `<div class="citation-box">근거: ${citation}</div>`;
    }
    if (navAction) {
        finalHtml += `<br><button class="tag best" style="margin-top:10px; border:none; cursor:pointer;" onclick="document.querySelector('[data-target=${navAction}]').click()">👉 실행 페이지로 이동</button>`;
    }

    addMessage(finalHtml, 'bot', true);
}

// --- 8. ACTION PAGE LOGIC ---
function initActionPage() {
    const radios = document.getElementsByName('fund-purpose');
    radios.forEach(r => {
        r.addEventListener('change', (e) => {
            STATE.selectedPurpose = e.target.value;
            updateRecommendations();
        });
    });

    const slider = document.getElementById('risk-slider');
    const riskDisplay = document.getElementById('risk-score');
    slider.addEventListener('input', (e) => {
        STATE.riskLevel = e.target.value;
        riskDisplay.textContent = STATE.riskLevel;
        if (STATE.selectedPurpose) updateRecommendations();
    });
}

function updateRecommendations() {
    const section = document.getElementById('recommendation-section');
    section.classList.remove('hidden');

    const banner = document.getElementById('suggestion-text');
    const list = document.getElementById('product-list');

    // Logic based on purpose
    let products = [];
    if (STATE.selectedPurpose === 'short') {
        banner.innerHTML = "언제든 쓸 수 있는 <strong>파킹통장</strong>이 유리해요.";
        products = [
            { name: "H-Bank 바로파킹", yield: "3.5%", tags: ["수시입출금", "예금자보호"] },
            { name: "S-CMA Note", yield: "3.7%", tags: ["일복리", "체크카드연동"], best: true }
        ];
    } else if (STATE.selectedPurpose === 'mid') {
        banner.innerHTML = "3년 이상이라면 <strong>적립식 ETF</strong>를 추천해요.";
        products = [
            { name: "S&P500 TR ETF", yield: "연 12.4% (과거)", tags: ["장기투자", "세금혜택"], best: true },
            { name: "이달의 채권 혼합형", yield: "연 5.1%", tags: ["중위험", "월배당"] }
        ];
    } else {
        banner.innerHTML = "대출 이자가 예금 이자보다 높습니다. <strong>상환</strong>이 우선입니다.";
        products = [
            { name: "주택담보대출 부분상환", yield: "이자절감 4.2%", tags: ["신용점수↑", "고정비감소"], best: true }
        ];
    }

    // Risk Filtering Mock
    if (STATE.riskLevel < 30 && STATE.selectedPurpose === 'mid') {
        banner.innerHTML += "<br>(안전 지향 필터 적용됨)";
        products = products.filter(p => !p.name.includes("S&P500"));
    }

    // Render List
    list.innerHTML = '';
    products.forEach(p => {
        const item = document.createElement('div');
        item.className = 'product-item';
        item.innerHTML = `
            <div class="tag-row">
                ${p.tags.map(t => `<span class="tag ${p.best && t === p.tags[0] ? 'best' : ''}">${t}</span>`).join('')}
            </div>
            <div class="prod-name">${p.name}</div>
            <div class="prod-yield">${p.yield}</div>
            <button class="why-btn" onclick="alert('RAG 분석: 이 상품은 고객님의 20대 소비 패턴과 유사한 집단에서 만족도가 가장 높습니다.')">Why This?</button>
        `;
        list.appendChild(item);
    });
}

// --- UTILS ---
function formatCurrency(num) {
    return new Intl.NumberFormat('ko-KR').format(num) + '원';
}
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
function showTypingIndicator() {
    const div = document.createElement('div');
    div.id = 'typing-indicator';
    div.className = 'chat-message bot';
    div.innerHTML = '<div class="message-content">...</div>';
    chatViewport.appendChild(div);
}
function removeTypingIndicator() {
    const el = document.getElementById('typing-indicator');
    if (el) el.remove();
}
