// Taxa de entrega por raio (Plus+): distância em linha reta entre a loja e o cliente.
// delivery_radius = { lat, lng, tiers: [{ id, km, fee }] } — vale a menor faixa que cobre a distância.

export function distanceKm(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

// null = fora da área de entrega
export function feeForDistance(tiers, km) {
  const tier = (tiers || [])
    .filter((t) => Number(t.km) > 0)
    .sort((a, b) => Number(a.km) - Number(b.km))
    .find((t) => km <= Number(t.km));
  return tier ? Number(tier.fee) || 0 : null;
}

// ponytail: Nominatim (OpenStreetMap) grátis, sem chave, limite ~1 req/s; trocar por Google/Mapbox se a precisão ou o volume apertarem
async function nominatim(params, neighborhood) {
  const qs = new URLSearchParams({ format: "json", limit: "10", countrycodes: "br", addressdetails: "1", ...params });
  const res = await fetch(`https://nominatim.openstreetmap.org/search?${qs}`);
  const hits = await res.json();
  // nomes como "Rua M" se repetem em vários bairros da mesma cidade: escolhe o do bairro informado
  const norm = (s) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  const bairro = norm(neighborhood);
  const sameBairro = (h) =>
    [h.address?.suburb, h.address?.neighbourhood, h.address?.quarter, h.address?.city_district]
      .map(norm)
      .some((n) => n && (bairro.includes(n) || n.includes(bairro)));
  const hit = hits.length === 1 ? hits[0] : bairro ? hits.find(sameBairro) : hits[0];
  // várias ruas com o mesmo nome e nenhuma no bairro: melhor não chutar (cai no CEP ou pede a localização)
  return hit ? { lat: Number(hit.lat), lng: Number(hit.lon) } : null;
}

// CEP → coordenadas (AwesomeAPI: grátis, sem chave, cobre CEPs que o OSM não conhece)
async function cepCoords(cep) {
  const res = await fetch(`https://cep.awesomeapi.com.br/json/${cep.replace(/\D/g, "")}`);
  if (!res.ok) return null;
  const d = await res.json();
  const lat = Number(d.lat), lng = Number(d.lng);
  return lat && lng ? { lat, lng } : null;
}

// endereço no formato do AddressFields → { lat, lng } ou null
// tenta do mais preciso ao mais aproximado: rua → CEP → bairro (ruas novas não estão no mapa)
export async function geocodeAddress(a) {
  const t = (s) => (s || "").trim();
  const number = t(a?.number).toUpperCase() === "S/N" ? "" : t(a?.number);
  const cep = t(a?.cep).length === 9 ? t(a.cep) : "";
  const attempts = [
    t(a?.street) && t(a?.city) &&
      (() => nominatim({ street: `${number} ${t(a.street)}`.trim(), city: t(a.city), state: t(a.state) }, a.neighborhood)),
    cep && (() => cepCoords(cep)),
    cep && (() => nominatim({ postalcode: cep })),
    t(a?.neighborhood) && t(a?.city) &&
      (() => nominatim({ q: `${t(a.neighborhood)}, ${t(a.city)}, ${t(a.state)}` })),
  ].filter(Boolean);
  for (const attempt of attempts) {
    try {
      const hit = await attempt();
      if (hit) return hit;
    } catch (e) {
      console.warn("geocodeAddress error:", e); // falha numa fonte não impede as próximas
    }
  }
  return null;
}

export function currentPosition() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  });
}
