// ============================================
// SS TOOLS HUB - SHARED SITE SCRIPT
// Visitor tracking + design polish
// Loaded on every page (after tools-data.js)
// ============================================

// --------------------------------------------
// 1) VISITOR COUNTER (LibreCounter)
// Free, no signup, privacy-friendly (no cookies).
// Every page shows a live counter badge in the footer.
// Full dashboard: https://librecounter.org/sstoolshub.in/show
// Owner stats page on this site: stats.html
// --------------------------------------------
function initVisitorCounter() {
    // Footer badge already counts. If a page has no badge (e.g. success page),
    // add a hidden counting pixel so the visit is still recorded.
    if (document.querySelector('img[data-lc]')) return;
    const img = document.createElement('img');
    img.src = 'https://librecounter.org/counter.svg';
    img.alt = '';
    img.setAttribute('data-lc', '1');
    img.referrerPolicy = 'unsafe-url';
    img.style.display = 'none';
    document.body.appendChild(img);
}

// --------------------------------------------
// 2) GOOGLE ANALYTICS 4 (optional, ready to go)
// Create a free account at https://analytics.google.com
// Admin -> Data Streams -> Web -> copy the "G-XXXXXXXXXX" ID
// and paste it between the quotes below. Everything else is wired.
// --------------------------------------------
const GA_MEASUREMENT_ID = "";

function initAnalytics() {
    if (!GA_MEASUREMENT_ID || !/^G-[A-Z0-9]{6,}$/.test(GA_MEASUREMENT_ID)) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA_MEASUREMENT_ID);
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_MEASUREMENT_ID;
    document.head.appendChild(s);
}

// Track events (used by the wrappers below; silent if GA not configured)
window.trackEvent = function (name, params) {
    try { if (window.gtag) window.gtag('event', name, params || {}); } catch (e) { /* ignore */ }
};

// Wire key store actions to analytics without touching tools-data.js
function hookCommerceEvents() {
    const hooks = {
        addToCart: 'add_to_cart',
        buyNowWhatsApp: 'begin_checkout',
        applyCoupon: 'select_promotion'
    };
    Object.keys(hooks).forEach(fn => {
        if (typeof window[fn] !== 'function' || window[fn].__tracked) return;
        const orig = window[fn];
        window[fn] = function () {
            window.trackEvent(hooks[fn], { item_id: arguments[0], currency: 'INR' });
            return orig.apply(this, arguments);
        };
        window[fn].__tracked = true;
    });
}

// --------------------------------------------
// 3) SCROLL REVEAL ANIMATIONS
// Content is only hidden when JS is active (.js class),
// so the site stays fully readable if JS ever fails.
// --------------------------------------------
function autoMarkReveal() {
    const groups = [
        '.tools-page-header .container > *',
        'section:not(.hero) .container > *',
        '.footer-col',
        '.footer-bottom'
    ];
    const seen = new Set();
    groups.forEach(sel => {
        document.querySelectorAll(sel).forEach(el => {
            if (seen.has(el) || el.classList.contains('reveal')) return;
            seen.add(el);
            el.classList.add('reveal');
            // stagger siblings for a cascade effect
            const siblings = [...el.parentElement.children].filter(c => c.classList.contains('reveal'));
            const idx = siblings.indexOf(el);
            el.style.transitionDelay = Math.min(idx * 70, 420) + 'ms';
        });
    });
}

function initReveal() {
    const show = el => el.classList.add('in-view');
    const targets = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window) ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        targets.forEach(show);
        return;
    }
    const io = new IntersectionObserver((entries) => {
        entries.forEach(e => { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } });
    }, { threshold: 0.1, rootMargin: '0px 0px -30px 0px' });
    targets.forEach(el => io.observe(el));
}

// --------------------------------------------
// 4) TOOL CARD 3D TILT (desktop only)
// --------------------------------------------
function initTilt() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let active = null;
    document.addEventListener('mousemove', (e) => {
        if (!e.target.closest) return;
        const card = e.target.closest('.tool-card');
        if (card !== active) {
            if (active) {
                active.style.transition = 'transform .45s ease';
                active.style.transform = '';
            }
            active = card;
        }
        if (!card) return;
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        card.style.transition = 'transform .12s ease-out';
        card.style.transform =
            'perspective(900px) rotateX(' + (-py * 5).toFixed(2) + 'deg) rotateY(' +
            (px * 7).toFixed(2) + 'deg) translateY(-6px)';
    }, { passive: true });
    document.addEventListener('mouseleave', () => {
        if (active) { active.style.transition = 'transform .45s ease'; active.style.transform = ''; active = null; }
    });
}

// --------------------------------------------
// 5) STAGGERED CARD ANIMATION on filter / search / load
// --------------------------------------------
function staggerGrid(container) {
    if (!container) return;
    const cards = container.querySelectorAll('.tool-card, .blog-card');
    let i = 0;
    cards.forEach(c => {
        if (c.style.display === 'none') return;
        c.style.animation = 'none';
        void c.offsetWidth; // reflow to restart animation
        c.style.animation = '';
        c.style.animationDelay = Math.min(i * 60, 420) + 'ms';
        i++;
    });
}

function hookStaggeredFilters() {
    ['filterTools', 'filterCategory', 'filterBlogCategory', 'filterBlogSearch',
     'loadAllTools', 'loadHomeTools', 'loadBlogGrid'].forEach(fn => {
        if (typeof window[fn] !== 'function' || window[fn].__staggered) return;
        const orig = window[fn];
        window[fn] = function () {
            const result = orig.apply(this, arguments);
            const grid = document.getElementById('toolsGrid') ||
                         document.getElementById('blogGrid') ||
                         document.getElementById('homeToolsGrid');
            staggerGrid(grid);
            return result;
        };
        window[fn].__staggered = true;
    });
}

// --------------------------------------------
// 6) PAGE VIEW for LibreCounter on SPA-style navigations
//    (static site: page loads handle this via the footer badge)
// --------------------------------------------

// --------------------------------------------
// INIT
// --------------------------------------------
document.addEventListener('DOMContentLoaded', function () {
    document.documentElement.classList.add('js');
    autoMarkReveal();
    initReveal();
    initTilt();
    initVisitorCounter();
    initAnalytics();
    hookCommerceEvents();
    hookStaggeredFilters();
    // cards rendered before this script? stagger initial grid
    staggerGrid(document.getElementById('toolsGrid'));
    staggerGrid(document.getElementById('homeToolsGrid'));
});
