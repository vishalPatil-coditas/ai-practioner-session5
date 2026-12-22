# Incident Response

Next.js 16, PostgreSQL 18 and Prisma 7. Design and plan documents are in [docs/sdd](docs/sdd).

## Needs

- Node.js 26 (see `.nvmrc`); 24 also works
- Docker, for the local database and mail catcher

## Set up

```sh
npm ci
cp .env.example .env
npm run services:up
npm run dev
```

The app is at http://localhost:3000 and the health check at http://localhost:3000/api/health.

| Service             | Address               |
| ------------------- | --------------------- |
| PostgreSQL          | `127.0.0.1:5432`      |
| Mail catcher (SMTP) | `127.0.0.1:1025`      |
| Mail catcher (web)  | http://127.0.0.1:8025 |

## Commands

| Command                                         | Does                                          |
| ----------------------------------------------- | --------------------------------------------- |
| `npm run dev`                                   | Start the development server                  |
| `npm run build`                                 | Generate the Prisma client and build          |
| `npm start`                                     | Start the built app                           |
| `npm run lint`                                  | ESLint                                        |
| `npm run typecheck`                             | Type check                                    |
| `npm test`                                      | Vitest                                        |
| `npm run format` / `npm run format:check`       | Prettier                                      |
| `npm run services:up` / `npm run services:down` | Start or stop PostgreSQL and the mail catcher |

After changing `prisma/schema.prisma`, run `npx prisma generate`.
