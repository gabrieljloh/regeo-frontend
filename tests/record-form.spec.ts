import { test, expect, type Page } from '@playwright/test'
import { mockAuth } from './helpers/auth'

// ─── helpers ──────────────────────────────────────────────────────────────────

/**
 * Interage com um shadcn/Radix Select (NÃO é um <select> nativo, então
 * `selectOption`/`getByLabel` não funcionam): localiza o campo pela sua label,
 * abre o gatilho (`role="combobox"`) e clica na opção renderizada no portal.
 */
async function chooseOption(page: Page, fieldLabel: string, optionName: string) {
  const field = page.getByText(fieldLabel, { exact: true }).locator('xpath=..')
  await field.getByRole('combobox').click()
  await page.getByRole('option', { name: optionName, exact: true }).click()
}

/** Verifica o texto exibido pelo gatilho de um Radix Select (o valor atual). */
async function expectSelectDisplay(page: Page, fieldLabel: string, displayText: string) {
  const field = page.getByText(fieldLabel, { exact: true }).locator('xpath=..')
  await expect(field.getByRole('combobox')).toContainText(displayText)
}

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
  // Casa a chamada de API do backend (contém /api/v1/) — e NÃO a navegação do
  // SPA (localhost/records/...), que também bate em "records/:id". Só GET.
  page.route(/\/api\/v1\/records\/test-record-id($|\?)/, (route) => {
    if (route.request().method() !== 'GET') return route.continue()
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(base) })
  })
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
    const field = page.getByText('Condição de acesso', { exact: true }).locator('xpath=..')
    await field.getByRole('combobox').click()
    await expect(page.getByRole('option', { name: '— Não informado —' })).toBeVisible()
    await expect(page.getByRole('option', { name: 'Acessível' })).toBeVisible()
    await expect(page.getByRole('option', { name: 'Obstruído / Tapado' })).toBeVisible()
  })

  test('exibe campo Posição da válvula com opções corretas', async ({ page }) => {
    const field = page.getByText('Posição da válvula', { exact: true }).locator('xpath=..')
    await field.getByRole('combobox').click()
    await expect(page.getByRole('option', { name: 'Totalmente aberta' })).toBeVisible()
    await expect(page.getByRole('option', { name: 'Totalmente fechada' })).toBeVisible()
    await expect(page.getByRole('option', { name: 'Parcialmente aberta' })).toBeVisible()
  })

  test('Voltas abertas aparece somente quando Parcialmente aberta', async ({ page }) => {
    const voltas = page.getByLabel('Voltas abertas')

    // Começa oculto
    await expect(voltas).not.toBeVisible()

    // Seleciona Parcialmente aberta → aparece
    await chooseOption(page, 'Posição da válvula', 'Parcialmente aberta')
    await expect(voltas).toBeVisible()

    // Muda para Totalmente aberta → some
    await chooseOption(page, 'Posição da válvula', 'Totalmente aberta')
    await expect(voltas).not.toBeVisible()

    // Muda para Totalmente fechada → some
    await chooseOption(page, 'Posição da válvula', 'Totalmente fechada')
    await expect(voltas).not.toBeVisible()

    // Volta para Parcialmente → reaparece
    await chooseOption(page, 'Posição da válvula', 'Parcialmente aberta')
    await expect(voltas).toBeVisible()
  })

  test('Voltas abertas aceita valores decimais', async ({ page }) => {
    await chooseOption(page, 'Posição da válvula', 'Parcialmente aberta')
    const voltas = page.getByLabel('Voltas abertas')
    await voltas.fill('1.5')
    await expect(voltas).toHaveValue('1.5')
  })

  test('Atua como descarga aparece somente quando Totalmente fechada', async ({ page }) => {
    const label = 'Este registro atua como descarga?'
    await expect(page.getByText(label, { exact: true })).not.toBeVisible()

    await chooseOption(page, 'Posição da válvula', 'Totalmente fechada')
    await expect(page.getByText(label, { exact: true })).toBeVisible()

    // Muda para outra posição → some
    await chooseOption(page, 'Posição da válvula', 'Totalmente aberta')
    await expect(page.getByText(label, { exact: true })).not.toBeVisible()
  })

  test('formulário inclui todos os campos técnicos esperados', async ({ page }) => {
    // 4 selects Radix: Tipo, Material da rede, Condição de acesso, Posição da válvula
    await expect(page.getByRole('combobox')).toHaveCount(4)
    await expect(page.getByText('Tipo de registro', { exact: true })).toBeVisible()
    await expect(page.getByText('Material da rede', { exact: true })).toBeVisible()
    await expect(page.getByText('Condição de acesso', { exact: true })).toBeVisible()
    await expect(page.getByText('Posição da válvula', { exact: true })).toBeVisible()
    // Campos nativos (label associada por htmlFor)
    await expect(page.getByLabel('Diâmetro nominal da rede (mm)')).toBeVisible()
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
    // Espera a página carregar o registro antes de checar ausências
    await expect(page.getByText('Dados técnicos')).toBeVisible()

    await expect(page.getByText('Condição de acesso')).not.toBeVisible()
    await expect(page.getByText('Posição da válvula')).not.toBeVisible()
  })

  test('exibe Acessível corretamente', async ({ page }) => {
    mockRecordDetail(page, {
      accessCondition: 'accessible',
      openingStatus: 'fully_open',
    })

    await page.goto('/records/test-record-id')

    await expect(page.getByText('Acessível')).toBeVisible()
    await expect(page.getByText('Totalmente aberta')).toBeVisible()
  })

  test('exibe Totalmente fechada sem campo de voltas', async ({ page }) => {
    mockRecordDetail(page, {
      openingStatus: 'fully_closed',
      turnsOpen: null,
    })

    await page.goto('/records/test-record-id')

    await expect(page.getByText('Totalmente fechada')).toBeVisible()
    await expect(page.getByText(/volta/)).not.toBeVisible()
  })

  test('exibe "Atua como descarga?" quando totalmente fechada', async ({ page }) => {
    mockRecordDetail(page, { openingStatus: 'fully_closed', actsAsDischarge: true })

    await page.goto('/records/test-record-id')

    await expect(page.getByText('Atua como descarga?')).toBeVisible()
    await expect(page.getByText('Sim — descarga da rede')).toBeVisible()
  })

  test('histórico é exibido do mais recente para o mais antigo', async ({ page }) => {
    // Entradas propositalmente fora de ordem no mock (backend não garante ordem)
    mockRecordDetail(page, {
      history: [
        { action: 'created', createdAt: '2026-09-01T09:00:00Z', author: { name: 'A' } },
        { action: 'photo_added', createdAt: '2026-09-05T10:05:00Z', author: { name: 'C' } },
        { action: 'updated', createdAt: '2026-09-03T14:20:00Z', author: { name: 'B' } },
      ],
    })

    await page.goto('/records/test-record-id')

    const foto = page.getByText('Foto adicionada', { exact: true })
    const editado = page.getByText('Editado', { exact: true })
    const criado = page.getByText('Criado', { exact: true })
    await expect(foto).toBeVisible()

    // Ordem vertical: Foto adicionada (05) → Editado (03) → Criado (01)
    const yFoto = (await foto.boundingBox())!.y
    const yEditado = (await editado.boundingBox())!.y
    const yCriado = (await criado.boundingBox())!.y
    expect(yFoto).toBeLessThan(yEditado)
    expect(yEditado).toBeLessThan(yCriado)
  })
})

// ─── Tela de edição — pré-preenchimento ──────────────────────────────────────

test.describe('Tela de edição — pré-preenchimento dos campos novos', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuth(page)
  })

  test('pré-preenche Condição de acesso e Posição da válvula ao editar', async ({ page }) => {
    mockRecordDetail(page, {
      accessCondition: 'obstructed',
      openingStatus: 'partially_open',
      turnsOpen: 2,
    })

    await page.goto('/records/test-record-id/edit')
    await expect(page.locator('form')).toBeVisible({ timeout: 8000 })

    // Radix Select mostra o texto do valor selecionado no gatilho
    await expectSelectDisplay(page, 'Condição de acesso', 'Obstruído / Tapado')
    await expectSelectDisplay(page, 'Posição da válvula', 'Parcialmente aberta')
    await expect(page.getByLabel('Voltas abertas')).toHaveValue('2')
  })

  test('pré-preenche campos em branco quando registro não tem esses dados', async ({ page }) => {
    mockRecordDetail(page, { accessCondition: null, openingStatus: null, turnsOpen: null })

    await page.goto('/records/test-record-id/edit')
    await expect(page.locator('form')).toBeVisible({ timeout: 8000 })

    await expectSelectDisplay(page, 'Condição de acesso', '— Não informado —')
    await expectSelectDisplay(page, 'Posição da válvula', '— Não informado —')
    await expect(page.getByLabel('Voltas abertas')).not.toBeVisible()
  })

  test('pré-preenche "Atua como descarga?" ao editar registro fechado', async ({ page }) => {
    mockRecordDetail(page, { openingStatus: 'fully_closed', actsAsDischarge: true })

    await page.goto('/records/test-record-id/edit')
    await expect(page.locator('form')).toBeVisible({ timeout: 8000 })

    await expectSelectDisplay(page, 'Este registro atua como descarga?', 'Sim — descarga da rede')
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
    await page.route(/\/api\/v1\/records\/nearby/, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([nullTypeRecord]) })
    )

    await page.goto('/list')
    await expect(page.getByText('Rua sem tipo')).toBeVisible()

    // Página renderiza sem crash (StateBadge com posição null → N/I, não explode)
    await expect(page.locator('ul')).toBeVisible()
  })

  test('exibe o selo por posição (REG/DES/FEC/N-I)', async ({ page }) => {
    await page.context().grantPermissions(['geolocation'])
    await page.context().setGeolocation({ latitude: -23.5505, longitude: -46.6333 })
    await mockAuth(page)

    const make = (id: string, address: string, opening_status: string | null, acts_as_discharge: boolean | null) => ({
      id, address, opening_status, acts_as_discharge,
      location_wkt: 'POINT(-46.6333 -23.5505)', diameter_mm: '100', type: 'gate', material: 'pvc',
      author_name: 'Téc', created_at: new Date().toISOString(), updated_at: new Date().toISOString(), distance_meters: 10,
    })
    const records = [
      make('r-open', 'Rua Aberta', 'fully_open', null),
      make('r-des', 'Rua Descarga', 'fully_closed', true),
      make('r-fec', 'Rua Fechada', 'fully_closed', false),
      make('r-ni', 'Rua Sem Posicao', null, null),
    ]
    await page.route(/\/api\/v1\/records\/nearby/, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(records) })
    )

    await page.goto('/list')
    await expect(page.getByText('Rua Aberta')).toBeVisible()

    // Selos por posição — uma ocorrência de cada (1 registro por estado). Provam
    // o mapeamento openingStatus + actsAsDischarge → REG/DES/FEC/N-I.
    await expect(page.getByText('REG', { exact: true })).toBeVisible()
    await expect(page.getByText('DES', { exact: true })).toBeVisible()
    await expect(page.getByText('FEC', { exact: true })).toBeVisible()
    await expect(page.getByText('N/I', { exact: true })).toBeVisible()
  })
})
