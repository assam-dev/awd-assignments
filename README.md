# Starting Application - NextJS TypeScript

---

## Login & Registration (MongoDB + JWT)

1. Install and start MongoDB (Community Server) and open **MongoDB Compass**.
2. In Compass connect to `mongodb://127.0.0.1:27017`.
3. Check the `.env.local` file in the project root (copy `.env.example` if it is missing):
   - `MONGODB_URI=mongodb://127.0.0.1:27017/form_evaluation`
   - `JWT_SECRET=` a long random text
4. `npm install`, then `npm run dev` and open http://localhost:3002
5. Register at `/register`, log in at `/login`. In Compass you will see the database
   `form_evaluation` -> collection `users` (the password is stored as a bcrypt hash).

| Page / API | What it does |
| --- | --- |
| `/register` | name, contact no, email, password -> validated in browser and server -> saved in MongoDB -> redirect to `/login` |
| `/login` | validates input -> checks email + password in MongoDB -> saves the JWT in `localStorage` -> redirect to `/dashboard` |
| `/dashboard` | opens only with a valid JWT; otherwise redirects to `/login` |
| `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` | the API routes behind the pages |
