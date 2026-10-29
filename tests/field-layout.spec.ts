import { test, expect } from '@playwright/test'
import { mockAuth } from './helpers/auth'

const records = [
  { id: 'one', location_wkt: 'POINT(-49.3 -28.71)', type: 'gate', diameter_mm: 100, material: 'pvc', address: 'Rua Vitória, Centro', opening_status: 'fully_open', author_name: 'Ana', created_at: '2026-09-01T12:00:00Z', distance_meters: 120, photo_url: '/pwa-192x192.png' },
  { id: 'two', location_wkt: 'POINT(-49.31 -28.72)', type: 'ball', diameter_mm: 50, material: 'pead', address: 'Rua das Flores', opening_status: 'fully_closed', author_name: 'João', created_at: '2026-08-01T12:00:00Z', distance_meters: 1500 },
]

test.beforeEach(async ({ page, context }) => {
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({ latitude: -28.71, longitude: -49.3, accuracy: 12 })
  await mockAuth(page)
  await page.route(/\/api\/v1\/records\/(nearby|all)/, (route) => route.fulfill({ json: records }))
  await page.route('https://nominatim.openstreetmap.org/**', (route) => route.fulfill({ json: { address: { road: 'Rua Vitória', suburb: 'Centro' } } }))
})

test('cadastro permite conferir e remover fotos; salvamento permanece no viewport', async ({ page }, info) => {
  await page.goto('/add')
  await expect(page.getByText('Precisão aproximada:', { exact: false })).toBeVisible()
  const save = page.getByRole('button', { name: 'Salvar registro', exact: true })
  await expect(save).toBeEnabled()
  await page.screenshot({ path: info.outputPath('cadastro-inicio.png') })
  const image = { name: 'valvula.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII=', 'base64') }
  await page.getByLabel('Selecionar fotos da galeria').setInputFiles([image, { ...image, name: 'local.png' }])
  await expect(page.getByAltText(/Foto selecionada/)).toHaveCount(2)
  await page.getByRole('button', { name: 'Remover foto 1' }).click()
  await expect(page.getByAltText(/Foto selecionada/)).toHaveCount(1)
  await page.getByLabel('Observações').fill('Registro em boas condições.')
  const box = (await save.boundingBox())!
  expect(box.y + box.height).toBeLessThan(page.viewportSize()!.height)
  await page.screenshot({ path: info.outputPath('cadastro.png'), fullPage: true })
})

test('lista busca sem acentos e distingue falha de lista vazia', async ({ page }, info) => {
  await page.goto('/list')
  // A Lista agrupa por bairro com os grupos recolhidos por padrão: no load só
  // aparece o cabeçalho do grupo ("Centro"), não os cards. A busca abre todos.
  await expect(page.getByText('Centro', { exact: true })).toBeVisible()
  await page.getByLabel('Buscar registros').fill('vitoria')
  await expect(page.getByText('Rua Vitória, Centro')).toBeVisible()
  await expect(page.getByText('Rua das Flores')).not.toBeVisible()
  await page.screenshot({ path: info.outputPath('lista.png') })
  await page.getByRole('button', { name: 'Limpar filtros' }).click()
  await page.route(/\/api\/v1\/records\/nearby/, (route) => route.fulfill({ status: 503, body: '{}' }))
  await page.reload()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByText('Nenhum registro encontrado')).not.toBeVisible()
})

test('relatório atualiza totais e exportação conforme filtros', async ({ page }, info) => {
  await page.goto('/reports')
  await expect(page.getByRole('button', { name: 'CSV (2)' })).toBeEnabled()
  // Filtro de Relatórios agora é por POSIÇÃO da válvula (não tipo)
  await page.getByLabel('Posição da válvula', { exact: true }).selectOption('open')
  await expect(page.getByRole('button', { name: 'CSV (1)' })).toBeEnabled()
  const metric = page.getByText('No relatório', { exact: true }).locator('..')
  await expect(metric).toContainText('1')
  await page.screenshot({ path: info.outputPath('relatorios.png') })
  await page.getByLabel('Data inicial').fill('2026-09-02')
  await expect(page.getByRole('button', { name: 'CSV (0)' })).toBeDisabled()
})

test('mapa busca registros e mostra prévia compacta', async ({ page }, info) => {
  await page.goto('/')
  await page.getByLabel('Buscar registro por endereço').fill('vitoria')
  await page.getByRole('button', { name: 'Rua Vitória, Centro' }).click()
  const preview = page.getByRole('region', { name: 'Prévia do registro' })
  await expect(preview).toContainText('120 m de você')
  expect((await preview.boundingBox())!.height).toBeLessThan(300)
  await page.screenshot({ path: info.outputPath('mapa.png') })
  await page.getByRole('button', { name: 'Fechar prévia' }).click()
  await expect(preview).not.toBeVisible()
})

test('administrador confirma ponto antes do cadastro', async ({ page }, info) => {
  await mockAuth(page, 'admin')
  await page.goto('/')
  await expect(page.getByText('Selecione um ponto no mapa para cadastrar.')).toBeVisible()
  await page.locator('.maplibregl-canvas').click({ position: { x: 150, y: 260 } })
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page).toHaveURL('http://localhost:5173/')
  await page.screenshot({ path: info.outputPath('confirmar-ponto.png') })
  await page.getByRole('button', { name: 'Confirmar localização' }).click()
  await expect(page).toHaveURL(/\/add\?lat=/)
  await expect(page.getByText('Ponto selecionado no mapa')).toBeVisible()
})

test('perfil apresenta disponibilidade offline real', async ({ page }, info) => {
  await page.goto('/profile')
  await expect(page.getByText('Içara + 5 km', { exact: true })).toBeVisible()
  await expect(page.getByText(/download do mapa, registros e fotos.*ainda não está disponível/)).toBeVisible()
  await page.screenshot({ path: info.outputPath('perfil.png') })
  await expect(page.locator('.maplibregl-ctrl-attrib').filter({ visible: true })).toHaveCount(0)
})

test('cadastro offline confirma salvamento local sem permitir reenvio do formulário', async ({ page, context }) => {
  await page.goto('/add')
  const save = page.getByRole('button', { name: 'Salvar registro', exact: true })
  await expect(save).toBeEnabled()
  await context.setOffline(true)
  await save.click()
  await expect(page.getByRole('heading', { name: 'Registro salvo', exact: true })).toBeVisible()
  await expect(page.getByText('Registro salvo no dispositivo. Será enviado quando a conexão voltar.')).toBeVisible()
  await expect(save).not.toBeVisible()
})

test('GPS indisponível bloqueia salvamento mas permite preencher os dados', async ({ page, context }) => {
  await context.clearPermissions()
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'geolocation', { value: {
      getCurrentPosition: (_success: unknown, fail: (error: unknown) => void) => fail({ message: 'Permissão negada', code: 1 }),
      watchPosition: (_success: unknown, fail: (error: unknown) => void) => { fail({ message: 'Permissão negada', code: 1 }); return 1 },
      clearWatch: () => {},
    } })
  })
  await page.goto('/add')
  await expect(page.getByRole('button', { name: 'Salvar registro', exact: true })).toBeDisabled()
  await expect(page.getByLabel('Diâmetro nominal da rede (mm)')).toBeEnabled()
})
