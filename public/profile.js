const token = localStorage.getItem('token');

if (!token) {
    window.location.href = '/auth';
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
            return window.location.href = '/auth';
        }
        
        const data = await res.json();
        document.getElementById('prof-name').textContent = data.username;
        document.getElementById('prof-email').textContent = data.email;
        document.getElementById('prof-streak').textContent = data.current_streak || 0;
        document.getElementById('prof-max-streak').textContent = data.max_streak || 0;
        
        // ФИКС: Убрали обращение к удаленному полю ввода
        if (data.avatar_url && data.avatar_url !== 'F.png' && data.avatar_url !== 'default_avatar.png') {
            document.getElementById('prof-avatar').src = data.avatar_url;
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
        showMessage('Ошибка загрузки профиля'); 
    }
}

document.getElementById('profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fileInput = document.getElementById('new-avatar-file');
    const password = document.getElementById('new-password').value;
    const file = fileInput.files[0];
    const body = {};
    
    if (password) body.password = password;

    const sendUpdate = async (updateBody) => {
        try {
            const res = await fetch('/api/profile', {
                method: 'PUT',
                headers: { 
                    'Content-Type': 'application/json', 
                    'Authorization': `Bearer ${token}` 
                },
                body: JSON.stringify(updateBody)
            });
            if (res.ok) {
                showMessage('Профиль обновлен!');
                loadProfile();
                document.getElementById('new-password').value = '';
                if (fileInput) fileInput.value = '';
            } else {
                showMessage('Ошибка при обновлении');
            }
        } catch (e) { 
            showMessage('Ошибка сети при отправке'); 
        }
    };

    if (file) {
        if (file.size > 50 * 1024 * 1024) {
            return showMessage('Файл слишком большой (макс 50MB)');
        }
        
        const reader = new FileReader();
        reader.onload = function(event) {
            const img = new Image();
            img.onload = function() {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                
                const size = 200;
                canvas.width = size;
                canvas.height = size;
                
                // ФИКС КРОПА 1: Заливаем фон под цвет карточки профиля (для PNG с прозрачным фоном)
                ctx.fillStyle = '#1e293b'; 
                ctx.fillRect(0, 0, size, size);
                
                // ФИКС КРОПА 2: Правильная математика масштабирования (сохраняем пропорции)
                const scale = Math.max(size / img.width, size / img.height);
                const newWidth = img.width * scale;
                const newHeight = img.height * scale;
                
                // Вычисляем координаты, чтобы обрезать ровно по центру
                const dx = (size - newWidth) / 2;
                const dy = (size - newHeight) / 2;
                
                // Рисуем отцентрованную картинку
                ctx.drawImage(img, dx, dy, newWidth, newHeight);
                
                body.avatar_url = canvas.toDataURL('image/jpeg', 0.85);
                sendUpdate(body);
            };
            img.src = event.target.result;
        };
        reader.readAsDataURL(file);
    } 
    else if (Object.keys(body).length > 0) {
        sendUpdate(body);
    }
});

document.getElementById('btn-logout').addEventListener('click', () => {
    localStorage.removeItem('token');
    window.location.href = '/';
});

loadProfile();