/**
 * 人工补录海外市场销量（用于无法自动抓取的市场）
 *
 *   node scripts/add-overseas-sales.mjs --market=法国 --iso=FR --month=2026-10 \
 *     --brands="比亚迪:1234,名爵:987" --source-url=https://... --source-name="PFA 月度注册量"
 *
 * 为什么要人工入口：
 *   法国 PFA、意大利 UNRAE、印尼 GAIKINDO、马来西亚 MAA、澳洲 FCAI 的权威品牌数据需要订阅、
 *   只发 PDF 或页面由 JS 渲染，自动抓不稳。这些市场允许按核到的一手数据手工补录，
 *   但必须给出 source-url 与 source-name —— 没有来源的数字不允许写入。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { backupBeforeWrite } from './backup.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = process.env.AUTO_POLICY_DATA_DIR || path.resolve(HERE, '../data')
const FILE = path.join(DATA_DIR, 'overseas-sales.json')

const argv = process.argv.slice(2)
const arg = (name) => {
  const hit = argv.find((item) => item.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : ''
}

const market = arg('market')
const iso = arg('iso')
const month = arg('month')
const brandsRaw = arg('brands')
const sourceUrl = arg('source-url')
const sourceName = arg('source-name')
const total = arg('total')
const yoy = arg('yoy')

if (!market || !iso || !month || !brandsRaw) {
  console.error('必填：--market --iso --month --brands="品牌:销量,品牌:销量"')
  process.exit(1)
}
if (!sourceUrl || !sourceName) {
  console.error('必须提供 --source-url 与 --source-name：没有来源的数字不允许写入')
  process.exit(1)
}
if (!/^\d{4}-\d{2}$/.test(month)) {
  console.error('--month 需为 YYYY-MM')
  process.exit(1)
}

const brands = brandsRaw
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean)
  .map((item) => {
    const [brand, sales] = item.split(':')
    return { brand: brand.trim(), sales: Number(String(sales).replace(/[^0-9.]/g, '')), share: null, yoy: null }
  })
  .filter((item) => item.brand && Number.isFinite(item.sales) && item.sales >= 0)

if (brands.length === 0) {
  console.error('--brands 解析后为空')
  process.exit(1)
}

const doc = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { dataset: {}, markets: [], totals: [], companyOverseas: [], gaps: [] }
const markets = new Map((doc.markets ?? []).map((item) => [item.iso + '|' + item.month, item]))

markets.set(iso + '|' + month, {
  market,
  iso,
  month,
  marketTotal: total ? Number(String(total).replace(/[^0-9.]/g, '')) : null,
  marketYoY: yoy ? Number(String(yoy).replace(/[^0-9.-]/g, '')) : null,
  brands: brands.sort((a, b) => b.sales - a.sales),
  sourceName,
  sourceUrl,
  auto: false,
  manual: true,
  verifiedAt: new Date().toISOString().slice(0, 10)
})

doc.markets = [...markets.values()].sort((a, b) => (a.month < b.month ? 1 : a.month > b.month ? -1 : 0))
backupBeforeWrite('overseas-sales-manual')
fs.writeFileSync(FILE, JSON.stringify(doc, null, 2) + '\n', 'utf8')
console.log(`已写入 ${market} ${month}：${brands.length} 个品牌（人工补录，来源：${sourceName}）`)