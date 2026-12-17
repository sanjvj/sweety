import { defineConfig } from '@neon/config/v1';

// https://neon.com/docs/reference/cli-reference
// Prisma owns migrations and Express owns authentication.
export default defineConfig({
  auth: false,
  envFiles: ['.env.neon'],
});
