/* ========== 番茄钟核心逻辑 ========== */

// ---- 常量 ----
const TIMES = {
    work: 25 * 60,       // 25 分钟
    shortBreak: 5 * 60,  // 5 分钟
    longBreak: 15 * 60,  // 15 分钟
};

const MODE_LABELS = {
    work: '专注中',
    shortBreak: '休息一下',
    longBreak: '好好休息',
};

const CIRCUMFERENCE = 2 * Math.PI * 90; // 圆环周长

// ---- 状态 ----
let mode = 'work';
let timeLeft = TIMES.work;
let totalTime = TIMES.work;
let timerId = null;
let isRunning = false;
let sessionCount = 0;   // 本轮番茄数
let todayCount = 0;     // 今日总数

// ---- DOM 元素 ----
const timeDisplay = document.getElementById('timeDisplay');
const statusLabel = document.getElementById('statusLabel');
const startBtn = document.getElementById('startBtn');
const resetBtn = document.getElementById('resetBtn');
const tomatoCount = document.getElementById('tomatoCount');
const todayCountEl = document.getElementById('todayCount');
const ringProgress = document.querySelector('.ring-progress');
const modeBtns = document.querySelectorAll('.mode-btn');

// ---- 音频 ----
let audioCtx = null;
function getAudioContext() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    return audioCtx;
}

function playBeep(frequency = 880, duration = 0.15, type = 'sine') {
    try {
        const ctx = getAudioContext();
        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();
        oscillator.type = type;
        oscillator.frequency.value = frequency;
        gainNode.gain.setValueAtTime(0.3, ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);
        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);
        oscillator.start(ctx.currentTime);
        oscillator.stop(ctx.currentTime + duration);
    } catch (e) {
        // 浏览器不支持音频，静默处理
    }
}

function playEndSound() {
    // 三个连续的音调作为提示
    playBeep(880, 0.2, 'sine');
    setTimeout(() => playBeep(1100, 0.2, 'sine'), 200);
    setTimeout(() => playBeep(1320, 0.35, 'sine'), 400);
}

// ---- 通知 ----
function notify(title, body) {
    if (Notification.permission === 'granted') {
        new Notification(title, { body, icon: '🍅' });
    } else if (Notification.permission === 'default') {
        Notification.requestPermission().then(perm => {
            if (perm === 'granted') new Notification(title, { body, icon: '🍅' });
        });
    }
}

// ---- 渲染 ----
function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function updateDisplay() {
    timeDisplay.textContent = formatTime(timeLeft);
    const progress = timeLeft / totalTime;
    const offset = CIRCUMFERENCE * (1 - progress);
    ringProgress.style.strokeDashoffset = offset;

    // 更新圆环颜色
    ringProgress.className = 'ring-progress ' + mode;

    // 更新状态标签
    statusLabel.textContent = isRunning ? MODE_LABELS[mode] : '已暂停';

    // 更新按钮
    if (isRunning) {
        startBtn.innerHTML = '<span class="btn-icon">⏸</span> 暂停';
        startBtn.classList.add('pause');
    } else {
        startBtn.innerHTML = '<span class="btn-icon">▶</span> 开始';
        startBtn.classList.remove('pause');
    }

    // 切换到当前模式对应的 tab
    modeBtns.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === mode);
    });

    // 更新文档标题
    document.title = `${formatTime(timeLeft)} - ${MODE_LABELS[mode]} 🍅`;
}

function updateTomatoDisplay() {
    // 本轮番茄用 emoji 表示
    const full = '🍅'.repeat(sessionCount % 4 || (sessionCount > 0 && sessionCount % 4 === 0 ? 4 : 0));
    // 实际上就是显示 0-4 个番茄
    const count = sessionCount % 4;
    tomatoCount.textContent = '🍅'.repeat(count) + '⭕'.repeat(4 - count);
    todayCountEl.textContent = todayCount;
}

// ---- 计时器 ----
function tick() {
    if (timeLeft <= 0) {
        clearInterval(timerId);
        timerId = null;
        isRunning = false;
        onTimerEnd();
        return;
    }
    timeLeft--;
    updateDisplay();
}

function startTimer() {
    if (isRunning) return;
    isRunning = true;
    updateDisplay();
    timerId = setInterval(tick, 1000);
}

function pauseTimer() {
    if (!isRunning) return;
    clearInterval(timerId);
    timerId = null;
    isRunning = false;
    updateDisplay();
}

function resetTimer() {
    pauseTimer();
    timeLeft = TIMES[mode];
    totalTime = TIMES[mode];
    updateDisplay();
}

// ---- 模式切换 ----
function switchMode(newMode) {
    pauseTimer();
    mode = newMode;
    timeLeft = TIMES[mode];
    totalTime = TIMES[mode];
    updateDisplay();
}

modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        switchMode(btn.dataset.mode);
    });
});

// ---- 计时结束处理 ----
function onTimerEnd() {
    playEndSound();
    updateDisplay();

    if (mode === 'work') {
        // 完成一个番茄
        sessionCount++;
        todayCount++;
        updateTomatoDisplay();
        notify('🍅 番茄完成！', '专注时间结束，该休息一下了~');

        // 每 4 个番茄进入长休息
        if (sessionCount % 4 === 0) {
            switchMode('longBreak');
        } else {
            switchMode('shortBreak');
        }
        // 自动开始休息
        startTimer();
    } else {
        // 休息结束
        notify('⏰ 休息结束', '准备开始下一个番茄吧！');
        switchMode('work');
        // 不自动开始，等用户点开始
    }
}

// ---- 按钮事件 ----
startBtn.addEventListener('click', () => {
    if (isRunning) {
        pauseTimer();
    } else {
        // 首次点击请求通知权限
        if (Notification.permission === 'default') {
            Notification.requestPermission();
        }
        startTimer();
    }
});

resetBtn.addEventListener('click', resetTimer);

// ---- 键盘快捷键 ----
document.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
        e.preventDefault();
        if (isRunning) pauseTimer();
        else startTimer();
    } else if (e.code === 'KeyR') {
        resetTimer();
    }
});

// ---- 初始化 ----
updateDisplay();
updateTomatoDisplay();
