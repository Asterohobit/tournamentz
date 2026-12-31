<p align="center">
  <img src=".github/banner.svg" alt="Tournamentz: group tables and a knockout tree with live results" width="100%">
</p>

# Tournamentz

<p align="center">
  <a href="https://github.com/Asterohobit/tournamentz/actions/workflows/code-quality.yml"><img src="https://github.com/Asterohobit/tournamentz/actions/workflows/code-quality.yml/badge.svg?branch=main" alt="Code quality"></a>
  <a href="https://github.com/Asterohobit/tournamentz/actions/workflows/test-coverage.yml"><img src="https://github.com/Asterohobit/tournamentz/actions/workflows/test-coverage.yml/badge.svg?branch=main" alt="Test coverage"></a>
  <img src="https://img.shields.io/badge/version-0.1.2-blue" alt="version 0.1.2">
</p>

Plan and carry out tournaments of any kind with Tournamentz.

## Run it on localhost

You need [Node.js](https://nodejs.org) 24 or newer.

1. Install the dependencies:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env`:

   ```sh
   cp .env.example .env
   ```

3. Generate a secret and enter it as `BETTER_AUTH_SECRET` in `.env`:

   ```sh
   node -e "console.log(crypto.randomUUID() + crypto.randomUUID())"
   ```

4. Create the database (run this again whenever `drizzle/` contains new migrations):

   ```sh
   npm run db:migrate
   ```

5. Start the app and open <http://localhost:5173>:

   ```sh
   npm run dev
   ```

## Development

| Command                 | Purpose                                                         |
| ----------------------- | --------------------------------------------------------------- |
| `npm test`              | Run the tests                                                   |
| `npm run test:coverage` | Run the tests with a coverage report                            |
| `npm run check`         | Check the types                                                 |
| `npm run lint`          | Check formatting and lint rules                                 |
| `npm run format`        | Format the code                                                 |
| `npm run build`         | Create a production build                                       |
| `npm run db:generate`   | Create a migration after changing `src/lib/server/db/schema.ts` |

The schedule and standings logic is in `src/lib/tournament` and does not depend on the database or the UI. Translations are in `messages`.
