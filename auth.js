// ============================================
// SS TOOLS HUB - AUTH & ORDERS
// Register / Login / My Orders / Admin Approval
//
// BACKEND MODES:
//  - CLOUD (Firebase): paste your config below (see FIREBASE_SETUP.md).
//    Real accounts, orders visible on ALL devices, admin approves anywhere.
//  - DEMO (localStorage): works instantly with zero setup, but orders are
//    stored per-device/browser only. Site keeps working before setup.
// ============================================

// ---------- FIREBASE CONFIG (paste your values - see FIREBASE_SETUP.md) ----------
const FIREBASE_CONFIG = {
    apiKey: "AIzaSyAPIu9-CD0nin1uw5jTluTduTZ_RBAL5xA",
    authDomain: "ss-tools-hub.firebaseapp.com",
    projectId: "ss-tools-hub",
    storageBucket: "ss-tools-hub.firebasestorage.app",
    messagingSenderId: "43952989578",
    appId: "1:43952989578:web:c03a753acd3658cda21473"
};

// Firebase App Check (reCAPTCHA v3) site key. Public key — safe in code.
// Empty until App Check is registered in the Firebase console
// (see FIREBASE_SETUP.md). The matching SECRET key goes only in the console.
const RECAPTCHA_SITE_KEY = "6LcGB1IuAAAAAGEMG2ktu-SCoRUk0FzIt0IQ-rbP";

// ---------- ADMIN ACCOUNTS (emails allowed into admin.html) ----------
const ADMIN_EMAILS = ["shiwendu@zohomail.in"];

// NOTE: no admin password lives in this file. Admin sign-in uses the real
// Firebase Authentication account for the ADMIN_EMAILS address above
// (created in Firebase console — see FIREBASE_SETUP.md Step 2).

// ---------- Firebase SDK (loaded only in cloud mode) ----------
const FIREBASE_SDK_URLS = [
    "https://www.gstatic.com/firebasejs/10.12.5/firebase-app-compat.js",
    "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth-compat.js",
    "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore-compat.js",
    "https://www.gstatic.com/firebasejs/10.12.5/firebase-app-check-compat.js"
];

window.Auth = (function () {
    let sdkPromise = null;

    function configured() {
        return !!(FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey &&
                  FIREBASE_CONFIG.apiKey.indexOf("PASTE_") !== 0 &&
                  FIREBASE_CONFIG.projectId &&
                  FIREBASE_CONFIG.projectId.indexOf("PASTE_") !== 0);
    }

    function mode() { return configured() ? "cloud" : "demo"; }

    // The compat SDK must be initialized once before auth()/firestore() work.
    let appCheckStarted = false;
    function initAppCheck(fb) {
        try {
            if (!RECAPTCHA_SITE_KEY || appCheckStarted || !fb || typeof fb.appCheck !== "function") return;
            const ac = fb.appCheck();
            if (ac && typeof ac.initializeAppCheck === "function" && fb.appCheck.ReCaptchaEnterpriseProvider) {
                // Fraud Defense (reCAPTCHA Enterprise): the provider the
                // Firebase console now registers (classic v3 registration
                // is disabled there). Preferred when available.
                ac.initializeAppCheck({
                    provider: new fb.appCheck.ReCaptchaEnterpriseProvider(RECAPTCHA_SITE_KEY),
                    isTokenAutoRefreshEnabled: true
                });
                appCheckStarted = true;
            } else if (ac && typeof ac.activate === "function") {
                // Classic reCAPTCHA v3 compat API: activate(siteKey, autoRefresh)
                ac.activate(RECAPTCHA_SITE_KEY, true);
                appCheckStarted = true;
            } else if (ac && typeof ac.initializeAppCheck === "function" && fb.appCheck.ReCaptchaV3Provider) {
                ac.initializeAppCheck({
                    provider: new fb.appCheck.ReCaptchaV3Provider(RECAPTCHA_SITE_KEY),
                    isTokenAutoRefreshEnabled: true
                });
                appCheckStarted = true;
            }
        } catch (e) { /* App Check stays optional until enforcement is enabled */ }
    }
    function ensureApp(fb) {
        try {
            if (fb && !(fb.apps && fb.apps.length) && fb.initializeApp)
                fb.initializeApp(FIREBASE_CONFIG);
        } catch (e) { /* already initialized */ }
        initAppCheck(fb);
        return fb;
    }

    function loadSdk() {
        if (!configured()) return Promise.reject(new Error("demo-mode"));
        if (window.firebase) return Promise.resolve(ensureApp(window.firebase));
        if (sdkPromise) return sdkPromise;
        sdkPromise = new Promise(function (resolve, reject) {
            let i = 0;
            function next() {
                if (i >= FIREBASE_SDK_URLS.length) {
                    if (window.firebase) resolve(ensureApp(window.firebase));
                    else { sdkPromise = null; reject(new Error("firebase-sdk-failed")); }
                    return;
                }
                const s = document.createElement("script");
                s.src = FIREBASE_SDK_URLS[i++];
                s.onload = next;
                s.onerror = function () {
                    if (s.src.indexOf("app-check") !== -1) next(); // optional until enforced
                    else { sdkPromise = null; reject(new Error("firebase-sdk-failed")); }
                };
                document.head.appendChild(s);
            }
            next();
        });
        return sdkPromise;
    }

    // ---------- tiny storage helpers (safe in private mode) ----------
    function storeGet(key, fallback) {
        try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
        catch (e) { return fallback; }
    }
    function storeSet(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ }
    }
    function storeDel(key) {
        try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
    }

    // ---------- password hashing (demo mode) ----------
    function hashPassword(email, password) {
        const raw = "sstools::" + String(email).toLowerCase() + "::" + password;
        if (window.crypto && crypto.subtle && window.TextEncoder) {
            return crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw))
                .then(buf2hex)
                .catch(function () { return Promise.resolve(fallbackHash(raw)); });
        }
        return Promise.resolve(fallbackHash(raw));
    }
    function buf2hex(buf) {
        return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
    }
    function fallbackHash(str) {
        let h1 = 0x811c9dc5, h2 = 0x1000193;
        for (let i = 0; i < str.length; i++) {
            h1 = Math.imul(h1 ^ str.charCodeAt(i), 0x01000193);
            h2 = Math.imul(h2 + str.charCodeAt(i), 0x85ebca6b);
        }
        return (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16);
    }

    function friendlyError(code, fallback) {
        const map = {
            "auth/email-already-in-use": "This email is already registered. Please login.",
            "auth/invalid-email": "Please enter a valid email address.",
            "auth/weak-password": "Password must be at least 6 characters.",
            "auth/invalid-credential": "Incorrect email or password.",
            "auth/wrong-password": "Incorrect email or password.",
            "auth/user-not-found": "No account found with this email.",
            "auth/too-many-requests": "Too many attempts. Please wait a minute and try again.",
            "auth/network-request-failed": "Network error. Please check your connection.",
            "permission-denied": "You don't have permission for this action."
        };
        const err = new Error(map[code] || fallback || "Something went wrong. Please try again.");
        err.code = code;
        return err;
    }

    function validate(name, email, password, requireName) {
        email = String(email || "").trim().toLowerCase();
        if (requireName && String(name || "").trim().length < 2)
            throw friendlyError("invalid-name", "Please enter your full name.");
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
            throw friendlyError("auth/invalid-email");
        if (String(password || "").length < 6)
            throw friendlyError("auth/weak-password");
        return email;
    }

    function newId() {
        return "SS-" + Date.now().toString(36).toUpperCase() + "-" +
               Math.random().toString(36).slice(2, 6).toUpperCase();
    }

    function isAdminEmail(email) {
        email = String(email || "").toLowerCase();
        return ADMIN_EMAILS.some(e => String(e).toLowerCase() === email);
    }

    // ==================================================
    // DEMO BACKEND (localStorage - per device)
    // ==================================================
    const demo = {
        register: function (name, email, password) {
            email = validate(name, email, password, true);
            const users = storeGet("ssUsers", []);
            if (users.some(u => u.email === email))
                return Promise.reject(friendlyError("auth/email-already-in-use"));
            return hashPassword(email, password).then(function (hash) {
                const user = { uid: "local-" + btoa(email).replace(/[^a-z0-9]/gi, "").slice(0, 12),
                               name: String(name).trim(), email: email, hash: hash, createdAtMs: Date.now() };
                users.push(user);
                storeSet("ssUsers", users);
                storeSet("ssSession", { uid: user.uid, email: user.email, name: user.name });
                return { uid: user.uid, email: user.email, name: user.name };
            });
        },
        login: function (email, password) {
            email = validate(null, email, password, false);
            const users = storeGet("ssUsers", []);
            const user = users.find(u => u.email === email);
            if (!user) return Promise.reject(friendlyError("auth/user-not-found"));
            return hashPassword(email, password).then(function (hash) {
                if (hash !== user.hash) return Promise.reject(friendlyError("auth/invalid-credential"));
                storeSet("ssSession", { uid: user.uid, email: user.email, name: user.name });
                return { uid: user.uid, email: user.email, name: user.name };
            });
        },
        logout: function () { storeDel("ssSession"); return Promise.resolve(); },
        currentUser: function () { return Promise.resolve(storeGet("ssSession", null)); },
        saveOrder: function (order) {
            const orders = storeGet("ssOrders", []);
            orders.unshift(order);
            storeSet("ssOrders", orders);
            return Promise.resolve(order.id);
        },
        myOrders: function (uid) {
            const orders = storeGet("ssOrders", []).filter(o => o.userId === uid);
            return Promise.resolve(orders);
        },
        allOrders: function () {
            return Promise.resolve(storeGet("ssOrders", []));
        },
        setOrderStatus: function (id, status) {
            const orders = storeGet("ssOrders", []);
            const o = orders.find(x => x.id === id);
            if (o) { o.status = status; o.updatedAtMs = Date.now(); storeSet("ssOrders", orders); }
            return Promise.resolve();
        },
        submitReview: function (review) {
            const reviews = storeGet("ssReviews", []);
            reviews.unshift(review);
            storeSet("ssReviews", reviews);
            return Promise.resolve(review.id);
        },
        listReviews: function () {
            return Promise.resolve(storeGet("ssReviews", []));
        },
        deleteReview: function (id) {
            storeSet("ssReviews", storeGet("ssReviews", []).filter(r => r.id !== id));
            return Promise.resolve();
        }
    };

    // Email-alert fields read by the "Trigger Email from Firestore"
    // Firebase extension: every cloud order doc carries to/subject/text,
    // so a new order instantly emails the admin. Harmless if the extension
    // is not installed yet. Firestore rules lock "to" to the admin email.
    function buildAlertFields(order) {
        const items = (order.items || []).map(function (it, i) {
            return (i + 1) + ". " + it.name + " \u2014 \u20B9" + Number(it.price || 0).toLocaleString("en-IN");
        });
        const total = "\u20B9" + Number(order.total || 0).toLocaleString("en-IN");
        return {
            to: ADMIN_EMAILS[0],
            subject: "New Order " + order.id + " \u2014 " + total,
            text: [
                "New order received on SS Tools Hub!",
                "",
                "Order ID: " + order.id,
                "Customer: " + (order.userName || "-") + " <" + (order.userEmail || "-") + ">",
                "",
                "Items:",
                items.join("\n") || "-",
                "",
                "Total: " + total,
                "Channel: " + (order.channel || "-") + (order.page ? " (" + order.page + ")" : ""),
                "",
                "Approve or reject from your admin panel:",
                "https://sstoolshub.in/admin.html"
            ].join("\n")
        };
    }

    // ==================================================
    // CLOUD BACKEND (Firebase Auth + Firestore)
    // ==================================================
    const cloud = {
        register: function (name, email, password) {
            email = validate(name, email, password, true);
            name = String(name).trim();
            return loadSdk().then(function (fb) {
                return fb.auth().createUserWithEmailAndPassword(email, password)
                    .then(function (cred) {
                        return cred.user.updateProfile({ displayName: name })
                            .then(function () {
                                return fb.firestore().collection("users").doc(cred.user.uid).set({
                                    name: name, email: email, createdAtMs: Date.now()
                                });
                            })
                            .then(function () {
                                return { uid: cred.user.uid, email: email, name: name };
                            });
                    });
            }).catch(function (e) { throw friendlyError(e.code, e.message); });
        },
        login: function (email, password) {
            email = validate(null, email, password, false);
            return loadSdk().then(function (fb) {
                return fb.auth().signInWithEmailAndPassword(email, password)
                    .then(function (cred) {
                        const u = cred.user;
                        return { uid: u.uid, email: u.email, name: u.displayName || u.email.split("@")[0] };
                    });
            }).catch(function (e) { throw friendlyError(e.code, e.message); });
        },
        logout: function () {
            return loadSdk().then(function (fb) { return fb.auth().signOut(); });
        },
        currentUser: function () {
            return loadSdk().then(function (fb) {
                return new Promise(function (resolve) {
                    const unsub = fb.auth().onAuthStateChanged(function (u) {
                        if (unsub) unsub();
                        resolve(u ? { uid: u.uid, email: u.email, name: u.displayName || u.email.split("@")[0] } : null);
                    });
                });
            }).catch(function () { return null; });
        },
        saveOrder: function (order) {
            return loadSdk().then(function (fb) {
                const doc = Object.assign({}, order, buildAlertFields(order));
                return fb.firestore().collection("orders").doc(order.id).set(doc);
            }).then(function () { return order.id; })
               .catch(function (e) { throw friendlyError(e.code, e.message); });
        },
        myOrders: function (uid) {
            return loadSdk().then(function (fb) {
                return fb.firestore().collection("orders")
                    .where("userId", "==", uid)
                    .get();
            }).then(snap => snap.docs
                .map(d => Object.assign({}, d.data(), { id: d.id }))
                .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)))
               .catch(function (e) { throw friendlyError(e.code, e.message); });
        },
        allOrders: function () {
            return loadSdk().then(function (fb) {
                return fb.firestore().collection("orders")
                    .orderBy("createdAtMs", "desc")
                    .get();
            }).then(snap => snap.docs.map(d => Object.assign({}, d.data(), { id: d.id })))
               .catch(function (e) { throw friendlyError(e.code, e.message); });
        },
        setOrderStatus: function (id, status) {
            return loadSdk().then(function (fb) {
                return fb.firestore().collection("orders").doc(id).update({
                    status: status, updatedAtMs: Date.now()
                });
            }).catch(function (e) { throw friendlyError(e.code, e.message); });
        },
        submitReview: function (review) {
            return loadSdk().then(function (fb) {
                return fb.firestore().collection("reviews").doc(review.id).set(Object.assign({}, review));
            }).then(function () { return review.id; })
               .catch(function (e) { throw friendlyError(e.code, e.message); });
        },
        listReviews: function () {
            return loadSdk().then(function (fb) {
                return fb.firestore().collection("reviews")
                    .orderBy("createdAtMs", "desc").limit(200).get();
            }).then(snap => snap.docs
                .map(d => Object.assign({}, d.data(), { id: d.id }))
                .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)))
               .catch(function (e) { throw friendlyError(e.code, e.message); });
        },
        deleteReview: function (id) {
            return loadSdk().then(function (fb) {
                return fb.firestore().collection("reviews").doc(id).delete();
            }).catch(function (e) { throw friendlyError(e.code, e.message); });
        }
    };

    // ---------- Instant Login / Register popup ----------
    // Shown on the current page (cart/payment/tools) so users sign in
    // without leaving their order. Resolves with the user, or null on close.
    let authModalEl = null;
    let authModalResolve = null;
    let authModalPromise = null;
    function showLoginModal() {
        if (authModalPromise) return authModalPromise;
        const el = buildAuthModal();
        document.body.classList.add("ss-auth-open");
        el.style.display = "flex";
        const emailInput = el.querySelector(".ss-auth-email");
        if (emailInput) setTimeout(function () { try { emailInput.focus(); } catch (e) {} }, 60);
        authModalPromise = new Promise(function (resolve) { authModalResolve = resolve; });
        return authModalPromise;
    }
    function closeAuthModal(user) {
        if (authModalEl) authModalEl.style.display = "none";
        document.body.classList.remove("ss-auth-open");
        const resolve = authModalResolve;
        authModalResolve = null;
        authModalPromise = null;
        if (resolve) resolve(user || null);
    }
    function buildAuthModal() {
        if (authModalEl) return authModalEl;
        const wrap = document.createElement("div");
        wrap.className = "ss-auth-overlay";
        wrap.style.display = "none";
        wrap.innerHTML =
            '<div class="ss-auth-modal" role="dialog" aria-modal="true">' +
              '<button type="button" class="ss-auth-close" aria-label="Close">&times;</button>' +
              '<div class="ss-auth-head"><div class="ss-auth-logo">SS</div>' +
                '<h3>Login to SS Tools Hub</h3>' +
                '<p>Login or create your account to continue instantly</p></div>' +
              '<div class="ss-auth-tabs">' +
                '<button type="button" class="ss-auth-tab active" data-mode="login">Login</button>' +
                '<button type="button" class="ss-auth-tab" data-mode="register">Create Account</button>' +
              '</div>' +
              '<div class="ss-auth-error" style="display:none;"></div>' +
              '<form class="ss-auth-form" novalidate>' +
                '<div class="ss-auth-field ss-auth-name-row" style="display:none;">' +
                  '<label>Full Name</label><input type="text" class="ss-auth-name" placeholder="Your full name" autocomplete="name"></div>' +
                '<div class="ss-auth-field"><label>Email</label>' +
                  '<input type="email" class="ss-auth-email" placeholder="you@example.com" autocomplete="email" required></div>' +
                '<div class="ss-auth-field"><label>Password</label>' +
                  '<input type="password" class="ss-auth-password" placeholder="Your password" autocomplete="current-password" required></div>' +
                (configured() ? "" : '<div class="ss-auth-demo-note">Demo mode: accounts save on this device only.</div>') +
                '<button type="submit" class="ss-auth-submit">Login</button>' +
              '</form>' +
              '<div class="ss-auth-altswitch">New here? <a href="#" class="ss-auth-switchlink">Create an account</a></div>' +
            '</div>';
        document.body.appendChild(wrap);
        authModalEl = wrap;
        let mode = "login";
        const nameRow = wrap.querySelector(".ss-auth-name-row");
        const submitBtn = wrap.querySelector(".ss-auth-submit");
        const errorBox = wrap.querySelector(".ss-auth-error");
        const title = wrap.querySelector(".ss-auth-head h3");
        const switchLink = wrap.querySelector(".ss-auth-switchlink");
        function setMode(m) {
            mode = m;
            wrap.querySelectorAll(".ss-auth-tab").forEach(function (t) {
                t.classList.toggle("active", t.getAttribute("data-mode") === m);
            });
            nameRow.style.display = m === "register" ? "" : "none";
            submitBtn.textContent = m === "register" ? "Create Account" : "Login";
            title.textContent = m === "register" ? "Create your account" : "Login to SS Tools Hub";
            switchLink.textContent = m === "register" ? "Already have an account? Login" : "Create an account";
            errorBox.style.display = "none";
        }
        wrap.querySelectorAll(".ss-auth-tab").forEach(function (t) {
            t.addEventListener("click", function () { setMode(t.getAttribute("data-mode")); });
        });
        switchLink.addEventListener("click", function (e) {
            e.preventDefault();
            setMode(mode === "login" ? "register" : "login");
        });
        wrap.querySelector(".ss-auth-close").addEventListener("click", function () { closeAuthModal(null); });
        wrap.addEventListener("click", function (e) { if (e.target === wrap) closeAuthModal(null); });
        wrap.querySelector(".ss-auth-form").addEventListener("submit", function (e) {
            e.preventDefault();
            const email = wrap.querySelector(".ss-auth-email").value;
            const password = wrap.querySelector(".ss-auth-password").value;
            const name = wrap.querySelector(".ss-auth-name").value;
            errorBox.style.display = "none";
            submitBtn.disabled = true;
            const original = submitBtn.textContent;
            submitBtn.textContent = "Please wait...";
            let attempt;
            try {
                attempt = mode === "register" ? backend().register(name, email, password) : backend().login(email, password);
            } catch (err) { attempt = Promise.reject(err); }
            attempt.then(function (user) {
                submitBtn.disabled = false;
                submitBtn.textContent = original;
                closeAuthModal(user);
            }).catch(function (err) {
                submitBtn.disabled = false;
                submitBtn.textContent = original;
                errorBox.textContent = err.message || "Something went wrong. Please try again.";
                errorBox.style.display = "block";
            });
        });
        return wrap;
    }

    function backend() { return configured() ? cloud : demo; }

    // ==================================================
    // PUBLIC API
    // ==================================================
    return {
        configured: configured,
        mode: mode,
        isAdminEmail: isAdminEmail,
        newId: newId,

        // validate() throws synchronously on bad input — convert to a rejected
        // promise so page .then().catch() chains always receive the error.
        register: function (name, email, password) {
            try { return backend().register(name, email, password); }
            catch (e) { return Promise.reject(e); }
        },
        login: function (email, password) {
            try { return backend().login(email, password); }
            catch (e) { return Promise.reject(e); }
        },
        // Sends a Firebase password-reset email (cloud mode only).
        resetPassword: function (email) {
            try {
                if (!configured())
                    return Promise.reject(friendlyError("auth/demo-mode", "Password reset by email is not available in demo mode. Contact the site owner to reset your password."));
                email = String(email || "").trim().toLowerCase();
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
                    return Promise.reject(friendlyError("auth/invalid-email"));
                return loadSdk().then(function (fb) { return fb.auth().sendPasswordResetEmail(email); })
                    .then(function () { return true; })
                    .catch(function (e) { throw friendlyError(e.code, e.message); });
            } catch (e) { return Promise.reject(e); }
        },
        logout: function () { return backend().logout(); },
        currentUser: function () { return backend().currentUser(); },

        saveOrder: function (order) {
            return backend().saveOrder(Object.assign({
                id: newId(),
                status: "pending",
                createdAtMs: Date.now()
            }, order));
        },
        myOrders: function () {
            return backend().currentUser().then(function (u) {
                if (!u) return [];
                return backend().myOrders(u.uid);
            });
        },
        allOrders: function () {
            return backend().currentUser().then(function (u) {
                if (!u || !isAdminEmail(u.email)) {
                    const err = friendlyError("admin-required", "Admin login required. Please login with the admin email.");
                    return Promise.reject(err);
                }
                return backend().allOrders();
            });
        },
        setOrderStatus: function (id, status) {
            return backend().currentUser().then(function (u) {
                if (!u || !isAdminEmail(u.email))
                    throw friendlyError("admin-required", "Admin login required. Please login with the admin email.");
                return backend().setOrderStatus(id, status);
            });
        },

        // Customer review after a verified purchase. Returns the review id.
        submitReview: function (data) {
            data = data || {};
            try {
                return backend().currentUser().then(function (u) {
                    if (!u) throw friendlyError("auth/no-user", "Please login to write a review.");
                    const review = {
                        id: "SS-REV-" + Date.now().toString(36).toUpperCase() + "-" + Math.random().toString(36).slice(2, 6).toUpperCase(),
                        orderId: data.orderId || "",
                        userId: u.uid, userEmail: u.email,
                        userName: u.name || u.email.split("@")[0],
                        productName: data.productName || "SS Tools Hub",
                        rating: Math.min(5, Math.max(1, parseInt(data.rating, 10) || 5)),
                        text: String(data.text || "").trim().slice(0, 1000),
                        createdAtMs: Date.now()
                    };
                    if (review.text.length < 3) throw friendlyError("invalid-review", "Please write a short review.");
                    return backend().submitReview(review);
                });
            } catch (e) { return Promise.reject(e); }
        },
        listReviews: function () {
            try { return backend().listReviews(); }
            catch (e) { return Promise.reject(e); }
        },
        deleteReview: function (id) {
            try {
                return backend().currentUser().then(function (u) {
                    if (!u || !isAdminEmail(u.email))
                        throw friendlyError("admin-required", "Admin login required. Please login with the admin email.");
                    return backend().deleteReview(id);
                });
            } catch (e) { return Promise.reject(e); }
        },

        // If not signed in, instantly shows the Login/Register popup on the
        // current page (no redirect). Resolves with the user, or null if the
        // popup was closed — callers abort their action when null.
        requireLogin: function (nextPage) {
            return backend().currentUser().then(function (u) {
                if (u) return u;
                return showLoginModal(nextPage);
            });
        },

        // Builds a standard order object from cart-style items
        buildOrder: function (items, totals, extra) {
            return Object.assign({
                items: items.map(function (it) {
                    return { id: it.id, name: it.name, price: (it.price != null ? it.price : it.newPrice), category: it.category || "" };
                }),
                itemCount: items.length,
                subtotal: totals.subtotal,
                discount: totals.discount || 0,
                coupon: totals.coupon || "",
                total: totals.total
            }, extra || {});
        }
    };
})();
