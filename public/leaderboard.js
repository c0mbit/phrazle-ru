async function loadLeaderboard() {
    const tbody = document.getElementById('lb-body');
    try {
        const res = await fetch('/api/leaderboard');
        if (!res.ok) throw new Error('Network response was not ok');
        const data = await res.json();
        
        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" style="text-align: center;">Пока нет рекордов</td></tr>';
            return;
        }

        tbody.innerHTML = data.map((row, index) => {
            let rankEmoki = index + 1;
            if (index === 0) rankEmoki = '🥇';
            if (index === 1) rankEmoki = '🥈';
            if (index === 2) rankEmoki = '🥉';

            const ms = (row.time_ms % 1000).toString().padStart(3, '0');
            const s = Math.floor((row.time_ms / 1000) % 60).toString().padStart(2, '0');
            const m = Math.floor(row.time_ms / 60000).toString().padStart(2, '0');
            
            return `
                <tr>
                    <td style="font-weight: bold; text-align: center;">${rankEmoki}</td>
                    <td style="font-weight: bold; color: white;">${row.username}</td>
                    <td style="font-size: 0.8rem; color: #94a3b8;">${row.phrase} <br><span style="color: var(--yellow)">(${row.phrase_length} букв)</span></td>
                    <td style="color: var(--green); font-weight: bold;">${m}:${s}.${ms}</td>
                </tr>`;
        }).join('');
    } catch (e) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: red;">Ошибка сети. Сервер запущен?</td></tr>';
    }
}

loadLeaderboard();