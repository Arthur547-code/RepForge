# RepForge

**RepForge** is an offline-first, mobile-first workout tracking application built with Expo and React Native. It lets users create workout templates, log exercises, browse an exercise library, and sync data to the cloud — all while working fully offline via local SQLite storage.

---

## 📱 Tech Stack

| Layer | Technology |
|-------|-----------|
| **Framework** | Expo SDK 57, React Native 0.86.3, React 19 |
| **Navigation** | Expo Router (file-based routing, `src/app/`) |
| **Styling** | NativeWind (Tailwind CSS for React Native) |
| **Authentication** | Better Auth (`better-auth` + `@better-auth/expo`) with Expo SecureStore |
| **Server Database** | PostgreSQL via `@neondatabase/serverless` + Drizzle ORM |
| **Local Database** | SQLite via `expo-sqlite` + Drizzle ORM (offline-first) |
| **Server State** | TanStack React Query v5 |
| **Forms** | React Hook Form + Zod validation |
| **Animations** | React Native Reanimated |
| **Images** | Cloudinary + Expo ImagePicker / FileSystem |
| **Notifications & Background Sync** | Expo Notifications + Expo Background Task / Task Manager |
| **Network Awareness** | `@react-native-community/netinfo` |

---

## 🏗️ Architecture

### Dual-Database (Offline-First) Pattern

RepForge uses a **client-first sync architecture**:

- **Client (SQLite, local):** Stores workouts, exercises, profiles, and a **sync queue** for pending mutations. The app works entirely offline.
- **Server (PostgreSQL, remote):** The source of truth for synced data. The sync engine replicates local changes to the server when online.
- **Sync Engine:** A queue-based system (`sync_queue` table) with FIFO processing, exponential backoff retry, stale-processing recovery, and a concurrency lock to prevent duplicate workers. Background tasks sync every 15 minutes even when the app is closed.

### Routing Structure (Expo Router)

```
/
  ├── (auth)/          ← Auth stack (sign-in, sign-up) — protected when logged out
  ├── (onboarding)/    ← Onboarding stack — protected when session exists but profile incomplete
  └── (app)/           ← Main app stack
      ├── (tabs)/      ← Tab navigator: Home, History, Workouts, Exercises, Profile
      ├── (modal)/     ← Modal stack: Workout Builder (create / [id] edit)
      └── workouts/[id] ← Workout detail screen
  └── api/             ← Server API routes (auth, workouts, profile/onboarding)
```

---

## ✨ Core Features

### 1. Authentication
Sign in / sign up via Better Auth. Sessions are persisted in Expo SecureStore. Deep linking uses the `repforge` scheme.

### 2. Onboarding
After sign-up, users complete a profile:
- Gender (male / female / other / prefer not to say)
- Experience level (beginner / intermediate / advanced)
- Training goal (muscle_gain / strength / fat_loss / general_fitness)
- Weight unit (kg / lb)

### 3. Workout Builder
Create or edit workout templates with:
- Name, description, cover image (local URI or Cloudinary URL)
- Ordered list of exercises with target sets, reps (min/max), rest seconds, target weight, notes
- Drag/reorder exercises, add from exercise library, save as draft

### 4. Workouts List
View all saved workouts with exercise count, total sets, estimated duration, and muscle groups. Supports pull-to-refresh, edit, and soft-delete.

### 5. Exercise Library
Searchable, paginated catalog of exercises filterable by muscle group, with detail bottom sheets (instructions, images, equipment).

### 6. Background Sync
Automatic sync on app launch, network reconnect, and every 15 minutes via background task. Push notifications notify when sync completes.

---

## 🗄️ Database Schemas

### Server (PostgreSQL)
| Table | Description |
|-------|-------------|
| `user` | Better Auth user accounts |
| `session` | Auth sessions |
| `account` | OAuth / credential accounts |
| `verification` | Email verification tokens |
| `profiles` | User onboarding data (gender, experience, goal, weight unit) |
| `exercises` | Global exercise catalog (category, force, level, mechanic, equipment, muscles, instructions, images) |
| `workouts` | Workout templates (name, description, image, timestamps, soft delete) |
| `workout_exercises` | Line items linking workouts to exercises with targets |

### Client (SQLite)
Mirrors the server schema (plus `image_local_uri` for offline image storage):
| Table | Description |
|-------|-------------|
| `workouts` | Local workout templates |
| `workout_exercises` | Local workout line items |
| `exercises` | Local exercise catalog |
| `profiles` | Local profile data |
| `sync_queue` | Pending mutations (entity, operation, payload, status, retry tracking, exponential backoff) |

---

## 🎨 Design System

- **Dark theme** by default (`#0B100D` background) with **lime accent** (`#C4F55A`)
- Inter font family
- Custom tab bar with animated workouts icon
- Frosted/glass surface cards
- Theme variables consumed via `useAppTheme()` from `@/theme/app-theme`

---

## 📁 Project Structure

```
src/
  app/                          # Expo Router routes (screens, layouts, API routes)
    (auth)/                     # Auth stack: sign-in, sign-up
    (onboarding)/               # Onboarding stack
    (app)/                      # Main app stack
      (tabs)/                   # Tab navigator: Home, History, Workouts, Exercises, Profile
      (modal)/                  # Modal stack: Workout Builder
      workouts/[id]/            # Workout detail
    api/                        # Server API routes (auth, workouts, profile/onboarding)
  features/
    auth/                       # Auth components, hooks, services, schemas
    workout/                    # Workout components, hooks, services, repositories, schemas
    exercises/                  # Exercise library components, hooks, services
    profile/                    # Profile components, hooks, services, schemas
    app/                        # App initialization service
  db/
    client/                     # SQLite schema + local DB instance
    server/                     # PostgreSQL schema + remote DB instance
  lib/
    auth/                       # Better Auth client + server instances
    cloudinary/                 # Image upload service
    images/                     # Image utilities
    network/                    # Network utilities
    notifications/              # Notification utilities
  sync/                         # Sync engine, background sync, network listener, queue
  theme/                        # Theme configuration
  shared/                       # Shared types, utils, validation
  contexts/                     # React contexts
  env/                          # Environment variables
```

---

## 🛠️ Available Scripts

| Script | Description |
|--------|-------------|
| `bun start` / `npx expo start -c` | Start the Expo dev server (with cache clear) |
| `bun android` | Start on Android |
| `bun ios` | Start on iOS |
| `bun web` | Start on web |
| `bun test` | Run Jest tests |
| `bun lint` | Run ESLint |
| `bun db:gen-client` | Generate Drizzle migrations for client (SQLite) |
| `bun db:gen-server` | Generate Drizzle migrations for server (PostgreSQL) |
| `bun db:push-server` | Push server schema migrations |
| `bun db:seed` | Seed the database |
| `bun db:seed-exercises` | Seed exercise data |
| `bun db:studio-client` | Open Drizzle Studio for client DB |
| `bun db:studio-server` | Open Drizzle Studio for server DB |

---

## 🚀 Getting Started

### Prerequisites
- Node.js / Bun
- Expo CLI
- A PostgreSQL database (Neon recommended) for the server
- Cloudinary account for image uploads

### Installation

```bash
# Install dependencies
bun install

# Copy environment variables
cp .env.example .env

# Configure .env with your values:
# - EXPO_PUBLIC_API_URL: Your Better Auth backend URL
# - Database credentials for Neon/PostgreSQL
# - Cloudinary credentials
```

### Database Setup

```bash
# Generate migrations
bun run db:gen-client
bun run db:gen-server

# Push server schema
bun run db:push-server

# Seed data
bun run db:seed
bun run db:seed-exercises
```

### Run the App

```bash
bun start
```

Then press `a` for Android, `i` for iOS, or `w` for web.

---

## 📦 Building for Production

RepForge uses **Continuous Native Generation (CNG)** — there are no `ios/` or `android/` directories checked in. Native projects are generated from `app.json`.

```bash
# Development build
npx eas-cli build --profile development

# Production build
npx eas-cli build

# Submit to app stores
npx eas-cli submit

# Over-the-air update
npx eas-cli update
```

> **Note:** After adding libraries with native code, you need a development build (`npx expo run:ios|android` or `eas build --profile development`). Expo Go only includes bundled native modules.

---

## 🔑 Key Implementation Details

### Sync Flow
1. Local mutation (create/update/delete workout) is written to SQLite **and** enqueued in `sync_queue` within the same transaction.
2. `syncEngine.sync()` processes the queue in FIFO order, dispatching each item to the server API via `authClient.$fetch()`.
3. On success, the queue row is deleted. On failure, exponential backoff is applied and the item is retried later.
4. A concurrency lock (`isSyncing`) prevents multiple sync workers from running simultaneously.
5. Background task (`REPFORGE_BACKGROUND_SYNC_TASK`) runs every 15 minutes to sync when the app is closed.

### Workout Save Flow
1. `workoutService.saveWorkout()` generates a UUID (or uses existing ID for edits).
2. Image is persisted locally via `workoutImageService.persist()` if it's a local file URI.
3. Workout and exercises are upserted in a SQLite transaction.
4. A `workout` create/update/delete operation is enqueued to `sync_queue`.
5. `syncEngine.sync()` is triggered to push changes to the server.

### Image Handling
- Local images are stored via Expo FileSystem and tracked with `image_local_uri`.
- When syncing to server, images are uploaded to Cloudinary via `cloudinaryUploadService.uploadImageFromUri()`.
- The Cloudinary secure URL replaces the local URI on the server record.

---

## 📜 License

MIT License — see [LICENSE](LICENSE) for details.

---

*Built with Expo, React Native, and Drizzle ORM.*