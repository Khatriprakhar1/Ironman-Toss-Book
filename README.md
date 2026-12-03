# Ironman Toss Book

Local cricket toss simulator with separate user and administrator screens. All amounts represent non-redeemable practice credits. The rupee symbol follows the supplied screens. No payment processing is connected.

## Local setup

Install Node.js 22.12+ (tested with 24), npm, MongoDB Community 7+ and mongosh. Run commands from the extracted project directory. Use a fresh data folder and keep the database terminal open.

```sh
mkdir data
mongod --dbpath ./data --replSet rs0 --bind_ip 127.0.0.1
```

In another terminal, initialize the local single-node replica set once. Transactions require a replica set.

```sh
mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'
mongosh --eval 'db.hello().isWritablePrimary'
npm ci
node -e "require('fs').copyFileSync('.env.example','.env')"
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Wait until the primary check returns true. Paste the generated random value into JWT_SECRET in .env. Set ADMIN_PASSWORD to a unique password (8 characters minimum, 72 bytes maximum). Optionally set SAMPLE_PASSWORD to a different password to create cricket_fan_01 with practice history. Leave it blank to skip that account.

```sh
npm run seed
npm run build
npm start
```

Seed once per empty database. It creates admin, settings and an open CSA fixture closing about two hours later. Remove the seed passwords from .env after initialization. On subsequent runs start mongod with the same arguments and run npm start. Rebuild after frontend changes.

- [Admin](http://localhost:3000/admin/login) uses username **admin** and your chosen password.
- [User login](http://localhost:3000/login) accepts admin-created accounts. Demo login creates a fresh isolated practice account each time. Reloading the same tab preserves access until logout or token expiry.
- In Settings enter your own HTTPS links for Telegram, WhatsApp, help, forgot access, match ID and score. Blank links display a configuration notice. Both user wallet buttons open Telegram. Only an admin can change balances through Wallet.
- In Users create accounts, inspect histories, reset passwords or edit account status. Editing an account signs it out. Use separate browser tabs to test different accounts.
- In Matches create a fixture or edit its status to publish (Open), suspend, resume or close it. Closing times use the browser's local timezone and are stored in UTC. Supply a tournament image under 670 KB or use the initials fallback. Logo crops come from the supplied screenshots.
- In Results review the outcome and totals before confirming. Settlement is final. Cancelled and no-result fixtures return stakes. Archive completed fixtures in Matches. Demo predictions settle separately within the same transaction and are excluded from regular account totals.
- Transactions supports filtering and CSV export. Reports group activity by local day, Monday-based week, month, user and match. Notifications supports broadcasts. Settings includes the audit log.

## Accounting and implementation

Balances, exposure and ledger values use integer hundredths. At placement the stake leaves available credit and enters exposure. At settlement exposure is released. A winning stake of 388 at 95% returns 756.60 including the stake. Profit rounds to the nearest hundredth. The rate is saved at placement. Losses have a zero-value settlement entry. The server checks deadlines independently of the displayed timer.

React, Router, Context, Axios and Lucide render the interface. Vite and Tailwind build it. Express serves the local app and API together. Socket.IO signals changes and each tab reloads its authorized data. JWT sessions expire after eight hours. Passwords use bcrypt. Password changes invalidate existing sessions.

The project uses one npm package. main.jsx coordinates navigation, user.jsx and admin.jsx contain the screens, shared.js holds common helpers, style.css the responsive rules, engine.js the business logic and server.js the API and Mongoose persistence. Each collection stores separate records. MongoDB transactions serialize updates through a revision document. Request IDs prevent replay of the same submission. A new confirmed prediction is a separate request.

Designed for small local datasets. Reads load collections into memory, filters and pagination run in the browser, and demo accounts persist until the database is cleared. Large images and long histories increase refresh costs. No external score feed is included.

## Checks

Run npm test for isolated accounting and validation checks. For integration checks use a separate disposable database, seed it and start the app with ADMIN_PASSWORD still set locally. Run node integration.js in another terminal. It creates test accounts, fixtures and permanent ledger entries. Never point it at records you wish to keep clean.

For a manual walkthrough, configure the contact links, open admin and user tabs, adjust a wallet, confirm a prediction, change the rate and settle. Verify the original rate in Bets, the resulting balance in Passbook and the matching transaction in the admin CSV. Repeat with cancellation. Check the mobile bottom navigation, countdown expiry and suspended login.

Optional browser smoke test requires Python with Playwright. Run `python -m pip install playwright`, then `python -m playwright install chromium` and `python browser_test.py`. Use a freshly seeded test database on port 3000 with the CSA fixture still open. Enter the local test admin password when prompted. The script creates a demo prediction and saves desktop and mobile screenshots in the working directory.
