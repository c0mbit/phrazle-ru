const CACHE_NAME = 'phrazle-cache-v4'; // <-- Изменили v3 на v4
const urlsToCache = [
    '/',
    '/auth',          // <-- Убрали .html
    '/leaderboard',   // <-- Убрали .html
    '/profile',       // <-- Убрали .html
    '/style.css',
    '/responsive.css',
    '/script.js',
    '/auth.js',
    '/leaderboard.js',
    '/profile.js',
    '/dictionary.json',
    '/F.png'
];


// Установка Service Worker и кэширование файлов
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                return cache.addAll(urlsToCache);
            })
    );
});

// Обслуживание запросов (отдаем из кэша, если сеть слабая или отсутствует)
self.addEventListener('fetch', event => {
    // API-запросы (вход, рекорды) мы не кэшируем, они всегда требуют интернета
    if (event.request.url.includes('/api/')) {
        return;
    }
    
    event.respondWith(
        caches.match(event.request)
            .then(response => {
                // Возвращаем файл из кэша, если он там есть
                if (response) {
                    return response;
                }
                return fetch(event.request);
            })
    );
});

// Очистка старого кэша при обновлении приложения
self.addEventListener('activate', event => {
    const cacheWhitelist = [CACHE_NAME];
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cacheName => {
                    if (cacheWhitelist.indexOf(cacheName) === -1) {
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
});