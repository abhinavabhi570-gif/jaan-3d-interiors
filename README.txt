=========================================================================
JAAN 3D & Interiors, Kollam — Multi-Language Website (v2) Hosting Guide
Languages Included: Malayalam (ML), English (EN), Hindi (HI), Tamil (TA)
=========================================================================

FOLDER CONTENTS:
- index.html        : Main website entry file
- css/style.css     : Luxury Architectural Dark UI styles (4-script font support)
- js/config.js      : ONLY file you need to edit for Firebase & Cloudinary keys
- js/i18n.js        : Multi-language translations (English, Malayalam, Hindi, Tamil)
- js/app.js         : Core application logic (Auth, Portfolio, Fee Calc, View-Once, Messenger)
- vercel.json       : Prevents 404 errors on Vercel
- _redirects        : Prevents 404 errors on Netlify
- firestore.rules   : Copy-paste into Firebase Console -> Firestore -> Rules

STEP 1: TEST LOCALLY (NO SETUP NEEDED)
- Double-click `index.html` (or the standalone test HTML file).
- Switch languages anytime from the top-right dropdown (ML / EN / HI / TA).
- Demo Admin  : Phone 9876543210 | Password admin123
- Demo Client : Phone 9999999999 | Password client123

STEP 2: CONNECT FREE FIREBASE & CLOUDINARY
1. Firebase (https://console.firebase.google.com):
   - Create Project -> Build -> Authentication -> Enable Email/Password
   - Build -> Firestore Database -> Create Database (asia-south1 Mumbai, Test Mode)
   - Project Settings -> Web App (</>) -> Copy firebaseConfig into `js/config.js`
2. Cloudinary (https://cloudinary.com):
   - Copy Cloud Name into `js/config.js`
   - Settings -> Upload -> Upload Presets -> Add Preset:
     Name: `jaan_uploads` | Signing Mode: `Unsigned` -> Save
3. In `js/config.js`, set `adminPhone` to your 10-digit mobile number.

STEP 3: HOST 100% FREE ON GITHUB + VERCEL
IMPORTANT: Upload the INNER files (`index.html`, `css/`, `js/`, `vercel.json`, etc.)
directly into the ROOT of your GitHub repository (NOT inside an extra subfolder)
to prevent 404 errors!
Then import the GitHub repo in https://vercel.com and click Deploy.

STEP 4: APPLY FIRESTORE SECURITY RULES
- Open `firestore.rules`, replace `9876543210` with your admin phone number,
  and paste it into Firebase Console -> Firestore Database -> Rules -> Publish.
