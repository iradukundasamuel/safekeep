# SafeKeep frontend
## Deploy
Use any static host (Vercel, Netlify, Render Static Site).
- Build command: `npm install && npm run build`
- Publish folder: `dist`
- Variable: `VITE_API_URL` = your backend address, without `/api`

The variable is read during the build, so rebuild after changing it. Then set `APP_URL` on the backend to this site's address.

## Run on your computer
Start the backend first, then run `npm install` and `npm run dev`, and open http://localhost:5173. No `.env` is needed.
