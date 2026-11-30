/**
 * 德国 KBA 月度品牌注册量采集
 *
 *   node scripts/ingest-kba.mjs                 # 抓最近两个月（当月与上月）
 *   node scripts/ingest-kba.mjs --months=3
 *   node scripts/ingest-kba.mjs --dry
 *
 * 数据源：KBA FZ 10 月度报告（xlsx，按品牌与车型系列的新注册量）
 *   https://www.kba.de/SharedDocs/Downloads/DE/Statistik/Fahrzeuge/FZ10/fz10_YYYY_MM.xlsx?__blob=publicationFile&v=2
 * 解析交给 scripts/kba_brands.py（依赖 python-docx 同级的 openpyxl，DSH 运行时已自带）。
 *
 * 与英国的差别：KBA 是 xlsx，且品牌汇总行的列位不固定，解析在 Python 侧完成。
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { backupBeforeWrite } from './backup.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = process.env.AUTO_POLICY_DATA_DIR || path.resolve(HERE, '../data')
const FILE = path.join(DATA_DIR, 'overseas-sales.json')
const CACHE_DIR = path.join(DATA_DIR, 'raw', 'kba')

const argv = process.argv.slice(2)
const DRY = argv.includes('--dry')
const MONTHS_BACK = Number((argv.find((item) => item.startsWith('--months=')) || '').split('=')[1] || '2')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36'

// KBA 品牌名 → 中文标签（含中资控股的海外品牌，单独标注）
const BRAND_LABELS = {
  BYD: '比亚迪',
  CHERY: '奇瑞',
  OMODA: 'Omoda（奇瑞）',
  JAECOO: 'Jaecoo（奇瑞）',
  EXEED: '星途（奇瑞）',
  GWM: '长城',
  HAVAL: '哈弗（长城）',
  ORA: '欧拉（长城）',
  WEY: '魏牌（长城）',
  'MG ROEWE': '名爵（上汽）',
  MG: '名爵（上汽）',
  MAXUS: '上汽大通',
  GEELY: '吉利',
  'LYNK & CO': '领克（吉利）',
  ZEEKR: '极氪（吉利）',
  POLESTAR: '极星（吉利）',
  NIO: '蔚来',
  XPENG: '小鹏',
  LEAPMOTOR: '零跑',
  HONGQI: '红旗',
  SERES: '赛力斯',
  VOYAH: '岚图',
  DENZA: '腾势',
  DONGFENG: '东风',
  AIWAYS: '爱驰',
  SMART: 'smart（吉利）'
}

function resolvePython() {
  const candidates = [
    process.env.DSH_PYTHON,
    'C:\\Users\\Administrator\\.dsh\\dsh-runtimes\\dsh-primary-runtime\\dependencies\\python\\python.exe',
    'python',
    'python3'
  ].filter(Boolean)
  for (const candidate of candidates) {
    try {
      execFileSync(candidate, ['-c', 'import openpyxl'], { stdio: 'ignore', timeout: 20000 })
      return candidate
    } catch {
      /* 试下一个 */
    }
  }
  return null
}

function monthCandidates(count) {
  const list = []
  const now = new Date()
  let year = now.getUTCFullYear()
  let month = now.getUTCMonth() + 1
  for (let index = 0; index < count; index += 1) {
    list.push(`${year}-${String(month).padStart(2, '0')}`)
    month -= 1
    if (month === 0) {
      month = 12
      year -= 1
    }
  }
  return list
}

async function download(monthLabel, python) {
  const [year, month] = monthLabel.split('-')
  const url = `https://www.kba.de/SharedDocs/Downloads/DE/Statistik/Fahrzeuge/FZ10/fz10_${year}_${month}.xlsx?__blob=publicationFile&v=2`
  const response = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(60000) })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const buffer = Buffer.from(await response.arrayBuffer())
  if (buffer.byteLength < 20000) throw new Error('文件过小，可能不是 xlsx')

  fs.mkdirSync(CACHE_DIR, { recursive: true })
  const xlsxPath = path.join(CACHE_DIR, `fz10_${year}_${month}.xlsx`)
  fs.writeFileSync(xlsxPath, buffer)

  const output = execFileSync(python, [path.join(HERE, 'kba_brands.py'), '--xlsx', xlsxPath], {
    encoding: 'utf8',
    timeout: 120000,
    env: { ...process.env, PYTHONIOENCODING: 'utf-8' }
  })
  const parsed = JSON.parse(output)
  return { ...parsed, month: parsed.month || monthLabel, sourceUrl: url }
}

const python = resolvePython()
if (!python) {
  console.error('找不到带 openpyxl 的 Python，无法解析 KBA xlsx')
  process.exit(1)
}

const doc = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { dataset: {}, markets: [], companyOverseas: [], gaps: [] }
const markets = new Map((doc.markets ?? []).map((item) => [item.iso + '|' + item.month, item]))

let updated = 0
for (const monthLabel of monthCandidates(MONTHS_BACK)) {
  try {
    const result = await download(monthLabel, python)
    const brands = []
    for (const row of result.brands) {
      const label = BRAND_LABELS[String(row.brand).toUpperCase().trim()]
      if (!label) continue
      if (!row.month) continue
      brands.push({ brand: label, sales: row.month, ytd: row.ytd ?? null, share: null, yoy: null })
    }
    if (brands.length === 0) {
      console.log(`⚠️ 德国 ${result.month}：未匹配到中国品牌（可能当月数据尚未发布）`)
      continue
    }
    brands.sort((a, b) => b.sales - a.sales)
    markets.set('DE|' + result.month, {
      market: '德国',
      iso: 'DE',
      month: result.month,
      marketTotal: result.total ?? null,
      marketYoY: null,
      brands,
      sourceName: 'KBA：FZ 10 乘用车按品牌新注册量（月度）',
      sourceUrl: result.sourceUrl,
      auto: true,
      verifiedAt: new Date().toISOString().slice(0, 10),
      note: '品牌名为 KBA 原始写法（如 MG ROEWE、LYNK & CO），已映射为中文；当月为「-」表示无注册。'
    })
    updated += 1
    console.log(`✅ 德国 ${result.month}：中国品牌 ${brands.length} 个（${brands.slice(0, 6).map((b) => b.brand + ' ' + b.sales).join('、')}）`)
  } catch (error) {
    console.log(`⚠️ 德国 ${monthLabel} 抓取失败：${error.message}`)
  }
}

console.log(`\n本次更新 ${updated} 个市场月度记录`)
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
  note: '英国 SMMT、挪威 OFV、德国 KBA 为自动采集；巴西为人工核对录入；其余市场缺口如实列出。只收录可核到来源的数字。'
}
backupBeforeWrite('kba-sales')
fs.writeFileSync(FILE, JSON.stringify(doc, null, 2) + '\n', 'utf8')
console.log(`已写入 ${path.relative(process.cwd(), FILE)}（共 ${doc.markets.length} 条市场月度记录）`)