import { z } from 'zod';

// Otherwise zod tries `new Function` to compile its checks, which the site's CSP refuses (D-36).
// Import this before creating a schema, which is when zod makes that attempt.
z.config({ jitless: true });
