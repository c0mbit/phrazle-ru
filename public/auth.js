let isLogin = true;
const form = document.getElementById('auth-form');
const toggleBtn = document.getElementById('toggle-auth');
const title = document.getElementById('auth-title');
const btnSubmit = document.getElementById('auth-submit');
const groupUsername = document.getElementById('group-username');
const headerTitle = document.querySelector('h1');

function showMessage(msg) {
    const mc = document.getElementById('message-container');
    mc.textContent = msg; mc.classList.add('show');
    setTimeout(() => mc.classList.remove('show'), 2500);
}

toggleBtn.addEventListener('click', () => {
    isLogin = !isLogin;
    if (isLogin) {
        headerTitle.textContent = 'ВХОД';
        title.textContent = 'Авторизация';
        btnSubmit.textContent = 'Войти';
        toggleBtn.textContent = 'Нет аккаунта? Зарегистрироваться';
        groupUsername.style.display = 'none';
        document.getElementById('reg-username').removeAttribute('required');
    } else {
        headerTitle.textContent = 'РЕГИСТРАЦИЯ';
        title.textContent = 'Регистрация';
        btnSubmit.textContent = 'Создать аккаунт';
        toggleBtn.textContent = 'Уже есть аккаунт? Войти';
        groupUsername.style.display = 'block';
        document.getElementById('reg-username').setAttribute('required', 'true');
    }
});

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('auth-email').value;
    const password = document.getElementById('auth-password').value;
    const username = document.getElementById('reg-username').value;

    const endpoint = isLogin ? '/api/login' : '/api/register';
    const payload = isLogin ? { email, password } : { username, email, password };

    try {
        const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        
        if (res.ok) {
            if (isLogin) {
                localStorage.setItem('token', data.token);
                window.location.href = 'index.html';
            } else {
                showMessage('Успешно! Теперь войдите.');
                toggleBtn.click();
            }
        } else {
            showMessage(data.error);
        }
    } catch (err) { 
        showMessage('Ошибка сети. Проверьте запущен ли сервер.'); 
    }
});