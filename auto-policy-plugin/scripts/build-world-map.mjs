/**
 * 把 world.geojson 转成客户端可直接渲染的紧凑 SVG 路径。
 *
 *   node scripts/build-world-map.mjs
 *
 * 输出 data/world-map.json：{ viewBox, generatedAt, countries: [{ id, name, path, lon, lat }] }
 * 用 feature.id（ISO3）映射到 ISO2，避免依赖英文国名（同一国家可能拆成多个要素，如英国的英格兰/苏格兰/威尔士）。
 * 投影为等距圆柱：经度线性映射到 x，纬度线性映射到 y，前端不需要投影库。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = process.env.AUTO_POLICY_DATA_DIR || path.resolve(HERE, '../data')
const SOURCE = process.env.WORLD_GEOJSON || path.resolve(HERE, '../../.tmp/world.geojson')
const OUT = path.join(DATA_DIR, 'world-map.json')

const WIDTH = 1000
const HEIGHT = 500

const ISO3 = {
  CHN: 'CN', USA: 'US', BRA: 'BR', TUR: 'TR', IND: 'IN', THA: 'TH', IDN: 'ID', MYS: 'MY',
  UZB: 'UZ', HUN: 'HU', ESP: 'ES', GBR: 'GB', DEU: 'DE', FRA: 'FR', ITA: 'IT', PRT: 'PT',
  NLD: 'NL', BEL: 'BE', AUT: 'AT', POL: 'PL', CZE: 'CZ', SVK: 'SK', SVN: 'SI', HRV: 'HR',
  ROU: 'RO', BGR: 'BG', GRC: 'GR', EST: 'EE', LVA: 'LV', LTU: 'LT', LUX: 'LU', MLT: 'MT',
  CYP: 'CY', DNK: 'DK', SWE: 'SE', FIN: 'FI', IRL: 'IE', NOR: 'NO', RUS: 'RU', UKR: 'UA',
  AUS: 'AU', NZL: 'NZ', MEX: 'MX', SAU: 'SA', ARE: 'AE', QAT: 'QA', KWT: 'KW', OMN: 'OM',
  JPN: 'JP', KOR: 'KR', VNM: 'VN', PHL: 'PH', SGP: 'SG', CAN: 'CA', ARG: 'AR', CHL: 'CL',
  PER: 'PE', COL: 'CO', EGY: 'EG', ZAF: 'ZA', NGA: 'NG', KEN: 'KE', MAR: 'MA', ISR: 'IL',
  KAZ: 'KZ', PAK: 'PK', BGD: 'BD', SRB: 'RS', CHE: 'CH', BLR: 'BY', IRN: 'IR', IRQ: 'IQ',
  JOR: 'JO', ETH: 'ET', TZA: 'TZ', GHA: 'GH', DZA: 'DZ', TUN: 'TN', LBY: 'LY', AGO: 'AO',
  MOZ: 'MZ', ZWE: 'ZW', ZMB: 'ZM', LKA: 'LK', MMR: 'MM', NPL: 'NP', KHM: 'KH', LAO: 'LA',
  MNG: 'MN', TWN: 'TW', HKG: 'HK', GEO: 'GE', ARM: 'AM', AZE: 'AZ', TTO: 'TT', TLS: 'TL',
  BRN: 'BN', NCL: 'NC', PRK: 'KP'
}

const project = (lon, lat) => [Math.round(((lon + 180) / 360) * WIDTH * 10) / 10, Math.round(((90 - lat) / 180) * HEIGHT * 10) / 10]

function ringToPath(ring) {
  return ring.map(([lon, lat]) => project(lon, lat).join(',')).join('L')
}

function polygonToPath(polygon) {
  return polygon
    .map((ring) => {
      const points = ringToPath(ring)
      return points.includes('L') ? 'M' + points + 'Z' : ''
    })
    .filter(Boolean)
    .join('')
}

function geometryToPath(geometry) {
  if (!geometry) return ''
  if (geometry.type === 'Polygon') return polygonToPath(geometry.coordinates)
  if (geometry.type === 'MultiPolygon') return geometry.coordinates.map((polygon) => polygonToPath(polygon)).join('')
  return ''
}

function centroidOf(geometry) {
  const ring = geometry.type === 'Polygon' ? geometry.coordinates[0] : geometry.coordinates[0][0]
  let lonSum = 0
  let latSum = 0
  for (const [lon, lat] of ring) {
    lonSum += lon
    latSum += lat
  }
  return [lonSum / ring.length, latSum / ring.length]
}

const raw = JSON.parse(fs.readFileSync(SOURCE, 'utf8'))
const byId = new Map()
const unmapped = []

for (const feature of raw.features) {
  const pathData = geometryToPath(feature.geometry)
  if (!pathData) continue
  const iso2 = ISO3[feature.id] ?? null
  const name = feature.properties?.name ?? feature.id
  const [lon, lat] = centroidOf(feature.geometry)
  const key = iso2 ?? 'x' + name

  if (byId.has(key)) {
    byId.get(key).path += pathData
    continue
  }
  if (!iso2) unmapped.push(name)
  byId.set(key, {
    id: iso2,
    name,
    path: pathData,
    lon: Math.round(lon * 10) / 10,
    lat: Math.round(lat * 10) / 10
  })
}

const countries = [...byId.values()]
const json = JSON.stringify({ viewBox: `0 0 ${WIDTH} ${HEIGHT}`, generatedAt: new Date().toISOString().slice(0, 10), countries })
fs.writeFileSync(OUT, json + '\n', 'utf8')

const ids = countries.filter((country) => country.id).map((country) => country.id)
console.log(`国家要素 ${raw.features.length} 个，合并为 ${countries.length} 项（有 ISO2 的 ${ids.length} 项）`)
console.log(`文件 ${(json.length / 1024).toFixed(0)} KB -> ${path.relative(process.cwd(), OUT)}`)
const needed = ['CN', 'US', 'BR', 'TR', 'IN', 'TH', 'ID', 'MY', 'UZ', 'HU', 'ES', 'GB']
console.log('关键国家齐全:', needed.every((code) => ids.includes(code)) ? '是' : '缺 ' + needed.filter((code) => !ids.includes(code)).join(','))
if (unmapped.length > 0) console.log(`未映射 ISO2 的 ${unmapped.length} 项（仅作背景）：${unmapped.slice(0, 8).join('、')}…`)