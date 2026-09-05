import { test, expect } from '@playwright/test'
import { mockAuth } from './helpers/auth'

// ─── Unauthenticated behaviour ───────────────────────────────────────────────

test.describe('Sem autenticação', () => {
  test('redireciona / para /login', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/login/)
    await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible()
  })

  test('redireciona qualquer rota protegida para /login', async ({ page }) => {
    for (const route of ['/list', '/add', '/reports', '/profile']) {
      await page.goto(route)
      await expect(page).toHaveURL(/\/login/)
    }
  })

  test('página de login exibe campos e botão', async ({ page }) => {
    await page.goto('/login')
    await expect(page.getByLabel('E-mail')).toBeVisible()
    await expect(page.getByLabel('Senha')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible()
  })

  test('login com credenciais inválidas exibe mensagem de erro', async ({ page }) => {
    await page.goto('/login')
    await page.getByLabel('E-mail').fill('invalido@teste.com')
    await page.getByLabel('Senha').fill('senhaerrada')
    await page.getByRole('button', { name: 'Entrar' }).click()
    // Button shows loading state
    await expect(page.getByRole('button', { name: 'Entrando…' })).toBeVisible()
    // Error message appears after response
    await expect(page.getByRole('alert')).toBeVisible({ timeout: 10000 })
  })

  test('/login redireciona para / quando já autenticado', async ({ page }) => {
    await mockAuth(page)
    await page.goto('/login')
    await expect(page).toHaveURL('http://localhost:5173/')
  })
})

// ─── BottomNav — itens visíveis ───────────────────────────────────────────────

test.describe('Barra de navegação', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuth(page)
    await page.goto('/')
  })

  test('exibe todos os cinco itens da barra', async ({ page }) => {
    const nav = page.locator('nav')
    await expect(nav.getByRole('link', { name: 'Mapa' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Lista' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Adicionar registro' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Relatórios' })).toBeVisible()
    await expect(nav.getByRole('link', { name: 'Perfil' })).toBeVisible()
  })
})

// ─── Navegação entre rotas ────────────────────────────────────────────────────

test.describe('Navegação autenticada', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuth(page)
    await page.goto('/')
  })

  test('Lista → /list', async ({ page }) => {
    await page.locator('nav').getByRole('link', { name: 'Lista' }).click()
    await expect(page).toHaveURL(/\/list/)
  })

  test('Adicionar (+) → /add', async ({ page }) => {
    await page.locator('nav').getByRole('link', { name: 'Adicionar registro' }).click()
    await expect(page).toHaveURL(/\/add/)
  })

  test('Relatórios → /reports', async ({ page }) => {
    await page.locator('nav').getByRole('link', { name: 'Relatórios' }).click()
    await expect(page).toHaveURL(/\/reports/)
  })

  test('Perfil → /profile', async ({ page }) => {
    await page.locator('nav').getByRole('link', { name: 'Perfil' }).click()
    await expect(page).toHaveURL(/\/profile/)
  })

  test('Mapa → retorna para /', async ({ page }) => {
    await page.locator('nav').getByRole('link', { name: 'Lista' }).click()
    await page.locator('nav').getByRole('link', { name: 'Mapa' }).click()
    await expect(page).toHaveURL('http://localhost:5173/')
  })

  test('rota inexistente redireciona para /', async ({ page }) => {
    await page.goto('/rota-que-nao-existe')
    await expect(page).toHaveURL('http://localhost:5173/')
  })
})

// ─── Deep links ───────────────────────────────────────────────────────────────

test.describe('Deep links autenticados', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuth(page)
  })

  test('acesso direto a /list carrega a página', async ({ page }) => {
    await page.goto('/list')
    await expect(page).toHaveURL(/\/list/)
    await expect(page.locator('nav')).toBeVisible()
  })

  test('acesso direto a /add carrega a página', async ({ page }) => {
    await page.goto('/add')
    await expect(page).toHaveURL(/\/add/)
    await expect(page.locator('nav')).toBeVisible()
  })

  test('acesso direto a /reports carrega a página', async ({ page }) => {
    await page.goto('/reports')
    await expect(page).toHaveURL(/\/reports/)
    await expect(page.locator('nav')).toBeVisible()
  })

  test('acesso direto a /profile carrega a página', async ({ page }) => {
    await page.goto('/profile')
    await expect(page).toHaveURL(/\/profile/)
    await expect(page.locator('nav')).toBeVisible()
  })
})
