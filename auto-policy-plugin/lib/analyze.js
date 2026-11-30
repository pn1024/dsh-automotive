import {
  brandTable,
  concentration,
  levelMix,
  monthOverMonth,
  penetration,
  percent,
  policyStrengthIndex,
  policyWeight,
  regionMix,
  thousands,
  toolMix
} from './indicators.js?v=20261130a'
import { BRANDS, buildBrand } from './brand.js?v=20261130a'
import { clausesOf } from './clauses.js?v=20261130a'
import { LEVEL_NAMES, matchesRegion, previousMonth, policiesInWindow } from './store.js?v=20261130a'

const DIRECTION_LABEL = { positive: '利好', negative: '利空', neutral: '中性' }
const round = (value, digits = 1) => (value === null || value === undefined ? null : Math.round(value * 10 ** digits) / 10 ** digits)

function policyScore(policy) {
  return Math.round(policyWeight(policy) * (policy.level === 1 ? 1.5 : policy.level === 0 ? 1.4 : policy.level === 2 ? 1.0 : 0.7) * 100) / 100
}

/**
 * 从真实来源构造分析。所有无官方 URL 的政策已在 store 层被剔除；
 * 这里不再出现“示例/待补”的兜底数字。
 */
export function buildAnalysis(library, options = {}) {
  const { month, region, topN = 5, brand = '奇瑞' } = options
  if (!month) throw new Error('缺少 month 参数，格式 YYYY-MM')

  const inMonth = policiesInWindow(library, { month })
  const filterByRegion = (list) => (region ? list.filter((policy) => matchesRegion(policy, region)) : list)
  const scoped = filterByRegion(inMonth)
  // 三层按「分析对象」划分，不按政策的行政层级划分：
  //   宏观 = 总量与政策环境（全部层级政策的统计特征 + 顶层战略文件）
  //   中观 = 产业与市场结构（销量、渗透率、集中度、车型结构、区域政策密度）
  //   微观 = 企业与条款（上市车企财务、奇瑞官方数据、条款级作用对象与方向）

  const current = policyStrengthIndex(inMonth, { asOf: `${month}-28` })
  const priorMonth = previousMonth(month)
  const previous = policyStrengthIndex(policiesInWindow(library, { month: priorMonth }), { asOf: `${priorMonth}-28` })

  const national = penetration(library, month, 'national')
  const hunan = penetration(library, month, 'hunan')
  const brands = brandTable(library, month)
  const cr5 = concentration(brands, 5)
  const regionLabel = region ? (regionNameOf(library, region) ?? String(region)) : '全国'
  const gaps = []

// ===== 宏观：总量与政策环境 =====
  // 回答「政策环境松还是紧、方向往哪走」。看政策总量、强度与战略文件，不看企业数据。
  const macro = []
  const favorable = scoped.filter((policy) => policy.direction === 'positive').length
  const restrictive = scoped.filter((policy) => policy.direction === 'negative').length
  const strategyDocs = scoped.filter(
    (policy) => /五年规划/.test(policy.provenance || '') || /十五五|五年规划/.test(policy.title)
  )

  if (scoped.length > 0) {
    const psiDelta = round(current.value - previous.value)
    const psiWord = psiDelta > 0.5 ? '走强' : psiDelta < -0.5 ? '走弱' : '基本持平'
    macro.push({
      id: 'M1',
      text: `${month} 政策环境：有官方原文的政策 ${scoped.length} 条（国家 ${scoped.filter((p) => p.level === 1).length}、省 ${scoped.filter((p) => p.level === 2).length}、市 ${scoped.filter((p) => p.level === 3).length}），政策强度 PSI ${current.value}，环比 ${psiDelta >= 0 ? '+' : ''}${psiDelta}（${psiWord}）；标注利好 ${favorable} 条、约束 ${restrictive} 条。行政层级只是政策属性，不决定它属于哪一层。`,
      evidence: scoped.map((policy) => policy.id),
      confidence: 'high'
    })
    const topTools = toolMix(inMonth).slice(0, 3)
    if (topTools.length > 0) {
      macro.push({
        id: 'M2',
        text: `政策工具结构以 ${topTools.map((item) => `${item.tool}（${item.count} 条）`).join('、')} 为主；每个政策只归一个主工具，份额合计 100%。工具结构回答的是「用什么手段」，不是「管哪一级」。`,
        evidence: inMonth.map((policy) => policy.id),
        confidence: 'high'
      })
    }
  }
  if (strategyDocs.length > 0) {
    macro.push({
      id: 'M3',
      text: `顶层战略 ${strategyDocs.length} 条在有效期内，是本轮政策取向的总纲：${strategyDocs.slice(0, 3).map((policy) => `《${policy.title}》`).join('、')}${strategyDocs.length > 3 ? ' 等' : ''}。总量判断以此为准，单月文件只是落地信号。`,
      evidence: strategyDocs.map((policy) => policy.id),
      confidence: 'high'
    })
  }
  if (scoped.length > 0) {
    const ranked = [...scoped].sort((a, b) => policyScore(b) - policyScore(a))
    for (const [index, policy] of ranked.slice(0, Math.min(2, topN)).entries()) {
      macro.push({
        id: `M${index + 4}`,
        text: `重点政策信号：${policy.issuer}《${policy.title}》（${policy.publishDate}），主工具 ${toolMix([policy])[0]?.tool ?? '未分类'}。`,
        evidence: [policy.id],
        confidence: 'high'
      })
    }
  }

  // ===== 中观：产业与市场结构 =====
  // 回答「行业景气与竞争结构怎么变」。看行业口径数据，不看单个企业的经营细节。
  const meso = []
  if (national) {
    meso.push({
      id: 'S1',
      text: `行业景气：全国乘用车零售 ${thousands(national.total)} 辆，其中新能源 ${thousands(national.nev)} 辆，渗透率 ${national.share}%。销量与渗透率属于中观（行业口径）；宏观看的是政策、货币与财政环境。`,
      evidence: [`D-SALES-CN-${month}`],
      confidence: 'high'
    })
    const mom = monthOverMonth(library, month, 'national')
    if (mom !== null) {
      meso.push({
        id: 'S2',
        text: `环比动能：全国乘用车零售环比 ${percent(mom)}（相邻两个月的同源数据）。`,
        evidence: [`D-SALES-CN-${month}`],
        confidence: 'high'
      })
    }
  }
  if (brands && brands.length > 0) {
    const top = brands.slice(0, 3)
    const hhi = Math.round(brands.reduce((sum, row) => sum + (Number(row.share) || 0) ** 2, 0) * 10) / 10
    meso.push({
      id: 'S3',
      text: `竞争结构：品牌零售前三为 ${top.map((row) => `${row.brand} ${thousands(row.retail)} 辆（份额 ${row.share}%）`).join('、')}，CR5 ${cr5}%、HHI ${hhi}。集中度是市场结构指标，反映行业格局，不是某家企业的经营表现。`,
      evidence: [`D-BRAND-${month}`],
      confidence: 'high'
    })
    const models = Array.isArray(library.modelMonthly && library.modelMonthly[month]) ? library.modelMonthly[month] : []
    const modelTotal = models.reduce((sum, row) => sum + (Number(row.count) || 0), 0)
    if (modelTotal > 0) {
      const sortedModels = [...models].sort((a, b) => (Number(b.count) || 0) - (Number(a.count) || 0))
      const top10 = sortedModels.slice(0, 10).reduce((sum, row) => sum + (Number(row.count) || 0), 0)
      const leader = sortedModels[0]
      meso.push({
        id: 'S4',
        text: `车型结构：榜上 ${models.length} 个车型，前 10 名合计占 ${round((top10 / modelTotal) * 100)}%；第一名 ${leader.brand} ${leader.model}（${thousands(Number(leader.count) || 0)} 辆）。集中度越高越依赖爆款，技术要求一变，受影响的车型面就越窄。`,
        evidence: [`D-MODEL-${month}`],
        confidence: 'medium'
      })
    }
  }
  if (region && scoped.length > 0) {
    const provincial = scoped.filter((policy) => Number(policy.level) === 2)
    if (provincial.length > 0) {
      meso.push({
        id: 'S5',
        text: `区域结构：${regionLabel}本期省级政策 ${provincial.length} 条，工具以 ${toolMix(provincial)[0]?.tool ?? '未分类'} 为主；区域政策密度反映地方执行力度，属于中观区域维度。`,
        evidence: provincial.map((policy) => policy.id),
        confidence: 'medium'
      })
    }
  }

  // ===== 微观：企业与条款 =====
  // 回答「谁会受影响、影响落在哪一条」。看企业数据与条款文本。
  const clauseImpacts = []
  for (const policy of scoped) {
    for (const clause of clausesOf(policy, 5)) {
      clauseImpacts.push({
        policyId: policy.id,
        policyTitle: policy.title,
        issuer: policy.issuer,
        sourceUrl: policy.sourceUrl,
        paragraph: clause.paragraph,
        quote: clause.quote,
        clauseNo: clause.no,
        clauseText: clause.text,
        target: clause.impact.target,
        direction: clause.impact.direction,
        directionLabel: DIRECTION_LABEL[clause.impact.direction] ?? '中性',
        magnitude: clause.impact.magnitude,
        note: clause.impact.note ?? ''
      })
    }
  }
  clauseImpacts.sort(
    (a, b) => b.magnitude - a.magnitude || policyScore(library.byId.get(b.policyId)) - policyScore(library.byId.get(a.policyId))
  )

  // 条款结论按政策合并，同一份文件不重复罗列
  const microByPolicy = new Map()
  for (const impact of clauseImpacts) {
    if (!microByPolicy.has(impact.policyId)) {
      microByPolicy.set(impact.policyId, { policyId: impact.policyId, title: impact.policyTitle, items: [] })
    }
    microByPolicy.get(impact.policyId).items.push(impact)
  }
  const micro = [...microByPolicy.values()].slice(0, Math.max(1, Math.min(3, topN))).map((group, index) => {
    const targets = [...new Set(group.items.map((item) => item.target))]
    const directions = [...new Set(group.items.map((item) => item.directionLabel))]
    const paragraphs = group.items.map((item) => item.paragraph).slice(0, 6)
    return {
      id: `C${index + 1}`,
      text: `条款落点：《${group.title}》共 ${group.items.length} 条相关条款（原文第 ${paragraphs.join('、')} 段），作用对象 ${targets.slice(0, 3).join('、')}，方向 ${directions.join('/')}。`,
      evidence: [group.policyId],
      confidence: 'medium'
    }
  })

  // 上市车企经营表现（企业口径）
  const financials = library.financials || {}
  const companies = Object.values(financials).filter((company) => (company.periods || []).length > 0)
  if (companies.length > 0) {
    const rows = companies.map((company) => {
      const periods = [...company.periods].sort((a, b) => (a.reportDate < b.reportDate ? 1 : -1))
      const latest = periods[0]
      const lastYear = periods.find(
        (period) =>
          period.reportDate.slice(5, 10) === latest.reportDate.slice(5, 10) &&
          period.reportDate.slice(0, 4) !== latest.reportDate.slice(0, 4)
      )
      const yoy =
        lastYear && Number(lastYear.revenue) > 0
          ? round(((Number(latest.revenue) - Number(lastYear.revenue)) / Number(lastYear.revenue)) * 100)
          : null
      const margin =
        latest.grossMargin === null || latest.grossMargin === undefined ? null : round(Number(latest.grossMargin))
      return { name: company.name, latest, yoy, margin }
    })
    const margins = rows.map((row) => row.margin).filter((value) => value !== null)
    const sortedMargins = [...margins].sort((a, b) => a - b)
    const medianMargin = sortedMargins.length > 0 ? sortedMargins[Math.floor(sortedMargins.length / 2)] : null
    const best = [...rows].filter((row) => row.margin !== null).sort((a, b) => b.margin - a.margin)[0]
    const worst = [...rows].filter((row) => row.margin !== null).sort((a, b) => a.margin - b.margin)[0]
    const latestPeriod = rows.map((row) => row.latest.reportDate).sort().reverse()[0]
    micro.push({
      id: 'F1',
      text: `企业盈利：${companies.length} 家 A/H 股车企最新报告期（${latestPeriod}）毛利率中位数 ${medianMargin}%${best && worst ? `，最高 ${best.name} ${best.margin}%、最低 ${worst.name} ${worst.margin}%` : ''}。企业口径，不等于行业整体利润率。`,
      evidence: [`D-FIN-${latestPeriod}`],
      confidence: 'high'
    })
    const growing = rows.filter((row) => row.yoy !== null && row.yoy > 0).length
    const shrinking = rows.filter((row) => row.yoy !== null && row.yoy < 0).length
    micro.push({
      id: 'F2',
      text: `营收分化：可比口径下 ${growing} 家营收同比为正、${shrinking} 家为负；每家只与自身去年同期比，不做跨公司排名。`,
      evidence: [`D-FIN-${latestPeriod}`],
      confidence: 'medium'
    })
  }

  // 奇瑞官方口径（企业个案）
  const cheryMonths = Object.keys(library.cheryOfficial || {}).sort()
  const cheryLatest = cheryMonths.length > 0 ? cheryMonths[cheryMonths.length - 1] : null
  if (cheryLatest) {
    const record = library.cheryOfficial[cheryLatest]
    const parts = []
    if (record.groupSales) parts.push(`集团销量 ${thousands(record.groupSales)} 辆`)
    if (record.exports) parts.push(`出口 ${thousands(record.exports)} 辆`)
    if (record.nev) parts.push(`新能源 ${thousands(record.nev)} 辆`)
    if (parts.length > 0) {
      micro.push({
        id: 'F3',
        text: `企业个案：奇瑞官方口径 ${cheryLatest} ${parts.join('、')}。集团批发与国内终端不是同一口径，不能相加。`,
        evidence: [`D-CHERY-${cheryLatest}`],
        confidence: 'high'
      })
    }
  }

  if (!brands || brands.length === 0) {
    gaps.push(`品牌数据：${month} 没有可核验的品牌零售记录，未展示品牌份额。`)
  }
  const evidenceIndex = [...new Map(scoped.map((policy) => [policy.id, policy])).values()]
    .map((policy) => ({
      id: policy.id,
      title: policy.title,
      issuer: policy.issuer,
      publishDate: policy.publishDate,
      level: policy.level,
      levelName: LEVEL_NAMES[policy.level] ?? '未知',
      docType: policy.docType ?? '',
      regionName: policy.regionName ?? '',
      version: (policy.versions ?? []).length,
      tools: policy.toolTypes ?? [],
      sourceUrl: policy.sourceUrl,
      contentStatus: policy.contentStatus ?? 'unknown'
    }))

  return {
    meta: {
      month,
      region: region ?? null,
      regionName: regionLabel,
      generatedAt: new Date().toISOString(),
      dataMode: library.meta.mode ?? 'unknown',
      datasetName: library.meta.name ?? '未命名数据集',
      datasetNote: library.meta.note ?? '',
      engine: 'evidence-rules-v2'
    },
    counts: {
      total: inMonth.length,
      live: inMonth.length,
      seed: 0,
      byLevel: levelMix(inMonth),
      byTool: toolMix(inMonth),
      byRegion: regionMix(inMonth)
    },
    psi: {
      current: current.value,
      previous: previous.value,
      delta: round(current.value - previous.value),
      byTool: current.byTool,
      byLevel: current.byLevel
    },
    sales: { national, hunan, momNational: monthOverMonth(library, month, 'national'), month },
    brands: brands ? { rows: brands, cr5 } : { rows: [], cr5: null },
    layers: {
      macro: {
        object: '总量与政策环境',
        question: '政策环境是松还是紧，方向往哪走？',
        metrics: '政策强度 PSI、政策条数与层级、利好/约束比、工具结构、顶层战略文件',
        scope: scoped.map((policy) => policy.id),
        findings: macro
      },
      meso: {
        object: '产业与市场结构',
        question: '行业景气与竞争结构怎么变？',
        metrics: '全国销量、新能源渗透率、环比、品牌集中度 CR5/HHI、车型集中度、区域政策密度',
        scope: scoped.map((policy) => policy.id),
        findings: meso
      },
      micro: {
        object: '企业与条款',
        question: '谁会受影响，影响落在哪一条？',
        metrics: '上市车企营收与毛利率、奇瑞官方月度数据、条款级作用对象与方向',
        scope: scoped.map((policy) => policy.id),
        clauseImpacts: clauseImpacts.slice(0, 12),
        findings: micro
      }
    },
    transmission: [],
    gaps,
    evidenceIndex,
    brand: buildBrand(library, month, region, brand),
    brandOptions: BRANDS
  }
}

function regionNameOf(library, region) {
  const hit = library.policies.find((policy) => matchesRegion(policy, region))?.regionName
  if (hit) return hit
  const names = { '430000': '湖南省', '430100': '长沙市', '430200': '株洲市', '430300': '湘潭市', '100000': '全国' }
  return names[String(region)] ?? String(region)
}
