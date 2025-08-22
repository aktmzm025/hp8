// River Dice 공통 JavaScript - 극도로 압축 최적화됨

let currentModal = null, currentUser = null;

// 핵심 유틸리티 (압축됨)
const Utils = {
    $: s => document.querySelector(s),
    $$: s => document.querySelectorAll(s),
    toggleClass: (el, cls) => el?.classList?.toggle(cls),
    random: (min, max) => Math.floor(Math.random() * (max - min + 1)) + min,
    formatNumber: num => (Number(num) || 0).toLocaleString(),
    formatTime: () => new Date().toLocaleTimeString('ko-KR', {hour: '2-digit', minute: '2-digit'}),
    formatDate: date => new Date(date).toLocaleDateString('ko-KR'),
    formatRelativeTime: date => {
        const diff = Date.now() - new Date(date);
        const min = Math.floor(diff / 60000);
        return min < 1 ? '방금 전' : min < 60 ? `${min}분 전` : 
               min < 1440 ? `${Math.floor(min/60)}시간 전` : Utils.formatDate(date);
    },
    debounce: (fn, ms) => {
        let timer;
        return (...args) => (clearTimeout(timer), timer = setTimeout(() => fn(...args), ms));
    }
};

// 인증 관리 (압축됨)
class AuthManager {
    static SESSION_DURATION = 86400000; // 24시간
    
    static init() {
        this.checkLoginStatus();
        this.updateUI();
        if (this.isLoggedIn()) currentUser = this.getCurrentUser();
    }

    static isLoggedIn() {
        const user = Storage.get('currentUser');
        if (!user?.loginTime || Date.now() - user.loginTime > this.SESSION_DURATION) {
            this.forceLogout();
            return false;
        }
        return true;
    }

    static getCurrentUser() {
        return this.isLoggedIn() ? Storage.get('currentUser') : null;
    }

    static forceLogout() {
        Storage.remove('currentUser');
        Storage.remove('rememberedEmail');
        currentUser = null;
    }

    static updateUI() {
        const authLinks = Utils.$('.auth-links');
        if (!authLinks) return;
        
        if (this.isLoggedIn()) {
            const user = this.getCurrentUser();
            authLinks.innerHTML = `
                <div class="user-info" style="display:flex;align-items:center;gap:15px">
                    <div class="user-profile" style="display:flex;align-items:center;gap:8px;color:white;background:rgba(255,255,255,0.1);padding:8px 15px;border-radius:20px">
                        <span>◉</span><span style="font-weight:600">${user.username}</span>
                        <span style="opacity:0.8">| ${Utils.formatNumber(user.gold||0)}G</span>
                    </div>
                    <button onclick="AuthManager.logout()" style="background:rgba(255,255,255,0.2);color:white;border:none;padding:8px 16px;border-radius:20px;cursor:pointer">로그아웃</button>
                </div>`;
        } else {
            authLinks.innerHTML = '<a href="signup.html">회원가입</a><a href="login.html">로그인</a>';
        }
    }

    static logout() {
        if (confirm('로그아웃 하시겠습니까?')) {
            this.forceLogout();
            Notification.success('로그아웃되었습니다.');
            this.updateUI();
            setTimeout(() => location.href = 'index.html', 1000);
        }
    }

    static loginSuccess(userData) {
        Storage.set('currentUser', {
            username: userData.username,
            gold: userData.gold || 0,
            skins: userData.skins || [],
            userType: userData.userType || 'user',
            loginTime: Date.now()
        });
        currentUser = Storage.get('currentUser');
        this.updateUI();
    }

    static checkLoginStatus() {
        const user = Storage.get('currentUser');
        if (user?.loginTime && Date.now() - user.loginTime > this.SESSION_DURATION) {
            this.forceLogout();
            if (!['/', '/index.html'].includes(location.pathname)) {
                Notification.info('로그인 시간이 만료되었습니다.');
            }
        }
    }
}

// 알림 시스템 (압축됨)
const Notification = {
    show: (msg, type = 'info', duration = 5000) => {
        const n = document.createElement('div');
        n.className = `notification ${type}`;
        n.innerHTML = `<span>${msg}</span><button onclick="this.parentElement.remove()">×</button>`;
        n.style.cssText = 'position:fixed;top:20px;right:20px;padding:15px 20px;border-radius:10px;color:white;font-weight:600;z-index:2000;animation:slideIn 0.3s ease';
        
        const colors = {success: '#4caf50', error: '#f44336', info: '#2196f3'};
        n.style.background = colors[type] || colors.info;
        
        document.body.appendChild(n);
        setTimeout(() => n.remove(), duration);
    },
    success: msg => Notification.show(msg, 'success'),
    error: msg => Notification.show(msg, 'error'),
    info: msg => Notification.show(msg, 'info')
};

// 모달 시스템 (압축됨)
const Modal = {
    open: (id, content) => {
        const modal = Utils.$(`#${id}`);
        if (!modal) return;
        if (content) {
            const target = modal.querySelector('.modal-body') || modal.querySelector(`#${id.replace('Modal', 'Details')}`);
            if (target) target.innerHTML = content;
        }
        modal.style.display = 'block';
        currentModal = id;
        document.body.style.overflow = 'hidden';
    },
    close: (id = currentModal) => {
        const modal = Utils.$(`#${id}`);
        if (modal) {
            modal.style.display = 'none';
            currentModal = null;
            document.body.style.overflow = 'auto';
        }
    }
};

// 로딩 시스템 (압축됨)
const Loading = {
    overlay: null,
    show: (msg = '처리중...') => {
        if (!Loading.overlay) {
            Loading.overlay = document.createElement('div');
            Loading.overlay.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.5);display:none;justify-content:center;align-items:center;z-index:2000';
            document.body.appendChild(Loading.overlay);
        }
        Loading.overlay.innerHTML = `<div style="text-align:center;color:white"><div style="width:40px;height:40px;border:4px solid rgba(255,255,255,0.3);border-top:4px solid white;border-radius:50%;animation:spin 1s linear infinite;margin:0 auto 15px"></div><p>${msg}</p></div>`;
        Loading.overlay.style.display = 'flex';
    },
    hide: () => Loading.overlay && (Loading.overlay.style.display = 'none')
};

// 폼 유틸리티 (압축됨)
const Form = {
    validate: form => {
        if (!form) return false;
        let valid = true;
        form.querySelectorAll('input[required], select[required], textarea[required]').forEach(input => {
            if (!input.value.trim()) {
                Form.showError(input, '필수 항목입니다.');
                valid = false;
            } else Form.clearError(input);
        });
        return valid;
    },
    showError: (input, msg) => {
        Form.clearError(input);
        input.style.borderColor = '#ff6b6b';
        const error = document.createElement('div');
        error.className = 'validation-message error';
        error.textContent = msg;
        error.style.color = '#ff6b6b';
        input.parentElement?.appendChild(error);
    },
    clearError: input => {
        input.style.borderColor = '#ddd';
        input.parentElement?.querySelector('.validation-message')?.remove();
    },
    reset: form => {
        form.reset();
        form.querySelectorAll('.validation-message').forEach(e => e.remove());
        form.querySelectorAll('input, select, textarea').forEach(i => i.style.borderColor = '#ddd');
    }
};

// 스토리지 (압축됨)
const Storage = {
    set: (k, v) => {
        try { localStorage.setItem(k, JSON.stringify(v)); return true; }
        catch { return false; }
    },
    get: (k, def = null) => {
        try { return JSON.parse(localStorage.getItem(k)) || def; }
        catch { return def; }
    },
    remove: k => {
        try { localStorage.removeItem(k); return true; }
        catch { return false; }
    }
};

// 이벤트 시스템 (압축됨)
const Events = {
    on: (el, evt, fn) => el?.addEventListener(evt, fn),
    off: (el, evt, fn) => el?.removeEventListener(evt, fn),
    once: (el, evt, fn) => el?.addEventListener(evt, fn, {once: true}),
    delegate: (parent, sel, evt, fn) => parent?.addEventListener(evt, e => {
        if (e.target.matches(sel)) fn.call(e.target, e);
    })
};

// API 호출 (압축됨)
const API = {
    baseURL: 'http://localhost:3000/api',
    request: async (endpoint, opts = {}) => {
        const config = {
            headers: {'Content-Type': 'application/json', ...opts.headers},
            ...opts
        };
        try {
            const res = await fetch(`${API.baseURL}${endpoint}`, config);
            if (!res.ok) throw new Error((await res.json()).message || '서버 오류');
            return await res.json();
        } catch (err) {
            console.error('API 오류:', err);
            throw err;
        }
    },
    get: endpoint => API.request(endpoint, {method: 'GET'}),
    post: (endpoint, data) => API.request(endpoint, {method: 'POST', body: JSON.stringify(data)}),
    put: (endpoint, data) => API.request(endpoint, {method: 'PUT', body: JSON.stringify(data)}),
    delete: endpoint => API.request(endpoint, {method: 'DELETE'})
};

// 초기화 (압축됨)
document.addEventListener('DOMContentLoaded', () => {
    AuthManager.init();
    
    // 전역 이벤트 (압축됨)
    document.addEventListener('click', e => {
        if (e.target.classList.contains('modal')) Modal.close();
    });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && currentModal) Modal.close();
    });
    Events.delegate(document, '.close', 'click', () => Modal.close());
    Events.delegate(document, 'input[required]', 'blur', e => {
        e.target.value.trim() ? Form.clearError(e.target) : Form.showError(e.target, '필수 항목입니다.');
    });
    Events.delegate(document, 'input[type="email"]', 'input', Utils.debounce(e => {
        const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.target.value);
        e.target.value && !valid ? Form.showError(e.target, '올바른 이메일 형식이 아닙니다.') : Form.clearError(e.target);
    }, 300));
    Events.delegate(document, 'a[href^="#"]', 'click', e => {
        e.preventDefault();
        document.querySelector(e.target.getAttribute('href'))?.scrollIntoView({behavior: 'smooth'});
    });
    
    currentUser = AuthManager.getCurrentUser();
});

// CSS 추가 (압축됨)
if (!document.querySelector('#common-styles')) {
    const style = document.createElement('style');
    style.id = 'common-styles';
    style.textContent = `
    @keyframes slideIn{from{transform:translateX(100%);opacity:0}to{transform:translateX(0);opacity:1}}
    @keyframes spin{0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}
    .notification{position:fixed;top:20px;right:20px;padding:15px 20px;border-radius:10px;color:white;font-weight:600;z-index:2000;display:flex;align-items:center;gap:10px;animation:slideIn 0.3s ease}
    .notification button{background:transparent;border:none;color:inherit;font-size:18px;cursor:pointer}
    .validation-message{font-size:12px;margin-top:5px;color:#ff6b6b}
    `;
    document.head.appendChild(style);
}

// 전역 노출 (압축됨)
Object.assign(window, {Utils, Notification, Modal, Loading, Form, Storage, Events, API, AuthManager});