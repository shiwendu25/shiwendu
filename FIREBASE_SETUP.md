# 🔐 Final Setup: Connect Firebase (Cloud Login + Orders + Admin)

Your site already works in **demo mode** (accounts/orders saved in each visitor's
own browser). This one-time, **free** setup (~10 minutes) switches it to **cloud
mode**: real accounts for everyone, and **all orders visible to you on any
device** in your admin panel.

You only do the Firebase console steps below. **Send me the 6 values from
Step 4 and I will paste them into the code and deploy for you.**

---

## ✅ Ready now — demo-mode admin login (until setup is done)

| Item | Value |
|---|---|
| Admin page | `sstoolshub.in/admin.html` |
| Admin email | `shiwendu@zohomail.in` |
| Admin password | **Your Firebase password from Step 2** (never stored in code) |

In demo mode the panel only shows orders placed **on that device**.
The old demo-mode password was removed from the code when cloud mode went live — always login with your Step 2 Firebase password.

---

## Step 1 — Create your free Firebase project

1. Open <https://console.firebase.google.com> and sign in with your Google account.
2. Click **Add project**.
3. Project name: `SS Tools Hub` → **Continue**.
4. Turn **OFF** "Enable Google Analytics" (not needed) → **Create project**.
5. Wait a few seconds, then click **Continue**. You land on the project home screen. ✅

## Step 2 — Turn ON login + create your admin account

1. Left menu: **Build → Authentication** → **Get started**.
2. Open the **Sign-in method** tab → click **Email/Password**.
3. Turn **Enable** ON → **Save**.
4. Open the **Users** tab → **Add user**.
5. Email: `shiwendu@zohomail.in` — Password: **choose a strong password and
   note it down** (this is your real cloud admin password from now on).
   → **Add user**. ✅

## Step 3 — Create the database + paste security rules

1. Left menu: **Build → Firestore Database** → **Create database**.
2. Choose **Start in production mode** → location: closest to India
   (e.g. `asia-south1` Mumbai if shown) → **Enable**.
3. Open the **Rules** tab, delete everything, paste this exactly:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function signedIn() {
      return request.auth != null;
    }
    function isAdmin() {
      return signedIn() && request.auth.token.email == 'shiwendu@zohomail.in';
    }

    match /users/{uid} {
      allow read, write: if isAdmin() || (signedIn() && request.auth.uid == uid);
    }

    match /orders/{orderId} {
      allow create: if signedIn() && request.resource.data.userId == request.auth.uid
                    && request.resource.data.to == 'shiwendu@zohomail.in';
      allow read: if isAdmin() || (signedIn() && resource.data.userId == request.auth.uid);
      allow update, delete: if isAdmin();
    }

    match /reviews/{reviewId} {
      allow read: if true;
      allow create: if signedIn()
        && request.resource.data.userId == request.auth.uid
        && request.resource.data.rating >= 1 && request.resource.data.rating <= 5
        && get(/databases/$(database)/documents/orders/$(request.resource.data.orderId)).data.userId == request.auth.uid
        && get(/databases/$(database)/documents/orders/$(request.resource.data.orderId)).data.status == 'approved';
      allow update: if false;
      allow delete: if isAdmin();
    }
  }
}
```

4. Click **Publish**. ✅
   *(Customers can only see/create their own orders. Only your admin email
   can see all orders and approve/reject.)*

## Step 4 — Get your 6 site values

1. Click the **gear icon ⚙ → Project settings → General**.
2. Scroll to **Your apps** → click the web icon `</>` (click once on the icon, not "Add app" dropdown confusion — the `</>` icon registers a web app).
3. App nickname: `sstoolshub` → **Register app** (do NOT tick Firebase Hosting).
4. Firebase shows a `firebaseConfig` block with 6 values, like:

```js
apiKey: "AIza...",
authDomain: "ss-tools-hub.firebaseapp.com",
projectId: "ss-tools-hub",
storageBucket: "ss-tools-hub.appspot.com",
messagingSenderId: "1234567890",
appId: "1:1234567890:web:abc..."
```

5. **Send me these 6 values** (just paste them in chat). They are safe to
   share — Firebase web keys are public identifiers; your real protection is
   the rules above + login passwords.

> Prefer doing it yourself? Paste the values into `FIREBASE_CONFIG` in
> `auth.js` (replace every `PASTE_YOUR_...`) and tell me "deploy it".

## Step 5 — I finish it for you

After you send the values I will: paste them into `auth.js`, deploy to the
live site, and confirm cloud mode is active (the yellow demo notice disappears).

Then test yourself:
1. Open `sstoolshub.in/register.html` → create a test customer account.
2. Place a test order (checkout asks login first — that's normal).
3. Open `sstoolshub.in/admin.html` → login with your **Step 2 admin password**
   → you should see the test order → **Approve** it.
4. As the test customer, open **Account** → order shows ✅ Approved.

---

## What you get after setup

| Feature | Where |
|---|---|
| Customer Register / Login | `register.html` / `login.html` |
| Customers see orders + live status | `account.html` (menu → **Account**) |
| **Your admin panel (all devices)** | `sstoolshub.in/admin.html` |
| Checkout requires login | Cart & Buy Now redirect to login first |
| Orders saved automatically | WhatsApp checkout / buy-now / UPI payment |

## Costs

**$0.** Free tier: 50,000 reads + 20,000 writes **per day** — far more than
this site will ever use.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Yellow demo notice still shows | A `PASTE_YOUR_...` value is still in `auth.js`, or a value pasted wrong |
| Login error "permission-denied" | Re-paste the Step 3 rules and click **Publish** |
| Admin panel says no access | Login email must be exactly `shiwendu@zohomail.in` (the one in Step 2 + `ADMIN_EMAILS`) |
| Admin sees no orders, customer sees theirs | Rules not published, or you're logged in as a normal user |
| Forgot admin password | Console → **Authentication → Users → ⋮ → Set password** / reset link |

---

## 📧 Email alerts on new orders (optional add-on)

Every cloud order doc now carries `to` / `subject` / `text` fields. Install
Firebase's **"Trigger Email from Firestore"** extension to turn those into an
instant email to the admin:

1. Upgrade the project to the **Blaze** plan (Extensions/Functions need it;
   free quotas normally keep cost at ₹0 — set a budget alert in Google Cloud
   Billing to be safe).
2. Create a Gmail **App Password** (Google Account → Security → 2-Step
   Verification → App passwords). Keep it secret — it goes only into the
   extension config in Firebase console, never in code or chat.
3. Firebase console → **Extensions** → **Explore** → *Trigger Email from
   Firestore* → Install with:
   - Collection path: `orders`
   - SMTP connection URI: `smtps://<your-gmail>@gmail.com:<APP_PASSWORD>@smtp.gmail.com:465`
   - Default FROM: your Gmail address
   - Field names: leave defaults (`to`, `subject`, `text`)
4. Re-publish the rules above (Step 3) so the `to` field is locked to the
   admin email — this prevents the extension being abused to mail others.
5. Place a test order: the alert email should arrive within a minute, and the
   order doc gains a `delivery` status field (normal).
