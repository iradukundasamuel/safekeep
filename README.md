# SafeKeep
One Node service serves the website and the API. Data and uploaded files are kept in MySQL.

## Deploy on Render
1. Create a hosted MySQL database (for example Aiven, or MySQL as a paid Render private service). Note host, port, user, password, database name and CA certificate.
2. Push this folder to a GitHub repository, with `package.json` at the top level.
3. In Render choose New, then Blueprint, and pick the repository. `render.yaml` sets everything up.
4. Enter the values Render asks for. DB_CA is the whole certificate text; leave it empty if your host's certificate is publicly trusted. For a private Render MySQL, set DB_SSL to `false`.
5. Deploy. Tables are created automatically. Sign in with ADMIN_EMAIL and ADMIN_PASSWORD.

Notes: a free service sleeps after 15 minutes without visitors. The largest single file is 5 MB, which fits TiDB's row size limit (`MAX_FILE_MB` in `server/server.js`). Back up the database, because it holds the documents.

## Run on your computer
Needs Node 22 and MySQL. Create an empty database named `safekeep`, copy `server/.env.example` to `server/.env` and edit it, then:

    npm run build
    npm start

Open http://localhost:4000. While editing the front end, also run `npm run dev` in `client` and open http://localhost:5173.

## Payments
In the admin sidebar open Payments, set the price and save keys for Pesapal, MTN MoMo or Airtel Money. With no keys, users send money to the contact number. Every upgrade needs admin approval. Test with sandbox keys first. Some Airtel accounts require signed requests, which this code does not do.
