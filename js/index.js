document.addEventListener('DOMContentLoaded', function () {

    var API_URL = 'https://graphql.anilist.co';
    var TOKEN_KEY = 'anemria_token';
    var USER_KEY = 'anemria_user';
    var PENDING_KEY = 'anemria_pending';

    var FALLBACK_ANIME = [
        { id: 16498, title: { english: 'Attack on Titan', romaji: 'Shingeki no Kyojin' }, genres: ['Action', 'Drama', 'Fantasy'], averageScore: 85, episodes: 75, coverImage: { large: '' } },
        { id: 1535,  title: { english: 'Death Note', romaji: 'Death Note' }, genres: ['Mystery', 'Psychological', 'Thriller'], averageScore: 84, episodes: 37, coverImage: { large: '' } },
        { id: 20,    title: { english: 'Naruto', romaji: 'Naruto' }, genres: ['Action', 'Adventure'], averageScore: 80, episodes: 220, coverImage: { large: '' } },
        { id: 21,    title: { english: 'One Piece', romaji: 'One Piece' }, genres: ['Action', 'Adventure', 'Fantasy'], averageScore: 88, episodes: null, coverImage: { large: '' } },
        { id: 113415,title: { english: 'Jujutsu Kaisen', romaji: 'Jujutsu Kaisen' }, genres: ['Action', 'Drama', 'Supernatural'], averageScore: 85, episodes: 47, coverImage: { large: '' } },
        { id: 101922,title: { english: 'Demon Slayer', romaji: 'Kimetsu no Yaiba' }, genres: ['Action', 'Adventure', 'Fantasy'], averageScore: 83, episodes: 55, coverImage: { large: '' } },
        { id: 9253,  title: { english: 'Steins;Gate', romaji: 'Steins;Gate' }, genres: ['Drama', 'Psychological', 'Sci-Fi'], averageScore: 91, episodes: 24, coverImage: { large: '' } },
        { id: 11061, title: { english: 'Hunter x Hunter', romaji: 'Hunter x Hunter (2011)' }, genres: ['Action', 'Adventure', 'Fantasy'], averageScore: 90, episodes: 148, coverImage: { large: '' } },
        { id: 5114,  title: { english: 'Fullmetal Alchemist: Brotherhood', romaji: 'Hagane no Renkinjutsushi: Fullmetal Alchemist' }, genres: ['Action', 'Adventure', 'Drama'], averageScore: 91, episodes: 64, coverImage: { large: '' } },
        { id: 21459, title: { english: 'My Hero Academia', romaji: 'Boku no Hero Academia' }, genres: ['Action', 'Adventure', 'Comedy'], averageScore: 79, episodes: 138, coverImage: { large: '' } },
        { id: 32281, title: { english: 'Your Name', romaji: 'Kimi no Na wa.' }, genres: ['Drama', 'Romance', 'Supernatural'], averageScore: 85, episodes: 1, coverImage: { large: '' } },
        { id: 19,    title: { english: 'Monster', romaji: 'Monster' }, genres: ['Drama', 'Horror', 'Mystery'], averageScore: 89, episodes: 74, coverImage: { large: '' } },
        { id: 154965,title: { english: 'Solo Leveling', romaji: 'Ore dake Level Up na Ken' }, genres: ['Action', 'Adventure', 'Fantasy'], averageScore: 84, episodes: 25, coverImage: { large: '' } },
        { id: 154587,title: { english: 'Frieren: Beyond Journey’s End', romaji: 'Sousou no Frieren' }, genres: ['Adventure', 'Drama', 'Fantasy'], averageScore: 93, episodes: 28, coverImage: { large: '' } },
        { id: 127230,title: { english: 'Chainsaw Man', romaji: 'Chainsaw Man' }, genres: ['Action', 'Drama', 'Horror'], averageScore: 84, episodes: 12, coverImage: { large: '' } },
        { id: 131516,title: { english: 'Hell’s Paradise', romaji: 'Jigokuraku' }, genres: ['Action', 'Adventure', 'Fantasy'], averageScore: 81, episodes: 13, coverImage: { large: '' } }
    ];

    function $(sel, parent) { return (parent || document).querySelector(sel); }
    function $$(sel, parent) { return Array.prototype.slice.call((parent || document).querySelectorAll(sel)); }

    function el(tag, className, text) {
        var node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function initials(name) {
        return String(name || '?').split(' ').map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase();
    }

    function saveLocal(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
    }
    function loadLocal(key) {
        try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; }
    }

    function getCurrentUser() {
        return loadLocal(USER_KEY);
    }

    function isSameUser(u, me) {
        if (!u || !me) return false;
        var uid = String(u._id || u.id || '').trim();
        var mid = String(me._id || me.id || '').trim();
        if (uid && mid && uid === mid) return true;
        var un = String(u.username || '').trim().toLowerCase();
        var mn = String(me.username || '').trim().toLowerCase();
        return Boolean(un && mn && un === mn);
    }

    var STATS_KEY = 'anemria-analytics';
    var USE_DEMO_SEED = true;

    var CATEGORIES = [
        { id: 'psych',   name: 'Psychological Thriller', fill: '',      seed: 92 },
        { id: 'fantasy', name: 'Dark Fantasy & Action',  fill: 'blue',  seed: 85 },
        { id: 'slice',   name: 'Slice of Life',          fill: 'green', seed: 70 },
        { id: 'scifi',   name: 'Sci-Fi & Mecha',         fill: 'pink',  seed: 60 }
    ];

    var MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var MONTH_SEEDS = [40, 65, 55, 85, 0];

    var GENRE_TO_CAT = {
        'Psychological': 'psych', 'Thriller': 'psych', 'Horror': 'psych', 'Mystery': 'psych',
        'Fantasy': 'fantasy', 'Action': 'fantasy', 'Supernatural': 'fantasy',
        'Slice of Life': 'slice', 'Drama': 'slice', 'Romance': 'slice', 'Comedy': 'slice',
        'Sci-Fi': 'scifi', 'Mecha': 'scifi'
    };

    function categoryFromGenres(genres) {
        for (var i = 0; i < (genres || []).length; i++) {
            if (GENRE_TO_CAT[genres[i]]) return GENRE_TO_CAT[genres[i]];
        }
        return null;
    }

    function monthKey(date) { return date.getFullYear() + '-' + (date.getMonth() + 1); }

    function formatCount(n) {
        return n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(n);
    }

    function loadStats() {
        return loadLocal(STATS_KEY) || { categories: {}, months: {} };
    }

    function track(categoryId) {
        var stats = loadStats();
        if (categoryId) stats.categories[categoryId] = (stats.categories[categoryId] || 0) + 1;
        var key = monthKey(new Date());
        stats.months[key] = (stats.months[key] || 0) + 1;
        saveLocal(STATS_KEY, stats);
        renderCharts();
    }

    function renderCharts() {
        var stats = loadStats();

        var barCard = $('.bar-chart');
        if (barCard) {
            var counts = CATEGORIES.map(function (c) {
                return (stats.categories[c.id] || 0) + (USE_DEMO_SEED ? c.seed : 0);
            });
            var maxCount = Math.max.apply(null, counts.concat([1]));

            $$('.bar-row', barCard).forEach(function (row) { row.remove(); });

            CATEGORIES.forEach(function (cat, i) {
                var percent = Math.round((counts[i] / maxCount) * 100);

                var row = el('div', 'bar-row');
                var label = el('div', 'bar-label');
                label.appendChild(el('span', '', cat.name));
                label.appendChild(el('b', '', percent + '%'));

                var barTrack = el('div', 'bar-track');
                var fill = el('div', 'bar-fill' + (cat.fill ? ' ' + cat.fill : ''));
                fill.style.setProperty('--value', percent);
                barTrack.appendChild(fill);

                row.appendChild(label);
                row.appendChild(barTrack);
                barCard.appendChild(row);
            });
        }

        var colChart = $('.column-chart');
        if (colChart) {
            var now = new Date();
            var months = [];
            for (var i = 4; i >= 0; i--) {
                var d = new Date(now.getFullYear(), now.getMonth() - i, 1);
                var value = (stats.months[monthKey(d)] || 0) + (USE_DEMO_SEED ? MONTH_SEEDS[4 - i] : 0);
                months.push({ label: MONTH_NAMES[d.getMonth()], value: value });
            }
            var maxMonth = Math.max.apply(null, months.map(function (m) { return m.value; }).concat([1]));

            colChart.innerHTML = '';
            months.forEach(function (m) {
                var col = el('div', 'column');
                col.style.setProperty('--value', Math.max(4, Math.round((m.value / maxMonth) * 100)));
                col.setAttribute('data-label', m.label);
                col.setAttribute('data-value', formatCount(m.value));
                colChart.appendChild(col);
            });
        }
    }

    renderCharts();

    function anilist(query, variables) {
        return fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({ query: query, variables: variables })
        })
        .then(function (res) {
            if (!res.ok) throw new Error('API error ' + res.status);
            return res.json();
        })
        .then(function (json) {
            if (json.errors) throw new Error(json.errors[0].message);
            return json.data;
        });
    }

    var voiceGrid = $('#voices .voice-grid');
    var voiceIntro = $('#voices .section-intro');
    var defaultVoiceHTML = voiceGrid ? voiceGrid.innerHTML : '';
    var defaultIntroText = voiceIntro ? voiceIntro.textContent : '';

    var VOICE_QUERY =
        'query ($id: Int) {' +
        '  Media(id: $id, type: ANIME) {' +
        '    title { romaji english }' +
        '    characters(perPage: 8, sort: [ROLE, RELEVANCE]) {' +
        '      edges {' +
        '        node { name { full } }' +
        '        voiceActors(language: JAPANESE) { name { full } image { medium } }' +
        '      }' +
        '    }' +
        '  }' +
        '}';

    function makeVoiceCard(actorName, imageUrl, characterName, animeTitle) {
        var card = el('div', 'voice-card');

        var avatar = el('div', 'voice-avatar');
        if (imageUrl) {
            var img = document.createElement('img');
            img.src = imageUrl;
            img.alt = actorName;
            img.loading = 'lazy';
            img.onerror = function () { img.remove(); avatar.textContent = initials(actorName); };
            avatar.appendChild(img);
        } else {
            avatar.textContent = initials(actorName);
        }
        card.appendChild(avatar);

        card.appendChild(el('h3', '', actorName));

        var p = document.createElement('p');
        p.appendChild(document.createTextNode('Voice of '));
        p.appendChild(el('strong', '', characterName));
        p.appendChild(document.createElement('br'));
        p.appendChild(document.createTextNode(animeTitle + ' (Japanese)'));
        card.appendChild(p);

        return card;
    }

    function loadVoices(animeId) {
        if (!voiceGrid) return;
        anilist(VOICE_QUERY, { id: animeId })
            .then(function (data) {
                var media = data.Media;
                var title = media.title.english || media.title.romaji;
                var cards = [];

                media.characters.edges.forEach(function (edge) {
                    var actor = edge.voiceActors[0];
                    if (!actor) return;
                    cards.push(makeVoiceCard(actor.name.full, actor.image && actor.image.medium, edge.node.name.full, title));
                });

                if (!cards.length) return;
                voiceGrid.innerHTML = '';
                cards.slice(0, 8).forEach(function (c) { voiceGrid.appendChild(c); });
                if (voiceIntro) voiceIntro.textContent = 'Voice actors (seiyuu) of "' + title + '"';
            })
            .catch(function () {
                voiceGrid.innerHTML = defaultVoiceHTML;
                if (voiceIntro) voiceIntro.textContent = defaultIntroText;
            });
    }

    /* ===== Live Suggestion Styles ===== */
    (function injectSuggestStyle() {
        if (document.getElementById('anemriaSuggestStyle')) return;
        var st = document.createElement('style');
        st.id = 'anemriaSuggestStyle';
        st.textContent =
            '.anemria-suggest-box{position:absolute;top:calc(100% + 6px);left:0;right:0;z-index:999;' +
            'background:#17132b;border:1px solid rgba(255,255,255,0.16);border-radius:12px;' +
            'box-shadow:0 14px 32px rgba(0,0,0,0.45);max-height:320px;overflow-y:auto;text-align:left;}' +
            '.anemria-suggest-item{display:flex;align-items:center;gap:10px;padding:9px 12px;cursor:pointer;' +
            'border-bottom:1px solid rgba(255,255,255,0.06);color:#fff;font-size:13px;}' +
            '.anemria-suggest-item:last-child{border-bottom:none;}' +
            '.anemria-suggest-item:hover,.anemria-suggest-item.active{background:rgba(124,92,255,0.28);}' +
            '.anemria-suggest-thumb{width:34px;height:46px;border-radius:6px;object-fit:cover;flex-shrink:0;' +
            'background:rgba(255,255,255,0.08);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;}' +
            '.anemria-suggest-meta{display:flex;flex-direction:column;min-width:0;flex:1;}' +
            '.anemria-suggest-title{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
            '.anemria-suggest-sub{font-size:11px;opacity:0.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
            '.anemria-suggest-empty{padding:10px 12px;font-size:12px;opacity:0.8;color:#fff;}';
        document.head.appendChild(st);
    })();

    var searchInput = $('#searchInput');
    var searchBtn = $('#searchBtn');
    var heroSection = $('#home');

    var GENRE_MAP = {
        'thriller': 'Thriller',
        'psychological': 'Psychological',
        'fantasy': 'Fantasy',
        'action': 'Action',
        'slice of life': 'Slice of Life',
        'drama': 'Drama',
        'sci-fi': 'Sci-Fi',
        'scifi': 'Sci-Fi',
        'mecha': 'Mecha'
    };

    var SEARCH_QUERY =
        'query ($search: String, $genre: String, $page: Int, $sort: [MediaSort]) {' +
        '  Page(page: $page, perPage: 24) {' +
        '    pageInfo { hasNextPage }' +
        '    media(search: $search, genre: $genre, type: ANIME, sort: $sort, isAdult: false) {' +
        '      id' +
        '      title { romaji english }' +
        '      synonyms' +
        '      coverImage { large }' +
        '      genres' +
        '      averageScore' +
        '      episodes' +
        '    }' +
        '  }' +
        '}';

    function fetchPage(vars) {
        return anilist(SEARCH_QUERY, vars).then(function (data) { return data.Page; });
    }

    var resultsSection = null;
    var resultsGrid = null;
    var resultsTitle = null;

    function ensureResultsSection() {
        if (resultsSection) return;
        resultsSection = el('section', 'section-base accent-blue');
        resultsSection.id = 'searchResults';

        var container = el('div', 'container');
        resultsTitle = el('h2', '', 'Search Results');
        container.appendChild(resultsTitle);
        resultsGrid = el('div', 'voice-grid');
        container.appendChild(resultsGrid);
        resultsSection.appendChild(container);

        if (heroSection && heroSection.parentNode) {
            heroSection.parentNode.insertBefore(resultsSection, heroSection.nextSibling);
        }
    }

    function makeAnimeCard(anime) {
        var title = anime.title.english || anime.title.romaji;
        var card = el('div', 'voice-card');

        var avatar = el('div', 'voice-avatar');
        if (anime.coverImage && anime.coverImage.large) {
            var img = document.createElement('img');
            img.src = anime.coverImage.large;
            img.alt = title;
            img.loading = 'lazy';
            img.onerror = function () { img.remove(); avatar.textContent = initials(title); };
            avatar.appendChild(img);
        } else {
            avatar.textContent = initials(title);
        }
        card.appendChild(avatar);

        card.appendChild(el('h3', '', title));

        var score = anime.averageScore ? anime.averageScore + '/100' : 'N/A';
        var eps = anime.episodes ? anime.episodes + ' episodes' : 'Ongoing / unknown';
        var p = document.createElement('p');
        p.appendChild(document.createTextNode(anime.genres.slice(0, 3).join(' • ')));
        p.appendChild(document.createElement('br'));
        p.appendChild(document.createTextNode('Score: ' + score + ' • ' + eps));
        card.appendChild(p);

        var btn = el('button', 'btn small', 'See Voice Actors');
        btn.type = 'button';
        btn.style.marginTop = '14px';
        btn.addEventListener('click', function () {
            track(categoryFromGenres(anime.genres));
            loadVoices(anime.id);
            var voices = $('#voices');
            if (voices) voices.scrollIntoView({ behavior: 'smooth' });
        });
        card.appendChild(btn);

        return card;
    }

    function normalize(s) {
        return String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    }

    function distance(a, b) {
        var row = [], i, j;
        for (j = 0; j <= b.length; j++) row[j] = j;
        for (i = 1; i <= a.length; i++) {
            var prev = row[0];
            row[0] = i;
            for (j = 1; j <= b.length; j++) {
                var temp = row[j];
                row[j] = Math.min(
                    row[j] + 1,
                    row[j - 1] + 1,
                    prev + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1)
                );
                prev = temp;
            }
        }
        return row[b.length];
    }

    function matchScore(query, anime) {
        var names = [anime.title.english, anime.title.romaji].concat(anime.synonyms || []);
        var best = Infinity;
        names.forEach(function (name) {
            if (!name) return;
            var n = normalize(name);
            var d1 = distance(query, n);
            var d2 = distance(query, n.slice(0, query.length));
            best = Math.min(best, d1, d2);
        });
        return best;
    }

    function smartSearch(text) {
        var q = normalize(text);

        return fetchPage({ search: q, page: 1, sort: ['SEARCH_MATCH'] }).then(function (page) {
            if (page.media.length) return page.media;

            var tries = q.split(' ').filter(function (w) { return w.length >= 3; });
            [4, 5, 6].forEach(function (n) { if (q.length > n) tries.push(q.slice(0, n)); });

            return Promise.all(tries.map(function (t) {
                return fetchPage({ search: t, page: 1, sort: ['SEARCH_MATCH'] })
                    .then(function (p) { return p.media; })
                    .catch(function () { return []; });
            })).then(function (lists) {
                var seen = {}, merged = [];
                lists.forEach(function (list) {
                    list.forEach(function (a) {
                        if (!seen[a.id]) { seen[a.id] = true; merged.push(a); }
                    });
                });
                merged.sort(function (a, b) { return matchScore(q, a) - matchScore(q, b); });
                return merged.slice(0, 12);
            });
        });
    }

    function fallbackFilter(rawText) {
        var qLower = String(rawText || '').trim().toLowerCase();
        return FALLBACK_ANIME.filter(function (a) {
            var hay = ((a.title.english || '') + ' ' + (a.title.romaji || '') + ' ' + (a.genres || []).join(' ')).toLowerCase();
            return hay.indexOf(qLower) !== -1;
        });
    }

    function renderSearchResultsList(list, rawText, genre) {
        resultsGrid.innerHTML = '';
        if (!list.length) {
            resultsGrid.appendChild(el('p', 'section-intro', 'No anime found. Try a different name.'));
            return;
        }
        list.slice(0, 16).forEach(function (a) { resultsGrid.appendChild(makeAnimeCard(a)); });
        track(genre ? categoryFromGenres([genre]) : categoryFromGenres(list[0].genres));
    }

    function runSearch(rawText, preloadedAnime) {
        var text = (rawText || '').trim();
        if (!text) {
            if (searchInput) searchInput.focus();
            return;
        }

        ensureResultsSection();
        resultsTitle.textContent = 'Results for "' + text + '"';
        resultsGrid.innerHTML = '';
        resultsSection.scrollIntoView({ behavior: 'smooth' });

        var genre = GENRE_MAP[text.toLowerCase()];

        if (Array.isArray(preloadedAnime) && preloadedAnime.length) {
            renderSearchResultsList(preloadedAnime, text, genre);
            return;
        }

        resultsGrid.appendChild(el('p', 'section-intro', 'Searching...'));

        var request = genre
            ? fetchPage({ genre: genre, page: 1, sort: ['POPULARITY_DESC'] }).then(function (p) { return p.media; })
            : smartSearch(text);

        request
            .then(function (list) {
                renderSearchResultsList(list, text, genre);
            })
            .catch(function () {
                var matches = fallbackFilter(text);
                renderSearchResultsList(matches.length ? matches : FALLBACK_ANIME, text, genre);
            });
    }

    /* ===== Live Suggestions Dropdown on #searchInput ===== */
    var suggestBox = null;
    var suggestDebounce = null;
    var suggestToken = 0;
    var suggestActiveIdx = -1;
    var currentSuggestions = [];

    function hideSuggestions() {
        if (suggestBox) suggestBox.hidden = true;
        suggestActiveIdx = -1;
    }

    function ensureSuggestBox() {
        if (!searchInput) return null;
        if (!suggestBox) {
            var parent = searchInput.parentElement;
            if (parent && getComputedStyle(parent).position === 'static') {
                parent.style.position = 'relative';
            }
            suggestBox = el('div', 'anemria-suggest-box');
            suggestBox.hidden = true;
            if (parent) parent.appendChild(suggestBox);
        }
        return suggestBox;
    }

    function renderSuggestions(items, rawText) {
        var box = ensureSuggestBox();
        if (!box) return;
        currentSuggestions = items.slice(0, 7);
        suggestActiveIdx = -1;
        box.innerHTML = '';

        if (!currentSuggestions.length) {
            var fb = fallbackFilter(rawText).slice(0, 5);
            if (!fb.length) {
                box.appendChild(el('div', 'anemria-suggest-empty', 'No matching anime suggestions'));
                box.hidden = false;
                return;
            }
            currentSuggestions = fb;
        }

        currentSuggestions.forEach(function (anime, idx) {
            var title = anime.title.english || anime.title.romaji;
            var romaji = anime.title.romaji && anime.title.romaji.toLowerCase() !== title.toLowerCase() ? anime.title.romaji : '';
            var sub = [romaji, (anime.genres || []).slice(0, 2).join(', '), anime.averageScore ? '★ ' + (anime.averageScore / 10).toFixed(1) : ''].filter(Boolean).join(' · ');

            var row = el('div', 'anemria-suggest-item');
            row.setAttribute('role', 'option');

            var thumb = el('div', 'anemria-suggest-thumb');
            if (anime.coverImage && anime.coverImage.large) {
                var im = document.createElement('img');
                im.src = anime.coverImage.large;
                im.alt = title;
                im.style.cssText = 'width:100%;height:100%;object-fit:cover;border-radius:6px;';
                im.onerror = function () { im.remove(); thumb.textContent = initials(title); };
                thumb.appendChild(im);
            } else {
                thumb.textContent = initials(title);
            }

            var meta = el('div', 'anemria-suggest-meta');
            meta.appendChild(el('span', 'anemria-suggest-title', title));
            meta.appendChild(el('span', 'anemria-suggest-sub', sub));

            row.appendChild(thumb);
            row.appendChild(meta);

            row.addEventListener('mousedown', function (e) {
                e.preventDefault();
                searchInput.value = title;
                hideSuggestions();
                runSearch(title, [anime]);
            });

            row.addEventListener('mouseenter', function () {
                suggestActiveIdx = idx;
                highlightSuggestion();
            });

            box.appendChild(row);
        });

        box.hidden = false;
    }

    function highlightSuggestion() {
        if (!suggestBox) return;
        var rows = $$('.anemria-suggest-item', suggestBox);
        rows.forEach(function (r, i) {
            r.classList.toggle('active', i === suggestActiveIdx);
        });
    }

    function fetchLiveSuggestions(rawText) {
        var q = String(rawText || '').trim();
        var qLower = q.toLowerCase();
        if (!qLower) {
            hideSuggestions();
            return;
        }

        var localMatches = fallbackFilter(qLower);
        if (GENRE_MAP[qLower]) {
            fetchPage({ genre: GENRE_MAP[qLower], page: 1, sort: ['POPULARITY_DESC'] })
                .then(function (p) { renderSuggestions((p && p.media) || localMatches, q); })
                .catch(function () { renderSuggestions(localMatches, q); });
            return;
        }

        var token = ++suggestToken;
        renderSuggestions(localMatches, q);

        if (q.length >= 2) {
            fetchPage({ search: qLower, page: 1, sort: ['SEARCH_MATCH'] })
                .then(function (p) {
                    if (token !== suggestToken) return;
                    var apiList = (p && Array.isArray(p.media)) ? p.media : [];
                    var merged = [];
                    var seen = {};
                    apiList.concat(localMatches).forEach(function (item) {
                        var key = item.id || (item.title.english || item.title.romaji).toLowerCase();
                        if (!seen[key]) { seen[key] = true; merged.push(item); }
                    });
                    renderSuggestions(merged, q);
                })
                .catch(function () {});
        }
    }

    if (searchBtn) {
        searchBtn.addEventListener('click', function () {
            hideSuggestions();
            runSearch(searchInput ? searchInput.value : '');
        });
    }

    if (searchInput) {
        searchInput.addEventListener('input', function () {
            clearTimeout(suggestDebounce);
            var val = searchInput.value;
            if (!val.trim()) {
                suggestToken++;
                hideSuggestions();
                return;
            }
            suggestDebounce = setTimeout(function () {
                fetchLiveSuggestions(val);
            }, 220);
        });

        searchInput.addEventListener('focus', function () {
            if (searchInput.value.trim()) fetchLiveSuggestions(searchInput.value);
        });

        searchInput.addEventListener('keydown', function (e) {
            var rows = suggestBox && !suggestBox.hidden ? $$('.anemria-suggest-item', suggestBox) : [];
            if (e.key === 'ArrowDown' && rows.length) {
                e.preventDefault();
                suggestActiveIdx = (suggestActiveIdx + 1) % rows.length;
                highlightSuggestion();
            } else if (e.key === 'ArrowUp' && rows.length) {
                e.preventDefault();
                suggestActiveIdx = (suggestActiveIdx - 1 + rows.length) % rows.length;
                highlightSuggestion();
            } else if (e.key === 'Escape') {
                hideSuggestions();
            } else if (e.key === 'Enter') {
                if (suggestActiveIdx >= 0 && currentSuggestions[suggestActiveIdx]) {
                    e.preventDefault();
                    var picked = currentSuggestions[suggestActiveIdx];
                    var pickedTitle = picked.title.english || picked.title.romaji;
                    searchInput.value = pickedTitle;
                    hideSuggestions();
                    runSearch(pickedTitle, [picked]);
                } else {
                    hideSuggestions();
                    runSearch(searchInput.value);
                }
            }
        });

        document.addEventListener('click', function (e) {
            if (suggestBox && !suggestBox.contains(e.target) && e.target !== searchInput) {
                hideSuggestions();
            }
        });
    }

    var CATEGORY_GENRES = ['Psychological', 'Fantasy', 'Slice of Life', 'Sci-Fi'];
    $$('.category-grid li').forEach(function (li, i) {
        li.style.cursor = 'pointer';
        li.setAttribute('tabindex', '0');
        li.setAttribute('role', 'button');
        function go() {
            if (searchInput) searchInput.value = CATEGORY_GENRES[i];
            hideSuggestions();
            runSearch(CATEGORY_GENRES[i]);
        }
        li.addEventListener('click', go);
        li.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
        });
    });

    var browseGrid = $('#browseGrid');
    var loadMoreBtn = $('#loadMoreBtn');
    var browsePage = 0;

    function renderBrowse(items) {
        if (!browseGrid) return;
        browseGrid.innerHTML = '';
        items.slice(0, 12).forEach(function (a) { browseGrid.appendChild(makeAnimeCard(a)); });
    }

    renderBrowse(FALLBACK_ANIME);

    function loadBrowse() {
        if (!browseGrid || !loadMoreBtn) return;
        browsePage++;
        loadMoreBtn.disabled = true;
        loadMoreBtn.textContent = 'Loading...';

        fetchPage({ page: browsePage, sort: ['POPULARITY_DESC'] })
            .then(function (page) {
                var items = (page && Array.isArray(page.media)) ? page.media.slice(0, 12) : [];
                renderBrowse(items.length ? items : FALLBACK_ANIME);
                loadMoreBtn.disabled = false;
                loadMoreBtn.textContent = 'Load More';
                if (page && page.pageInfo && page.pageInfo.hasNextPage === false) {
                    loadMoreBtn.style.display = 'none';
                }
            })
            .catch(function () {
                renderBrowse(FALLBACK_ANIME);
                loadMoreBtn.disabled = false;
                loadMoreBtn.textContent = 'Load More';
            });
    }

    if (loadMoreBtn) loadMoreBtn.addEventListener('click', loadBrowse);
    loadBrowse();

    var langButtons = $$('.lang-btn');
    var langNote = $('.subtitle-panel .note');
    var langNotes = {
        en: 'English subtitles selected. Official videos usually have English captions.',
        ur: 'Urdu selected. Urdu captions are only available on some videos, so check the YouTube settings.',
        hi: 'Hindi and other subtitles are available through YouTube\'s built-in caption settings on supported videos.'
    };

    langButtons.forEach(function (btn) {
        btn.addEventListener('click', function () {
            langButtons.forEach(function (b) { b.classList.remove('active'); });
            btn.classList.add('active');
            if (langNote) langNote.textContent = langNotes[btn.getAttribute('data-lang')] || '';
        });
    });

    var COMMUNITY_KEY = 'anemria_community_v1';
    var ROTATE_MS = 8000;

    var FALLBACK_POLLS = [
        { id: 's0', type: 'Shonen',  q: 'Best shonen of all time?', opts: ['One Piece', 'Naruto', 'Bleach', 'Dragon Ball'], votes: {} },
        { id: 's1', type: 'Romance', q: 'Best romance anime?', opts: ['Your Name', 'Toradora!', 'Kaguya-sama: Love Is War', 'Horimiya'], votes: {} },
        { id: 's3', type: 'Sci-Fi',  q: 'Best sci-fi anime?', opts: ['Steins;Gate', 'Cowboy Bebop', 'Psycho-Pass', 'Ghost in the Shell'], votes: {} }
    ];

    var homePollId = null;
    var homePollTimer = null;

    function getCommunityPolls() {
        var db = loadLocal(COMMUNITY_KEY);
        return (db && db.polls && db.polls.length) ? db.polls : FALLBACK_POLLS;
    }

    function pickRandomPoll(polls) {
        var pool = polls.filter(function (p) { return p.id !== homePollId; });
        if (!pool.length) pool = polls;
        return pool[Math.floor(Math.random() * pool.length)];
    }

    function renderHomePoll() {
        var card = $('#homePoll');
        if (!card) return;

        card.classList.add('is-fading');
        setTimeout(function () {
            drawHomePoll();
            card.classList.remove('is-fading');
        }, 300);
    }

    function drawHomePoll() {
        var poll = pickRandomPoll(getCommunityPolls());
        homePollId = poll.id;

        var link = 'community.html#poll=' + encodeURIComponent(poll.id);
        var voters = Object.keys(poll.votes || {});
        var total = voters.length;

        if ($('#homePollTag')) $('#homePollTag').textContent = poll.type;
        if ($('#homePollQ')) $('#homePollQ').textContent = poll.q;

        var box = $('#homePollOpts');
        if (box) {
            box.innerHTML = '';
            poll.opts.forEach(function (text, i) {
                var count = voters.filter(function (u) { return poll.votes[u] === i; }).length;
                var percent = total ? Math.round((count / total) * 100) : 0;

                var row = el('a', 'poll-option poll-link');
                row.href = link;
                var top = el('div', 'bar-label');
                top.appendChild(el('span', '', text));
                top.appendChild(el('b', '', percent + '%'));
                var barTrack = el('div', 'bar-track');
                var fill = el('div', 'bar-fill');
                fill.style.setProperty('--value', percent);
                barTrack.appendChild(fill);
                row.appendChild(top);
                row.appendChild(barTrack);
                box.appendChild(row);
            });
        }

        if ($('#homePollMeta')) {
            $('#homePollMeta').textContent = total + (total === 1 ? ' vote' : ' votes') + ' • Log in to vote in the Community Hub';
        }
        if ($('#homePollGo')) $('#homePollGo').href = link;
    }

    function startHomePoll() {
        var card = $('#homePoll');
        if (!card) return;
        renderHomePoll();
        homePollTimer = setInterval(renderHomePoll, ROTATE_MS);

        card.addEventListener('mouseenter', function () { clearInterval(homePollTimer); });
        card.addEventListener('mouseleave', function () {
            clearInterval(homePollTimer);
            homePollTimer = setInterval(renderHomePoll, ROTATE_MS);
        });
    }
    startHomePoll();

    var chatWindow = $('#chatWindow');
    var chatInput = $('#chatInput');
    var chatSend = $('#chatSend');
    var chatTitle = $('#chatTitle');

    var CHAT_CHARS = [
        { id: 'light',  name: 'Light Yagami',     hi: 'Hello, I’m Light Yagami. What’s on your mind today?' },
        { id: 'naruto', name: 'Naruto Uzumaki',   hi: 'Hey! I’m Naruto Uzumaki, future Hokage! What’s up, my friend?' },
        { id: 'luffy',  name: 'Monkey D. Luffy',  hi: 'Shishishi! I’m Luffy, and I’m gonna be King of the Pirates! Wanna join my crew?' },
        { id: 'levi',   name: 'Levi Ackerman',    hi: 'I’m Levi. Make it quick. What do you want?' },
        { id: 'gojo',   name: 'Satoru Gojo',      hi: 'Yo! I’m Satoru Gojo, the strongest. What can I do for you today?' }
    ];

    var chatChar = CHAT_CHARS[Math.floor(Math.random() * CHAT_CHARS.length)];

    if (chatWindow && chatInput && chatSend) {
        if (chatTitle) chatTitle.textContent = 'Chat with ' + chatChar.name;
        chatWindow.appendChild(el('div', 'msg bot', chatChar.hi));

        function goToChat() {
            var text = chatInput.value.trim();
            if (!text) return;
            window.location.href = 'anime-chat.html?char=' + encodeURIComponent(chatChar.id) +
                                   '&msg=' + encodeURIComponent(text);
        }

        chatSend.addEventListener('click', goToChat);
        chatInput.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') goToChat();
        });
    }

    var FAN_ROTATE_MS = 4500;
    var existingFans = [];
    var activeFanIdx = 0;
    var fanRotateTimer = null;

    function fillAvatar(node, name, dp) {
        node.textContent = '';
        if (dp) {
            var im = document.createElement('img');
            im.src = dp;
            im.alt = name || '';
            im.style.cssText = 'width:100%;height:100%;border-radius:50%;object-fit:cover;';
            node.appendChild(im);
        } else {
            node.textContent = (name || '?').charAt(0).toUpperCase();
        }
    }

    function renderSingleFan() {
        var grid = $('#fansGrid');
        if (!grid) return;

        var me = getCurrentUser();
        var filtered = existingFans.filter(function (u) { return !isSameUser(u, me); });

        grid.innerHTML = '';
        if (!filtered.length) {
            grid.appendChild(el('p', 'section-intro', me
                ? 'No other existing users found right now.'
                : 'Log in to see existing community members.'));
            return;
        }

        if (activeFanIdx >= filtered.length) activeFanIdx = 0;
        var f = filtered[activeFanIdx];
        var uid = String(f._id || f.id || '');
        var name = f.username || 'Member';
        var anime = f.favoriteAnime || f.bio || 'Anime';

        var card = el('div', 'user-card');
        card.style.cssText = 'max-width:520px;width:100%;margin:0 auto;';

        var av = el('div', 'user-avatar');
        fillAvatar(av, name, f.profilePicture || '');
        card.appendChild(av);
        card.appendChild(el('h3', '', name));

        var p = document.createElement('p');
        p.appendChild(el('span', 'status online'));
        p.appendChild(document.createTextNode(' Loves ' + anime));
        card.appendChild(p);

        var btn = el('button', 'btn small', 'Send Request');
        btn.type = 'button';
        btn.addEventListener('click', function () {
            if (uid) {
                sessionStorage.setItem(PENDING_KEY, JSON.stringify({ to: uid, anime: anime }));
            }
            location.href = 'community.html#friends';
        });

        card.appendChild(btn);
        grid.appendChild(card);
    }

    function startFanRotation() {
        clearInterval(fanRotateTimer);
        fanRotateTimer = setInterval(function () {
            var me = getCurrentUser();
            var filtered = existingFans.filter(function (u) { return !isSameUser(u, me); });
            if (filtered.length <= 1) return;
            activeFanIdx = (activeFanIdx + 1) % filtered.length;
            renderSingleFan();
        }, FAN_ROTATE_MS);
    }

    function loadExistingFans() {
        var grid = $('#fansGrid');
        if (!grid) return;

        var token = null;
        try { token = localStorage.getItem(TOKEN_KEY); } catch (e) {}

        if (!token || typeof apiRequest !== 'function') {
            existingFans = [];
            renderSingleFan();
            return;
        }

        apiRequest('/friends/discover')
            .then(function (res) {
                var list = (res && Array.isArray(res.users)) ? res.users : [];
                existingFans = list.filter(function (u) {
                    return u && (u._id || u.id) && u.username;
                });
                renderSingleFan();
                startFanRotation();
            })
            .catch(function () {
                existingFans = [];
                renderSingleFan();
            });
    }

    loadExistingFans();
    window.addEventListener('storage', function () {
        renderSingleFan();
    });

    (function () {
        var box = $('#profileBox');
        var me = getCurrentUser();
        if (!box || !me) return;
        fillAvatar($('#hdAv'), me.username, me.profilePicture || '');
        if ($('#hdName')) $('#hdName').textContent = me.username;
        box.hidden = false;
    })();

    if (voiceGrid) {
        anilist(
            'query { Media(search: "Death Note", type: ANIME) { id } }'
        ).then(function (data) {
            loadVoices(data.Media.id);
        }).catch(function () {
            voiceGrid.innerHTML = defaultVoiceHTML;
            if (voiceIntro) voiceIntro.textContent = defaultIntroText;
        });
    }

    var SPOT_QUERY =
        'query ($page: Int) {' +
        '  Page(page: $page, perPage: 4) {' +
        '    media(type: ANIME, sort: POPULARITY_DESC, isAdult: false) {' +
        '      id title { romaji english } coverImage { large } genres averageScore' +
        '    }' +
        '  }' +
        '}';

    function renderSpotlight(items) {
        var grid = $('#spotlightGrid');
        if (!grid) return;
        grid.innerHTML = '';
        items.slice(0, 4).forEach(function (a) {
            var title = a.title.english || a.title.romaji;
            var card = el('div', 'voice-card spot-card');

            var av = el('div', 'voice-avatar');
            if (a.coverImage && a.coverImage.large) {
                var img = document.createElement('img');
                img.src = a.coverImage.large; img.alt = title; img.loading = 'lazy';
                img.onerror = function () { img.remove(); av.textContent = initials(title); };
                av.appendChild(img);
            } else {
                av.textContent = initials(title);
            }
            card.appendChild(av);
            card.appendChild(el('h3', '', title));
            card.appendChild(el('p', '', a.genres.slice(0, 3).join(' • ') +
                (a.averageScore ? ' • ' + a.averageScore + '/100' : '')));

            var link = el('a', 'btn small', 'Read Story');
            link.href = 'anime-list.html#story=anime-' + a.id;
            card.appendChild(link);

            var watch = el('a', 'btn small', 'Watch Trailer');
            watch.href = 'watch.html#watch=anime-' + a.id;
            card.appendChild(watch);

            av.style.cursor = 'pointer';
            av.addEventListener('click', function () {
                location.href = 'watch.html#watch=anime-' + a.id;
            });
            grid.appendChild(card);
        });
    }

    renderSpotlight(FALLBACK_ANIME.slice(0, 4));

    function loadSpotlight() {
        var grid = $('#spotlightGrid');
        if (!grid) return;

        var randomPage = Math.floor(Math.random() * 100) + 1;
        anilist(SPOT_QUERY, { page: randomPage }).then(function (data) {
            var items = (data && data.Page && Array.isArray(data.Page.media)) ? data.Page.media : [];
            renderSpotlight(items.length ? items : FALLBACK_ANIME.slice(0, 4));
        }).catch(function () {
            renderSpotlight(FALLBACK_ANIME.slice(0, 4));
        });
    }

    var shuffleBtn = $('#spotlightShuffle');
    if (shuffleBtn) shuffleBtn.addEventListener('click', loadSpotlight);
    loadSpotlight();
});