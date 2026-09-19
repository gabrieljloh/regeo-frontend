import { test, expect } from '@playwright/test'
import { mockAuth } from './helpers/auth'

const STORAGE_KEY = 'regeo:whatsNewSeen'
const WHATS_NEW_VERSION = 'pin-colors-2026-09'

test.describe('Pop-up de novidades (cores dos pins)', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuth(page)
    // mockAuth marca o pop-up como já visto; aqui limpamos o flag DEPOIS,
    // simulando um usuário que acabou de atualizar e ainda não viu as novidades.
    await page.addInitScript((key) => localStorage.removeItem(key), STORAGE_KEY)
  })

  test('aparece após a atualização e descreve as cores dos pins', async ({ page }) => {
    await page.goto('/')
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('Pins azuis: registros totalmente abertos')
    await expect(dialog).toContainText('Pins vermelhos: registros totalmente fechados')
    await expect(dialog).toContainText('Pins verdes: registros parcialmente abertos')
  })

  test('some ao confirmar e não reaparece (marca versão como vista)', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Entendi' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBe(WHATS_NEW_VERSION)
  })

  test('não aparece quando a versão já foi vista', async ({ page }) => {
    await page.addInitScript(
      ({ key, version }) => localStorage.setItem(key, version),
      { key: STORAGE_KEY, version: WHATS_NEW_VERSION }
    )
    await page.goto('/')
    await expect(page.getByRole('dialog')).toBeHidden()
  })
})
