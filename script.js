const timerDisplay = document.getElementById('timer-display');
const inputMinutes = document.getElementById('input-minutes');
const inputSeconds = document.getElementById('input-seconds');
const btnStart = document.getElementById('btn-start');
const btnPause = document.getElementById('btn-pause');
const btnReset = document.getElementById('btn-reset');

let intervalId = null;
let totalSeconds = 0;
let isRunning = false;
let synth = window.speechSynthesis;
let voices = [];

// Initialize voices
function initVoices() {
    voices = synth.getVoices();
}

if (speechSynthesis.onvoiceschanged !== undefined) {
    speechSynthesis.onvoiceschanged = initVoices;
}

function speak(text) {
    if (synth.speaking) {
        synth.cancel();
    }
    // Format numbers to be read digit-by-digit (e.g., "59" -> "5 9")
    // This ensures "59" is read as "wǔ jiǔ" instead of "wǔ shí jiǔ"
    const spokenText = String(text).replace(/\d/g, '$& ');
    const utterance = new SpeechSynthesisUtterance(spokenText);
    // Try to find a Chinese voice
    const zhVoice = voices.find(voice => voice.lang.includes('zh-TW') || voice.lang.includes('zh-CN'));
    if (zhVoice) {
        utterance.voice = zhVoice;
    }
    utterance.rate = 1.2; // Slightly faster for numbers
    synth.speak(utterance);
}

function updateDisplay(m, s) {
    const mm = String(m).padStart(2, '0');
    const ss = String(s).padStart(2, '0');
    timerDisplay.textContent = `${mm}:${ss}`;
}

function tick() {
    if (totalSeconds <= 0) {
        clearInterval(intervalId);
        isRunning = false;
        updateControls();
        speak('0');
        setTimeout(() => speak('時間到'), 1000);
        return;
    }

    totalSeconds--;

    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;

    updateDisplay(m, s);

    // Speech Logic
    // 1. If seconds is 0 and minutes > 0, speak minutes (e.g., "2分")
    if (s === 0 && m > 0) {
        speak(`${m}分`);
    }
    // 2. If seconds > 0, speak seconds (e.g., "59", "10", "1")
    else if (s > 0) {
        speak(`${s}`);
    }
    // 3. If s === 0 and m === 0, it's handled in the next tick check (<=0) or we can do it here if we want to be precise about the "0" count.
    // The requirement says: "...1, 0, 時間到".
    // My logic above decrements first.
    // Let's trace: 
    // Start 2:10. 
    // Tick 1: totalSeconds becomes 129 (2:09). Speak "9". Correct?
    // User said: "2分10秒, 会讲10,9,8...". 
    // So if I start at 2:10, I should probably speak "10" immediately? 
    // Or wait 1 sec? Usually countdowns wait 1 sec.
    // User example: "2分10秒, 会讲10,9...". This implies the first spoken word is 10.
    // If I start, I should probably speak the current second if it's a countdown start?
    // But standard timers tick then speak.
    // Let's stick to: Tick -> Decrement -> Speak new time.
    // So 2:10 -> wait 1s -> 2:09 -> Speak "9".
    // Wait, user said "2分10秒, 会讲10...". This means it speaks the STARTING second?
    // "10, 9, 8..."
    // If I just click start, maybe I should speak current state first?
    // Let's refine:
    // If I start at 2:10.
    // If I speak "10" immediately, then wait 1s, then 2:09, speak "9".
    // That matches "10, 9, 8...".

    // However, the logic inside `tick` runs AFTER 1 second.
    // So I should handle the "start" speech separately or adjust logic.

    // Also, the "2分" case.
    // 2:01 -> speak "1".
    // 2:00 -> speak "2分".
    // 1:59 -> speak "59".
    // This matches user request: "...3, 2, 1, 2分, 59...".

    // So the only question is the very first number.
    // If I set 2:10. User expects "10".
    // I will add a speak call in the Start button handler for the initial second.
}

function startTimer() {
    if (isRunning) return;

    const m = parseInt(inputMinutes.value) || 0;
    const s = parseInt(inputSeconds.value) || 0;

    if (totalSeconds === 0) {
        // Only set from inputs if we are starting fresh or reset
        totalSeconds = m * 60 + s;
    }

    if (totalSeconds <= 0) return;

    isRunning = true;
    updateControls();

    // Speak immediately?
    // User: "2分10秒, 会讲10..."
    // Yes, speak the current second immediately.
    const currentS = totalSeconds % 60;
    const currentM = Math.floor(totalSeconds / 60);

    if (currentS === 0 && currentM > 0) {
        speak(`${currentM}分`);
    } else if (currentS > 0) {
        speak(`${currentS}`);
    } else if (totalSeconds === 0) {
        // Should not happen due to check above
    }

    intervalId = setInterval(tick, 1000);
}

function pauseTimer() {
    clearInterval(intervalId);
    isRunning = false;
    updateControls();
    synth.cancel(); // Stop speaking
}

function resetTimer() {
    pauseTimer();
    totalSeconds = 0;
    const m = parseInt(inputMinutes.value) || 0;
    const s = parseInt(inputSeconds.value) || 0;
    updateDisplay(m, s);
    // Reset internal totalSeconds so next start picks up inputs again? 
    // Actually startTimer logic checks if totalSeconds === 0.
    // If I reset, I want to go back to input values.
    // Let's just clear totalSeconds so startTimer recalculates.
    totalSeconds = 0;
}

function updateControls() {
    if (isRunning) {
        btnStart.disabled = true;
        btnPause.disabled = false;
        inputMinutes.disabled = true;
        inputSeconds.disabled = true;
    } else {
        btnStart.disabled = false;
        btnPause.disabled = true;
        inputMinutes.disabled = false;
        inputSeconds.disabled = false;
    }
}

btnStart.addEventListener('click', startTimer);
btnPause.addEventListener('click', pauseTimer);
btnReset.addEventListener('click', resetTimer);

// Initial display
updateDisplay(parseInt(inputMinutes.value), parseInt(inputSeconds.value));

// Input listeners to update display immediately if not running
inputMinutes.addEventListener('input', () => {
    if (!isRunning) {
        updateDisplay(parseInt(inputMinutes.value) || 0, parseInt(inputSeconds.value) || 0);
    }
});
inputSeconds.addEventListener('input', () => {
    if (!isRunning) {
        updateDisplay(parseInt(inputMinutes.value) || 0, parseInt(inputSeconds.value) || 0);
    }
});
