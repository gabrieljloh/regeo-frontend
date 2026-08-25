# Arquitetura Técnica — Frontend (App de Registros de Rede de Água)

## 1. Visão Geral do Projeto

PWA de uso interno para técnicos de campo de uma empresa de saneamento cadastrarem registros de redes de água (válvulas de rua), anexando fotos e localização, mapeando todos os registros da cidade. Este repositório contém o frontend (PWA), que funciona em desktop e mobile, incluindo uso offline em campo. Consome a API do backend (repositório separado) via REST.

## 2. Stack

- **Framework:** React + Vite
- **PWA:** `vite-plugin-pwa` — configura service worker e manifest automaticamente, permite instalação no dispositivo e uso offline
- **Mapa:** MapLibre GL JS (fork open source do Mapbox GL) — sem custo por uso, sem licenciamento comercial
- **Desenho no mapa:** MapLibre GL Draw — para marcar pontos e desenhar áreas/polígonos de rede
- **Câmera:** API `getUserMedia` do navegador — captura de fotos direto no app
- **Geolocalização:** `Geolocation API` do navegador
- **Armazenamento offline local:** IndexedDB via Dexie.js — guarda registros cadastrados sem internet até sincronizar com o backend

## 3. Dados de Mapa

- **Fonte:** OpenStreetMap (dados abertos, sem cadastro ou custo para consumo)
- **Geração de tiles:** OpenMapTiles ou Planetiler (open source)
- **Hospedagem dos tiles:** self-hosted ou serviço gratuito como OpenFreeMap (evitar tile servers públicos do OSM em produção — política de uso justo)
- **Tiles offline:** formato PMTiles — empacota o mapa de uma região em um único arquivo, distribuído junto ao app para uso sem conexão em campo

## 4. Telas

### Tela inicial (Mapa)

- Mapa em tela cheia centralizado na localização do usuário
- Ponto azul indicando a posição atual do usuário no mapa (padrão de apps de mapa, com atualização em tempo real via Geolocation API)
- Pins dos registros cadastrados nas proximidades (via API do backend)
- Toque no pin abre preview (foto miniatura, distância, status)
- Busca por endereço/região

### Barra de navegação inferior

- Mapa (home)
- Lista de registros (com filtros)
- Adicionar registro — ícone centralizado na barra (posição do meio), com destaque visual (botão flutuante/maior que os demais)
- Relatórios (detalhamento dos registros existentes, com filtros, totais e exportação)
- Perfil/Configurações

Ordem sugerida na barra (simétrica em torno do botão central): Mapa · Lista de registros · **Adicionar registro** · Relatórios · Perfil

### Tela de adicionar registro

- Captura/upload de fotos (múltiplas)
- Localização via GPS, com ajuste manual no mapa
- Campos técnicos: tipo de registro, diâmetro, material, observações
- Salvar (local, se offline, com sincronização posterior)

### Tela de detalhes do registro

- Galeria de fotos
- Localização em mini-mapa
- Dados técnicos
- Histórico de edições (autor, data)

### Tela de Relatórios

- Lista de registros existentes com filtros (tipo, período, status)
- Totais e indicadores resumidos
- Exportação de dados (CSV ou PDF)

## 5. Fluxo de Sincronização Offline

1. Técnico cadastra registro em campo sem sinal
2. Dados (incluindo fotos) ficam salvos localmente via IndexedDB
3. Ao recuperar conexão, o app sincroniza automaticamente com a API do backend (endpoint de sincronização em lote)
4. Estado local é atualizado/limpo conforme confirmação do backend

## 6. Autenticação

- Login dos técnicos via Supabase Auth (mesmo provedor usado no backend), evitando implementar autenticação do zero no frontend
