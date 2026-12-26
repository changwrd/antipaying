# Browser and HTTP tests

Build with npm.cmd run build. Set $env:TEST_CHROME='1' and run npm.cmd run test:e2e from the root. The harness starts an isolated PostgreSQL test cluster and a production Next.js process on random loopback ports. The HTTP suite injects synthetic sessions directly into the disposable database. Chrome tests use public pages, check responsive sample filters and verify that changing language preserves form input. Public sample screenshots are stored under ignored private/. No live Supabase or Stellar traffic is needed.
