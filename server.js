require('dotenv').config();
const express = require('express');
const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const path = require('path');

// Библиотеки безопасности
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const app = express();

// ЗАЩИТА 1: Настройка доверия к прокси (важно для правильной работы Rate Limit на Render)
app.set('trust proxy', 1);

// ЗАЩИТА 2: Базовые HTTP-заголовки безопасности
app.use(helmet({
    contentSecurityPolicy: false, // Отключаем CSP, чтобы не блокировать внешние картинки
}));

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use((req, res, next) => {
    if (req.path === '/index.html') {
        return res.redirect(301, '/');
    }
    if (req.path.endsWith('.html')) {
        return res.redirect(301, req.path.slice(0, -5));
    }
    next();
});

app.use(express.static(path.join(__dirname, 'public'), {
    extensions: ['html']
}));
// ЗАЩИТА 3: Лимит запросов от перебора паролей (Brute-force)
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 минут
    max: 10, // максимум 10 попыток входа/регистрации с одного IP
    message: { error: 'Слишком много попыток. Попробуйте через 15 минут.' }
});

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_key_for_local_dev';

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.sendStatus(401);

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.sendStatus(403);
        req.user = user;
        next();
    });
};

// Применяем лимитер к эндпоинтам авторизации
app.post('/api/register', authLimiter, async (req, res) => {
    try {
        const { username, email, password } = req.body;
        const hashedPassword = await bcrypt.hash(password, 10);
        const result = await pool.query(
            'INSERT INTO users (username, email, password_hash) VALUES ($1, $2, $3) RETURNING id, username',
            [username, email, hashedPassword]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        if (err.code === '23505') {
            res.status(400).json({ error: 'Пользователь или email уже существует' });
        } else {
            res.status(400).json({ error: 'Ошибка регистрации' });
        }
    }
});

app.post('/api/login', authLimiter, async (req, res) => {
    try {
        const { email, password } = req.body;
        const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
        if (result.rows.length === 0) return res.status(400).json({ error: 'Пользователь не найден' });

        const user = result.rows[0];
        const validPassword = await bcrypt.compare(password, user.password_hash);
        if (!validPassword) return res.status(400).json({ error: 'Неверный пароль' });

        const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET);
        res.json({ token, username: user.username });
    } catch (err) {
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// ПРОФИЛЬ (Теперь отдает данные о стриках и достижениях)
app.get('/api/profile', authenticateToken, async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT username, email, avatar_url, current_streak, max_streak, achievements FROM users WHERE id = $1', 
            [req.user.id]
        );
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

app.put('/api/profile', authenticateToken, async (req, res) => {
    try {
        const { password, avatar_url } = req.body;
        if (password) {
            const hashedPassword = await bcrypt.hash(password, 10);
            await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [hashedPassword, req.user.id]);
        }
        if (avatar_url) {
            await pool.query('UPDATE users SET avatar_url = $1 WHERE id = $2', [avatar_url, req.user.id]);
        }
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// СОХРАНЕНИЕ РЕКОРДОВ + ОБРАБОТКА СТРИКОВ И АЧИВОК
app.post('/api/score', authenticateToken, async (req, res) => {
    try {
        const { phrase, phrase_length, time_ms, mode, attempts, hints } = req.body;
        
        // Всегда сохраняем счет
        await pool.query(
            'INSERT INTO scores (user_id, phrase, phrase_length, time_ms) VALUES ($1, $2, $3, $4)',
            [req.user.id, phrase, phrase_length, time_ms]
        );

        // Если это режим "Фраза Дня", обновляем статистику
        if (mode === 'daily') {
            const userRes = await pool.query('SELECT current_streak, max_streak, last_played_date, achievements FROM users WHERE id = $1', [req.user.id]);
            let user = userRes.rows[0];
            
            const today = new Date().toISOString().split('T')[0];
            const lastPlayed = user.last_played_date ? new Date(user.last_played_date).toISOString().split('T')[0] : null;

            let newStreak = user.current_streak;
            let newMax = user.max_streak;
            let ach = user.achievements || [];

            // Проверяем, играл ли он уже сегодня (чтобы не накручивать статы)
            if (lastPlayed !== today) {
                const yesterday = new Date();
                yesterday.setDate(yesterday.getDate() - 1);
                const yesterdayStr = yesterday.toISOString().split('T')[0];

                // Если играл вчера - стрик растет. Иначе сбрасывается в 1.
                if (lastPlayed === yesterdayStr) {
                    newStreak += 1;
                } else {
                    newStreak = 1;
                }

                if (newStreak > newMax) newMax = newStreak;

                // Выдача крутых Ачивок
                if (attempts === 1 && !ach.includes('Экстрасенс')) ach.push('Экстрасенс');
                if (hints === 0 && !ach.includes('Интеллектуал')) ach.push('Интеллектуал');
                if (newStreak === 7 && !ach.includes('Неделя в игре')) ach.push('Неделя в игре');
                if (newStreak === 30 && !ach.includes('Ветеран')) ach.push('Ветеран');

                // Обновляем базу
                await pool.query(
                    'UPDATE users SET current_streak = $1, max_streak = $2, last_played_date = CURRENT_DATE, achievements = $3 WHERE id = $4',
                    [JSON.stringify(newStreak), newMax, JSON.stringify(ach), req.user.id]
                );
            }
        }
        
        res.status(201).json({ success: true });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Ошибка сохранения результата' });
    }
});

// ПРОКСИ ДЛЯ ПРОВЕРКИ СЛОВ (ОБХОД ADBLOCK)
// ПРОКСИ ДЛЯ ПРОВЕРКИ СЛОВ (СТРОГИЙ БЭКЕНД-СЛОВАРЬ)
app.get('/api/spellcheck', async (req, res) => {
    try {
        const text = req.query.text;
        if (!text) return res.json([]);
        
        const words = text.split(' ').filter(w => w.trim().length > 0);
        if (words.length === 0) return res.json([]);
        
        const titles = words.map(encodeURIComponent).join('|');
        const wikiUrl = `https://ru.wiktionary.org/w/api.php?action=query&titles=${titles}&format=json`;
        
        const wikiRes = await fetch(wikiUrl);
        if (wikiRes.ok) {
            const wikiData = await wikiRes.json();
            const pages = wikiData.query.pages;
            let missingWords = [];
            
            for (const key in pages) {
                if (pages[key].hasOwnProperty('missing')) {
                    missingWords.push(pages[key].title);
                }
            }
            
            if (missingWords.length > 0) {
                const errors = [];
                for (const word of missingWords) {
                    const searchUrl = `https://ru.wiktionary.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(word)}&utf8=&format=json`;
                    const searchRes = await fetch(searchUrl);
                    
                    if (searchRes.ok) {
                        const searchData = await searchRes.json();
                        if (!searchData.query.search || searchData.query.search.length === 0) {
                            errors.push({ word: word });
                        }
                    } else {
                        errors.push({ word: word });
                    }
                }
                
                if (errors.length > 0) {
                    return res.json(errors);
                }
            }
            
            return res.json([]);
        }
    } catch (err) {
    }
    
    try {
        const response = await fetch(`https://speller.yandex.net/services/spellservice.json/checkText?text=${encodeURIComponent(req.query.text)}`);
        const data = await response.json();
        res.json(data);
    } catch (err) {
        res.status(500).json({ error: 'Server Error' });
    }
});

app.get('/api/leaderboard', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT users.username, scores.phrase, scores.phrase_length, scores.time_ms 
            FROM scores 
            JOIN users ON scores.user_id = users.id 
            ORDER BY scores.time_ms ASC, scores.phrase_length DESC 
            LIMIT 100
        `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

const PORT = process.env.PORT || 3000;

// --- ЗАЩИТА ОТ ЗАСЫПАНИЯ НА RENDER ---
const https = require('https');
// Пингуем сами себя каждые 14 минут (840000 миллисекунд)
setInterval(() => {
    https.get('https://phrazle-ru.onrender.com', (resp) => {
        if (resp.statusCode === 200) {
            console.log('✅ Сервер успешно разбужен');
        }
    }).on("error", (err) => {
        console.log("❌ Ошибка пинга: " + err.message);
    });
}, 14 * 60 * 1000); 
// -------------------------------------

app.listen(PORT, () => {
    console.log(`\n🚀 Сервер успешно запущен на порту ${PORT}`);
    if (!process.env.DATABASE_URL) {
        console.log("❌ ВНИМАНИЕ: DATABASE_URL не найден! Проверьте файл .env");
    } else {
        console.log("✅ Бэкенд и База данных полностью защищены и готовы!");
    }
});