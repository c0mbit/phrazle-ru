let dictionary = [];
let selectedPhraseObj = null;
let targetWords = [];
let currentMode = 'daily';
let dailyDayIndex = 1;
let currentAttempt = 0;
let currentWordIndex = 0;
let currentTileIndex = 0;
let hintsUsed = 0;
let isGameOver = false;
let startTime = null;
let revealedLetters = [];
let shareEmojiGrid = [];

const board = document.getElementById('game-board');
const keyboard = document.getElementById('keyboard');
const messageContainer = document.getElementById('message-container');
const btnHint = document.getElementById('btn-hint');
const hintDisplay = document.getElementById('hint-display');
const tabDaily = document.getElementById('tab-daily');
const tabPractice = document.getElementById('tab-practice');
const btnShare = document.getElementById('btn-share');

const AudioContext = window.AudioContext || window.webkitAudioContext;
let audioCtx;

function initAudio() {
    if (!audioCtx) audioCtx = new AudioContext();
    if (audioCtx.state === 'suspended') audioCtx.resume();
}

function playClick() {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(400, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(600, audioCtx.currentTime + 0.05);
    gainNode.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.05);
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.05);
}

function playWin() {
    if (!audioCtx) return;
    const chords = [440, 554.37, 659.25, 880];
    chords.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.15, audioCtx.currentTime + 0.1 + (i * 0.1));
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 1.5);
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + (i * 0.1));
        osc.stop(audioCtx.currentTime + 1.5);
    });
}

async function loadGame() {
    try {
        const response = await fetch('dictionary.json');
        dictionary = await response.json();
        const epoch = new Date('2024-01-01T00:00:00').getTime();
        const now = Date.now();
        dailyDayIndex = Math.floor((now - epoch) / (1000 * 60 * 60 * 24));
        checkAuthUI();
        setMode('daily');
    } catch (e) {
        showMessage('Ошибка загрузки');
    }
}

function checkAuthUI() {
    const token = localStorage.getItem('token');
    const navProfile = document.getElementById('nav-profile');
    if (token) {
        navProfile.href = '/profile';
        navProfile.innerHTML = '👤 Профиль';
    } else {
        navProfile.href = '/auth';
        navProfile.innerHTML = '👤 Вход';
    }
}

function sendGAEvent(eventName, params = {}) {
    if (typeof gtag !== 'undefined') {
        gtag('event', eventName, params);
    }
}

function setMode(mode) {
    currentMode = mode;
    if (mode === 'daily') {
        tabDaily.classList.add('active');
        tabPractice.classList.remove('active');
    } else {
        tabPractice.classList.add('active');
        tabDaily.classList.remove('active');
    }
    initGame();
}

tabDaily.addEventListener('click', () => {
    if (currentMode !== 'daily') setMode('daily');
});

tabPractice.addEventListener('click', () => {
    if (currentMode !== 'practice') setMode('practice');
});

function initGame() {
    board.innerHTML = '';
    keyboard.innerHTML = '';
    hintDisplay.innerHTML = '';
    hintDisplay.classList.add('hidden');
    document.getElementById('modal-stats').style.display = 'none';
    
    currentAttempt = 0;
    currentWordIndex = 0;
    currentTileIndex = 0;
    hintsUsed = 0;
    isGameOver = false;
    startTime = null;
    revealedLetters = [];
    shareEmojiGrid = [];
    
    document.getElementById('hint-count').textContent = '3';

    if (currentMode === 'daily') {
        selectedPhraseObj = dictionary[dailyDayIndex % dictionary.length];
        const playedToday = localStorage.getItem(`phrazle_daily_${dailyDayIndex}`);
        if (playedToday) {
            // Если уже отгадал сегодня - показываем красивый баннер вместо доски и блокируем игру
            isGameOver = true;
            board.innerHTML = `
                <div style="text-align: center; margin-top: 40px; padding: 25px 15px; background: rgba(30, 41, 59, 0.6); border-radius: 12px; border: 1px solid rgba(59, 130, 246, 0.3);">
                    <h2 style="color: var(--green); margin-bottom: 12px; font-size: 1.5rem;">🎉 ОТГАДАНО!</h2>
                    <p style="color: #cbd5e1; margin-bottom: 25px; line-height: 1.5;">Вы успешно разгадали фразу дня.<br>Новая фраза появится завтра!</p>
                    <button onclick="document.getElementById('tab-practice').click()" class="action-btn" style="max-width: 250px; margin: 0 auto;">ТРЕНИРОВКА</button>
                </div>
            `;
            return; // Прерываем создание клавиатуры и полей
        }
    } else {
        selectedPhraseObj = dictionary[Math.floor(Math.random() * dictionary.length)];
    }
    
    targetWords = selectedPhraseObj.text.split(' ');
    createAttemptRow(currentAttempt);
    initKeyboard();
    sendGAEvent('game_start', { mode: currentMode });
}

function createAttemptRow(attemptIndex) {
    const attemptRow = document.createElement('div');
    attemptRow.className = 'attempt-row';
    attemptRow.id = `attempt-${attemptIndex}`;

    targetWords.forEach((word, wIdx) => {
        const wordGroup = document.createElement('div');
        wordGroup.className = 'word-group';
        wordGroup.id = `attempt-${attemptIndex}-word-${wIdx}`;

        for (let lIdx = 0; lIdx < word.length; lIdx++) {
            const tile = document.createElement('div');
            tile.className = 'tile';
            tile.id = `tile-${attemptIndex}-${wIdx}-${lIdx}`;
            wordGroup.appendChild(tile);
        }
        attemptRow.appendChild(wordGroup);
    });
    board.appendChild(attemptRow);
    if (attemptIndex === currentAttempt) updateActiveTile();
}

const keyboardLayout = [
    ['Й', 'Ц', 'У', 'К', 'Е', 'Н', 'Г', 'Ш', 'Щ', 'З', 'Х', 'Ъ'],
    ['Ф', 'Ы', 'В', 'А', 'П', 'Р', 'О', 'Л', 'Д', 'Ж', 'Э'],
    ['ВВОД', 'Я', 'Ч', 'С', 'М', 'И', 'Т', 'Ь', 'Б', 'Ю', 'УДАЛ']
];

function initKeyboard() {
    keyboardLayout.forEach(row => {
        const rowEl = document.createElement('div');
        rowEl.className = 'keyboard-row';
        row.forEach(key => {
            const btn = document.createElement('button');
            btn.textContent = key;
            btn.className = 'key';
            if (key === 'ВВОД' || key === 'УДАЛ') btn.classList.add('large');
            btn.dataset.key = key;
            btn.addEventListener('click', () => {
                btn.blur();
                initAudio();
                playClick();
                handleInput(key);
            });
            rowEl.appendChild(btn);
        });
        keyboard.appendChild(rowEl);
    });
}

function startTimerIfNeeded() {
    if (!startTime && !isGameOver) startTime = Date.now();
}

function handleInput(key) {
    if (isGameOver) return;
    startTimerIfNeeded();
    if (key === 'ВВОД' || key === 'ENTER') submitAttempt();
    else if (key === 'УДАЛ' || key === 'BACKSPACE') deleteLetter();
    else if (/^[А-ЯЁ]$/i.test(key)) addLetter(key.toUpperCase());
}

function addLetter(letter) {
    if (currentWordIndex >= targetWords.length) return;
    const tile = document.getElementById(`tile-${currentAttempt}-${currentWordIndex}-${currentTileIndex}`);
    if (tile && !tile.textContent) {
        tile.textContent = letter;
        tile.classList.add('pop');
        setTimeout(() => tile.classList.remove('pop'), 150);
        currentTileIndex++;
        if (currentTileIndex >= targetWords[currentWordIndex].length) {
            currentWordIndex++;
            currentTileIndex = 0;
        }
        updateActiveTile();
    }
}

function deleteLetter() {
    if (currentWordIndex === 0 && currentTileIndex === 0) return;
    if (currentTileIndex === 0) {
        currentWordIndex--;
        currentTileIndex = targetWords[currentWordIndex].length - 1;
    } else {
        currentTileIndex--;
    }
    const tile = document.getElementById(`tile-${currentAttempt}-${currentWordIndex}-${currentTileIndex}`);
    tile.textContent = '';
    updateActiveTile();
}

function updateActiveTile() {
    document.querySelectorAll('.tile').forEach(t => t.classList.remove('active'));
    if (currentWordIndex < targetWords.length) {
        const activeTile = document.getElementById(`tile-${currentAttempt}-${currentWordIndex}-${currentTileIndex}`);
        if (activeTile) activeTile.classList.add('active');
    }
}

async function validatePhrase(guess) {
    const toCheck = [];
    for (let i = 0; i < guess.length; i++) {
        if (guess[i] !== targetWords[i]) toCheck.push(guess[i].toLowerCase());
    }
    if (toCheck.length === 0) return { isValid: true };

    try {
        // ШАГ 1: Быстрая проверка на откровенный бред (чтобы даже не тратить время на API)
        for (const word of toCheck) {
            const vowelsCount = (word.match(/[аеёиоуыэюя]/g) || []).length;
            // Если в слове длиннее 2 букв вообще нет гласных — это точно набор букв
            if (word.length > 2 && vowelsCount === 0) {
                return { isValid: false, badWords: [word.toUpperCase()] };
            }
        }

        // ШАГ 2: Строгий словарь (API Викисловаря). Ищет точное совпадение в базе.
        const titles = toCheck.map(encodeURIComponent).join('|');
        const wikiUrl = `https://ru.wiktionary.org/w/api.php?action=query&titles=${titles}&format=json&origin=*`;
        
        const wikiRes = await fetch(wikiUrl);
        if (wikiRes.ok) {
            const wikiData = await wikiRes.json();
            const pages = wikiData.query.pages;
            const badWords = [];
            
            for (const key in pages) {
                // Если Викисловарь возвращает 'missing', значит такого слова в природе нет
                if (pages[key].hasOwnProperty('missing')) {
                    badWords.push(pages[key].title.toUpperCase());
                }
            }
            
            if (badWords.length > 0) {
                return { isValid: false, badWords: badWords };
            }
            return { isValid: true }; // Все слова существуют!
        }
    } catch (e) {
        console.warn('Словарь недоступен, используем резервную проверку');
    }

    // ШАГ 3: Запасной вариант (Яндекс.Спеллер через наш сервер)
    try {
        const res = await fetch(`/api/spellcheck?text=${encodeURIComponent(toCheck.join(' '))}`);
        if (!res.ok) throw new Error();
        const data = await res.json();
        
        if (data.length === 0) return { isValid: true };
        
        const badWords = data.map(item => item.word.toUpperCase());
        if (badWords.length === 0) return { isValid: true };
        
        return { isValid: false, badWords: [...new Set(badWords)] };
    } catch (e) {
        return { isValid: false, error: true };
    }
}

async function submitAttempt() {
    if (currentWordIndex < targetWords.length || (currentWordIndex === targetWords.length - 1 && currentTileIndex < targetWords[currentWordIndex].length)) {
        showMessage('Заполните все поля');
        return;
    }
    const guess = [];
    for (let w = 0; w < targetWords.length; w++) {
        let wordStr = '';
        for (let l = 0; l < targetWords[w].length; l++) {
            wordStr += document.getElementById(`tile-${currentAttempt}-${w}-${l}`).textContent;
        }
        guess.push(wordStr);
    }
    const validation = await validatePhrase(guess);
    if (!validation.isValid) {
        if (validation.badWords.length === 1) showMessage(`Слово «${validation.badWords[0]}» не найдено`);
        else showMessage(`Неизвестные слова: ${validation.badWords.join(', ')}`);
        return;
    }
    evaluateGuess(guess);
}

function evaluateGuess(guess) {
    let globalTargetChars = selectedPhraseObj.text.replace(/ /g, '').split('');
    const wordTargetChars = targetWords.map(w => w.split(''));
    const tilesData = [];
    let isWin = true;

    for (let w = 0; w < guess.length; w++) {
        tilesData[w] = [];
        for (let l = 0; l < guess[w].length; l++) {
            tilesData[w].push({ char: guess[w][l], status: 'gray' });
            if (guess[w][l] === targetWords[w][l]) {
                tilesData[w][l].status = 'green';
                wordTargetChars[w][l] = null;
                const gIdx = globalTargetChars.indexOf(guess[w][l]);
                if (gIdx > -1) globalTargetChars[gIdx] = null;
            } else {
                isWin = false;
            }
        }
    }

    for (let w = 0; w < guess.length; w++) {
        for (let l = 0; l < guess[w].length; l++) {
            if (tilesData[w][l].status !== 'green') {
                const char = guess[w][l];
                const wIdx = wordTargetChars[w].indexOf(char);
                if (wIdx > -1) {
                    tilesData[w][l].status = 'yellow';
                    wordTargetChars[w][wIdx] = null;
                    const gIdx = globalTargetChars.indexOf(char);
                    if (gIdx > -1) globalTargetChars[gIdx] = null;
                }
            }
        }
    }

    for (let w = 0; w < guess.length; w++) {
        for (let l = 0; l < guess[w].length; l++) {
            if (tilesData[w][l].status === 'gray') {
                const char = guess[w][l];
                const gIdx = globalTargetChars.indexOf(char);
                if (gIdx > -1) {
                    tilesData[w][l].status = 'purple';
                    globalTargetChars[gIdx] = null;
                }
            }
        }
    }

    let rowEmojis = [];
    for (let w = 0; w < guess.length; w++) {
        let wordEmojis = '';
        for (let l = 0; l < guess[w].length; l++) {
            const status = tilesData[w][l].status;
            if (status === 'green') wordEmojis += '🟩';
            else if (status === 'yellow') wordEmojis += '🟨';
            else if (status === 'purple') wordEmojis += '🟪';
            else wordEmojis += '⬛';
        }
        rowEmojis.push(wordEmojis);
    }
    shareEmojiGrid.push(rowEmojis.join(' '));

    for (let w = 0; w < guess.length; w++) {
        for (let l = 0; l < guess[w].length; l++) {
            const tile = document.getElementById(`tile-${currentAttempt}-${w}-${l}`);
            const status = tilesData[w][l].status;
            const char = tilesData[w][l].char;
            setTimeout(() => {
                tile.classList.add(status);
                updateKeyboardColor(char, status);
            }, (w * 5 + l) * 100);
        }
    }

    setTimeout(() => {
        if (isWin) {
            playWin();
            endGame();
        } else {
            currentAttempt++;
            currentWordIndex = 0;
            currentTileIndex = 0;
            createAttemptRow(currentAttempt);
            const mainArea = document.querySelector('main');
            if (mainArea) mainArea.scrollTo({ top: mainArea.scrollHeight, behavior: 'smooth' });
        }
    }, (guess.length * 5 + 10) * 100);
}

function updateKeyboardColor(char, status) {
    const key = document.querySelector(`.key[data-key="${char}"]`);
    if (!key) return;
    if (status === 'green') key.className = 'key green';
    else if (status === 'yellow' && !key.classList.contains('green')) key.className = 'key yellow';
    else if (status === 'purple' && !key.classList.contains('green') && !key.classList.contains('yellow')) key.className = 'key purple';
    else if (status === 'gray' && !key.classList.contains('green') && !key.classList.contains('yellow') && !key.classList.contains('purple')) key.className = 'key gray';
}

async function endGame() {
    isGameOver = true;
    const endTime = Date.now();
    const diff = endTime - startTime;
    const phraseLen = selectedPhraseObj.text.replace(/ /g, '').length;
    const token = localStorage.getItem('token');
    if (token) {
        try {
            await fetch('/api/score', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
                body: JSON.stringify({ phrase: selectedPhraseObj.text, phrase_length: phraseLen, time_ms: diff, mode: currentMode, attempts: currentAttempt + 1, hints: hintsUsed })
            });
        } catch (e) {}
    }
    if (currentMode === 'daily') {
        const dailyData = {
            time_ms: diff,
            attempts: currentAttempt + 1,
            hints: hintsUsed,
            grid: shareEmojiGrid
        };
        localStorage.setItem(`phrazle_daily_${dailyDayIndex}`, JSON.stringify(dailyData));
    }
    sendGAEvent('game_won', { mode: currentMode, attempts: currentAttempt + 1, time: diff });
    showEndScreen(diff, currentAttempt + 1, hintsUsed, shareEmojiGrid);
}

function showEndScreen(time_ms, attemptsCount, hintsCount, emojiGrid) {
    shareEmojiGrid = emojiGrid; 
    const ms = (time_ms % 1000).toString().padStart(3, '0');
    const s = Math.floor((time_ms / 1000) % 60).toString().padStart(2, '0');
    const m = Math.floor(time_ms / 60000).toString().padStart(2, '0');
    setTimeout(() => {
        document.getElementById('stats-phrase').textContent = selectedPhraseObj.text;
        document.getElementById('stat-attempts').textContent = attemptsCount;
        document.getElementById('stat-hints').textContent = hintsCount;
        document.getElementById('stat-time').textContent = `${m}:${s}.${ms}`;
        
        if (currentMode === 'daily') {
            document.getElementById('btn-restart').textContent = 'ЗАКРЫТЬ';
        } else {
            document.getElementById('btn-restart').textContent = 'ИГРАТЬ СНОВА';
        }
        
        document.getElementById('modal-stats').style.display = 'flex';
    }, 500);
}

// ВОССТАНОВЛЕННАЯ ЛОГИКА КНОПКИ ПОДСКАЗКИ
btnHint.addEventListener('click', () => {
    if (isGameOver) {
        hintDisplay.classList.toggle('hidden');
        return;
    }
    if (hintsUsed >= 3) {
        hintDisplay.classList.toggle('hidden');
        return;
    }
    
    hintsUsed++;
    document.getElementById('hint-count').textContent = 3 - hintsUsed;
    let hintContent = hintDisplay.innerHTML;
    
    if (hintsUsed === 1) {
        hintContent = `<strong>Смысл:</strong> ${selectedPhraseObj.meaning}`;
    } else if (hintsUsed === 2) {
        hintContent += `<br><br><strong>Первые буквы:</strong> ${targetWords.map(w => w[0]).join('...')}...`;
    } else if (hintsUsed === 3) {
        let hiddenChars = selectedPhraseObj.text.replace(/ /g, '').split('').filter(c => !revealedLetters.includes(c));
        if (hiddenChars.length > 0) {
            const randomChar = hiddenChars[Math.floor(Math.random() * hiddenChars.length)];
            revealedLetters.push(randomChar);
            hintContent += `<br><br><strong>Буква-подсказка:</strong> Во фразе точно есть <strong>«${randomChar.toUpperCase()}»</strong>`;
        }
    }
    
    hintDisplay.innerHTML = hintContent;
    hintDisplay.classList.remove('hidden');
    const mainArea = document.querySelector('main');
    if (mainArea) setTimeout(() => mainArea.scrollTo({ top: mainArea.scrollHeight, behavior: 'smooth' }), 50);
});

btnShare.addEventListener('click', () => {
    let modeText = currentMode === 'daily' ? `День ${dailyDayIndex}` : `Тренировка`;
    const s = Math.floor((document.getElementById('stat-time').textContent.split(':')[1] || "00").split('.')[0]);
    const m = document.getElementById('stat-time').textContent.split(':')[0] || "00";
    const gridToShare = shareEmojiGrid.slice(-6).join('\n');
    const hintsStar = "💡".repeat(hintsUsed);
    const shareText = `ФРАЗОСЛОВ (${modeText})\nПопыток: ${document.getElementById('stat-attempts').textContent} | Время: ${m}:${s}\n${hintsUsed > 0 ? `Подсказки: ${hintsStar}\n` : ''}\n${gridToShare}\n\nПопробуй угадать: https://phrazle-ru.onrender.com`;
    
    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(shareText).then(() => {
            showMessage('Результат скопирован!');
        });
    } else {
        let textArea = document.createElement("textarea");
        textArea.value = shareText;
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        try {
            document.execCommand('copy');
            showMessage('Результат скопирован!');
        } catch (err) {
            showMessage('Ошибка');
        }
        document.body.removeChild(textArea);
    }
    sendGAEvent('share_click', { mode: currentMode });
});

function showMessage(msg) {
    messageContainer.textContent = msg;
    messageContainer.classList.remove('hidden');
    messageContainer.classList.add('show');
    setTimeout(() => {
        messageContainer.classList.remove('show');
        setTimeout(() => messageContainer.classList.add('hidden'), 300);
    }, 2500);
}

document.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.code === 'Space') { e.preventDefault(); return; }
    initAudio();
    let key = e.key.toUpperCase();
    if (key === 'ENTER') { playClick(); handleInput('ВВОД'); }
    if (key === 'BACKSPACE') { playClick(); handleInput('УДАЛ'); }
    if (/^[А-ЯЁ]$/.test(key)) { playClick(); handleInput(key); }
});

document.getElementById('btn-info').addEventListener('click', function() {
    this.blur();
    document.getElementById('modal-info').style.display = 'flex';
});

document.getElementById('close-info').addEventListener('click', () => {
    document.getElementById('modal-info').style.display = 'none';
});

// Только кнопка ЗАКРЫТЬ управляет окном победы
document.getElementById('btn-restart').addEventListener('click', () => {
    if (currentMode === 'daily') {
        document.getElementById('modal-stats').style.display = 'none';
    } else {
        initGame();
    }
});

window.addEventListener('click', (e) => {
    const modalInfo = document.getElementById('modal-info');
    const modalStats = document.getElementById('modal-stats');
    if (e.target === modalInfo) modalInfo.style.display = 'none';
    if (e.target === modalStats && currentMode !== 'daily') modalStats.style.display = 'none';
});

if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js');
    });
}

loadGame();