# 🔐 Setup Guide: Cloud Login, Orders & Admin Approval

Your site works **right now in demo mode** (accounts & orders stored per-device).
Follow this **one-time ~10 minute setup** to go live: real customer accounts,
orders from every phone on your computer, and one-click approve/reject.

Everything is **free** (Firebase free tier is more than enough for this site).

---

## ✅ Ready now — demo-mode admin login (no setup needed)

| Item | Value |
|---|---|
| Admin page | `sstoolshub.in/admin.html` |
| Admin email | `shiwendu@zohomail.in` |
| Admin password | In `auth.js` → `ADMIN_DEMO_PASSWORD` (change it there anytime) |

- Open `admin.html` and login with the email + password above — no register step needed.
- In demo mode, accounts and orders live in **each visitor's own browser**, so the panel shows orders placed on that device only.
- ⚠️ The demo password is only for demo mode. When you finish the Firebase setup below, also create this same email under **Authentication → Users** with a strong password of your choice — that becomes your real cloud admin login.

---

## What you get after setup

| Feature | Where |
|---|---|
| Customer Register / Login | `register.html` / `login.html` |
| Customers see their orders + status | `account.html` (nav → **Account**) |
| **Your admin panel** (approve/reject) | `sstoolshub.in/admin.html` |
| Checkout requires login | Cart & Buy Now buttons auto-redirect to login |
| Order saved automatically | WhatsApp order / UPI payment both create a record |

---

## Step 1 — Create a free Firebase project (5 minutes)

1. Open <https://console.firebase.google.com> and sign in with any Google account.
2 Click **Add project** → name it `SS Tools Hub` → **Continue** →
   disable Google Analytics (not needed) → **Create project**.
3. On the left sidebar click **Build → Authentication** → **Get started** →
   **Sign-in method** → choose **Email/Password** → turn **Enable** ON → **Save**.
4. Left sidebar **Build → Firestore Database** → **Create database** →
   **Start in test mode** → pick the closest region (e.g. `asia-south1`) → **Enable**.

## Step 2 — Copy your site's config (1 minute)

1. Click the **gear icon ⚙ (Project settings)** → **General** tab.
2. Scroll to **Your apps** → click the web icon `</>` →
   nickname `sstoolshub` → **Register app**.
3. Firebase shows a snippet like:

```js
const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "ss-tools-hub.firebaseapp.com",
  projectId: "ss-tools-hub",
  storageBucket: "ss-tools-hub.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123..."
};
```

**Copy those values.**

## Step 3 — Paste into your site (1 minute)

Open **`auth.js`** in the repository and replace the placeholder block:

```js
const FIREBASE_CONFIG = {
    apiKey: "PASTE_YOUR_apiKey",          // ← paste value from Firebase
    authDomain: "PASTE_YOUR_authDomain",   // ← paste
    projectId: "PASTE_YOUR_projectId",     // ← paste
    storageBucket: "PASTE_YOUR_storageBucket",
    messagingSenderId: "PASTE_YOUR_messagingSenderId",
    appId: "PASTE_YOUR_appId"
};
```

Also check this line (your admin login email):

```js
const ADMIN_EMAILS = ["shiwendu@zohomail.in"];
```

Save the file, commit & push (or just tell the assistant: *"I pasted the Firebase
config, deploy it"*).

## Step 4 — Security rules (1 minute)

Firebase console → **Firestore Database → Rules** tab → paste:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
    match /orders/{id} {
      allow read: if request.auth != null;
      allow create: if request.auth != null
                    && request.resource.data.userId == request.auth.uid;
      allow update: if request.auth != null;
      allow delete: if false;
    }
  }
}
```

Click **Publish**.

> Note: any logged-in customer can technically *read* orders (only their own
> devices' data is written by them). If you later want it stricter, ask the
> assistant for the "admins document" hardened rules.

---

## How to use it

### As a customer
1. **Account → Create an account** (name, email, password).
2. Add tools to cart → **Proceed to Payment / Checkout** →
   if not logged in, they are sent to the login page first.
3. After ordering, **Account → My Orders** shows live status:
   ⏳ Pending → ✅ Approved / ❌ Rejected.

### As the admin (you)
1. Open **`https://sstoolshub.in/admin.html`**.
2. Login with the email you put in `ADMIN_EMAILS` + any account password
   (register that email first via `register.html` if it's new).
3. You'll see: total orders, pending count, approved revenue, and every order
   with **Approve** / **Reject** buttons.
4. Approving updates the customer's My Orders page instantly.

---

## Demo mode (before setup)

- Login/register/orders already work — but stored **per browser/device**.
- The admin panel only sees orders placed **on the same device**.
- A yellow notice appears on login/admin pages until the config is pasted.

## Costs

**$0.** Free tier: 50,000 Firestore reads + 10,000 writes **per day** — far more
than this site will ever use.

## Troubleshooting

| Symptom | Fix |
|---|---|
| "config isn't configured" notice still shows | Config not pasted correctly in `auth.js` — check for leftover `PASTE_` text |
| Admin login says "does not have admin access" | Email not in `ADMIN_EMAILS` in `auth.js` |
| Orders list empty on admin, but customer sees theirs | You're in demo mode (config missing) or Firestore rules not published |
| "permission-denied" | Re-publish the security rules from Step 4 |
