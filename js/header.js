/* ==========================================================
   Anemria — header.js  (SHARED HEADER — FORCE SYNC)
   ========================================================== */
(function () {
    'use strict';

    var USER_KEY = 'anemria_user';
    var TOKEN_KEY = 'anemria_token';
    var LOGO_SRC = 'images/Anemria%20logo.webp';

    var LINKS = [
        ['index.html',      'Home'],
        ['anime-list.html', 'Explorer &amp; Story'],
        ['watch.html',      'Watch &amp; Stream'],
        ['anime-chat.html', 'Anime Chat'],
        ['community.html',  'Community Hub']
    ];

    function currentPage() {
        var p = location.pathname.split('/').pop();
        return p || 'index.html';
    }

    function buildHeader() {
        var cur = currentPage();
        var items = LINKS.map(function (l) {
            var on = (l[0] === cur);
            return '<li><a href="' + l[0] + '"' + (on ? ' class="active" aria-current="page"' : '') + '>' + l[1] + '</a></li>';
        }).join('');

        return '' +
        '<header class="site-header">' +
            '<div class="logo-container">' +
                '<a href="index.html" class="brand-link" aria-label="Anemria Home">' +
                    '<img src="' + LOGO_SRC + '" alt="Anemria logo" class="brand-logo">' +
                    '<span class="brand-name">Anemria</span>' +
                '</a>' +
            '</div>' +
            '<nav aria-label="Main navigation"><ul>' + items + '</ul></nav>' +
            '<div class="header-actions">' +
                '<a href="community.html#friends" class="profile-chip" id="profileBox" hidden>' +
                    '<span class="pc-av" id="hdAv"></span><span class="pc-name" id="hdName"></span>' +
                '</a>' +
                '<button type="button" class="auth-btn" id="authBtn">Log in</button>' +
                '<button type="button" class="theme-toggle" id="themeToggle" role="switch" aria-checked="true" aria-label="Toggle dark and light mode" title="Dark / Light mode">' +
                    '<svg class="icon-moon" viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>' +
                    '<span class="toggle-knob"></span>' +
                    '<svg class="icon-sun" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>' +
                '</button>' +
            '</div>' +
        '</header>';
    }

    var holder = document.getElementById('site-header');
    if (!holder) {
        holder = document.createElement('div');
        holder.id = 'site-header';
        document.body.insertBefore(holder, document.body.firstChild);
    }
    holder.outerHTML = buildHeader();

    function getUser() {
        try {
            var token = localStorage.getItem(TOKEN_KEY);
            var raw = localStorage.getItem(USER_KEY);
            if (raw) {
                var u = JSON.parse(raw);
                if (u && typeof u === 'object' && (u.username || u.name || u.email)) {
                    return u;
                }
            }
            if (token) {
                return { username: 'Profile', profilePicture: '' };
            }
            return null;
        } catch (e) {
            return null;
        }
    }

    function updateAuth() {
        var btn  = document.getElementById('authBtn');
        var chip = document.getElementById('profileBox');
        var av   = document.getElementById('hdAv');
        var nm   = document.getElementById('hdName');
        if (!btn || !chip || !av || !nm) return;

        var u = getUser();

        if (u) {
            var name = u.username || u.name || 'Profile';
            var pic  = u.profilePicture || u.avatar || u.dp || '';

            btn.textContent = 'Log out';
            btn.classList.add('is-logout');

            chip.hidden = false;
            chip.removeAttribute('hidden');
            chip.style.display = 'inline-flex';
            nm.textContent = name;

            var existingImg = av.querySelector('img');
            if (pic) {
                if (!existingImg || existingImg.getAttribute('src') !== pic) {
                    av.textContent = '';
                    var img = document.createElement('img');
                    img.src = pic;
                    img.alt = name;
                    img.onerror = function () {
                        av.textContent = String(name).charAt(0).toUpperCase();
                    };
                    av.appendChild(img);
                }
            } else {
                av.textContent = String(name).charAt(0).toUpperCase();
            }
        } else {
            btn.textContent = 'Log in';
            btn.classList.remove('is-logout');
            chip.hidden = true;
            chip.setAttribute('hidden', '');
            chip.style.display = 'none';
            nm.textContent = '';
            av.textContent = '';
        }
    }

    var authBtnEl = document.getElementById('authBtn');
    if (authBtnEl) {
        authBtnEl.addEventListener('click', function () {
            if (getUser()) {
                try {
                    localStorage.removeItem(TOKEN_KEY);
                    localStorage.removeItem(USER_KEY);
                } catch (e) {}
                updateAuth();
                window.dispatchEvent(new Event('anemria-auth'));
                if (currentPage() === 'community.html') location.reload();
            } else if (typeof window.openLogin === 'function') {
                window.openLogin();
            } else {
                location.href = 'community.html#login';
            }
        });
    }

    window.addEventListener('storage', function (e) {
        if (!e || e.key === USER_KEY || e.key === TOKEN_KEY || e.key === null) updateAuth();
    });
    window.addEventListener('anemria-auth', updateAuth);
    window.addEventListener('DOMContentLoaded', updateAuth);
    window.addEventListener('load', updateAuth);
    window.updateHeaderAuth = updateAuth;

    updateAuth();

    var syncCount = 0;
    var syncTimer = setInterval(function () {
        updateAuth();
        syncCount += 1;
        if (syncCount >= 12) {
            clearInterval(syncTimer);
        }
    }, 500);
})();