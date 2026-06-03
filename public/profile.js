const token = localStorage.getItem('token');

if (!token) {
    window.location.href = 'auth.html';
}

function showMessage(msg) {
    const mc = document.getElementById('message-container');
    mc.textContent = msg; 
    mc.classList.add('show');
    setTimeout(() => mc.classList.remove('show'), 2500);
}

async function loadProfile() {
    try {
        const res = await fetch('/api/profile', { 
            headers: { 'Authorization': `Bearer ${token}` } 
        });
        
        if (res.status === 401 || res.status === 403) {
            localStorage.removeItem('token');
            return window.location.href = 'auth.html';
        }
        
        const data = await res.json();
        document.getElementById('prof-name').textContent = data.username;
        document.getElementById('prof-email').textContent = data.email;
        document.getElementById('prof-streak').textContent = data.current_streak || 0;
        document.getElementById('prof-max-streak').textContent = data.max_streak || 0;
        
        if (data.avatar_url && data.avatar_url !== 'default_avatar.png') {
            document.getElementById('prof-avatar').src = data.avatar_url;
            document.getElementById('new-avatar').value = data.avatar_url;
        }

        const achContainer = document.getElementById('prof-achievements');
        achContainer.innerHTML = '';
        const achievements = data.achievements || [];
        
        if (achievements.length === 0) {
            achContainer.innerHTML = '<span style="color: #64748b; font-size: 0.9rem;">Пока нет достижений</span>';
        } else {
            achievements.forEach(ach => {
                const badge = document.createElement('span');
                badge.style.background = 'rgba(59, 130, 246, 0.2)';
                badge.style.border = '1px solid rgba(59, 130, 246, 0.5)';
                badge.style.color = '#60a5fa';
                badge.style.padding = '4px 10px';
                badge.style.borderRadius = '12px';
                badge.style.fontSize = '0.85rem';
                badge.style.fontWeight = 'bold';
                badge.textContent = ach;
                achContainer.appendChild(badge);
            });
        }
    } catch (e) { 
        showMessage('Ошибка сети'); 
    }
}

document.getElementById('profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const avatar_url = document.getElementById('new-avatar').value;
    const password = document.getElementById('new-password').value;
    const body = {};
    
    if (avatar_url) body.avatar_url = avatar_url;
    if (password) body.password = password;

    if (Object.keys(body).length === 0) return;

    try {
        const res = await fetch('/api/profile', {
            method: 'PUT',
            headers: { 
                'Content-Type': 'application/json', 
                'Authorization': `Bearer ${token}` 
            },
            body: JSON.stringify(body)
        });
        if (res.ok) {
            showMessage('Профиль обновлен!');
            loadProfile();
            document.getElementById('new-password').value = '';
        } else {
            showMessage('Ошибка при обновлении');
        }
    } catch (e) { 
        showMessage('Ошибка сети'); 
    }
});

document.getElementById('btn-logout').addEventListener('click', () => {
    localStorage.removeItem('token');
    window.location.href = 'index.html';
});

loadProfile();