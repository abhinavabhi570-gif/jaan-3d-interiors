// =========================================================================
// JAAN 3D & Interiors, Kollam — Configuration File
// ലൈവ് ഹോസ്റ്റിംഗിന് ഈ ഫയൽ മാത്രം എഡിറ്റ് ചെയ്താൽ മതി!
// =========================================================================

const JAAN_CONFIG = {
  brandName: "JAAN 3D & Interiors",
  location: "Kollam, Kerala",

  // 1. നിങ്ങളുടെ 10 അക്ക അഡ്മിൻ ഫോൺ നമ്പർ ഇവിടെ നൽകുക
  adminPhone: "8547077926",

  // 2. Firebase Config (Firebase Console -> Project Settings -> Web App)
  // കീകൾ നൽകുന്നത് വരെ സൈറ്റ് Local Demo Mode-ൽ പ്രവർത്തിക്കും
  firebase: {
    apiKey: "AIzaSyDTrT4xW8JmVDKBmAeckUb25iFH5dDY7pE",
    authDomain: "jaan-3d-interiors.firebaseapp.com",
    projectId: "jaan-3d-interiors",
    storageBucket: "jaan-3d-interiors.firebasestorage.app",
    messagingSenderId: "797928032857",
    appId: "1:797928032857:web:accbaadc7c498966baff48"
};
 
  },

  // 3. Cloudinary Config (25GB ഫ്രീ ഫോട്ടോ/വീഡിയോ അപ്‌ലോഡിന്)
  cloudinary: {
    cloudName: "sxxwism5",
    uploadPreset: "jaan_uploads"
  },

  // 4. ഡിഫോൾട്ട് ഫീസ് നിരക്കുകൾ (Admin Panel-ൽ നിന്ന് എപ്പോൾ വേണമെങ്കിലും മാറ്റാം)
  defaultRates: {
    perSqFt: 8,
    perImage: 750,
    perView: 500,
    walkthroughFee: 6000,
    interiorMultiplier: 1.25,
    comboMultiplier: 1.6,
    upiInfo: "GPay / UPI: jananipriya12@sbi (8547077926)"
  }
};
