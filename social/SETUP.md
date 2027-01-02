# Friends, chat, teams, gifts and admin: setup

GitHub Pages can only show pages, so accounts and messages live in a free Google Firebase project
("Spark" plan, no card needed). Until `config.js` is filled in, these features stay hidden.

## Turn it on (once)
1. Go to https://console.firebase.google.com and create a project. Google Analytics is not needed.
2. **Authentication**: press Get started, then **Sign-in method > Email/Password > Enable > Save**.
   Leave "Email link" off. Players never type an email; the site makes a pretend one from their name.
3. **Firestore Database**: press Create database. Pick **Standard** edition, a place near you, and **production mode**.
4. In Firestore open the **Rules** tab, delete what is there, paste all of `firestore.rules`, and press **Publish**.
5. On the project's front page press the web icon `</>`, type any nickname and press Register app.
   Copy `apiKey`, `authDomain`, `projectId` and `appId` into `config.js`. They are not secret.
6. Open the site with `#owner` at the end (`.../greekolives/#owner`), make your account, go to **ME** and
   type the owner code. It works once. After that, **ADMIN > Find a player > Make admin** adds more admins.

When `firestore.rules` changes, step 4 has to be done again.

## Good to know
- The word filter, mutes, bans, prices and admin powers are all in `firestore.rules`, checked by Google's servers.
- Admins can't open private chats. They see only the messages somebody reported.
- No email is collected, so a forgotten password can't be reset.
- Free plan limits per day: 50,000 reads and 20,000 writes. Past that, friends and chat stop until the next day; the games keep working.

## Testing
Run the Firestore emulator on 8080 and the Auth emulator on 9099 (project `demo-greek`), then:
- rules: `node social/test/rules.test.mjs` (needs `firebase` and `@firebase/rules-unit-testing`)
- the real screens: serve the repo locally and open `index.html?social=emu`

`firebase-13.5.1.min.js` is built from `firebase-entry.js`:
`npx esbuild firebase-entry.js --bundle --minify --format=iife --global-name=FB --target=es2019 --legal-comments=none`
