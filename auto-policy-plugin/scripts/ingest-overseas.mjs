/**
 * 海外市场数据采集
 *
 *   node scripts/ingest-overseas.mjs          # 更新汇率 + 校验关税数据新鲜度
 *   node scripts/ingest-overseas.mjs --check  # 只校验不写入
 *
 * 数据分三类，来源与更新方式不同：
 *   1) 汇率：ER-API 公开接口，每日可自动拉取，脚本自动更新。
 *   2) 关税与贸易措施：人工维护的结构化清单，每条必须带官方/权威来源链接与 asOf 日期；
 *      变化频率低（季度级），脚本只校验过期（超过 STALE_DAYS 天提示复核），不自动改写。
 *   3) 出口数据：中汽协/海关总署/乘联会接口目前被 WAF 拦截，标记为缺口，不编造数字。
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { backupBeforeWrite } from './backup.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = process.env.AUTO_POLICY_DATA_DIR || path.resolve(HERE, '../data')
const FILE = path.join(DATA_DIR, 'overseas.json')

const argv = process.argv.slice(2)
const CHECK_ONLY = argv.includes('--check')
const STALE_DAYS = 120

const CURRENCIES = ['USD', 'EUR', 'JPY', 'GBP', 'BRL', 'THB', 'MXN', 'RUB', 'AUD', 'IDR', 'TRY', 'AED', 'SAR']

function daysBetween(a, b) {
  return Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000)
}

async function fetchRates() {
  const response = await fetch('https://open.er-api.com/v6/latest/CNY', { signal: AbortSignal.timeout(25000) })
  if (!response.ok) throw new Error(`汇率接口 HTTP ${response.status}`)
  const payload = await response.json()
  if (payload.result !== 'success') throw new Error(`汇率接口返回 ${payload.result ?? 'unknown'}`)
  const rates = {}
  for (const code of CURRENCIES) {
    if (payload.rates && typeof payload.rates[code] === 'number') {
      rates[code] = Math.round(payload.rates[code] * 1000000) / 1000000
    }
  }
  return {
    base: 'CNY',
    asOf: new Date().toISOString(),
    providerAsOf: payload.time_last_update_utc ?? null,
    rates,
    sourceName: 'ER-API（exchangerate-api.com）',
    sourceUrl: 'https://open.er-api.com/v6/latest/CNY'
  }
}

const doc = fs.existsSync(FILE)
  ? JSON.parse(fs.readFileSync(FILE, 'utf8'))
  : { dataset: { name: '海外市场' }, fx: null, tariffs: [], exports: null }

let fx = doc.fx
try {
  fx = await fetchRates()
  console.log(`汇率：${fx.base} 基准，${Object.keys(fx.rates).length} 个币种（提供方数据时间 ${fx.providerAsOf ?? '未知'}）`)
  console.log('  ' + Object.entries(fx.rates).map(([code, value]) => `${code} ${value}`).join('  '))
} catch (error) {
  console.log(`汇率更新失败：${error.message}（保留上次数据）`)
}

const today = new Date().toISOString().slice(0, 10)
const stale = []
for (const item of doc.tariffs ?? []) {
  const verified = item.verifiedAt || item.asOf
  if (!verified) {
    stale.push({ market: item.market, issue: '缺少核验日期' })
    continue
  }
  const age = daysBetween(verified, today)
  if (age > STALE_DAYS) stale.push({ market: item.market, issue: `数据已 ${age} 天未复核（阈值 ${STALE_DAYS}）` })
}
console.log(`关税条目：${(doc.tariffs ?? []).length} 条，过期/待复核 ${stale.length} 条`)
for (const item of stale) console.log(`  ! ${item.market}：${item.issue}`)

if (CHECK_ONLY) {
  console.log('--check：未写入')
  process.exit(0)
}

doc.fx = fx
doc.dataset = {
  ...(doc.dataset ?? {}),
  name: '海外市场',
  updatedAt: today,
  note: '汇率每日自动更新；关税为人工维护的官方口径清单，超过 120 天未复核会提示；出口月度数据源目前被 WAF 拦截，标记为缺口。'
}
doc.stale = stale
backupBeforeWrite('overseas')
fs.writeFileSync(FILE, JSON.stringify(doc, null, 2) + '\n', 'utf8')
console.log(`已写入 ${path.relative(process.cwd(), FILE)}`)