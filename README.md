# MealHub prototype

MealHub is a web app that connects Food Partners (bakeries, supermarkets, restaurants) with Receivers (charities, food banks) and Families, so surplus food is claimed and collected instead of thrown away. This repository holds the Final Year Project prototype.

- Institution: UoWM Penang
- Programme: Diploma in IT (2025 intake)
- Project: Final Year Project, 2026

- Live app: https://mealhub-uow-submission-2026.web.app
- Built with: React and Vite (front end), Firebase Authentication (logins), Cloud Firestore (database), Firebase Hosting (live site)

## Try the live demo

1. Open https://mealhub-uow-submission-2026.web.app/?demo
2. Click **Log in with a demo account**.
3. **Press Reset demo data first**, and confirm. The demo listings and Claims are timed from the moment of the reset, so they expire if the demo has not been reset recently. Reset between about 8 am and 9:30 pm (Malaysia time), or the demo van runs are not created.
4. Pick an account to explore: Food Partner, Receiver, Family, Van Driver or Admin. The Admin pages are designed for a desktop screen.

## Features by role

| Role | What they can do |
| --- | --- |
| Food Partner | Post surplus food with barcode autofill and an expiry date check, delete a listing nobody has claimed, approve Claims on one Claims waiting page, hand over by QR code, keep Saved items, manage outlets and van hours, choose Trusted Receivers, and see Listing analytics, an Impact dashboard and a certificate |
| Receiver | Discover food, see Best matches, claim food, collect it by QR code or ask for the van, set the food they need, vouch for Families with Family codes, and see their Reliability score |
| Family | Join with a Family code, claim and collect food, set the food they need, and see their Reliability score |
| Van Driver | See today's runs, and complete each pickup and drop-off |
| Admin | Verify organisations, review problem reports and flagged expiry dates, check barcodes for MealHub's product list, watch low reliability, manage Family codes, food requests, van requests, van status and vans |

## Known limitations

- This is a student prototype, not a public launch. MealHub does not certify food as safe.
- The database rules let any logged-in user read and write. The checks on who may do what are in the app code (`src/data/rules.js` and the pages), and stricter rules would be needed before a public launch.
- The expiry date scanner reads clear printed text, but often fails on real packaging (curved, transparent or small print). The date can always be typed instead.
- The demo data is timed from the last reset, so listings and Claims expire. Press **Reset demo data** before exploring.
- The live demo runs on Firebase's free plan, which has daily read and write limits.
- The Admin pages are designed for a desktop screen.

## Setup guide

This guide has four parts:

1. [Run the existing project](#1-run-the-existing-project): for a developer joining the project
2. [Set up the system from scratch](#2-set-up-the-system-from-scratch): how the project and its Firebase back end were created
3. [Data take-on](#3-data-take-on): how the first data is loaded
4. [Cut-over](#4-cut-over-going-live): how the system is put live

## What you need

| Tool | Version | Used for |
| --- | --- | --- |
| Node.js | 22.12 or newer (LTS) | Installing packages and running the app |
| Git | Any recent version | Getting the code |
| A Google account | | Opening the Firebase console (only for part 2 and deploying) |
| A browser | Chrome or Edge | Running the app; the QR and barcode scanners need camera access, and notification pop-ups need notification permission |

The app also needs an internet connection, because it uses these free online services:

| Service | Used for |
| --- | --- |
| Firebase (Authentication, Firestore, Hosting) | Logins, data and the live site |
| Open Food Facts API | Filling in listing details from a product barcode |
| OpenStreetMap tiles and Nominatim | Maps and place search for map pins |
| Tesseract.js language data (downloaded on first use) | Reading the printed date in the Date check |

## 1. Run the existing project

1. Get the code:

   ```bash
   git clone https://github.com/MoomooCowss/Mealhub-UoW-FYP-Submission.git
   cd Mealhub-UoW-FYP-Submission
   ```

2. Install the packages listed in `package.json`:

   ```bash
   npm install
   ```

3. Start the development server:

   ```bash
   npm run dev
   ```

4. Open the address it prints, usually http://localhost:5173.
5. To log in, open http://localhost:5173/?demo and pick a demo account. The demo password is `DEMO_PASSWORD` in `src/data/seedData.js`.

There is no `.env` file or secret key to set up. The Firebase connection details are already in `src/data/firebase.js`. These values only identify the project; they are not passwords.

**Your local copy uses the same database as the live demo**, so anything you change or reset locally also changes the live demo. To work separately, follow [Set up the system from scratch](#2-set-up-the-system-from-scratch).

Other commands:

| Command | What it does |
| --- | --- |
| `npm test` | Runs the unit tests (Vitest) for the logic in `src/data/rules.js` |
| `npm run build` | Builds the production version into the `dist` folder |
| `npm run preview` | Serves the `dist` build at http://localhost:4173 to check it |

## 2. Set up the system from scratch

These steps rebuild the whole system in a new Firebase project. Everything here runs on Firebase's free Spark plan.

### 2.1 Create the Firebase project

1. Open https://console.firebase.google.com and sign in with a Google account.
2. Click **Create a project**, give it a name and finish the steps. Google Analytics is not needed.

### 2.2 Turn on logins

1. In the console, open **Build > Authentication** and click **Get started**.
2. Under **Sign-in method**, enable **Email/Password**.

The app uses Email/Password to register and log in, sends a verification email after registering, and sends password reset emails. Firebase's default email templates are used.

### 2.3 Create the database

1. Open **Build > Firestore Database** and click **Create database**.
2. Choose a location. Ours is `asia-southeast1` (Singapore), the closest to Malaysia. The location cannot be changed later.
3. Start in **production mode**. The real rules are deployed in step 2.6.

The app creates its collections (`accounts`, `listings`, `claims`, `handovers`, `reports`, `familyCodes`, `settings`, `notifications`, `vanWaitlist`, `foodRequests`, `vans`, `savedItems`, `products`, `barcodeChecks`) by itself when it first saves data, so nothing has to be created by hand.

### 2.4 Link the code to the project

1. In the console, open **Project settings** (the gear icon), and under **Your apps** click the web icon `</>` to register a web app. Firebase Hosting can be ticked here or set up later.
2. Copy the `firebaseConfig` values it shows into `src/data/firebase.js`, replacing the existing ones.
3. Put the new project id in `.firebaserc`:

   ```json
   {
     "projects": {
       "default": "your-project-id"
     }
   }
   ```

### 2.5 Install the code

Follow steps 1 to 4 of [Run the existing project](#1-run-the-existing-project). The app now runs against the new project.

### 2.6 Deploy the database rules

The rules in `firestore.rules` let anyone who is logged in read and write. This is kept simple on purpose for the prototype; the checks on who may do what are in the app code (`src/data/rules.js`).

```bash
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules
```

No database indexes need to be created: the app only uses simple queries that Firestore indexes by itself.

`firebase-tools` is Firebase's command-line tool. `npx` downloads and runs it, so it does not need installing first. `login` opens the browser to sign in with the Google account that owns the project.

## 3. Data take-on

MealHub is a new system, so there is no old database to convert. The first data comes from the demo data in `src/data/seedData.js`:

1. Open the app with `?demo` at the end of the address, for example http://localhost:5173/?demo.
2. Press **Reset demo data** on the login screen.

This creates the demo logins the first time it runs, then fills the database with demo accounts (Food Partners, Receivers, a Family, an Admin and three Van Drivers, one for each van), listings, claims in every status and some notifications. The Admin and the Van Drivers cannot register in the app: only this reset creates them. The dates are worked out from the moment of the reset, so the data always looks current. Press it again just before a demo to get a fresh set. Accounts that testers registered themselves are kept.

The demo van claims are placed in the current or next van window, so they are only made when the reset is pressed between about 8 am and 9:30 pm.

The live site and local copies share one database, so a reset anywhere resets it for everyone.

## 4. Cut-over (going live)

1. Build the production version:

   ```bash
   npm run build
   ```

2. Deploy it to Firebase Hosting:

   ```bash
   npx firebase-tools deploy --only hosting
   ```

   `firebase.json` tells Firebase to serve the `dist` folder and to send every address to `index.html`, so links such as `/my-listings` work when opened directly.

3. Open the address it prints (`https://<project-id>.web.app`), log in and check the main pages.
4. Load the data with **Reset demo data** (see [Data take-on](#3-data-take-on)).

A new version goes live the same way: build, then deploy. Users get it the next time they open or refresh the page.

## Project structure

| Path | What it holds |
| --- | --- |
| `src/pages/` | One file per screen (Login, Create Listing, Listing Detail, Best matches, Notifications, Impact, Van Driver runs...) |
| `src/pages/admin/` | The Admin's pages (verification, problem reports, van requests, van status, food requests...) |
| `src/pages/profile/` | One page per Profile section (details, location, Food we need, notification settings...) |
| `src/components/` | Pieces shared by several screens (bars, scanners, photo picker, map pin picker...) |
| `src/data/firebase.js` | The link to the Firebase project |
| `src/data/store.js` | Every read and write to the database; the only file that talks to Firebase |
| `src/data/rules.js` | The app's rules as plain functions (claim cap, timeouts, date reading...), with tests in `rules.test.js` |
| `src/data/popups.js` | Shows a browser pop-up for a new notification while the site is open |
| `src/data/seedData.js` | The demo data used by Reset demo data |
| `public/photos/` | Sample photos for the demo listings |
| `scripts/` | `barcode-hit-rate.js`, which measures how many barcodes Open Food Facts knows (for the evaluation) |
| `firestore.rules` | The database security rules |
| `firebase.json`, `.firebaserc` | Firebase Hosting settings and the project id |

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `npm` is not recognised | Install Node.js, then open a new terminal |
| The camera does not start | Allow camera access in the browser. Cameras only work on `localhost` or an `https://` address |
| Barcode lookup says it couldn't reach Open Food Facts | Check the internet connection, or type the details by hand |
| The demo accounts box is missing | Add `?demo` to the end of the address |
| No notification pop-ups appear | Allow notifications for the site in the browser. Pop-ups only show while the site is open in a tab |
| Saving does nothing, and the browser console shows `resource-exhausted` | The free plan's daily database limit is used up. It resets at midnight Pacific time (4 pm in Malaysia) |
| No van claims after Reset demo data | Press the reset again between 8 am and 9:30 pm |
| `deploy` says permission denied | Log in with `npx firebase-tools login` using an account added to the Firebase project |
