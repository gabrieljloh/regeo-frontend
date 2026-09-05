import { test, expect, type Page } from '@playwright/test'
import { mockAuth } from './helpers/auth'

/**
 * Smoke test de layout mobile — roda no projeto `mobile` (Pixel 5) e também no
 * `chromium`. Cobre regressões de layout que INDEPENDEM do runtime do aparelho:
 * barra de navegação ancorada no rodapé dentro do viewport, ausência de scroll
 * horizontal, alvos de toque adequados e renderização das telas principais.
 *
 * NÃO cobre (o viewport do Playwright é fixo, sem "chrome" do navegador dentro
 * dele → 100vh == 100dvh): o colapso da barra de endereço dinâmica do Chrome
 * Android e os safe-area insets de notch. Isso só é verificável em emulador/
 * aparelho Android real (Playwright Android API via ADB) ou nuvem de devices.
 */

// Concede GPS para as telas do técnico (Relatórios/Lista) renderizarem por completo
async function grantGps(page: Page) {
  await page.context().grantPermissions(['geolocation'])
  await page.context().setGeolocation({ latitude: -23.5505, longitude: -46.6333 })
}

async function hasHorizontalOverflow(page: Page): Promise<boolean> {
  return page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  )
}

test.describe('Layout mobile — barra de navegação', () => {
  test.beforeEach(async ({ page }) => {
    await grantGps(page)
    await mockAuth(page)
  })

  test('nav fica ancorada no rodapé, inteira dentro do viewport', async ({ page }) => {
    await page.goto('/list')
    const nav = page.locator('nav')
    await expect(nav).toBeVisible()

    const vp = page.viewportSize()!
    const box = (await nav.boundingBox())!

    // Borda inferior da nav coincide com a base do viewport (não é cortada nem
    // empurrada para fora). É esta invariante que o fix 100vh→100dvh protege.
    expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 1)
    expect(box.y + box.height).toBeGreaterThan(vp.height - 2)
    // E começa dentro do viewport (não empurrada para baixo)
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.y).toBeLessThan(vp.height)
  })

  test('botão flutuante (+) tem alvo de toque adequado (>= 44px)', async ({ page }) => {
    await page.goto('/list')
    const fab = page.locator('nav').getByRole('link', { name: 'Adicionar registro' })
    await expect(fab).toBeVisible()

    const box = (await fab.boundingBox())!
    expect(box.width).toBeGreaterThanOrEqual(44)
    expect(box.height).toBeGreaterThanOrEqual(44)

    // O FAB não pode transbordar a lateral direita do viewport
    const vp = page.viewportSize()!
    expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 1)
  })
})

test.describe('Layout mobile — sem scroll horizontal', () => {
  test.beforeEach(async ({ page }) => {
    await grantGps(page)
    await mockAuth(page)
  })

  for (const path of ['/list', '/reports', '/profile']) {
    test(`${path} não gera overflow horizontal`, async ({ page }) => {
      await page.goto(path)
      await expect(page.locator('nav')).toBeVisible()
      await page.waitForLoadState('networkidle')
      expect(await hasHorizontalOverflow(page)).toBe(false)
    })
  }
})

test.describe('Layout mobile — telas principais renderizam', () => {
  test.beforeEach(async ({ page }) => {
    await grantGps(page)
    await mockAuth(page)
  })

  test('Lista exibe cabeçalho e nav', async ({ page }) => {
    await page.goto('/list')
    await expect(page.getByRole('heading', { name: 'Registros' })).toBeVisible()
    await expect(page.locator('nav')).toBeVisible()
  })

  test('Relatórios exibe cabeçalho e nav', async ({ page }) => {
    await page.goto('/reports')
    await expect(page.getByRole('heading', { name: 'Relatórios' })).toBeVisible()
    await expect(page.locator('nav')).toBeVisible()
  })

  test('Perfil exibe ações e nav', async ({ page }) => {
    await page.goto('/profile')
    await expect(page.getByRole('button', { name: 'Sair da conta' })).toBeVisible({ timeout: 8000 })
    await expect(page.locator('nav')).toBeVisible()
  })
})
