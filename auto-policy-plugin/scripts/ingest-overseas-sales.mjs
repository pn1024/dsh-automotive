/**
 * 海外分国销量采集（自动）
 *
 *   node scripts/ingest-overseas-sales.mjs              # 抓取并合并
 *   node scripts/ingest-overseas-sales.mjs --dry
 *   node scripts/ingest-overseas-sales.mjs --only=GB
 *
 * 数据源（均为协会/官方月度发布页，HTML 表格）：
 *   GB  英国 SMMT 月度品牌注册量
 *   NO  挪威 OFV 品牌注册量（Top 榜单）
 * 每个源一个 driver：抓页面 → 解析表格 → 只保留中国品牌 → 写入 overseas-sales.json。
 * 解析不到就跳过并记录原因，不编造数字。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { backupBeforeWrite } from './backup.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = process.env.AUTO_POLICY_DATA_DIR || path.resolve(HERE, '../data')
const FILE = path.join(DATA_DIR, 'overseas-sales.json')

const argv = process.argv.slice(2)
const DRY = argv.includes('--dry')
const ONLY = (argv.find((item) => item.startsWith('--only=')) || '').split('=')[1] || ''

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36'
const MONTHS = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 }

// 中国品牌（含中资控股的海外老品牌，单独标注）
const CHINESE_BRANDS = {
  'byd': '比亚迪',
  'chery': '奇瑞',
  'omoda': 'Omoda（奇瑞）',
  'jaecoo': 'Jaecoo（奇瑞）',
  'exeed': '星途（奇瑞）',
  'jetour': '捷途（奇瑞）',
  'great wall': '长城',
  'gwm': '长城',
  'haval': '哈弗（长城）',
  'ora': '欧拉（长城）',
  'wey': '魏牌（长城）',
  'mg': '名爵（上汽）',
  'maxus': '上汽大通',
  'lynk & co': '领克（吉利）',
  'lynk': '领克（吉利）',
  'zeekr': '极氪（吉利）',
  'polestar': '极星（吉利）',
  'geely': '吉利',
  'nio': '蔚来',
  'xpeng': '小鹏',
  'leapmotor': '零跑',
  'hongqi': '红旗',
  'seres': '赛力斯',
  'aito': '问界',
  'voyah': '岚图',
  'denza': '腾势',
  'dongfeng': '东风',
  'dfsk': '东风小康',
  'aiways': '爱驰',
  'nio ': '蔚来',
  'jetta': '捷达',
  'faw': '一汽'
}

const stripTags = (html) =>
  String(html)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#8217;|&rsquo;/g, "'")
    .replace(/\s+/g, ' ')
    .trim()

function extractTables(html) {
  const tables = []
  for (const match of html.matchAll(/<table[\s\S]*?<\/table>/gi)) {
    const rows = [...match[0].matchAll(/<tr[\s\S]*?<\/tr>/gi)]
      .map((row) => [...row[0].matchAll(/<t[hd][\s\S]*?<\/t[hd]>/gi)].map((cell) => stripTags(cell[0])))
      .filter((row) => row.length > 0)
    if (rows.length > 1) tables.push(rows)
  }
  return tables
}

async function fetchText(url) {
  const response = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'en,zh' }, signal: AbortSignal.timeout(30000) })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  return response.text()
}

/**
 * 数字解析要区分两类：
 *   销量 / 台数：逗号或点都是千分位（6,065 / 6.065），直接去掉分隔符
 *   份额 / 同比：欧洲站点用小数逗号（6,0 %），要把逗号当小数点
 */
const toCount = (value) => {
  const raw = String(value ?? '').replace(/[^0-9.-]/g, '')
  if (!raw) return null
  const parsed = Number(raw)
  return Number.isFinite(parsed) ? parsed : null
}

const toDecimal = (value) => {
  const raw = String(value ?? '').replace(/%/g, '').replace(/\s/g, '').trim()
  if (!raw) return null
  const normalized = /^-?\d+,\d{1,2}$/.test(raw) ? raw.replace(',', '.') : raw.replace(/,/g, '').replace(/[^0-9.-]/g, '')
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : null
}

function chineseBrandOf(name) {
  const key = String(name ?? '').toLowerCase().trim()
  if (!key) return null
  if (CHINESE_BRANDS[key]) return CHINESE_BRANDS[key]
  for (const [token, label] of Object.entries(CHINESE_BRANDS)) {
    if (key === token.trim()) return label
    if (key.startsWith(token) && token.length >= 3) return label
  }
  return null
}

function monthLabelOf(text) {
  const match = String(text).match(/(january|february|march|april|may|june|july|august|september|october|november|december)\s*(\d{4})?/i)
  if (!match) return null
  const month = MONTHS[match[1].toLowerCase()]
  const year = match[2] ? Number(match[2]) : new Date().getUTCFullYear()
  return `${year}-${String(month).padStart(2, '0')}`
}

/** 英国 SMMT：品牌注册量表（当月 + 年初至今） */
async function driverGB() {
  const url = 'https://www.smmt.co.uk/vehicle-data/car-registrations/'
  const html = await fetchText(url)
  const tables = extractTables(html)
  const pageText = stripTags(html)
  const currentYear = new Date().getUTCFullYear()

  // 取行数最多、且含中国品牌的表作为当月品牌表
  let best = null
  for (const table of tables) {
    const hits = table.filter((row) => chineseBrandOf(row[0])).length
    if (hits > 0 && (!best || table.length > best.table.length)) best = { table, hits }
  }
  if (!best) throw new Error('未找到含中国品牌的表格')

  const headerMonth = best.table[0]
    .map((cell) => String(cell).toLowerCase())
    .find((cell) => MONTHS[cell])
  let month = null
  if (headerMonth) {
    // 优先用「月份 + 年份」成对出现的写法；找不到就按当前年份推断，跨年时回退一年
    const pairing = pageText.match(new RegExp(headerMonth + '\\s+(20\\d{2})', 'i'))
    let year = pairing ? Number(pairing[1]) : null
    if (!year) {
      year = currentYear
      if (MONTHS[headerMonth] > new Date().getUTCMonth() + 1) year -= 1
    }
    month = year + '-' + String(MONTHS[headerMonth]).padStart(2, '0')
  } else {
    month = monthLabelOf(pageText)
  }
  if (!month) throw new Error('未能识别英国数据月份')

  const brands = []
  for (const row of best.table) {
    const label = chineseBrandOf(row[0])
    const sales = toCount(row[1])
    if (!label || sales === null || sales <= 0) continue
    brands.push({
      brand: label,
      sales,
      share: toDecimal(row[2]),
      yoy: toDecimal(row[row.length - 1])
    })
  }
  if (brands.length === 0) throw new Error('当月品牌表未匹配到中国品牌')
  brands.sort((a, b) => b.sales - a.sales)

  const totalMatch = pageText.match(/total\s*registrations?[^0-9]{0,40}([0-9,]{4,})/i)
  return {
    market: '英国',
    iso: 'GB',
    month,
    marketTotal: totalMatch ? toCount(totalMatch[1]) : null,
    marketYoY: null,
    brands,
    sourceName: 'SMMT：UK car registrations（月度品牌注册量）',
    sourceUrl: url
  }
}

/** 挪威 OFV：品牌注册量 Top 榜 */
async function driverNO() {
  const url = 'https://ofv.no/registreringsstatistikk'
  const html = await fetchText(url)
  const tables = extractTables(html)
  const pageText = stripTags(html)

  const brands = []
  for (const table of tables) {
    for (const row of table) {
      const label = chineseBrandOf(row[0])
      if (!label) continue
      const sales = toCount(row[1])
      if (sales === null || sales <= 0) continue
      if (brands.some((item) => item.brand === label)) continue
      brands.push({ brand: label, sales, share: toDecimal(row[2]), yoy: null })
    }
  }
  if (brands.length === 0) throw new Error('Top 榜未出现中国品牌')

  const monthMatch = pageText.match(/siste dag med tall\s*(\d{1,2})\.\s*([a-zæøå]+)\s*(\d{4})/i)
  const month = monthMatch ? `${monthMatch[3]}-${String(MONTHS[monthMatch[2].toLowerCase()] ?? new Date().getUTCMonth() + 1).padStart(2, '0')}` : null
  if (!month) throw new Error('未能识别挪威数据月份')

  return {
    market: '挪威',
    iso: 'NO',
    month,
    marketTotal: null,
    marketYoY: null,
    brands,
    sourceName: 'OFV：registreringsstatistikk（品牌注册量 Top 榜）',
    sourceUrl: url,
    note: '仅覆盖 OFV 公布的品牌 Top 榜，未上榜的中国品牌不在统计内。'
  }
}

const DRIVERS = { GB: driverGB, NO: driverNO }

const doc = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { dataset: {}, markets: [], companyOverseas: [], gaps: [] }
const markets = new Map((doc.markets ?? []).map((item) => [item.iso + '|' + item.month, item]))

let updated = 0
for (const [iso, driver] of Object.entries(DRIVERS)) {
  if (ONLY && ONLY !== iso) continue
  try {
    const result = await driver()
    const key = result.iso + '|' + result.month
    markets.set(key, { ...result, auto: true, verifiedAt: new Date().toISOString().slice(0, 10) })
    updated += 1
    console.log(`✅ ${result.market} ${result.month}：中国品牌 ${result.brands.length} 个（${result.brands.map((b) => b.brand + ' ' + b.sales).join('、')}）`)
  } catch (error) {
    console.log(`⚠️ ${iso} 抓取失败：${error.message}`)
  }
}

console.log(`\n本次更新 ${updated} 个市场`)
if (DRY) {
  console.log('--dry：未写入')
  process.exit(0)
}
if (updated === 0) {
  console.log('没有可用更新，保持原文件不变')
  process.exit(0)
}

doc.markets = [...markets.values()].sort((a, b) => (a.month < b.month ? 1 : a.month > b.month ? -1 : 0))
doc.dataset = {
  ...(doc.dataset ?? {}),
  name: '海外市场销量',
  updatedAt: new Date().toISOString().slice(0, 10),
  note: '英国 SMMT、挪威 OFV 为自动采集（月度任务跑）；巴西为人工核对录入；其余市场缺口如实列出。只收录可核到来源的数字。'
}
backupBeforeWrite('overseas-sales')
fs.writeFileSync(FILE, JSON.stringify(doc, null, 2) + '\n', 'utf8')
console.log(`已写入 ${path.relative(process.cwd(), FILE)}（共 ${doc.markets.length} 条市场月度记录）`)