export interface GeocodeResult {
  /** Logradouro (rua/avenida) */
  address: string
  /** Bairro / suburb */
  bairro: string
}

export async function reverseGeocode(lat: number, lng: number): Promise<GeocodeResult> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 5000)
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&accept-language=pt-BR`,
      { headers: { 'Accept-Language': 'pt-BR' }, signal: controller.signal }
    )
    if (!res.ok) return { address: '', bairro: '' }
    const data = await res.json()
    const road = data.address?.road ?? data.address?.pedestrian ?? data.address?.path ?? ''
    const bairro =
      data.address?.suburb ??
      data.address?.neighbourhood ??
      data.address?.city_district ??
      ''
    return { address: road, bairro }
  } catch {
    return { address: '', bairro: '' }
  } finally {
    clearTimeout(timeout)
  }
}
