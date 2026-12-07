const tg = window.Telegram.WebApp;
tg.expand();

if (tg.initDataUnsafe && tg.initDataUnsafe.user) {
    const u = tg.initDataUnsafe.user;
    document.getElementById('userName').innerText = u.first_name || 'Игрок';
    document.getElementById('userId').innerText = u.id || '000000';
    document.getElementById('avatarLetter').innerText = (u.first_name || 'U')[0].toUpperCase();
}

let balance = 0.00;
let inventory = [];
let usedPromos = [];

const gifts = [
    { id: 1, name: "Мишка", icon: "🧸", price: 15, color: "#9ca3af" },
    { id: 2, name: "Сердце", icon: "💝", price: 25, color: "#60a5fa" },
    { id: 3, name: "Роза", icon: "🌹", price: 50, color: "#34d399" },
    { id: 4, name: "Торт", icon: "🎂", price: 100, color: "#a855f7" },
    { id: 5, name: "Кольцо", icon: "💍", price: 250, color: "#f472b6" },
    { id: 6, name: "Кубок", icon: "🏆", price: 500, color: "#fbbf24" },
    { id: 7, name: "Пепе", icon: "🐸", price: 1500, color: "#10b981" },
    { id: 8, name: "Кепка", icon: "🧢", price: 5000, color: "#ef4444" }
];

const cases = [
    { id: 1, name: "Стартовый", icon: "📦", price: 20, pool: [1, 1, 2, 3] },
    { id: 2, name: "Романтик", icon: "🎀", price: 60, pool: [2, 3, 4, 5] },
    { id: 3, name: "Мажор", icon: "💼", price: 200, pool: [3, 4, 5, 6, 7] },
    { id: 4, name: "Тайный NFT", icon: "👑", price: 800, pool: [5, 6, 7, 8] }
];

let currentCase = null, isSpinning = false, selectedMyIndex = null, selectedTargetGift = null;

function updateUI() {
    document.getElementById('balance').innerText = balance.toFixed(2);
    document.getElementById('invCount').innerText = inventory.length;

    document.getElementById('casesGrid').innerHTML = cases.map(c => 
        '<div class="case-card" onclick="openCaseModal(' + c.id + ')"><div class="case-icon">' + c.icon + '</div><div class="case-name">' + c.name + '</div><div class="case-price">' + c.price + ' ⭐️</div></div>'
    ).join('');

    document.getElementById('profileInventory').innerHTML = inventory.length ? inventory.map((item, idx) => 
        '<div class="mini-card" style="border-bottom: 3px solid ' + item.color + '"><div style="font-size:28px;">' + item.icon + '</div><div style="font-size:11px;font-weight:700;margin:4px 0;">' + item.name + '</div><button style="background:#10b981;color:white;border:none;border-radius:6px;padding:4px;font-size:11px;width:100%;" onclick="sellGift(' + idx + ')">Продать ' + item.price + '⭐️</button></div>'
    ).join('') : '<div style="grid-column:1/-1;color:#9ca3af;">Инвентарь пуст</div>';

    document.getElementById('upgradeMyItems').innerHTML = inventory.length ? inventory.map((item, idx) => 
        '<div class="mini-card ' + (selectedMyIndex === idx ? 'selected' : '') + '" onclick="selectMyGift(' + idx + ')"><div style="font-size:24px;">' + item.icon + '</div><div style="font-size:11px;">' + item.name + '</div><div style="font-size:11px;color:#fbbf24;">' + item.price + ' ⭐️</div></div>'
    ).join('') : '<div style="grid-column:1/-1;color:#9ca3af;font-size:12px;">Сначала выбей подарок в кейсе</div>';

    document.getElementById('upgradeTargetItems').innerHTML = gifts.map(g => 
        '<div class="mini-card ' + (selectedTargetGift && selectedTargetGift.id === g.id ? 'selected' : '') + '" onclick="selectTargetGift(' + g.id + ')"><div style="font-size:24px;">' + g.icon + '</div><div style="font-size:11px;">' + g.name + '</div><div style="font-size:11px;color:#fbbf24;">' + g.price + ' ⭐️</div></div>'
    ).join('');

    updateUpgradeCalc();
}

function initLiveDrop() {
    const live = document.getElementById('liveDrop');
    const names = ["Alex", "Dmitry", "Kira", "Max", "Vika", "Artem"];
    for (let i = 0; i < 8; i++) {
        const g = gifts[Math.floor(Math.random() * gifts.length)];
        live.innerHTML += '<div class="drop-badge">' + g.icon + ' ' + names[i % 6] + '</div>';
    }
}

function switchTab(tab, btn) {
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    document.getElementById('tab-' + tab).classList.add('active');
    btn.classList.add('active');
    updateUI();
}

function openPromo() { document.getElementById('promoModal').classList.add('open'); }
function closePromo() { document.getElementById('promoModal').classList.remove('open'); }
function applyPromo() {
    const code = document.getElementById('promoInput').value.trim().toUpperCase();
    if (usedPromos.includes(code)) { tg.showAlert("Уже активирован!"); return; }
    if (code === 'RUBUP' || code === 'TEST') {
        usedPromos.push(code); balance += 500;
        tg.showAlert("Начислено +500.00 ⭐️");
        document.getElementById('promoInput').value = '';
        closePromo(); updateUI();
    } else { tg.showAlert("Введи промокод RUBUP"); }
}

function openCaseModal(id) {
    currentCase = cases.find(c => c.id === id);
    document.getElementById('modalCaseTitle').innerText = currentCase.name;
    document.getElementById('modalCasePrice').innerText = currentCase.price;
    buildRouletteTrack();
    document.getElementById('rouletteModal').classList.add('open');
}
function closeRoulette() { if (!isSpinning) document.getElementById('rouletteModal').classList.remove('open'); }

function buildRouletteTrack(winGift = null) {
    const track = document.getElementById('rouletteTrack');
    track.style.transition = 'none'; track.style.transform = 'translateX(0px)';
    let html = '';
    for (let i = 0; i < 40; i++) {
        const g = (i === 32 && winGift) ? winGift : gifts.find(item => item.id === currentCase.pool[Math.floor(Math.random() * currentCase.pool.length)]);
        html += '<div class="roulette-item" style="border-color:' + g.color + '"><div style="font-size:34px;">' + g.icon + '</div><div style="font-size:11px;font-weight:bold;">' + g.price + ' ⭐️</div></div>';
    }
    track.innerHTML = html;
}

function startSpin() {
    if (isSpinning) return;
    if (balance < currentCase.price) { tg.showAlert("Недостаточно звёзд! Нажми '+' и введи RUBUP"); return; }
    balance -= currentCase.price; updateUI(); isSpinning = true;
    document.getElementById('spinBtn').disabled = true; document.getElementById('closeModalBtn').disabled = true;

    const winGift = gifts.find(g => g.id === currentCase.pool[Math.floor(Math.random() * currentCase.pool.length)]);
    buildRouletteTrack(winGift);

    const track = document.getElementById('rouletteTrack');
    const targetOffset = (32 * 108) + 54 - (document.querySelector('.roulette-window').offsetWidth / 2);

    setTimeout(() => {
        track.style.transition = 'transform 4s cubic-bezier(0.12, 0.8, 0.2, 1)';
        track.style.transform = 'translateX(-' + targetOffset + 'px)';
    }, 50);

    setTimeout(() => {
        isSpinning = false;
        document.getElementById('spinBtn').disabled = false; document.getElementById('closeModalBtn').disabled = false;
        inventory.push({...winGift});
        tg.showAlert("Выпало: " + winGift.icon + " " + winGift.name + " (" + winGift.price + " ⭐️)");
        updateUI();
    }, 4200);
}

function sellGift(index) { balance += inventory[index].price; inventory.splice(index, 1); selectedMyIndex = null; updateUI(); }

function selectMyGift(index) {
    selectedMyIndex = index; const myItem = inventory[index];
    document.getElementById('mySlot').classList.add('filled');
    document.getElementById('mySlot').innerHTML = '<div style="font-size:28px;">' + myItem.icon + '</div><b>' + myItem.price + ' ⭐️</b>';
    updateUI();
}

function selectTargetGift(id) {
    selectedTargetGift = gifts.find(g => g.id === id);
    document.getElementById('targetSlot').classList.add('filled');
    document.getElementById('targetSlot').innerHTML = '<div style="font-size:28px;">' + selectedTargetGift.icon + '</div><b>' + selectedTargetGift.price + ' ⭐️</b>';
    updateUI();
}

function updateUpgradeCalc() {
    const btn = document.getElementById('upgradeBtn'), circle = document.getElementById('chanceCircle'), text = document.getElementById('chanceText');
    if (selectedMyIndex === null || !selectedTargetGift) { text.innerText = '0%'; circle.style.background = 'conic-gradient(#10b981 0deg, #1f2430 0deg)'; btn.disabled = true; return; }
    const myItem = inventory[selectedMyIndex];
    if (selectedTargetGift.price <= myItem.price) { text.innerText = '—'; btn.disabled = true; return; }
    let chance = Math.min(Math.max((myItem.price / selectedTargetGift.price) * 90, 1), 80);
    text.innerText = chance.toFixed(1) + '%';
    circle.style.background = 'conic-gradient(#10b981 ' + ((chance / 100) * 360) + 'deg, #1f2430 ' + ((chance / 100) * 360) + 'deg)';
    btn.disabled = false; btn.dataset.chance = chance;
}

function runUpgrade() {
    const chance = parseFloat(document.getElementById('upgradeBtn').dataset.chance);
    if ((Math.random() * 100) <= chance) {
        inventory[selectedMyIndex] = {...selectedTargetGift};
        tg.showAlert("🎉 УСПЕХ! Получено: " + selectedTargetGift.icon + " " + selectedTargetGift.name);
    } else {
        inventory.splice(selectedMyIndex, 1);
        tg.showAlert("💥 НЕУДАЧА! Подарок сгорел.");
    }
    selectedMyIndex = null; selectedTargetGift = null;
    document.getElementById('mySlot').classList.remove('filled'); document.getElementById('mySlot').innerHTML = '<span>➕ Твой подарок</span>';
    document.getElementById('targetSlot').classList.remove('filled'); document.getElementById('targetSlot').innerHTML = '<span>🎯 Цель</span>';
    updateUI();
}

initLiveDrop(); updateUI();
