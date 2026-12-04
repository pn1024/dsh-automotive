/**
 * 港股一致预期与券商评级采集（etnet 盈利预测页）
 *
 *   node scripts/ingest-hk-forecast.mjs
 *   node scripts/ingest-hk-forecast.mjs --dry
 *
 * 为什么要单独一个源：
 *   东方财富研报接口（reportapi）只覆盖 A 股，港股 code 查询 hits 恒为 0，
 *   所以奇瑞/吉利/零跑/小鹏/小米一直没有评级与一致预期。
 *   etnet 的 quote_profit.php 页面同时给出：
 *     Consolidation Estimation —— 市场一致预期（各财年 profit / EPS / 最高最低）
 *     Profit Estimation —— 逐家券商的 EPS、评级（Buy/Outperform…）、目标价、更新日期
 *
 * 写入 financials.json 的 company.ratings 与 company.consensus，字段与 A 股保持同一套口径。
 * 币种说明：EPS 为人民币分（RMB cts），目标价为港元。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { backupBeforeWrite } from './backup.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = process.env.AUTO_POLICY_DATA_DIR || path.resolve(HERE, '../data')
const FILE = path.join(DATA_DIR, 'financials.json')

const argv = process.argv.slice(2)
const DRY = argv.includes('--dry')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36'

// financials.json 里的港股代码 → etnet 使用的 4 位代码
const TARGETS = [
  { code: '09973', name: '奇瑞汽车', etnet: '9973' },
  { code: '00175', name: '吉利汽车', etnet: '0175' },
  { code: '09863', name: '零跑汽车', etnet: '9863' },
  { code: '09868', name: '小鹏汽车-W', etnet: '9868' },
  { code: '01810', name: '小米集团-W', etnet: '1810' }
]

// 券商评级 → 中文口径（与 A 股 buy/add/neutral/reduce/sale 对齐）
const RATING_MAP = {
  buy: '买入',
  outperform: '增持',
  overweight: '增持',
  accumulate: '增持',
  hold: '中性',
  neutral: '中性',
  underperform: '减持',
  underweight: '减持',
  sell: '卖出'
}

const stripTags = (html) =>
  String(html)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()

function extractTables(html) {
  const tables = []
  for (const match of html.matchAll(/<table[\s\S]*?<\/table>/gi)) {
    const rows = [...match[0].matchAll(/<tr[\s\S]*?<\/tr>/gi)]
      .map((row) => [...row[0].matchAll(/<t[hd][\s\S]*?<\/t[hd]>/gi)].map((cell) => stripTags(cell[0])))
      .filter((row) => row.length > 1)
    if (rows.length > 0) tables.push(rows)
  }
  return tables
}

const toNumber = (value) => {
  const raw = String(value ?? '').replace(/[^0-9.-]/g, '')
  if (!raw || raw === '-' || raw === '.') return null
  const parsed = Number(raw)
  return Number.isFinite(parsed) ? parsed : null
}

const round = (value, digits = 2) => (value === null ? null : Math.round(value * 10 ** digits) / 10 ** digits)

async function fetchPage(etnetCode) {
  const url = `https://www.etnet.com.hk/www/eng/stocks/realtime/quote_profit.php?code=${etnetCode}`
  const response = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(30000) })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  return { url, html: await response.text() }
}

/** 一致预期：Consolidation Estimation 表，形如 2026 | 19637.50 | 344.45 | 86.00 | -- | 20234.00 | 17285.00 */
function parseConsensus(tables) {
  const years = []
  for (const table of tables) {
    for (const row of table) {
      const first = String(row[0] ?? '').trim()
      if (!/^20\d{2}$/.test(first)) continue
      const profit = toNumber(row[1])
      const epsCents = toNumber(row[2])
      if (epsCents === null) continue
      years.push({
        year: Number(first),
        mark: 'E',
        eps: round(epsCents / 100, 4),
        profit: profit === null ? null : Math.round(profit * 1e6),
        highest: toNumber(row[5]),
        lowest: toNumber(row[6])
      })
    }
  }
  // 去重（同一财年只保留第一次出现）
  const seen = new Set()
  const unique = years.filter((row) => (seen.has(row.year) ? false : (seen.add(row.year), true)))
  return unique.sort((a, b) => a.year - b.year)
}

/** 逐家券商：Profit Estimation 表，行内包含 Broker / Ranking / Target Price / Update Date */
function parseBrokers(tables) {
  const brokers = []
  const ratingWords = Object.keys(RATING_MAP)
  for (const table of tables) {
    for (const row of table) {
      const cells = row.map((cell) => String(cell ?? '').trim())
      const ratingIndex = cells.findIndex((cell) => ratingWords.includes(cell.toLowerCase()))
      if (ratingIndex < 1) continue
      const org = cells[ratingIndex - 1]
      if (!org || /^20\d{2}$/.test(org)) continue
      const rating = cells[ratingIndex]
      // 目标价：评级之后第一个可解析数字
      let target = null
      for (let i = ratingIndex + 1; i < cells.length; i += 1) {
        const value = toNumber(cells[i])
        if (value !== null) { target = value; break }
      }
      // 更新日期：最后一个 dd/mm/yyyy
      const dateCell = cells.find((cell) => /^\d{1,2}\/\d{1,2}\/20\d{2}$/.test(cell))
      const date = dateCell
        ? dateCell.split('/').reverse().join('-').replace(/^(\d{4})-(\d{1,2})-(\d{1,2})$/, (m, y, mo, d) => `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`)
        : null
      const epsCents = toNumber(cells[2]) ?? toNumber(cells[ratingIndex - 2])
      brokers.push({
        org: org.slice(0, 40),
        rating,
        ratingLabel: RATING_MAP[rating.toLowerCase()] ?? rating,
        target,
        date,
        eps: epsCents === null ? null : round(epsCents / 100, 4)
      })
    }
  }
  // 同一券商只留最新一条
  const byOrg = new Map()
  for (const broker of brokers) {
    const existing = byOrg.get(broker.org)
    if (!existing || (broker.date && existing.date && broker.date > existing.date)) byOrg.set(broker.org, broker)
    else if (!existing) byOrg.set(broker.org, broker)
  }
  return [...byOrg.values()]
}

function buildRatings(brokers) {
  if (brokers.length === 0) return null
  const counts = new Map()
  for (const broker of brokers) counts.set(broker.ratingLabel, (counts.get(broker.ratingLabel) ?? 0) + 1)
  const targets = brokers.map((broker) => broker.target).filter((value) => value !== null)
  const sortedTargets = [...targets].sort((a, b) => a - b)
  const rated = [...brokers].sort((a, b) => (a.date && b.date ? (a.date < b.date ? 1 : -1) : 0))
  return {
    total: brokers.length,
    recentCount: brokers.filter((broker) => broker.date && broker.date >= new Date(Date.now() - 180 * 86400000).toISOString().slice(0, 10)).length,
    windowDays: 180,
    breakdown: [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    targetPrice: targets.length > 0
      ? {
        count: targets.length,
        median: sortedTargets[Math.floor(sortedTargets.length / 2)],
        mean: round(targets.reduce((sum, value) => sum + value, 0) / targets.length)
      }
      : null,
    currency: 'HKD',
    latest: rated.slice(0, 3).map((broker) => ({ date: broker.date, org: broker.org, rating: broker.ratingLabel, title: '' })),
    source: 'etnet 盈利预测（逐家券商）'
  }
}

function buildConsensus(years, brokers) {
  if (years.length === 0 && brokers.length === 0) return null
  const labelCounts = new Map()
  for (const broker of brokers) labelCounts.set(broker.ratingLabel, (labelCounts.get(broker.ratingLabel) ?? 0) + 1)
  return {
    ratingOrgNum: brokers.length,
    buy: labelCounts.get('买入') ?? 0,
    add: labelCounts.get('增持') ?? 0,
    neutral: labelCounts.get('中性') ?? 0,
    reduce: labelCounts.get('减持') ?? 0,
    sale: labelCounts.get('卖出') ?? 0,
    years,
    currency: 'CNY',
    epsUnit: '元',
    source: 'etnet 盈利预测（市场一致预期）'
  }
}

const doc = JSON.parse(fs.readFileSync(FILE, 'utf8'))
let updated = 0

for (const target of TARGETS) {
  const company = doc.companies.find((item) => item.code === target.code)
  if (!company) {
    console.log(`⚠️ financials.json 没有 ${target.name}，跳过`)
    continue
  }
  try {
    const { url, html } = await fetchPage(target.etnet)
    const tables = extractTables(html)
    const years = parseConsensus(tables)
    const brokers = parseBrokers(tables)
    const ratings = buildRatings(brokers)
    const consensus = buildConsensus(years, brokers)

    if (!ratings && !consensus) {
      console.log(`⚠️ ${target.name}：页面未解析到评级或预期`)
      continue
    }
    company.ratings = ratings
    company.consensus = consensus
    company.forecastSource = { name: 'etnet 盈利预测', url, fetchedAt: new Date().toISOString().slice(0, 10) }
    updated += 1
    const ratingsText = ratings ? ratings.breakdown.map((row) => `${row.name}×${row.count}`).join('/') : '无'
    const targetText = ratings && ratings.targetPrice ? `目标价中位数 ${ratings.targetPrice.median} HKD` : '无目标价'
    const epsText = years.slice(0, 2).map((row) => `${row.year}E EPS ${row.eps}`).join('，')
    console.log(`✅ ${target.name}：评级 ${brokers.length} 家（${ratingsText}）｜${targetText}｜${epsText}`)
  } catch (error) {
    console.log(`⚠️ ${target.name} 抓取失败：${error.message}`)
  }
}

console.log(`\n更新 ${updated} 家港股公司`)
if (DRY) {
  console.log('--dry：未写入')
  process.exit(0)
}
if (updated === 0) {
  console.log('没有可用更新')
  process.exit(0)
}

doc.dataset = {
  ...(doc.dataset ?? {}),
  updatedAt: new Date().toISOString().slice(0, 10),
  note:
    (doc.dataset && doc.dataset.note ? doc.dataset.note + ' ' : '') +
    '港股评级与一致预期来自 etnet 盈利预测页（东方财富研报接口不覆盖港股）；EPS 为人民币元、目标价为港元。'
}
backupBeforeWrite('hk-forecast')
fs.writeFileSync(FILE, JSON.stringify(doc, null, 2) + '\n', 'utf8')
console.log(`已写入 ${path.relative(process.cwd(), FILE)}`)