import { test, expect } from '@playwright/test'

test.describe('Primeiro acesso (auto-cadastro)', () => {
  test('link do login abre a tela de cadastro', async ({ page }) => {
    await page.goto('/login')
    await page.getByRole('link', { name: 'Criar conta' }).click()
    await expect(page).toHaveURL(/\/signup/)
    await expect(page.getByLabel('Matrícula')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Criar conta' })).toBeVisible()
  })

  test('matrícula aceita apenas números e cadastro conclui com sucesso', async ({ page }) => {
    let sent: Record<string, unknown> | null = null
    await page.route('**/auth/signup', async (route) => {
      sent = route.request().postDataJSON()
      await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ id: 'novo-id' }) })
    })

    await page.goto('/signup')
    await page.getByLabel('Nome completo').fill('Maria Souza')
    await page.getByLabel('E-mail').fill('maria@empresa.com')
    await page.getByLabel('Matrícula').fill('12a3b4')
    await expect(page.getByLabel('Matrícula')).toHaveValue('1234')
    await page.getByLabel('Senha').fill('senha1234')
    await page.getByRole('button', { name: 'Criar conta' }).click()

    await expect(page.getByText('Conta criada!')).toBeVisible()
    expect(sent).toMatchObject({ name: 'Maria Souza', email: 'maria@empresa.com', matricula: '1234', password: 'senha1234' })

    await page.getByRole('button', { name: 'Ir para o login' }).click()
    await expect(page).toHaveURL(/\/login/)
  })

  test('erro do backend (matrícula em uso) é exibido', async ({ page }) => {
    await page.route('**/auth/signup', (route) =>
      route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ message: 'Já existe uma conta com essa matrícula.' }) }),
    )
    await page.goto('/signup')
    await page.getByLabel('Nome completo').fill('João')
    await page.getByLabel('E-mail').fill('joao@empresa.com')
    await page.getByLabel('Matrícula').fill('999')
    await page.getByLabel('Senha').fill('senha1234')
    await page.getByRole('button', { name: 'Criar conta' }).click()
    await expect(page.getByRole('alert')).toContainText('Já existe uma conta com essa matrícula.')
  })
})
