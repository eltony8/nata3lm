# Nata3lm Mobile App (`mobile/`)

Cross-platform Android & iOS mobile application for **Nata3lm (نتعلم)** built with **Expo (SDK 52)**, **React Native**, **TypeScript**, and **Expo Router**.

- **Bundle ID / Package:** `com.nata3lm.app`
- **Default Language:** Arabic (`ar`, RTL) with instant English (`en`, LTR) toggle
- **Theme:** Nutrigo-inspired Nata3lm palette (Deep Forest `#1F6F5B`, Lime `#B8E959`, Cream `#FAF7F2`, Warm Amber `#FFD369`)
- **Offline / Demo Fallback:** Automatically falls back to an interactive demo dataset if the Nata3lm server (`EXPO_PUBLIC_API_URL`) is unreachable.

---

## 1. Prerequisites

- Node.js 20+ and `pnpm` (or `npm`)
- Expo Go app installed on your iOS or Android device (for quick testing)
- EAS CLI (`npm install -g eas-cli`) and an Expo account (for APK / AAB / IPA builds)

---

## 2. Setup & Run in Expo Go

1. Navigate to the `mobile/` directory and install dependencies:

   ```bash
   cd mobile
   pnpm install
   ```

2. Create your local environment file:

   ```bash
   cp .env.example .env
   ```

   Edit `.env` to point `EXPO_PUBLIC_API_URL` at your Nata3lm Next.js server:
   - **iOS Simulator (same Mac):** `EXPO_PUBLIC_API_URL=http://localhost:3000`
   - **Android Emulator:** `EXPO_PUBLIC_API_URL=http://10.0.2.2:3000`
   - **Physical Phone (Expo Go on Wi-Fi):** `EXPO_PUBLIC_API_URL=http://<YOUR_LAN_IP>:3000`
   - **No server running?** Leave the default; the app will automatically run in **Offline Preview Mode** with interactive demo courses, video lessons, quizzes, and wallet codes (e.g., `NATA3LM50`).

3. Start the Expo dev server:

   ```bash
   pnpm start
   ```

   - Scan the QR code with **Expo Go** on Android or the **Camera** app on iOS.
   - Or press `a` to open in the Android Emulator, or `i` to open in the iOS Simulator (macOS).

---

## 3. Build Android APK & AAB (EAS Build)

1. Log in to Expo / EAS:

   ```bash
   eas login
   ```

2. Link or initialize the EAS project (updates `extra.eas.projectId` in `app.json`):

   ```bash
   eas init
   ```

3. **Build an installable Android APK** (for testing / direct distribution via `preview` profile in `eas.json`):

   ```bash
   eas build -p android --profile preview
   ```

4. **Build a Google Play Store AAB (Android App Bundle)** (via `production` profile in `eas.json`):

   ```bash
   eas build -p android --profile production
   ```

   > Before running `production`, update `EXPO_PUBLIC_API_URL` in `mobile/eas.json` to your live production Nata3lm URL.

---

## 4. Build iOS IPA (EAS Build)

1. Ensure you have an Apple Developer account configured with EAS (`eas credentials`).
2. **Build an iOS Simulator build** (for testing on macOS without an Apple Developer account):

   ```bash
   eas build -p ios --profile preview
   ```

3. **Build an App Store / TestFlight IPA** (`production` profile):

   ```bash
   eas build -p ios --profile production
   ```

4. Optionally submit directly to App Store Connect:

   ```bash
   eas submit -p ios --latest
   ```

---

## 5. TypeScript Verification

Run strict TypeScript typechecking inside `mobile/`:

```bash
cd mobile
pnpm typecheck
```

---

## 6. Project Structure

```text
mobile/
├── app/
│   ├── _layout.tsx            # Root Stack + SafeArea + I18n + Auth providers
│   ├── (tabs)/
│   │   ├── _layout.tsx        # Bottom tabs (Catalog, My Learning, Wallet, Account)
│   │   ├── index.tsx          # Home / Catalog, University & Track filters, Search
│   │   ├── learning.tsx       # Enrolled subjects & progress tracker
│   │   ├── wallet.tsx         # Balance, voucher code redeem, transactions & notifications
│   │   └── account.tsx        # Profile, AR/EN RTL toggle, server config, sign out
│   ├── (auth)/
│   │   ├── sign-in.tsx        # Email/password sign in + Demo student login
│   │   └── sign-up.tsx        # Student registration
│   ├── subject/[id].tsx       # Subject syllabus, enroll CTA, linked quizzes
│   ├── lesson/[id].tsx        # Video player (expo-av), attachments, Q&A
│   └── quiz/[id].tsx          # Quiz/Exam runner (MCQ, True/False, Essay + image upload)
├── src/
│   ├── api/                   # Configurable API client + demo fallback data & services
│   ├── components/            # Reusable RTL-aware UI components
│   ├── context/               # AuthContext
│   ├── i18n/                  # Arabic (RTL) & English (LTR) dictionaries + provider
│   ├── theme/                 # Nutrigo-inspired Nata3lm design tokens
│   ├── types/                 # Domain TypeScript interfaces
│   └── utils/                 # Halalas-to-SAR money formatting
├── app.json
├── eas.json
├── package.json
└── tsconfig.json
```
