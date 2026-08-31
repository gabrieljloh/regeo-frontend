import { test, expect, type Page } from '@playwright/test'
import { mockAuth } from './helpers/auth'

// ─── helpers ──────────────────────────────────────────────────────────────────

function mockRecordDetail(page: Page, overrides: Record<string, unknown> = {}) {
  const base = {
    id: 'test-record-id',
    location: { type: 'Point', coordinates: [-46.6333, -23.5505] },
    diameterMm: 100,
    type: 'ball',
    material: 'pvc',
    observations: 'Obs de teste',
    address: 'Rua Teste, 123',
    accessCondition: null,
    openingStatus: null,
    turnsOpen: null,
    localId: null,
    authorId: 'test-user-id',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    author: { id: 'test-user-id', name: 'Técnico Teste', email: 'tecnico@regeo.test' },
    photos: [],
    history: [],
    ...overrides,
  }
  page.route('http://localhost:3000/api/v1/records/test-record-id', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(base) })
  )
}

// ─── Formulário — campos novos ────────────────────────────────────────────────

test.describe('Formulário de registro — campos técnicos', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuth(page)
    // Technician path: GPS indisponível → form renderiza com coords 0,0
    await page.goto('/add')
    await expect(page.locator('form')).toBeVisible({ timeout: 8000 })
  })

  test('exibe campo Condição de acesso com opções corretas', async ({ page }) => {
    const select = page.getByLabel('Condição de acesso')
    await expect(select).toBeVisible()
    await expect(select.getByRole('option', { name: '— Não informado —' })).toBeAttached()
    await expect(select.getByRole('option', { name: 'Acessível' })).toBeAttached()
    await expect(select.getByRole('option', { name: 'Obstruído / Tapado' })).toBeAttached()
  })

  test('exibe campo Posição da válvula com opções corretas', async ({ page }) => {
    const select = page.getByLabel('Posição da válvula')
    await expect(select).toBeVisible()
    await expect(select.getByRole('option', { name: 'Totalmente aberta' })).toBeAttached()
    await expect(select.getByRole('option', { name: 'Totalmente fechada' })).toBeAttached()
    await expect(select.getByRole('option', { name: 'Parcialmente aberta' })).toBeAttached()
  })

  test('Voltas abertas aparece somente quando Parcialmente aberta', async ({ page }) => {
    const voltas = page.getByLabel('Voltas abertas')

    // Começa oculto
    await expect(voltas).not.toBeVisible()

    // Seleciona Parcialmente aberta → aparece
    await page.getByLabel('Posição da válvula').selectOption('partially_open')
    await expect(voltas).toBeVisible()

    // Muda para Totalmente aberta → some
    await page.getByLabel('Posição da válvula').selectOption('fully_open')
    await expect(voltas).not.toBeVisible()

    // Muda para Totalmente fechada → some
    await page.getByLabel('Posição da válvula').selectOption('fully_closed')
    await expect(voltas).not.toBeVisible()

    // Volta para Parcialmente → reaparece
    await page.getByLabel('Posição da válvula').selectOption('partially_open')
    await expect(voltas).toBeVisible()
  })

  test('Voltas abertas aceita valores decimais', async ({ page }) => {
    await page.getByLabel('Posição da válvula').selectOption('partially_open')
    const voltas = page.getByLabel('Voltas abertas')
    await voltas.fill('1.5')
    await expect(voltas).toHaveValue('1.5')
  })

  test('formulário inclui todos os campos técnicos esperados', async ({ page }) => {
    await expect(page.getByLabel('Tipo de registro')).toBeVisible()
    await expect(page.getByLabel('Diâmetro da rede (mm)')).toBeVisible()
    await expect(page.getByLabel('Material da rede')).toBeVisible()
    await expect(page.getByLabel('Condição de acesso')).toBeVisible()
    await expect(page.getByLabel('Posição da válvula')).toBeVisible()
    await expect(page.getByLabel('Observações')).toBeVisible()
  })
})

// ─── Tela de detalhes — campos novos ─────────────────────────────────────────

test.describe('Tela de detalhes — campos técnicos', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuth(page)
  })

  test('exibe Condição de acesso e Posição da válvula quando preenchidos', async ({ page }) => {
    mockRecordDetail(page, {
      accessCondition: 'obstructed',
      openingStatus: 'partially_open',
      turnsOpen: 2.5,
    })

    await page.goto('/records/test-record-id')
    await page.waitForLoadState('networkidle')

    await expect(page.getByText('Condição de acesso')).toBeVisible()
    await expect(page.getByText('Obstruído / Tapado')).toBeVisible()
    await expect(page.getByText('Posição da válvula')).toBeVisible()
    // Parcialmente aberta com voltas
    await expect(page.getByText(/Parcialmente aberta/)).toBeVisible()
    await expect(page.getByText(/2\.5 volta/)).toBeVisible()
  })

  test('oculta Condição e Posição quando não preenchidos', async ({ page }) => {
    mockRecordDetail(page, { accessCondition: null, openingStatus: null })

    await page.goto('/records/test-record-id')
    await page.waitForLoadState('networkidle')

    await expect(page.getByText('Condição de acesso')).not.toBeVisible()
    await expect(page.getByText('Posição da válvula')).not.toBeVisible()
  })

  test('exibe Acessível corretamente', async ({ page }) => {
    mockRecordDetail(page, {
      accessCondition: 'accessible',
      openingStatus: 'fully_open',
    })

    await page.goto('/records/test-record-id')
    await page.waitForLoadState('networkidle')

    await expect(page.getByText('Acessível')).toBeVisible()
    await expect(page.getByText('Totalmente aberta')).toBeVisible()
  })

  test('exibe Totalmente fechada sem campo de voltas', async ({ page }) => {
    mockRecordDetail(page, {
      openingStatus: 'fully_closed',
      turnsOpen: null,
    })

    await page.goto('/records/test-record-id')
    await page.waitForLoadState('networkidle')

    await expect(page.getByText('Totalmente fechada')).toBeVisible()
    await expect(page.getByText(/volta/)).not.toBeVisible()
  })
})

// ─── Tela de edição — pré-preenchimento ──────────────────────────────────────

test.describe('Tela de edição — pré-preenchimento dos campos novos', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuth(page)
    // Mock PUT to succeed
    await page.route('http://localhost:3000/api/v1/records/test-record-id', (route) => {
      if (route.request().method() === 'PUT') {
        route.fulfill({ status: 200, contentType: 'application/json', body: '{}' })
      } else {
        route.continue()
      }
    })
  })

  test('pré-preenche Condição de acesso e Posição da válvula ao editar', async ({ page }) => {
    mockRecordDetail(page, {
      accessCondition: 'obstructed',
      openingStatus: 'partially_open',
      turnsOpen: 2,
    })

    await page.goto('/records/test-record-id/edit')
    await expect(page.locator('form')).toBeVisible({ timeout: 8000 })

    await expect(page.getByLabel('Condição de acesso')).toHaveValue('obstructed')
    await expect(page.getByLabel('Posição da válvula')).toHaveValue('partially_open')
    await expect(page.getByLabel('Voltas abertas')).toHaveValue('2')
  })

  test('pré-preenche campos em branco quando registro não tem esses dados', async ({ page }) => {
    mockRecordDetail(page, { accessCondition: null, openingStatus: null, turnsOpen: null })

    await page.goto('/records/test-record-id/edit')
    await expect(page.locator('form')).toBeVisible({ timeout: 8000 })

    await expect(page.getByLabel('Condição de acesso')).toHaveValue('')
    await expect(page.getByLabel('Posição da válvula')).toHaveValue('')
    await expect(page.getByLabel('Voltas abertas')).not.toBeVisible()
  })
})

// ─── Lista — robustez contra null ────────────────────────────────────────────

test.describe('Lista de registros — robustez', () => {
  test('não crasha quando registros têm campos nulos', async ({ page }) => {
    // Fornece GPS para o path do técnico disparar a chamada de API
    await page.context().grantPermissions(['geolocation'])
    await page.context().setGeolocation({ latitude: -23.5505, longitude: -46.6333 })

    await mockAuth(page)

    // Sobrescreve o mock padrão com registros contendo type null
    const nullTypeRecord = {
      id: 'rec-1',
      location_wkt: 'POINT(-46.6333 -23.5505)',
      diameter_mm: '100',
      type: null,
      material: 'pvc',
      observations: null,
      address: 'Rua sem tipo',
      access_condition: null,
      opening_status: null,
      turns_open: null,
      author_id: 'test-user-id',
      author_name: 'Técnico',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      distance_meters: 50,
    }
    await page.route('http://localhost:3000/api/v1/records/nearby**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([nullTypeRecord]) })
    )

    await page.goto('/list')
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(1500)

    // Página renderiza sem crash (TypeBadge com type null não explode)
    await expect(page.locator('ul')).toBeVisible()
    await expect(page.getByText('Rua sem tipo')).toBeVisible()
  })
})
