/**
 * 海外市场总量采集（协会口径，只有市场合计、没有分品牌数据时使用）
 *
 *   node scripts/ingest-overseas-totals.mjs
 *   node scripts/ingest-overseas-totals.mjs --dry
 *
 * 目前覆盖：
 *   西班牙 ANFAC 首页「Cifras clave」表：Turismos（乘用车）当月注册量与同比
 * 泰国 thaiauto.or.th 的当月数值在页面未渲染（表格为空），暂不采集，缺口写在 gaps 里。
 *
 * 产出写入 data/overseas-sales.json 的 totals 数组：{market, iso, month, total, yoy, sourceName, sourceUrl, verifiedAt}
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

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15'

const SPANISH_MONTHS = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6,
  julio: 7, agosto: 8, septiembre: 9, octubre: 10, noviembre: 11, diciembre: 12
}

const stripTags = (html) =>
  String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

function extractTables(html) {
  const out = []
  for (const match of html.matchAll(/<table[\s\S]*?<\/table>/gi)) {
    const rows = [...match[0].matchAll(/<tr[\s\S]*?<\/tr>/gi)]
      .map((row) => [...row[0].matchAll(/<t[hd][\s\S]*?<\/t[hd]>/gi)].map((cell) => stripTags(cell[0])))
      .filter((row) => row.length > 0)
    if (rows.length > 1) out.push(rows)
  }
  return out
}

const toInt = (value) => {
  const cleaned = String(value ?? '').replace(/[^0-9]/g, '')
  const parsed = Number(cleaned)
  return Number.isFinite(parsed) && cleaned !== '' ? parsed : null
}

const toPercent = (value) => {
  const match = String(value ?? '').match(/-?\d+(?:[.,]\d+)?/)
  if (!match) return null
  const parsed = Number(match[0].replace(',', '.'))
  return Number.isFinite(parsed) ? parsed : null
}

/** 西班牙 ANFAC：首页 Cifras clave 的乘用车当月注册量 */
async function driverES() {
  const url = 'https://www.anfac.com/'
  const response = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'es' }, signal: AbortSignal.timeout(30000) })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  const html = await response.text()
  const pageText = stripTags(html)

  const monthMatch = pageText.match(/(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\s*(?:de\s*)?(\d{4})/i)
  if (!monthMatch) throw new Error('未能识别月份')
  const month = `${monthMatch[2]}-${String(SPANISH_MONTHS[monthMatch[1].toLowerCase()]).padStart(2, '0')}`

  const table = extractTables(html).find((rows) => rows.some((row) => /Turismos/i.test(row[0] || '')))
  if (!table) throw new Error('未找到 Turismos 行')
  const row = table.find((item) => /Turismos/i.test(item[0] || ''))
  const total = toInt(row[1])
  const yoy = toPercent(row[2])
  if (!total) throw new Error('Turismos 合计为空')

  return {
    market: '西班牙',
    iso: 'ES',
    month,
    total,
    yoy,
    sourceName: 'ANFAC：Cifras clave 乘用车月度注册量',
    sourceUrl: url,
    auto: true,
    verifiedAt: new Date().toISOString().slice(0, 10),
    note: '只有市场合计（Turismos），分品牌数据需订阅 ANFAC 报告。'
  }
}

const DRIVERS = { ES: driverES }

const doc = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { dataset: {}, markets: [], totals: [], companyOverseas: [], gaps: [] }
const totals = new Map((doc.totals ?? []).map((item) => [item.iso + '|' + item.month, item]))

let updated = 0
for (const [iso, driver] of Object.entries(DRIVERS)) {
  try {
    const result = await driver()
    totals.set(result.iso + '|' + result.month, result)
    updated += 1
    console.log(`✅ ${result.market} ${result.month}：乘用车注册 ${result.total} 辆${result.yoy === null ? '' : `（同比 ${result.yoy > 0 ? '+' : ''}${result.yoy}%）`}`)
  } catch (error) {
    console.log(`⚠️ ${iso} 抓取失败：${error.message}`)
  }
}

console.log(`\n本次更新 ${updated} 个市场总量`)
if (DRY) {
  console.log('--dry：未写入')
  process.exit(0)
}
if (updated === 0) {
  console.log('没有可用更新，保持原文件不变')
  process.exit(0)
}

doc.totals = [...totals.values()].sort((a, b) => (a.month < b.month ? 1 : a.month > b.month ? -1 : 0))
doc.dataset = { ...(doc.dataset ?? {}), updatedAt: new Date().toISOString().slice(0, 10) }
backupBeforeWrite('overseas-totals')
fs.writeFileSync(FILE, JSON.stringify(doc, null, 2) + '\n', 'utf8')
console.log(`已写入 ${path.relative(process.cwd(), FILE)}（市场总量 ${doc.totals.length} 条）`)