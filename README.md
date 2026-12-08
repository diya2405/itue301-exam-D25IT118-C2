# itue301-exam-D25IT118-C2 — MediSlot Clinic Appointment Booking System

**Course:** ITUE301: Advanced Web Development Frameworks (Set B)  
**Institution:** CSPIT, CHARUSAT  
**Tech Stack:** React (Vite) + Express.js + MongoDB (Mongoose) + JWT + bcrypt + node-cache + Node.js EventEmitter

---

## Project Structure

```text
├── backend/
│   ├── events/             # Custom EventEmitter singleton (appointmentEvents.js)
│   ├── listeners/          # Async SMS reminder listener (reminderListener.js)
│   ├── middleware/         # requestLogger, authGuard, authorize, validateAppointment, notFoundHandler, errorHandler
│   ├── models/             # User, Doctor, Appointment Mongoose schemas
│   ├── routes/             # authRoutes, doctorRoutes, appointmentRoutes
│   ├── utils/              # node-cache setup & shared constants
│   ├── .env.example
│   ├── package.json
│   ├── seed.js             # Seeds 4 doctors (1 unavailable) & doctor login user
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── api/            # Fetch wrapper using VITE_API_URL
│   │   ├── components/     # AppointmentCard, NavBar, ProtectedRoute
│   │   ├── context/        # AuthContext (user, token, role, login, logout)
│   │   ├── pages/          # LoginPage, BookAppointmentPage, MyAppointmentsPage, DoctorPanel
│   │   ├── App.jsx         # Routes + React.lazy / Suspense for DoctorPanel
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
├── .env.example
└── README.md
```

---

## MongoDB Setup & Seeding

1. Create a MongoDB Atlas cluster (or local MongoDB instance) and allow your IP address in Network Access.
2. Copy `backend/.env.example` to `backend/.env` and configure `MONGO_URI`, `JWT_SECRET`, and `PORT`:
   ```env
   MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/medislot?retryWrites=true&w=majority
   JWT_SECRET=your_super_secret_jwt_key_here
   PORT=5000
   ```
3. Seed sample doctors (including 1 doctor with `isAvailable: false`) and a doctor account (`doctor@medislot.com` / `Doctor@123`):
   ```bash
   cd backend
   npm install
   node seed.js
   ```

---

## Run Instructions

### Backend
```bash
cd backend
npm install
npm start
# or: node server.js
```
The API server starts on `http://localhost:5000` (base path `/api/v1`).

### Frontend
1. Copy `frontend/.env.example` to `frontend/.env` and verify:
   ```env
   VITE_API_URL=http://localhost:5000/api/v1
   ```
2. Install dependencies and start the Vite dev server:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
3. To create a production build:
   ```bash
   npm run build
   ```

---

## Task 2: Lazy Loading Bundle Size Measurement

`DoctorPanel` is loaded via `React.lazy(() => import('./pages/DoctorPanel'))` wrapped in `<Suspense fallback={...}>`.

| Build Configuration | Main JS Bundle (`index-*.js`) | Gzipped Size | Separate `DoctorPanel` Chunk |
| :--- | :--- | :--- | :--- |
| Before Lazy Loading (static import) | `178.85 kB` | `57.56 kB` | None (bundled in main chunk) |
| After Lazy Loading (`React.lazy` + `Suspense`) | `177.99 kB` | `57.65 kB` | `DoctorPanel-C9TTCpFO.js` (`3.35 kB`, gzip `1.42 kB`) |

---

## Task 3: Richardson Maturity Model Level

The MediSlot REST API reaches **Level 2** of the Richardson Maturity Model.  
It exposes distinct resource-oriented URIs (`/api/v1/doctors`, `/api/v1/appointments`, `/api/v1/auth/...`) and uses semantic HTTP verbs (`GET`, `POST`, `PATCH`) with appropriate HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`). It does not implement Level 3 because JSON responses do not embed HATEOAS hypermedia links.

---

## Task 4: Mongoose Schemas, Compound Indexes & Error Mapping

- **Schemas (`{ timestamps: true }`):** `User`, `Doctor`, and `Appointment` with schema-level `required`, `unique`, `enum`, `min`/`max`, and `match` validation.
- **Compound Indexes on `Appointment`:** `{ doctorId: 1, date: 1, timeSlot: 1 }` and `{ patientId: 1, date: -1 }`.
- **Mapped Error Examples:**
  - `ValidationError` (`400`): `{ "success": false, "message": "Name is required; Phone must be a 10-digit number", "errors": ["Name is required", "Phone must be a 10-digit number"] }`
  - Duplicate Key `11000` (`409`): `{ "success": false, "message": "email already exists" }`
  - `CastError` (`400`): `{ "success": false, "message": "Invalid <field> format" }`

---

## Task 5(b): `GET /api/v1/doctors` Cache Timing Evidence

| Request # | `X-Cache` Header | Response Time (ms) |
| :--- | :--- | :--- |
| Request 1 | `MISS` | `202.80 ms` |
| Request 3 (after `PATCH /doctors/:id`) | `MISS` | `175.46 ms` |
| Request 5 (after `PATCH /doctors/:id`) | `MISS` | `191.26 ms` |
| **Average MISS** | — | **`189.84 ms`** |
| Request 2 | `HIT` | `3.50 ms` |
| Request 4 | `HIT` | `6.23 ms` |
| Request 6 | `HIT` | `4.86 ms` |
| **Average HIT** | — | **`4.86 ms`** |

**Interpretation:** Serving `GET /api/v1/doctors` from `node-cache` in RAM eliminates MongoDB Atlas network round-trips and database queries, reducing average response latency by ~97% (from `189.84 ms` to `4.86 ms`).

---

## Task 5(c): Event-Driven Asynchronous Reminder Console Evidence

```text
[REMINDER] start | 2026-12-08T09:17:11.880Z | Appointment MS1796721431536923 with Dr. Aarav Mehta on 2026-12-17 at 09:00
[POST] [/api/v1/appointments] [201] [506.92 ms]
[REMINDER] done  | 2026-12-08T09:17:13.894Z | SMS reminder sent for MS1796721431536923
```

---

## Task 5(d): Horizontal Scaling Analysis (3 Instances Behind Load Balancer)

Running 3 instances behind a load balancer breaks `node-cache`, in-process `EventEmitter`, and application-level slot checks because each instance maintains isolated process memory. Cache invalidation (`PATCH /doctors/:id`) on one instance leaves stale data in the other two instances' `node-cache`, requiring a shared external **Redis** cache; similarly, in-process `EventEmitter` reminders cannot survive process restarts or distribute load, so they should be replaced with a persistent external **message queue** (e.g., RabbitMQ or BullMQ/Redis). For slot clashes, concurrent requests hitting different instances can both pass `findOne()` before either writes, so the database must enforce atomicity via a **MongoDB partial unique compound index** on `{ doctorId: 1, date: 1, timeSlot: 1 }` where `status != 'cancelled'`. Externalizing state, events, and uniqueness locks adheres to **stateless service design**, allowing any load-balanced instance to serve any request safely.
