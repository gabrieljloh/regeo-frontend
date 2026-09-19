import type { Page } from '@playwright/test'

const PROJECT_REF = 'rfffqfnrebimyzrzdcdi'
const STORAGE_KEY = `sb-${PROJECT_REF}-auth-token`

// Fake session injected into localStorage before page load so Supabase
// treats the browser as already authenticated — avoids hitting real auth APIs.
const FAKE_SESSION = {
  access_token: 'fake-access-token',
  refresh_token: 'fake-refresh-token',
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  expires_in: 3600,
  token_type: 'bearer',
  user: {
    id: 'test-user-id',
    aud: 'authenticated',
    email: 'tecnico@regeo.test',
    role: 'authenticated',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    app_metadata: { provider: 'email' },
    user_metadata: {},
  },
}

// Mock Supabase auth and API calls so tests run fully offline.
export async function mockAuth(page: Page, role: 'admin' | 'technician' = 'technician') {
  const supabaseBase = `https://${PROJECT_REF}.supabase.co`

  await page.route(`${supabaseBase}/rest/v1/profiles**`, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ role }) })
  )

  // Return the fake session on every auth check
  await page.route(`${supabaseBase}/auth/v1/user`, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(FAKE_SESSION.user) })
  )

  // Intercept token refresh so Supabase does not log out when the token appears expired
  await page.route(`${supabaseBase}/auth/v1/token**`, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(FAKE_SESSION) })
  )

  // Intercepta o backend REST em qualquer host. O base vem de VITE_API_URL
  // (hoje apontando para produção, /api/v1), então casar por caminho via regex —
  // e não por host fixo — evita chamadas reais. Mocks específicos por teste,
  // registrados depois, têm precedência sobre este catch-all.
  await page.route(/\/api\/v1\//, (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
  )

  // Inject the fake session into localStorage before the app boots.
  // Também marca o pop-up de novidades como já visto (deve casar com
  // WHATS_NEW_VERSION em src/components/WhatsNewDialog.tsx) para o dialog não
  // sobrepor as telas durante os testes.
  await page.addInitScript(
    ({ key, session }) => {
      localStorage.setItem(key, JSON.stringify(session))
      localStorage.setItem('regeo:whatsNewSeen', 'pin-colors-2026-09')
    },
    { key: STORAGE_KEY, session: FAKE_SESSION }
  )
}
