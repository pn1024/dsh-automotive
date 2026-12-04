/**
 * 汽车产业研究台 —— 浏览器半边（科技风控制台）
 *
 * 入口：sidebar.footer.action（左侧栏底部，设置旁边）
 * 面板：shell.overlay —— 该层本身是点击穿透的，只有卡片本体接管指针事件，
 *       所以面板浮在对话之上时，卡片以外的区域照常可以点、可以输入。
 *
 * 数据：GET /api/auto-policy/overview?month=&region=
 *       Host 半边用与报告相同的引擎现算，行情另走东方财富公开接口并带 10 分钟缓存。
 */
window.__ModuleLoader__.load({
  id: 'dsh-plugin-automotive',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useMemo, useCallback, useRef } = React

    const TOGGLE_EVENT = 'dsh-auto-policy-toggle'
    const STATE_EVENT = 'dsh-auto-policy-state'

    const CSS = `
.ap-side-entry {
  display: inline-flex; align-items: center; gap: 8px;
  height: 30px; padding: 0 8px; margin: 0;
  border: 0; border-radius: 8px; background: transparent;
  color: var(--dsw-alias-label-secondary, #6b7280);
  cursor: pointer; font: inherit; font-size: 13px; line-height: 1;
  transition: background-color .15s ease, color .15s ease;
}
.ap-side-entry:hover { background: var(--dsw-alias-bg-layer-2, rgba(0,0,0,.05)); color: var(--dsw-alias-label-primary, #111827); }
.ap-side-entry:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, #2563eb); outline-offset: 2px; }
.ap-side-entry[data-active="true"] { color: #0891b2; background: rgba(34,211,238,.12); }
.ap-side-entry svg { flex: none; }

/* ---------- 点击穿透层：只有卡片接管事件 ---------- */
.ap-layer {
  position: fixed; inset: 0; z-index: 9000;
  display: flex; align-items: flex-start; justify-content: center;
  padding: 44px 24px 20px;
  pointer-events: none;
  font-family: "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei UI", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 12.5px; line-height: 1.55;
  -webkit-font-smoothing: antialiased;
}

/* ---------- 卡片本体 ---------- */
.ap-shell {
  pointer-events: auto;
  position: relative;
  width: 1180px; max-width: 100%;
  max-height: calc(100vh - 70px);
  display: flex; flex-direction: column;
  border-radius: 14px; overflow: hidden;
  color: #e6eefc;
  background:
    radial-gradient(1200px 420px at 12% -10%, rgba(34,211,238,.14), transparent 62%),
    radial-gradient(900px 380px at 92% 0%, rgba(59,130,246,.16), transparent 58%),
    linear-gradient(165deg, #070b14 0%, #0a1120 46%, #060a12 100%);
  border: 1px solid rgba(56,189,248,.22);
  box-shadow:
    0 0 0 1px rgba(2,6,23,.8),
    0 28px 80px rgba(0,0,0,.62),
    0 0 46px rgba(34,211,238,.10);
  animation: ap-in .2s cubic-bezier(.2,.8,.2,1);
}
.ap-shell::before {
  content: ""; position: absolute; inset: 0; z-index: 0; pointer-events: none;
  background-image:
    linear-gradient(rgba(120,180,255,.045) 1px, transparent 1px),
    linear-gradient(90deg, rgba(120,180,255,.045) 1px, transparent 1px);
  background-size: 34px 34px, 34px 34px;
  mask-image: radial-gradient(120% 90% at 50% 0%, #000 30%, transparent 78%);
  -webkit-mask-image: radial-gradient(120% 90% at 50% 0%, #000 30%, transparent 78%);
}
@keyframes ap-in { from { opacity: 0; transform: translateY(8px) scale(.995) } to { opacity: 1; transform: none } }

.ap-mono { font-family: ui-monospace, "SF Mono", "JetBrains Mono", "Cascadia Code", Menlo, Consolas, monospace; }

/* ---------- 头部 ---------- */
.ap-head {
  position: relative; z-index: 1;
  display: flex; align-items: center; gap: 12px;
  padding: 12px 16px 11px;
  border-bottom: 1px solid rgba(56,189,248,.16);
  background: linear-gradient(180deg, rgba(12,22,38,.92), rgba(8,14,26,.62));
  cursor: grab;
  user-select: none;
}
.ap-head[data-dragging="true"] { cursor: grabbing; }
.ap-mark {
  width: 32px; height: 32px; flex: none; display: grid; place-items: center;
  border-radius: 9px; color: #eaf6ff;
  background: linear-gradient(140deg, #22d3ee, #2563eb 62%, #4f46e5);
  box-shadow: 0 0 18px rgba(34,211,238,.42), inset 0 0 12px rgba(255,255,255,.18);
}
.ap-brand { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.ap-brand b { font-size: 14.5px; font-weight: 600; letter-spacing: .4px; }
.ap-brand span { font-size: 9.5px; letter-spacing: .18em; text-transform: uppercase; color: #6f88ab; }
.ap-live {
  display: inline-flex; align-items: center; gap: 5px;
  font-size: 9.5px; letter-spacing: .14em; text-transform: uppercase;
  color: #67e8f9; padding: 2px 8px; border-radius: 999px;
  border: 1px solid rgba(34,211,238,.32); background: rgba(34,211,238,.08);
}
.ap-live i { width: 5px; height: 5px; border-radius: 50%; background: #22d3ee; box-shadow: 0 0 8px #22d3ee; animation: ap-pulse 1.8s ease-in-out infinite; }
@keyframes ap-pulse { 0%,100% { opacity: 1 } 50% { opacity: .28 } }
.ap-grow { flex: 1 1 auto; }

.ap-ctl {
  display: inline-flex; align-items: center; height: 27px; padding: 0 9px;
  border-radius: 7px; cursor: pointer; font: inherit; font-size: 11.5px;
  color: #9db4d6; background: rgba(148,190,255,.06);
  border: 1px solid rgba(120,180,255,.16);
  transition: background-color .14s ease, color .14s ease, border-color .14s ease;
}
.ap-ctl:hover { background: rgba(34,211,238,.14); color: #e6f6ff; border-color: rgba(34,211,238,.42); }
.ap-ctl:focus-visible { outline: 2px solid rgba(34,211,238,.7); outline-offset: 1px; }
.ap-ctl[data-on="true"] { color: #06202a; background: linear-gradient(180deg, #67e8f9, #22d3ee); border-color: #22d3ee; font-weight: 600; }
.ap-seg { display: inline-flex; gap: 3px; padding: 3px; border-radius: 8px; background: rgba(148,190,255,.06); border: 1px solid rgba(120,180,255,.14); }
.ap-seg .ap-ctl { border: 0; background: transparent; height: 23px; }
.ap-seg .ap-ctl[data-on="true"] { box-shadow: 0 0 14px rgba(34,211,238,.34); }
.ap-pick {
  height: 27px; border-radius: 7px; font: inherit; font-size: 11.5px; padding: 0 6px;
  color: #cfe4ff; background: rgba(148,190,255,.06);
  border: 1px solid rgba(120,180,255,.16);
}
.ap-pick option { color: #0b1220; }

/* ---------- 正文 ---------- */
.ap-body {
  position: relative; z-index: 1;
  flex: 1 1 auto; overflow: auto;
  padding: 14px 16px 18px;
  display: flex; flex-direction: column; gap: 12px;
  scrollbar-width: thin; scrollbar-color: rgba(56,189,248,.34) transparent;
}
.ap-body::-webkit-scrollbar { width: 8px; }
.ap-body::-webkit-scrollbar-thumb { background: rgba(56,189,248,.28); border-radius: 8px; }

.ap-card {
  position: relative;
  display: flex; flex-direction: column; gap: 9px;
  padding: 12px 14px 13px; border-radius: 11px;
  background: linear-gradient(180deg, rgba(16,28,46,.72), rgba(9,16,28,.55));
  border: 1px solid rgba(90,150,220,.16);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.03);
  min-width: 0;
}
.ap-card::before, .ap-card::after {
  content: ""; position: absolute; width: 12px; height: 12px; pointer-events: none;
  border-color: rgba(34,211,238,.5); border-style: solid;
}
.ap-card::before { top: -1px; left: -1px; border-width: 1px 0 0 1px; border-top-left-radius: 4px; }
.ap-card::after { bottom: -1px; right: -1px; border-width: 0 1px 1px 0; border-bottom-right-radius: 4px; }
.ap-card-head { display: flex; align-items: center; gap: 8px; }
.ap-card-title { font-size: 11.5px; font-weight: 600; letter-spacing: .1em; color: #cfe4ff; text-transform: uppercase; }
.ap-card-sub { margin-left: auto; font-size: 10px; color: #6f88ab; letter-spacing: .04em; }
.ap-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.ap-grid-3 { display: grid; grid-template-columns: 1.15fr 1fr 1fr; gap: 12px; }

/* ---------- 奇瑞专区 ---------- */
.ap-chery { border-color: rgba(34,211,238,.34); background: linear-gradient(160deg, rgba(9,32,48,.9), rgba(8,16,30,.66) 58%, rgba(10,20,36,.72)); }
.ap-chery-top { display: grid; grid-template-columns: minmax(210px, 1.05fr) minmax(240px, 1.35fr) minmax(190px, .95fr); gap: 14px; align-items: stretch; }
.ap-hero-num { display: flex; flex-direction: column; gap: 2px; }
.ap-eyebrow { font-size: 9.5px; letter-spacing: .18em; text-transform: uppercase; color: #6f88ab; }
.ap-big { display: flex; align-items: baseline; gap: 6px; }
.ap-big b { font-size: 32px; line-height: 1.05; font-weight: 650; letter-spacing: -.6px; color: #eaf6ff; text-shadow: 0 0 24px rgba(34,211,238,.34); }
.ap-big span { font-size: 11.5px; color: #7f9ab8; }
.ap-facts { display: flex; gap: 14px; flex-wrap: wrap; margin-top: 4px; }
.ap-fact { display: flex; flex-direction: column; gap: 1px; }
.ap-fact b { font-size: 13.5px; color: #d9ecff; }
.ap-fact span { font-size: 9.5px; color: #6f88ab; letter-spacing: .06em; }

.ap-tag {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 1px 7px; border-radius: 999px; font-size: 10px; letter-spacing: .04em;
  border: 1px solid rgba(120,180,255,.2); color: #9db4d6; background: rgba(148,190,255,.05);
}
.ap-tag[data-tone="up"] { color: #86efac; border-color: rgba(134,239,172,.34); background: rgba(134,239,172,.1); }
.ap-tag[data-tone="down"] { color: #fda4af; border-color: rgba(253,164,175,.34); background: rgba(253,164,175,.1); }
.ap-tag[data-tone="hot"] { color: #67e8f9; border-color: rgba(34,211,238,.4); background: rgba(34,211,238,.1); }

.ap-sens { display: flex; flex-direction: column; gap: 6px; justify-content: center; }
.ap-sens-value { display: flex; align-items: baseline; gap: 5px; }
.ap-sens-value b { font-size: 21px; font-weight: 650; color: #67e8f9; text-shadow: 0 0 18px rgba(34,211,238,.4); }
.ap-ticks { display: flex; gap: 3px; }
.ap-ticks i { flex: 1; height: 7px; border-radius: 2px; background: rgba(120,180,255,.13); }
.ap-ticks i[data-on="true"] { background: linear-gradient(180deg, #67e8f9, #0ea5e9); box-shadow: 0 0 8px rgba(34,211,238,.5); }

.ap-chery-policies { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 8px; margin-top: 2px; }
.ap-cp {
  display: flex; flex-direction: column; gap: 3px;
  padding: 8px 10px; border-radius: 8px;
  background: rgba(6,14,26,.55); border: 1px solid rgba(90,150,220,.14);
}
.ap-cp-title { font-size: 11.5px; font-weight: 600; color: #dbeafe; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ap-cp-text { font-size: 10.5px; color: #8aa0c0; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.ap-cp-meta { display: flex; align-items: center; gap: 6px; font-size: 9.5px; color: #6f88ab; }

/* ---------- KPI ---------- */
.ap-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.ap-kpi { position: relative; padding: 10px 12px 9px; border-radius: 10px; background: rgba(14,26,44,.6); border: 1px solid rgba(90,150,220,.16); overflow: hidden; }
.ap-kpi::after { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 2px; background: var(--ap-accent, #22d3ee); box-shadow: 0 0 12px var(--ap-accent, #22d3ee); }
.ap-kpi-label { font-size: 9.5px; letter-spacing: .14em; text-transform: uppercase; color: #6f88ab; }
.ap-kpi-value { display: flex; align-items: baseline; gap: 4px; font-size: 23px; font-weight: 650; letter-spacing: -.4px; color: #eaf6ff; }
.ap-kpi-value small { font-size: 11px; font-weight: 500; color: #7f9ab8; }
.ap-kpi-foot { display: flex; align-items: center; gap: 6px; font-size: 10.5px; color: #7f9ab8; min-height: 16px; }

/* ---------- 图表 ---------- */
.ap-hbar { display: flex; flex-direction: column; gap: 7px; }
.ap-hbar-row { display: grid; grid-template-columns: 80px 1fr 62px; align-items: center; gap: 8px; }
.ap-hbar-name { font-size: 10.5px; color: #8aa0c0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ap-hbar-track { height: 6px; border-radius: 999px; background: rgba(120,180,255,.12); overflow: hidden; }
.ap-hbar-fill { height: 100%; border-radius: 999px; transition: width .4s cubic-bezier(.2,.8,.2,1); }
.ap-hbar-value { font-size: 10.5px; text-align: right; color: #cfe4ff; font-variant-numeric: tabular-nums; }
.ap-legend { display: inline-flex; gap: 10px; font-size: 10px; color: #7f9ab8; }
.ap-dot { display: inline-block; width: 7px; height: 7px; border-radius: 2px; margin-right: 4px; vertical-align: -1px; }

/* ---------- 行情表 ---------- */
/* 表格统一排版：表头与数据列对齐、数字右对齐、可滚动时表头吸顶 */
.ap-tbl { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 11px; }
.ap-tbl th { text-align: left; vertical-align: bottom; font-weight: 600; font-size: 10px; letter-spacing: .02em; color: #7f9ab8; padding: 0 10px 6px 0; border-bottom: 1px solid rgba(90,150,220,.28); white-space: nowrap; line-height: 1.4; position: sticky; top: 0; z-index: 1; background: rgba(12,22,38,.94); }
.ap-tbl td { padding: 6px 10px 6px 0; border-bottom: 1px solid rgba(90,150,220,.09); color: #cfe4ff; font-variant-numeric: tabular-nums; vertical-align: middle; line-height: 1.5; }
.ap-tbl th:last-child, .ap-tbl td:last-child { padding-right: 0; }
.ap-tbl th.ap-num, .ap-tbl td.ap-num { text-align: right; }
.ap-tbl th.ap-mono, .ap-tbl td.ap-mono { text-align: right; font-variant-numeric: tabular-nums; }
.ap-tbl td.ap-wrap { max-width: 260px; white-space: normal; word-break: break-word; }
.ap-tbl td.ap-nowrap, .ap-tbl th.ap-nowrap { white-space: nowrap; }
.ap-tbl tr[data-focus="true"] td { background: rgba(34,211,238,.07); }
.ap-tbl tr[data-focus="true"] td:first-child { border-left: 2px solid #22d3ee; padding-left: 6px; }
.ap-tbl tr:last-child td { border-bottom: 0; }
.ap-num-up { color: #86efac; }
.ap-num-down { color: #fda4af; }
.ap-readout { font-size: 11px; color: #9db4d6; line-height: 1.7; }
.ap-readout strong { color: #e6f6ff; font-weight: 600; }

/* ---------- 条款 ---------- */
.ap-clauses { display: flex; flex-direction: column; }
.ap-clause { display: grid; grid-template-columns: 66px minmax(0, 1fr) auto; gap: 10px; align-items: start; padding: 8px 0; border-bottom: 1px dashed rgba(90,150,220,.14); }
.ap-clause > * { min-width: 0; }
.ap-clause .ap-tag { white-space: nowrap; }
.ap-clause-policy { display: -webkit-box; width: 100%; max-width: 100%; border: 0; background: transparent; padding: 0; text-align: left; font-size: 11px; font-weight: 600; color: #dbeafe; overflow: hidden; -webkit-line-clamp: 2; -webkit-box-orient: vertical; white-space: normal; word-break: break-word; line-height: 1.5; cursor: pointer; }
.ap-clause-policy:hover { color: #67e8f9; }
.ap-clause-text { font-size: 10.5px; color: #8aa0c0; margin-top: 2px; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; cursor: pointer; word-break: break-word; }
.ap-clause-text[data-open="true"] { -webkit-line-clamp: unset; display: block; }
a.ap-quote-link { flex: none; white-space: nowrap; font-size: 10.5px; color: #7fd7f5; text-decoration: none; border-bottom: 1px dashed rgba(120,180,255,.35); align-self: start; }
a.ap-quote-link:hover { color: #22d3ee; border-bottom-color: #22d3ee; }
.ap-clause:last-child { border-bottom: 0; }
.ap-strength { display: inline-flex; gap: 2px; padding-top: 4px; }
.ap-strength i { width: 4px; height: 11px; border-radius: 1px; background: rgba(120,180,255,.16); }
.ap-strength i[data-on="true"] { background: var(--ap-accent, #22d3ee); box-shadow: 0 0 6px var(--ap-accent, #22d3ee); }

.ap-empty { padding: 18px 6px; text-align: center; color: #6f88ab; font-size: 11px; }
.ap-error { color: #fda4af; }
.ap-skeleton { display: grid; gap: 10px; }
.ap-sk { height: 68px; border-radius: 10px; background: linear-gradient(90deg, rgba(30,45,70,.7) 25%, rgba(45,70,105,.55) 37%, rgba(30,45,70,.7) 63%); background-size: 400% 100%; animation: ap-sh 1.3s ease infinite; }
@keyframes ap-sh { 0% { background-position: 100% 50% } 100% { background-position: 0 50% } }

.ap-foot {
  position: relative; z-index: 1;
  display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
  padding: 7px 16px; font-size: 10px; letter-spacing: .04em; color: #6f88ab;
  border-top: 1px solid rgba(56,189,248,.14);
  background: linear-gradient(0deg, rgba(6,12,22,.92), rgba(8,16,28,.55));
}

.ap-link {
  border: 0; background: transparent; padding: 0; margin: 0; font: inherit;
  color: #dbeafe; text-align: left; cursor: pointer;
  border-bottom: 1px dashed rgba(120,180,255,.34);
}
.ap-link:hover { color: #67e8f9; border-bottom-color: #22d3ee; }
.ap-link:focus-visible { outline: 2px solid rgba(34,211,238,.7); outline-offset: 2px; border-radius: 3px; }

.ap-doc {
  font-size: 11.5px; line-height: 1.85; color: #cfe4ff; white-space: pre-wrap;
  background: rgba(6,14,26,.55); border: 1px solid rgba(90,150,220,.14);
  border-radius: 8px; padding: 10px 12px; max-height: 260px; overflow: auto;
}
.ap-meta { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.ap-src {
  display: inline-flex; align-items: center; gap: 5px; height: 26px; padding: 0 10px;
  border-radius: 7px; font-size: 11px; text-decoration: none;
  color: #06202a; background: linear-gradient(180deg, #67e8f9, #22d3ee);
  border: 1px solid #22d3ee; font-weight: 600;
}
.ap-src[data-off="true"] { color: #6f88ab; background: rgba(148,190,255,.06); border-color: rgba(120,180,255,.16); font-weight: 400; cursor: not-allowed; }
.ap-pre {
  font-family: ui-monospace, "SF Mono", "JetBrains Mono", "Cascadia Code", Menlo, Consolas, monospace;
  font-size: 10.5px; line-height: 1.7; white-space: pre-wrap; color: #bcd0ea;
  background: rgba(6,14,26,.62); border: 1px solid rgba(90,150,220,.16);
  border-radius: 8px; padding: 10px 12px; max-height: 44vh; overflow: auto;
}
.ap-quality { display: flex; gap: 6px; flex-wrap: wrap; }
.ap-quality .ap-tag { font-size: 10.5px; }

.ap-src-link {
  display: inline-flex; align-items: center; gap: 4px; margin-left: 6px;
  font-size: 9.5px; letter-spacing: .04em; color: #6f88ab; text-decoration: none;
  border-bottom: 1px dashed rgba(120,180,255,.28);
}
.ap-src-link:hover { color: #67e8f9; border-bottom-color: #22d3ee; }
.ap-src-link[data-off="true"] { border-bottom: 0; color: #4b6079; cursor: default; }
.ap-src-link i { width: 5px; height: 5px; border-radius: 50%; background: #4b6079; flex: none; }
.ap-src-link[data-status="live"] i { background: #86efac; box-shadow: 0 0 6px #86efac; }
.ap-src-link[data-status="mixed"] i { background: #fbbf24; box-shadow: 0 0 6px #fbbf24; }
.ap-src-link[data-status="seed"] i { background: #fb7185; box-shadow: 0 0 6px #fb7185; }
.ap-tbl a.ap-quote-link { color: #dbeafe; text-decoration: none; border-bottom: 1px dashed rgba(120,180,255,.3); }
.ap-tbl a.ap-quote-link:hover { color: #67e8f9; border-bottom-color: #22d3ee; }

@media (max-width: 1080px) {
  .ap-chery-top { grid-template-columns: 1fr; }
  .ap-grid, .ap-grid-3 { grid-template-columns: 1fr; }
  .ap-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ap-layer { padding: 12px 8px; }
}
`

    // ── 格式化 ────────────────────────────────────────────────────────
    const num = (value) => (value === null || value === undefined ? '—' : Number(value).toLocaleString('en-US', { maximumFractionDigits: 0 }))
    const wan = (value) => (value === null || value === undefined ? '—' : (value / 10000).toFixed(1))
    const fixed = (value, digits = 1) => (value === null || value === undefined ? '—' : Number(value).toFixed(digits))
    const signed = (value, digits = 2) => {
      if (value === null || value === undefined) return '—'
      const text = Math.abs(value).toFixed(digits)
      return value > 0 ? '+' + text : value < 0 ? '-' + text : '0'
    }
    const monthLabel = (month) => (month ? month.slice(5) + '月' : '—')
    const shiftMonth = (month, delta) => {
      if (!month) return month
      const [year, mon] = month.split('-').map(Number)
      const date = new Date(Date.UTC(year, mon - 1 + delta, 1))
      return date.getUTCFullYear() + '-' + String(date.getUTCMonth() + 1).padStart(2, '0')
    }

    const CYAN = '#22d3ee'
    const BLUE = '#3b82f6'
    const LIME = '#a3e635'
    const ROSE = '#fb7185'
    const AMBER = '#f59e0b'

    /**
     * 列表里的标题太长的，往往是因为前面排了一串联合发文部委（最长见过 108 字）。
     * 这里在显示时只保留《文件名》部分；完整标题仍放在 title 属性与详情页里。
     */
    const displayPolicyTitle = (title) => {
      const text = String(title ?? '')
      if (text.length <= 46) return text
      const bracket = text.indexOf('《')
      if (bracket > 10) return text.slice(bracket)
      const about = text.indexOf('关于')
      if (about > 10) return text.slice(about)
      // 「中华人民共和国工业和信息化部 交通运输部 …」这类纯部委串起头的标题，去掉前半段部委名
      const parts = text.split(/\s+/)
      if (parts.length > 2 && /部$|局$|委$|院$|会$|总局$|署$/.test(parts[0])) {
        const fromMatter = parts.findIndex((part) => /关于|印发|公告|通知|办法|方案|规定|意见|细则/.test(part))
        if (fromMatter > 0) return parts.slice(fromMatter).join(' ')
      }
      return text
    }

    const DIRECTION = {
      positive: { label: '利好', tone: 'up', color: LIME },
      negative: { label: '利空', tone: 'down', color: ROSE },
      neutral: { label: '中性', tone: 'flat', color: '#8aa0c0' }
    }

    const CarIcon = (props) => {
      const size = props.size || 18
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round',
        strokeLinejoin: 'round', 'aria-hidden': true
      },
        h('path', { d: 'M3 16v-2.2c0-.7.5-1.2 1.2-1.3l1.7-.2 2-4c.3-.6.9-.9 1.5-.9h5.2c.6 0 1.2.3 1.5.9l2 4 1.7.2c.7.1 1.2.6 1.2 1.3V16' }),
        h('path', { d: 'M3 16h2.4M9.2 16h5.6M18.6 16H21' }),
        h('circle', { cx: 6.6, cy: 16, r: 1.7 }),
        h('circle', { cx: 17.4, cy: 16, r: 1.7 })
      )
    }

    const CloseIcon = () => h('svg', {
      width: 13, height: 13, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
      strokeWidth: 2.2, strokeLinecap: 'round', 'aria-hidden': true
    }, h('path', { d: 'M6 6l12 12M18 6L6 18' }))

    const Caret = (props) => h('svg', {
      width: 11, height: 11, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
      strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
      style: props.flip ? { transform: 'rotate(180deg)' } : undefined
    }, h('path', { d: 'M9 5l7 7-7 7' }))

    // ── 图表 ──────────────────────────────────────────────────────────

    /** 面积折线：奇瑞 12 个月零售。 */
    function AreaTrend(props) {
      const points = props.points || []
      if (points.length < 2) return h('div', { className: 'ap-empty' }, '样本不足两个月。')
      const width = 300
      const height = 96
      const pad = 6
      const values = points.map((point) => point.value)
      const low = Math.min(...values)
      const high = Math.max(...values)
      const span = Math.max(1, high - low)
      const x = (index) => pad + ((width - pad * 2) * index) / (points.length - 1)
      const y = (value) => height - pad - ((height - pad * 2) * (value - low)) / span
      const line = points.map((point, index) => x(index) + ',' + y(point.value)).join(' ')
      const area = `M${pad},${height - pad} L` + points.map((point, index) => x(index) + ',' + y(point.value)).join(' L') + ` L${width - pad},${height - pad} Z`
      const last = points[points.length - 1]

      return h('svg', { viewBox: '0 0 ' + width + ' ' + height, width: '100%', role: 'img', 'aria-label': '奇瑞零售走势' },
        h('defs', null,
          h('linearGradient', { id: 'ap-area-chery', x1: 0, y1: 0, x2: 0, y2: 1 },
            h('stop', { offset: '0%', stopColor: CYAN, stopOpacity: .34 }),
            h('stop', { offset: '100%', stopColor: CYAN, stopOpacity: 0 }))
        ),
        [0, .5, 1].map((ratio) =>
          h('line', {
            key: ratio, x1: pad, x2: width - pad,
            y1: pad + (height - pad * 2) * ratio, y2: pad + (height - pad * 2) * ratio,
            stroke: 'rgba(120,180,255,.12)', strokeDasharray: ratio === 1 ? undefined : '3 5'
          })),
        h('path', { d: area, fill: 'url(#ap-area-chery)' }),
        h('polyline', { points: line, fill: 'none', stroke: CYAN, strokeWidth: 1.8, strokeLinejoin: 'round', strokeLinecap: 'round' }),
        points.map((point, index) =>
          h('circle', {
            key: point.label, cx: x(index), cy: y(point.value), r: index === points.length - 1 ? 3 : 1.9,
            fill: '#0a1120', stroke: CYAN, strokeWidth: 1.6
          }, h('title', null, point.label + '：' + num(point.value) + ' 辆'))),
        h('text', {
          x: width - pad, y: y(last.value) - 8, textAnchor: 'end',
          fontSize: 10, fontWeight: 600, fill: '#eaf6ff', className: 'ap-mono'
        }, num(last.value)),
        h('text', { x: pad, y: height - 1, fontSize: 8.5, fill: '#6f88ab' }, monthLabel(points[0].label)),
        h('text', { x: width - pad, y: height - 1, textAnchor: 'end', fontSize: 8.5, fill: '#6f88ab' }, monthLabel(last.label))
      )
    }

    /** 迷你走势线：行情表行内。 */
    function Spark(props) {
      const trend = props.trend || []
      if (trend.length < 2) return h('span', { className: 'ap-mono', style: { color: '#4b6079' } }, '—')
      const width = 74
      const height = 20
      const values = trend.map((point) => point.close)
      const low = Math.min(...values)
      const high = Math.max(...values)
      const span = Math.max(0.0001, high - low)
      const points = trend.map((point, index) =>
        ((width * index) / (trend.length - 1)).toFixed(1) + ',' + (height - 2 - ((height - 4) * (point.close - low)) / span).toFixed(1)
      ).join(' ')
      const color = props.up ? LIME : ROSE
      return h('svg', { width, height, viewBox: '0 0 ' + width + ' ' + height, 'aria-hidden': true },
        h('polyline', { points, fill: 'none', stroke: color, strokeWidth: 1.3, strokeLinejoin: 'round', strokeLinecap: 'round', opacity: .9 }))
    }

    function PsiBars(props) {
      const series = props.series || []
      const width = 320
      const height = 132
      const padX = 6
      const padTop = 18
      const padBottom = 20
      const inner = width - padX * 2
      const max = Math.max(40, ...series.map((point) => point.psi))
      const slot = series.length ? inner / series.length : inner
      const barW = Math.min(28, slot * 0.46)

      return h('svg', { viewBox: '0 0 ' + width + ' ' + height, width: '100%', role: 'img', 'aria-label': '政策强度指数走势' },
        [0.25, 0.5, 0.75, 1].map((ratio) =>
          h('line', {
            key: 'g' + ratio, x1: padX, x2: width - padX,
            y1: padTop + (height - padTop - padBottom) * (1 - ratio),
            y2: padTop + (height - padTop - padBottom) * (1 - ratio),
            stroke: 'rgba(120,180,255,.12)', strokeDasharray: '3 5'
          })),
        series.map((point, index) => {
          const barH = Math.max(2, ((height - padTop - padBottom) * point.psi) / max)
          const x = padX + slot * index + (slot - barW) / 2
          const y = height - padBottom - barH
          const isLast = index === series.length - 1
          return h('g', { key: point.month },
            h('rect', {
              x, y, width: barW, height: barH, rx: 3,
              fill: isLast ? CYAN : 'rgba(34,211,238,.24)',
              style: isLast ? { filter: 'drop-shadow(0 0 8px rgba(34,211,238,.55))' } : undefined
            }),
            h('text', {
              x: x + barW / 2, y: y - 5, textAnchor: 'middle', fontSize: 9,
              fill: isLast ? '#eaf6ff' : '#7f9ab8', fontWeight: isLast ? 600 : 400, className: 'ap-mono'
            }, point.psi.toFixed(1)),
            h('text', {
              x: x + barW / 2, y: height - 6, textAnchor: 'middle', fontSize: 8.5, fill: '#6f88ab'
            }, monthLabel(point.month))
          )
        })
      )
    }

    function TrendChart(props) {
      const sales = props.series || []
      const psiRows = props.psiSeries || []
      const psiMap = new Map(psiRows.map((row) => [row.month, row]))
      const points = sales
        .filter((point) => point.national)
        .map((point) => ({
          month: point.month,
          total: point.national.total,
          share: point.national.share,
          count: (psiMap.get(point.month) || {}).count ?? 0,
          psi: (psiMap.get(point.month) || {}).psi ?? 0
        }))
      if (points.length === 0) return h('div', { className: 'ap-empty' }, '该月没有销量数据，趋势不可绘制。')

      const width = 640
      const height = 200
      const padL = 34
      const padR = 34
      const padTop = 12
      const padBottom = 34
      const innerW = width - padL - padR
      const innerH = height - padTop - padBottom

      const maxTotal = Math.max(...points.map((point) => point.total)) * 1.1
      const shares = points.map((point) => point.share)
      const lowShare = Math.max(0, Math.floor((Math.min(...shares) - 4) / 5) * 5)
      const highShare = Math.min(100, Math.ceil((Math.max(...shares) + 4) / 5) * 5)
      const shareSpan = Math.max(5, highShare - lowShare)
      const maxCount = Math.max(1, ...points.map((point) => point.count))

      const step = innerW / points.length
      const barW = Math.max(6, Math.min(26, step * 0.55))
      const xAt = (index) => padL + step * index + step / 2
      const ySales = (value) => padTop + innerH * (1 - value / maxTotal)
      const yShare = (value) => padTop + innerH * (1 - (value - lowShare) / shareSpan)

      const shareLine = points
        .map((point, index) => xAt(index) + ',' + yShare(point.share))
        .join(' ')

      const ticks = [0, 0.5, 1].map((ratio) => {
        const value = maxTotal * ratio
        return { y: ySales(value), label: (value / 10000).toFixed(0) }
      })

      return h('svg', {
        viewBox: '0 0 ' + width + ' ' + height, width: '100%', role: 'img',
        'aria-label': '月销量、新能源渗透率与政策条数走势'
      },
        ticks.map((tick, index) =>
          h('g', { key: 'tick' + index },
            h('line', { x1: padL, x2: width - padR, y1: tick.y, y2: tick.y, stroke: 'rgba(120,180,255,.10)', strokeDasharray: '3 4' }),
            h('text', { x: padL - 6, y: tick.y + 3, textAnchor: 'end', fontSize: 8.5, fill: '#6f88ab' }, tick.label))),
        h('text', { x: padL - 6, y: padTop - 2, textAnchor: 'end', fontSize: 8, fill: '#6f88ab' }, '万辆'),
        h('text', { x: width - padR + 4, y: padTop - 2, fontSize: 8, fill: '#6f88ab' }, '%'),

        points.map((point, index) =>
          h('g', { key: 'bar' + point.month },
            h('rect', {
              x: xAt(index) - barW / 2, y: ySales(point.total), width: barW,
              height: Math.max(1, padTop + innerH - ySales(point.total)),
              rx: 2, fill: 'rgba(96,165,250,.35)', stroke: 'rgba(96,165,250,.65)'
            }, h('title', null, monthLabel(point.month) + ' 销量 ' + (point.total / 10000).toFixed(2) + ' 万辆，NEV ' + point.share + '%，政策 ' + point.count + ' 条')))),

        h('polyline', { points: shareLine, fill: 'none', stroke: '#22d3ee', strokeWidth: 1.8, strokeLinejoin: 'round', strokeLinecap: 'round' }),
        points.map((point, index) =>
          h('circle', {
            key: 'pt' + point.month, cx: xAt(index), cy: yShare(point.share), r: 2.4,
            fill: '#0a1120', stroke: '#22d3ee', strokeWidth: 1.5
          }, h('title', null, monthLabel(point.month) + ' 渗透率 ' + point.share + '%'))),

        points.map((point, index) =>
          h('g', { key: 'label' + point.month },
            h('text', { x: xAt(index), y: height - padBottom + 13, textAnchor: 'middle', fontSize: 8.5, fill: '#8aa0c0' }, point.month.slice(5) + '月'),
            h('text', {
              x: xAt(index), y: height - padBottom + 25, textAnchor: 'middle', fontSize: 8.5,
              fill: point.count > 0 ? '#67e8f9' : '#3f5a7a'
            }, '政策 ' + point.count))),

        points.map((point, index) =>
          h('rect', {
            key: 'cnt' + point.month,
            x: xAt(index) - 3, y: height - padBottom + 29, width: 6,
            height: Math.max(1, (point.count / maxCount) * 5),
            fill: 'rgba(34,211,238,.55)'
          }))
      )
    }

    function ShareLines(props) {
      const series = (props.series || []).filter((point) => point.national || point.hunan)
      if (series.length === 0) return h('div', { className: 'ap-empty' }, '该月无销量数据，渗透率趋势不可绘制。')
      const width = 330
      const height = 140
      const padL = 26
      const padR = 8
      const padTop = 10
      const padBottom = 20
      const values = []
      for (const point of series) {
        if (point.national) values.push(point.national.share)
        if (point.hunan) values.push(point.hunan.share)
      }
      const low = Math.max(0, Math.floor((Math.min(...values) - 3) / 5) * 5)
      const high = Math.min(100, Math.ceil((Math.max(...values) + 3) / 5) * 5)
      const span = Math.max(5, high - low)
      const innerW = width - padL - padR
      const innerH = height - padTop - padBottom
      const xAt = (index) => padL + (series.length === 1 ? innerW / 2 : (innerW * index) / (series.length - 1))
      const yAt = (value) => padTop + innerH * (1 - (value - low) / span)

      const line = (key, color) => {
        const points = series
          .map((point, index) => (point[key] ? xAt(index) + ',' + yAt(point[key].share) : null))
          .filter(Boolean)
        if (points.length === 0) return null
        return h('g', { key },
          h('polyline', { points: points.join(' '), fill: 'none', stroke: color, strokeWidth: 1.8, strokeLinejoin: 'round', strokeLinecap: 'round' }),
          series.map((point, index) => (point[key]
            ? h('circle', {
              key: point.month, cx: xAt(index), cy: yAt(point[key].share), r: 2.2,
              fill: '#0a1120', stroke: color, strokeWidth: 1.5
            }, h('title', null, monthLabel(point.month) + ' ' + point[key].share + '%'))
            : null))
        )
      }

      const last = series[series.length - 1]
      return h('svg', { viewBox: '0 0 ' + width + ' ' + height, width: '100%', role: 'img', 'aria-label': '新能源渗透率趋势' },
        [0, 0.5, 1].map((ratio) => {
          const value = low + span * ratio
          const y = yAt(value)
          return h('g', { key: 'y' + ratio },
            h('line', { x1: padL, x2: width - padR, y1: y, y2: y, stroke: 'rgba(120,180,255,.12)', strokeDasharray: ratio === 0 ? undefined : '3 5' }),
            h('text', { x: padL - 5, y: y + 3, textAnchor: 'end', fontSize: 8.5, fill: '#6f88ab', className: 'ap-mono' }, Math.round(value) + '%'))
        }),
        line('national', BLUE),
        line('hunan', CYAN),
        series.map((point, index) => (index % 2 === 0 || index === series.length - 1
          ? h('text', { key: 'x' + point.month, x: xAt(index), y: height - 5, textAnchor: 'middle', fontSize: 8.5, fill: '#6f88ab' }, monthLabel(point.month))
          : null)),
        last && last.national
          ? h('text', { x: width - padR, y: yAt(last.national.share) - 6, textAnchor: 'end', fontSize: 9, fontWeight: 600, fill: BLUE, className: 'ap-mono' }, last.national.share + '%')
          : null,
        last && last.hunan
          ? h('text', { x: width - padR, y: yAt(last.hunan.share) + 11, textAnchor: 'end', fontSize: 9, fontWeight: 600, fill: CYAN, className: 'ap-mono' }, last.hunan.share + '%')
          : null
      )
    }

    function HBars(props) {
      const rows = props.rows || []
      if (rows.length === 0) return h('div', { className: 'ap-empty' }, '本期无数据。')
      const max = Math.max(...rows.map((row) => row.value)) || 1
      return h('div', { className: 'ap-hbar' },
        rows.map((row) => h('div', { className: 'ap-hbar-row', key: row.name },
          row.onClick
            ? h('button', {
              type: 'button', className: 'ap-hbar-name ap-link',
              style: { border: 0, background: 'transparent', padding: 0, font: 'inherit', textAlign: 'left', cursor: 'pointer' },
              title: '查看 ' + row.name + ' 的原始数据与来源',
              onClick: row.onClick
            }, row.name)
            : h('span', { className: 'ap-hbar-name', title: row.name }, row.name),
          h('div', { className: 'ap-hbar-track' },
            h('div', {
              className: 'ap-hbar-fill',
              style: {
                width: Math.max(2, (row.value / max) * 100) + '%',
                background: row.color || 'linear-gradient(90deg, ' + BLUE + ', ' + CYAN + ')'
              }
            })),
          h('span', { className: 'ap-hbar-value' }, row.display)
        ))
      )
    }

    // ── 数据 ──────────────────────────────────────────────────────────

    // 与宿主半边同一份候选表：重载后旧实例的路径不会被回收，按顺序探测第一个可用入口。
    const OVERVIEW_PATHS = [
      '/api/auto-policy/v4/overview',
      '/api/auto-policy/v5/overview',
      '/api/auto-policy/v6/overview',
      '/api/auto-policy/v7/overview'
    ]
    let chosenPath = null

    async function loadOverview(month, region, brand, signal) {
      const params = new URLSearchParams()
      if (month) params.set('month', month)
      if (region) params.set('region', region)
      if (brand) params.set('brand', brand)
      const query = params.toString()

      let lastError = null
      for (const path of chosenPath ? [chosenPath] : OVERVIEW_PATHS) {
        try {
          const response = await fetch(path + '?' + query, { credentials: 'same-origin', signal })
          if (!response.ok) {
            lastError = new Error('面板数据请求失败（HTTP ' + response.status + '）')
            if (response.status === 404 || response.status === 401) {
              lastError.hint = '宿主没找到插件的数据接口。通常是 DSH 重启后插件没有加载：在插件管理器把「汽车产业研究台」关闭再打开，然后刷新页面。'
            }
            continue
          }
          const payload = await response.json()
          if (payload && payload.ok === false) throw new Error(payload.error || '面板数据计算失败')
          chosenPath = path
          return payload
        } catch (cause) {
          if (cause && cause.name === 'AbortError') throw cause
          lastError = cause
        }
      }
      throw lastError || new Error('找不到可用的数据入口，请重新加载页面。')
    }

    /** 单篇详情：穿透到政策原文（条款、版本、邻居、官方链接）。 */
    async function loadDetail(id, signal) {
      const base = chosenPath || OVERVIEW_PATHS[0]
      const response = await fetch(base + '/policy?id=' + encodeURIComponent(id), { credentials: 'same-origin', signal })
      if (!response.ok) throw new Error('政策详情请求失败（HTTP ' + response.status + '）')
      const payload = await response.json()
      if (payload && payload.ok === false) throw new Error(payload.error === 'not-found' ? '没有这条政策：' + id : '政策详情读取失败')
      return payload
    }

    /** 面板里直接出报告：与工具同一套渲染与质检。 */
    async function loadReport(month, region, brandName, signal) {
      const params = new URLSearchParams()
      if (month) params.set('month', month)
      if (region) params.set('region', region)
      if (brandName) params.set('brand', brandName)
      const base = chosenPath || OVERVIEW_PATHS[0]
      // 与 loadOverview 一样按候选路径回退：热重载后旧路径可能还在，但子路由可能已失效。
      const candidates = chosenPath ? [base, ...OVERVIEW_PATHS.filter((path) => path !== base)] : OVERVIEW_PATHS
      let lastError = null
      for (const candidate of candidates) {
        let response
        try {
          response = await fetch(candidate + '/report?' + params.toString(), { credentials: 'same-origin', signal })
        } catch (cause) {
          if (cause && cause.name === 'AbortError') throw cause
          lastError = new Error('报告请求发送失败：' + ((cause && cause.message) || cause))
          continue
        }
        const raw = await response.text()
        if (response.status === 404 || response.status === 401 || response.status === 405) {
          lastError = new Error('报告入口不可用（' + candidate + '/report 返回 HTTP ' + response.status + '）')
          continue
        }
        if (!response.ok) {
          throw new Error('报告生成失败（HTTP ' + response.status + '）' + (raw ? '：' + raw.slice(0, 160) : ''))
        }
        let payload
        try {
          payload = JSON.parse(raw)
        } catch {
          throw new Error('报告返回的不是 JSON：' + raw.slice(0, 160))
        }
        if (!payload || payload.ok === undefined) throw new Error('报告返回结构异常：' + raw.slice(0, 160))
        if (payload.ok === false) throw new Error('报告计算失败：' + (payload.error || payload.message || '未知原因'))
        if (!payload.markdown) throw new Error('报告内容为空（返回里没有 markdown 字段）')
        chosenPath = candidate
        return payload
      }
      throw lastError || new Error('找不到可用的报告入口')
    }

    // 报告缓存：生成一次就不再重复请求，避免每次点开都重算、重消耗
    const REPORT_STORE_PREFIX = 'auto-policy-report:'

    function storeReport(key, payload) {
      try {
        window.localStorage.setItem(REPORT_STORE_PREFIX + key, JSON.stringify({
          month: payload.month,
          region: payload.region,
          words: payload.words,
          citationCoverage: payload.citationCoverage,
          ok: payload.ok,
          lintErrors: payload.lintErrors || [],
          markdown: payload.markdown
        }))
      } catch {
        /* 超出配额或隐私模式时忽略，内存缓存仍然生效 */
      }
    }

    function readStoredReport(key) {
      try {
        const raw = window.localStorage.getItem(REPORT_STORE_PREFIX + key)
        if (!raw) return null
        const parsed = JSON.parse(raw)
        return parsed && parsed.markdown ? parsed : null
      } catch {
        return null
      }
    }

    function downloadMarkdown(markdown, filename) {
      const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = filename || 'policy-report.md'
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      setTimeout(() => URL.revokeObjectURL(url), 2000)
    }

    // ── 左侧栏入口 ────────────────────────────────────────────────────

    function SidebarEntry(props) {
      const [active, setActive] = useState(false)
      useEffect(() => {
        const listener = (event) => {
          if (event && event.detail && typeof event.detail.open === 'boolean') setActive(event.detail.open)
        }
        window.addEventListener(STATE_EVENT, listener)
        return () => window.removeEventListener(STATE_EVENT, listener)
      }, [])
      return h('button', {
        type: 'button',
        className: 'ap-side-entry',
        'data-active': active ? 'true' : 'false',
        title: '汽车政策研究台',
        'aria-label': '汽车政策研究台',
        onClick: () => window.dispatchEvent(new CustomEvent(TOGGLE_EVENT))
      }, h(CarIcon, { size: 17 }), props.wide ? h('span', null, '汽车产业') : null)
    }

    // ── 奇瑞专区 ──────────────────────────────────────────────────────

function BrandStrip(props) {
      const brand = props.brand
      const month = props.month
      const onOpen = props.onOpen
      const source = props.source
      const name = (brand && brand.brand) || '品牌'

      if (!brand || !brand.latest) {
        const official = brand && brand.official
        if (!official) {
          return h('div', { className: 'ap-card ap-chery' },
            h('div', { className: 'ap-card-head' }, h('span', { className: 'ap-card-title' }, name + ' · 品牌专项')),
            h('div', { className: 'ap-empty' }, '该品牌本期没有月度序列；在 data/sales.json 的 brandMonthly 里补上即可。'))
        }
        return h('div', { className: 'ap-card ap-chery' },
          h('div', { className: 'ap-card-head' },
            h('span', { className: 'ap-card-title' }, name + ' · 官方公告'),
            h('span', { className: 'ap-card-sub' }, month + '｜该月无国内上险序列，仅有官方口径'),
            h(SourceLink, { source })),
          h('div', { className: 'ap-chery-top' },
            h('div', { className: 'ap-hero-num' },
              h('span', { className: 'ap-eyebrow' }, '官方集团销量'),
              h('div', { className: 'ap-big ap-mono' }, h('b', null, (official.groupSales / 10000).toFixed(2)), h('span', null, '万辆')),
              h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 } },
                official.export ? h('span', { className: 'ap-tag', 'data-tone': 'up' }, '出口 ' + (official.export / 10000).toFixed(2) + ' 万辆') : null,
                official.listedSales ? h('span', { className: 'ap-tag ap-mono' }, '股份公司 ' + num(official.listedSales) + ' 辆') : null)),
            h('div', { style: { display: 'flex', alignItems: 'center' } },
              h('a', { className: 'ap-src', href: official.sourceUrl, target: '_blank', rel: 'noopener noreferrer' }, '官方公告 ↗')),
            h('div', { className: 'ap-sens' },
              h('span', { className: 'ap-eyebrow' }, '口径提示'),
              h('div', { style: { fontSize: 10.5, color: '#8aa0c0', lineHeight: 1.7 } },
                '集团销量含出口，与国内上险口径不可相加或直接对比。'))
          )
        )
      }

      const latest = brand.latest
      const points = brand.months.map((item) => ({ label: item.month, value: item.retail }))
      const score = brand.sensitivity ? brand.sensitivity.score : 0
      const lit = Math.round((score / 100) * 12)
      const yoy = latest.yoy === null || latest.yoy === undefined ? null : latest.yoy

      return h('div', { className: 'ap-card ap-chery' },
        h('div', { className: 'ap-card-head' },
          h('span', { className: 'ap-card-title' }, name + ' · 品牌专项'),
          h('span', { className: 'ap-card-sub' }, month + '｜' + (brand.profileNote || '品牌零售与政策暴露')),
          h(SourceLink, { source })
        ),
        h('div', { className: 'ap-chery-top' },
          h('div', { className: 'ap-hero-num' },
            h('span', { className: 'ap-eyebrow' }, '零售量 / Retail'),
            h('div', { className: 'ap-big ap-mono' }, h('b', null, num(latest.retail)), h('span', null, '辆')),
            h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 } },
              h('span', { className: 'ap-tag', 'data-tone': yoy === null ? 'flat' : yoy >= 0 ? 'up' : 'down' },
                yoy === null ? '— 同比' : (yoy >= 0 ? '▲ ' : '▼ ') + Math.abs(yoy) + '% 同比'),
              h('span', { className: 'ap-tag' }, '份额 ' + fixed(latest.share) + '%'),
              latest.exportShare === null || latest.exportShare === undefined
                ? null
                : h('span', { className: 'ap-tag' }, '出口占比 ' + fixed(latest.exportShare) + '%')
            ),
            h('div', { className: 'ap-facts' },
              latest.export
                ? h('div', { className: 'ap-fact' }, h('b', { className: 'ap-mono' }, num(latest.export)), h('span', null, '出口（辆）'))
                : null,
              h('div', { className: 'ap-fact' }, h('b', { className: 'ap-mono' }, signed(brand.change ? brand.change / 10000 : 0)), h('span', null, '12月零售增量（万辆）'))
            ),
            brand.official
              ? h('div', { className: 'ap-facts', style: { marginTop: 6, borderTop: '1px dashed rgba(90,150,220,.18)', paddingTop: 6 } },
                h('div', { className: 'ap-fact' },
                  h('b', { className: 'ap-mono' }, (brand.official.groupSales / 10000).toFixed(2)),
                  h('span', null, '官方集团销量（万辆）')),
                brand.official.export
                  ? h('div', { className: 'ap-fact' },
                    h('b', { className: 'ap-mono' }, (brand.official.export / 10000).toFixed(2)),
                    h('span', null, '官方出口（万辆）'))
                  : null,
                brand.official.nev
                  ? h('div', { className: 'ap-fact' },
                    h('b', { className: 'ap-mono' }, (brand.official.nev / 10000).toFixed(2)),
                    h('span', null, '官方新能源（万辆）· ' + (brand.official.nev / brand.official.groupSales * 100).toFixed(0) + '%'))
                  : null,
                h('a', {
                  className: 'ap-quote-link', style: { alignSelf: 'center', fontSize: 10 },
                  href: brand.official.sourceUrl, target: '_blank', rel: 'noopener noreferrer'
                }, '官方公告 ↗'))
              : null,
            brand.official && Array.isArray(brand.official.brands) && brand.official.brands.length > 0
              ? h('div', { style: { display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 4 } },
                brand.official.brands.map((item) =>
                  h('span', { key: item.brand, className: 'ap-tag ap-mono' },
                    item.brand + ' ' + (item.sales / 10000).toFixed(2) + ' 万')))
              : null
          ),
          h('div', null,
            h('div', { className: 'ap-eyebrow', style: { marginBottom: 2 } }, '近 12 个月零售'),
            h(AreaTrend, { points })
          ),
          h('div', { className: 'ap-sens' },
            h('span', { className: 'ap-eyebrow' }, '文本相关度（非因果）'),
            h('div', { className: 'ap-sens-value ap-mono' }, h('b', null, fixed(score)), h('span', { style: { fontSize: 10.5, color: '#6f88ab' } }, '/100')),
            h('div', { className: 'ap-ticks' },
              Array.from({ length: 12 }, (_, index) => h('i', { key: index, 'data-on': index < lit ? 'true' : 'false' }))),
            h('div', { style: { display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 2 } },
              (brand.sensitivity ? brand.sensitivity.hits : []).slice(0, 4).map((hit) =>
                h('span', { key: hit.key, className: 'ap-tag', 'data-tone': 'hot' }, hit.key + ' · ' + hit.count)))
          )
        ),
        h('div', { className: 'ap-chery-policies' },
          (brand.policies || []).slice(0, 3).map((policy) => {
            const tone = policy.clause && policy.clause.impact ? (DIRECTION[policy.clause.impact.direction] || DIRECTION.neutral) : DIRECTION.neutral
            return h('div', { className: 'ap-cp', key: policy.id },
              h('button', {
                type: 'button', className: 'ap-cp-title ap-link', title: policy.title,
                style: { border: 0, background: 'transparent', padding: 0, font: 'inherit', textAlign: 'left' },
                onClick: () => onOpen && onOpen(policy.id)
              }, policy.title),
              h('div', { className: 'ap-cp-text' }, policy.clause ? policy.clause.no + '、' + policy.clause.text : policy.topics.join(' / ')),
              h('div', { className: 'ap-cp-meta' },
                h('span', { className: 'ap-tag', 'data-tone': tone.tone }, tone.label),
                h('span', null, policy.publishDate),
                h('span', { style: { marginLeft: 'auto' }, className: 'ap-mono' }, '相关度 ' + fixed(policy.score)))
            )
          }),
          (brand.policies || []).length === 0
            ? h('div', { className: 'ap-empty' }, '本期没有命中「' + name + '」关注点的政策。')
            : null
        )
      )
    }

    // ── 行情 ──────────────────────────────────────────────────────────

    function MarketCard(props) {
      const market = props.market
      const source = props.source
      if (!market) return null
      const items = market.items || []
      if (items.length === 0) {
        return h('div', { className: 'ap-card' },
          h('div', { className: 'ap-card-head' }, h('span', { className: 'ap-card-title' }, '上市公司行情')),
          h('div', { className: 'ap-empty' }, '行情接口不可用，且本地没有快照。政策与销量部分不受影响。'))
      }
      const summary = market.summary
      const stamp = String(market.asOf || '').slice(0, 16).replace('T', ' ')

      return h('div', { className: 'ap-card' },
        h('div', { className: 'ap-card-head' },
          h('span', { className: 'ap-card-title' }, '国产汽车上市公司 · 行情与解读'),
          h('span', { className: 'ap-card-sub' },
            stamp + (market.degraded ? '｜离线快照' : '｜东方财富')),
          h(SourceLink, { source })
        ),
        h('div', { style: { display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 14, alignItems: 'start' } },
          h('div', { style: { minWidth: 0, overflow: 'auto' } },
            h('table', { className: 'ap-tbl' },
              h('thead', null,
                h('tr', null,
                  h('th', null, '公司'),
                  h('th', { className: 'ap-num' }, '现价'),
                  h('th', { className: 'ap-num' }, '涨跌'),
                  h('th', { className: 'ap-num' }, '市值(亿)'),
                  h('th', { className: 'ap-num' }, 'PE'),
                  h('th', { className: 'ap-num' }, '20日')
                )),
              h('tbody', null,
                items.map((item) => {
                  const up = (item.pct ?? 0) >= 0
                  return h('tr', { key: item.code, 'data-focus': item.focus ? 'true' : 'false' },
                    h('td', null,
                      h('a', {
                        className: 'ap-quote-link', href: quoteUrlOf(item),
                        target: '_blank', rel: 'noopener noreferrer',
                        title: '在东方财富打开 ' + item.name,
                        style: { fontWeight: item.focus ? 650 : 400 }
                      }, item.name),
                      h('span', { style: { color: '#4b6079', marginLeft: 6, fontSize: 9.5 }, className: 'ap-mono' },
                        item.code + (item.market === 'HK' ? ' ·HK' : ''))),
                    h('td', { className: 'ap-mono' }, item.price === null ? '—' : fixed(item.price, 2)),
                    h('td', { className: 'ap-mono ' + (up ? 'ap-num-up' : 'ap-num-down') }, signed(item.pct)),
                    h('td', { className: 'ap-mono' }, item.mcap ? Math.round(item.mcap / 1e8) : '—'),
                    h('td', { className: 'ap-mono' }, item.pe === null ? '—' : fixed(item.pe, item.pe < 0 ? 1 : 1)),
                    h('td', null, h(Spark, { trend: item.trend, up }))
                  )
                })
              )
            )
          ),
          h('div', { style: { minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 } },
            summary
              ? h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
                h('span', { className: 'ap-tag', 'data-tone': summary.up > summary.down ? 'up' : 'down' }, '中位数 ' + signed(summary.medianPct, 2) + '%'),
                h('span', { className: 'ap-tag', 'data-tone': 'up' }, '涨 ' + summary.up),
                h('span', { className: 'ap-tag', 'data-tone': 'down' }, '跌 ' + summary.down),
                h('span', { className: 'ap-tag' }, 'PE中位 ' + fixed(summary.medianPe)))
              : null,
            h('p', { className: 'ap-readout' },
              summary
                ? summary.readout
                : '行情样本不足，无法给出板块解读。')
          )
        )
      )
    }

    // ── 数据来源 ──────────────────────────────────────────────────────

    /** 每个数字旁边的「来源 ↗」：点开就是权威页面，悬停看口径、公式与时点。 */
    function SourceLink(props) {
      const source = props.source
      if (!source) return null
      const tip = [
        source.label,
        '口径：' + (source.formula || '—'),
        '来源：' + (source.source || '—'),
        source.asOf ? '时点：' + source.asOf : '',
        source.value ? '本期：' + source.value : ''
      ].filter(Boolean).join('\n')

      const dot = h('i')
      if (!source.url) {
        return h('span', { className: 'ap-src-link', 'data-off': 'true', 'data-status': source.status, title: tip },
          dot, h('span', null, '来源：研究先验'))
      }
      if (source.status === 'seed') {
        return h('span', { className: 'ap-src-link', 'data-off': 'true', 'data-status': 'seed', title: tip }, dot, h('span', null, '无数据'))
      }
      return h('a', {
        className: 'ap-src-link',
        'data-status': source.status,
        href: source.url,
        target: '_blank',
        rel: 'noopener noreferrer',
        title: tip
      }, dot, h('span', null, '来源 ↗'))
    }

    function quoteUrlOf(item) {
      const [market, id] = String(item.secid || '').split('.')
      const code = id || item.code
      if (market === '1') return 'https://quote.eastmoney.com/sh' + code + '.html'
      if (market === '0') return 'https://quote.eastmoney.com/sz' + code + '.html'
      if (market === '116') return 'https://quote.eastmoney.com/hk' + code + '.html'
      return 'https://quote.eastmoney.com/'
    }

    // ── 政策详情（穿透到原文） ─────────────────────────────────────────

    function PolicyDetail(props) {
      const { detail, loading, error, onBack, onOpen } = props

      if (loading) return h('div', { className: 'ap-skeleton' }, h('div', { className: 'ap-sk', style: { height: 120 } }))
      if (error) {
        return h('div', { className: 'ap-card' },
          h('div', { className: 'ap-card-head' }, h('button', { type: 'button', className: 'ap-ctl', onClick: onBack }, '← 返回')),
          h('div', { className: 'ap-empty ap-error' }, error))
      }
      if (!detail || !detail.policy) return null

      const policy = detail.policy
      const related = detail.related || []
      const hasSource = typeof policy.sourceUrl === 'string' && policy.sourceUrl.length > 0
      const hasContent = typeof policy.content === 'string' && policy.content.length > 0
      const contentChip = policy.contentStatus === 'full'
        ? { label: '正文已抓取', tone: 'up' }
        : policy.contentStatus === 'short'
          ? { label: '正文不完整', tone: 'flat' }
          : hasSource
            ? { label: '正文未抓到', tone: 'down' }
            : { label: '未登记原文链接', tone: 'down' }

      return h('div', { className: 'ap-card' },
        h('div', { className: 'ap-card-head' },
          h('button', { type: 'button', className: 'ap-ctl', onClick: onBack }, '← 返回'),
          h('span', { className: 'ap-card-sub ap-mono' }, policy.id)
        ),
        h('div', { style: { fontSize: 15, fontWeight: 650, color: '#eaf6ff', lineHeight: 1.5 } }, policy.title),
        h('div', { className: 'ap-meta' },
          h('span', { className: 'ap-tag' }, policy.levelName + ' · ' + policy.regionName),
          h('span', { className: 'ap-tag' }, policy.issuer),
          h('span', { className: 'ap-tag ap-mono' }, policy.publishDate),
          policy.docNo ? h('span', { className: 'ap-tag ap-mono' }, policy.docNo) : null,
          ...policy.toolTypes.map((tool) => h('span', { key: tool, className: 'ap-tag', 'data-tone': 'hot' }, tool)),
          h('span', { className: 'ap-tag', 'data-tone': contentChip.tone }, contentChip.label),
          policy.nevSpecific ? h('span', { className: 'ap-tag', 'data-tone': 'up' }, 'NEV 专属') : null
        ),
        h('div', { style: { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 2 } },
          hasSource
            ? h('a', { className: 'ap-src', href: policy.sourceUrl, target: '_blank', rel: 'noopener noreferrer' }, '打开官方原文 ↗')
            : h('span', { className: 'ap-src', 'data-off': 'true', title: '该条目未登记官方原文链接' }, '原文链接：未登记'),
          h('span', { style: { fontSize: 10, color: '#6f88ab' } }, policy.provenance || '')
        ),
        policy.summary
          ? h('div', { style: { fontSize: 11.5, color: '#9db4d6', marginTop: 2 } }, policy.summary)
          : null,
        h('div', { className: 'ap-eyebrow' }, '正文'),
        hasContent
          ? h('div', { className: 'ap-doc' }, policy.content)
          : h('div', { className: 'ap-doc', style: { color: '#9db4d6' } },
            h('div', { style: { fontSize: 12, color: '#eaf6ff', marginBottom: 6 } },
              hasSource ? '本篇正文未抓取，点上面的「打开官方原文 ↗」看全文。' : '本篇未登记官方原文链接，未展示正文。'),
            policy.summary ? h('div', null, '摘要：' + policy.summary) : h('div', null, '—')),
        hasContent
          ? h('div', { style: { fontSize: 9.5, color: '#4b6079' } }, '正文由脚本抽取，可能含页眉页脚残留；以官方原文为准。')
          : null,
        policy.clauses.length > 0
          ? h(React.Fragment, null,
            h('div', { className: 'ap-eyebrow', style: { marginTop: 6 } }, '条款级影响'),
            h('table', { className: 'ap-tbl' },
                      h('thead', null, h('tr', null, h('th', null, '条款'), h('th', null, '影响对象'), h('th', null, '方向'), h('th', { className: 'ap-num' }, '强度'))),
              h('tbody', null, policy.clauses.map((clause, index) => {
                const impact = clause.impact || {}
                const tone = DIRECTION[impact.direction] || DIRECTION.neutral
                return h('tr', { key: index },
                  h('td', null, clause.no + '、' + clause.text),
                  h('td', null, impact.target || '—'),
                  h('td', null, h('span', { className: 'ap-tag', 'data-tone': tone.tone }, tone.label)),
                  h('td', { className: 'ap-mono' }, (impact.magnitude || '-') + '/3'))
              }))))
          : null,
        policy.versions.length > 0
          ? h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 } },
            h('span', { className: 'ap-eyebrow', style: { alignSelf: 'center' } }, '版本'),
            policy.versions.map((version, index) =>
              h('span', { key: index, className: 'ap-tag ap-mono' }, 'v' + version.versionNo + ' ' + version.date + ' ' + version.note)))
          : null,
        related.length > 0
          ? h('div', { style: { marginTop: 4 } },
            h('div', { className: 'ap-eyebrow' }, '同主题政策'),
            h('div', { style: { display: 'flex', flexDirection: 'column', gap: 4, marginTop: 2 } },
              related.map((item) =>
                h('button', {
                  key: item.id, type: 'button', className: 'ap-link',
                  style: { fontSize: 11 },
                  onClick: () => onOpen(item.id)
                }, item.publishDate + ' · ' + item.title + '（' + item.levelName + '）'))))
          : null
      )
    }

    // ── 报告视图 ──────────────────────────────────────────────────────

    function ReportView(props) {
      const { report, loading, error, onBack, onDownload } = props

      if (loading) {
        return h('div', { className: 'ap-card' },
          h('div', { className: 'ap-card-head' },
            h('span', { className: 'ap-card-title' }, '正在生成报告'),
            h('span', { className: 'ap-card-sub' }, '规则计算 + 行情快照 + 质检')),
          h('div', { className: 'ap-skeleton' }, h('div', { className: 'ap-sk' }), h('div', { className: 'ap-sk', style: { height: 160 } })))
      }
      if (error) {
        return h('div', { className: 'ap-card' },
          h('div', { className: 'ap-card-head' },
            h('button', { type: 'button', className: 'ap-ctl', onClick: onBack }, '← 返回'),
            h('span', { className: 'ap-card-title' }, '报告生成失败')
          ),
          h('div', { className: 'ap-empty ap-error', style: { textAlign: 'left', lineHeight: 1.7 } }, String(error)),
          h('div', { style: { display: 'flex', gap: 8, marginTop: 8 } },
            h('button', { type: 'button', className: 'ap-ctl', onClick: props.onRetry }, '重试'),
            h('button', { type: 'button', className: 'ap-ctl', onClick: onBack }, '返回面板'))
        )
      }
      if (!report) return null

      const filename = 'policy-report-' + (report.month || 'latest') + '.md'
      const sectionCount = (String(report.markdown || '').match(/^## /gm) || []).length

      return h('div', { className: 'ap-card' },
        h('div', { className: 'ap-card-head' },
          h('button', { type: 'button', className: 'ap-ctl', onClick: onBack }, '← 返回'),
          h('span', { className: 'ap-card-title' }, '月度报告'),
          h('span', { className: 'ap-card-sub' }, report.month + '｜' + report.region)
        ),
        h('div', { className: 'ap-quality' },
          h('span', { className: 'ap-tag', 'data-tone': report.ok ? 'up' : 'down' }, report.ok ? '质检通过' : '质检未通过'),
          h('span', { className: 'ap-tag ap-mono' }, (report.words || 0) + ' 字'),
          h('span', { className: 'ap-tag ap-mono' }, '引用覆盖率 ' + (report.citationCoverage ?? '—') + '%'),
          h('span', { className: 'ap-tag' }, sectionCount + ' 个章节 + 附录'),
          props.cached ? h('span', { className: 'ap-tag', 'data-tone': 'up' }, '已缓存，不重复生成') : null
        ),
        report.lintErrors && report.lintErrors.length > 0
          ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 2 } },
            report.lintErrors.map((item, index) =>
              h('div', { key: index, style: { fontSize: 10.5, color: '#fda4af' } }, '· ' + item)))
          : null,
        h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
          h('a', {
            className: 'ap-src', style: { border: 0, cursor: 'pointer', fontWeight: 600 },
            href: props.docxUrl || '#', title: '下载公文格式的 Word 研究报告',
            onClick: (event) => { if (!props.docxUrl) event.preventDefault() }
          }, '下载 Word 报告 ↓'),
          h('button', { type: 'button', className: 'ap-src', style: { border: 0, cursor: 'pointer' }, onClick: () => onDownload(report.markdown, filename) }, '下载 .md'),
          h('button', {
            type: 'button', className: 'ap-ctl',
            onClick: () => {
              if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(report.markdown).catch(() => {})
              }
            }
          }, '复制全文'),
          h('button', {
            type: 'button', className: 'ap-ctl',
            title: '按当前月份重新计算一份报告（会覆盖缓存）',
            onClick: () => props.onRegenerate && props.onRegenerate()
          }, '重新生成'),
          h('span', { style: { fontSize: 10, color: '#6f88ab', alignSelf: 'center' } },
            props.cached ? '该报告已保存在本地，不会重复消耗' : '想要落盘到工作区，让助手跑一次 policy_report 即可')
        ),
        h('div', { className: 'ap-eyebrow' }, '预览'),
        h('div', { className: 'ap-pre' }, String(report.markdown || '').slice(0, 6000) + (String(report.markdown || '').length > 6000 ? '\n\n…（预览截断，下载查看全文）' : ''))
      )
    }

    // ── 指标下钻：所有汇总数字都能回到构成它的真实记录 ───────────────

/** 世界地图数据按需加载：只拉一次，缓存在闭包里 */
    const mapCache = { data: null, pending: null }
    function useWorldMap() {
      const [state, setState] = useState({ data: mapCache.data, loading: !mapCache.data, error: '' })
      useEffect(() => {
        if (mapCache.data) return undefined
        if (!mapCache.pending) {
          const base = chosenPath || OVERVIEW_PATHS[0]
          mapCache.pending = fetch(base + '/map', { credentials: 'same-origin' })
            .then((response) => (response.ok ? response.json() : Promise.reject(new Error('HTTP ' + response.status))))
            .then((payload) => {
              mapCache.data = payload
              return payload
            })
            .catch((error) => {
              mapCache.pending = null
              throw error
            })
        }
        let alive = true
        mapCache.pending
          .then((payload) => alive && setState({ data: payload, loading: false, error: '' }))
          .catch((error) => alive && setState({ data: null, loading: false, error: String(error.message || error) }))
        return () => {
          alive = false
        }
      }, [])
      return state
    }

    /** 全球地图：按国家显示工厂／关税／销量覆盖情况，点国家进明细。 */
    function OverseasMap(props) {
      const { onPick, tariffs, factories, markets, brandLabel } = props
      const map = useWorldMap()

      // 每个国家的中国品牌销量合计（用于深浅着色）与工厂/关税计数
      const statusOf = useMemo(() => {
        const byIso = new Map()
        const touch = (iso, kind) => {
          if (!iso) return
          if (!byIso.has(iso)) byIso.set(iso, { factory: 0, tariff: 0, sales: 0, volume: 0 })
          byIso.get(iso)[kind] += 1
        }
        for (const item of tariffs || []) {
          for (const iso of item.isoList || (item.iso ? [item.iso] : [])) touch(iso, 'tariff')
        }
        for (const item of factories || []) touch(item.iso, 'factory')
        for (const market of markets || []) {
          touch(market.iso, 'sales')
          const volume = (market.brands || []).reduce((sum, row) => sum + (Number(row.sales) || 0), 0)
          if (byIso.has(market.iso)) byIso.get(market.iso).volume = Math.max(byIso.get(market.iso).volume, volume)
        }
        return byIso
      }, [tariffs, factories, markets])

      const maxVolume = Math.max(1, ...[...statusOf.values()].map((item) => item.volume || 0))

      if (map.loading) return h('div', { className: 'ap-empty' }, '地图加载中…')
      if (map.error) return h('div', { className: 'ap-empty' }, '地图暂不可用：' + map.error)
      if (!map.data || !map.data.countries) return null

      // 绝对分档：销量越高颜色越深，档位固定，不随筛选后的最大值漂移
      const colorOf = (status) => {
        if (!status) return 'rgba(120,180,255,.07)'
        if (status.volume > 0) {
          const volume = status.volume
          const alpha = volume >= 50000 ? 0.92 : volume >= 20000 ? 0.74 : volume >= 5000 ? 0.56 : volume >= 1000 ? 0.38 : 0.24
          return 'rgba(34,211,238,' + alpha + ')'
        }
        if (status.factory > 0) return 'rgba(103,232,249,.30)'
        return 'rgba(253,164,175,.32)'
      }

      // 标记点：有工厂的国家画一个小圆，便于一眼看到产能落点
      // 同一国家有多处工厂时按索引做小偏移，避免重叠成一个点
      const seenByIso = new Map()
      const markers = (factories || [])
        .map((item) => {
          const country = map.data.countries.find((row) => row.id === item.iso)
          if (!country) return null
          const index = seenByIso.get(item.iso) || 0
          seenByIso.set(item.iso, index + 1)
          const angle = index * 2.4
          const radius = index === 0 ? 0 : 3 + index * 1.2
          return {
            key: item.company + item.country + item.city,
            lon: country.lon + Math.cos(angle) * radius * 0.9,
            lat: country.lat + Math.sin(angle) * radius * 0.5,
            company: item.company,
            country: item.country,
            city: item.city
          }
        })
        .filter(Boolean)

      const projectX = (lon) => ((lon + 180) / 360) * 1000
      const projectY = (lat) => ((90 - lat) / 180) * 500

      return h('div', null,
        h('svg', {
          viewBox: map.data.viewBox,
          style: { width: '100%', height: 'auto', display: 'block', borderRadius: 8, background: 'rgba(8,18,32,.55)' },
          role: 'img',
          'aria-label': '全球市场覆盖地图'
        },
        map.data.countries.map((country) => h('path', {
          key: country.id + country.name,
          d: country.path,
          fill: colorOf(statusOf.get(country.id)),
          stroke: 'rgba(120,180,255,.22)',
          strokeWidth: 0.6,
          style: { cursor: statusOf.get(country.id) ? 'pointer' : 'default', transition: 'fill .15s' },
          onClick: () => {
            const status = statusOf.get(country.id)
            if (status) onPick(country.id, country.name)
          }
        }, h('title', null,
          country.name +
          (statusOf.get(country.id)
            ? '\n工厂 ' + statusOf.get(country.id).factory + ' · 关税 ' + statusOf.get(country.id).tariff + ' · 销量 ' + statusOf.get(country.id).sales
            : '\n暂无数据')))),
        markers.map((marker) => h('circle', {
          key: marker.key,
          cx: projectX(marker.lon),
          cy: projectY(marker.lat),
          r: 3.2,
          fill: '#f59e0b',
          stroke: 'rgba(8,18,32,.9)',
          strokeWidth: 1
        }, h('title', null, marker.company + ' · ' + marker.country + (marker.city && marker.city !== '—' ? ' ' + marker.city : ''))))),
        h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6, fontSize: 9.5, color: '#8aa0c0' } },
          brandLabel ? h('span', { style: { color: '#67e8f9' } }, '当前品牌：' + brandLabel) : null,
          h('span', null, h('i', { style: { display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: 'rgba(34,211,238,.90)', marginRight: 4 } }), '销量高'),
          h('span', null, h('i', { style: { display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: 'rgba(34,211,238,.28)', marginRight: 4 } }), '销量低'),
          h('span', null, h('i', { style: { display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: 'rgba(103,232,249,.32)', marginRight: 4 } }), '有工厂'),
          h('span', null, h('i', { style: { display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: 'rgba(163,230,53,.40)', marginRight: 4 } }), '有销量'),
          h('span', null, h('i', { style: { display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: 'rgba(253,164,175,.35)', marginRight: 4 } }), '有关税'),
          h('span', null, h('i', { style: { display: 'inline-block', width: 6, height: 6, borderRadius: 6, background: '#f59e0b', marginRight: 4 } }), '工厂落点'),
          h('span', { style: { color: '#67e8f9' } }, '点任意高亮国家查看真实数据与来源'))
      )
    }

    /** 国家穿透：把该国的关税、工厂、销量列全，每条都能点回原始来源。 */
    function OverseasDetail(props) {
      const { data, view, onBack } = props
      const iso = view.iso
      const name = view.name || iso
      const overseas = data.overseas || {}
      const tariffs = (overseas.tariffs || []).filter((row) => (row.isoList || []).includes(iso) || row.iso === iso)
      const factories = ((data.overseasFactories && data.overseasFactories.factories) || []).filter((row) => row.iso === iso)
      const markets = ((data.overseasSales && data.overseasSales.markets) || []).filter((row) => row.iso === iso)
      const eu = tariffs.find((row) => row.iso === 'EU')
      const matchedTariffs = eu ? tariffs : tariffs

      const sourceLink = (label, url, title) => h('a', {
        className: 'ap-quote-link', href: url, target: '_blank', rel: 'noopener noreferrer', title
      }, label + ' ↗')

      const section = (title, rows) => h('div', { style: { marginBottom: 10 } },
        h('div', { style: { fontSize: 11, fontWeight: 700, color: '#eaf6ff', marginBottom: 4 } }, title),
        rows)

      return h('div', { className: 'ap-card' },
        h('div', { className: 'ap-card-head' },
          h('button', { type: 'button', className: 'ap-ctl', onClick: onBack }, '← 返回面板'),
          h('span', { className: 'ap-card-title', style: { marginLeft: 8 } }, '海外市场 · ' + name),
          h('span', { className: 'ap-card-sub', style: { marginLeft: 'auto' } }, iso)),
        matchedTariffs.length === 0 && factories.length === 0 && markets.length === 0
          ? h('div', { className: 'ap-empty' }, '该国家暂无已收录的关税、工厂或销量数据。')
          : null,
        matchedTariffs.length > 0
          ? section('关税与贸易措施', matchedTariffs.map((row) => h('div', {
            key: row.market + row.measure,
            style: { fontSize: 10.5, color: '#9db4d6', lineHeight: 1.7, borderBottom: '1px dashed rgba(90,150,220,.14)', padding: '5px 0' }
          },
          h('div', null, h('span', { style: { color: '#fda4af', fontWeight: 600 } }, row.market), ' · ' + row.measure),
          h('div', null, '税率：' + row.rate),
          h('div', null, '生效 ' + (row.effectiveFrom || '—') + ' · 核验 ' + (row.verifiedAt || row.asOf || '—')),
          row.note ? h('div', { style: { color: '#8aa0c0' } }, row.note) : null,
          h('div', null, sourceLink(row.sourceName, row.sourceUrl, '打开原始来源')))))
          : null,
        factories.length > 0
          ? section('工厂布局', factories.map((row) => h('div', {
            key: row.company + row.city,
            style: { fontSize: 10.5, color: '#9db4d6', lineHeight: 1.7, borderBottom: '1px dashed rgba(90,150,220,.14)', padding: '5px 0' }
          },
          h('div', null, h('span', { style: { color: '#67e8f9', fontWeight: 600 } }, row.company), ' · ' + row.country + (row.city && row.city !== '—' ? ' ' + row.city : '')),
          h('div', null, (row.capacity ? (row.capacity / 10000) + ' 万辆/年' : '产能未披露') + ' · ' + row.mode),
          h('div', null, '状态：' + row.status + (row.startYear ? '（' + row.startYear + '）' : '')),
          row.note ? h('div', { style: { color: '#8aa0c0' } }, row.note) : null,
          h('div', null, sourceLink(row.sourceName, row.sourceUrl, '打开原始来源')))))
          : null,
        markets.length > 0
          ? section('中国品牌销量', markets.map((market) => h('div', {
            key: market.market + market.month,
            style: { fontSize: 10.5, color: '#9db4d6', lineHeight: 1.7 }
          },
          h('div', { style: { marginBottom: 3 } },
            market.market + ' ' + market.month + '：市场合计 ' + num(market.marketTotal) + ' 辆（同比 +' + market.marketYoY + '%）'),
          h('table', { className: 'ap-tbl' },
                      h('thead', null, h('tr', null, h('th', null, '品牌'), h('th', { className: 'ap-num' }, '销量'), h('th', { className: 'ap-num' }, '份额'), h('th', { className: 'ap-num' }, '同比'))),
            h('tbody', null, market.brands.map((brand) => h('tr', { key: brand.brand },
              h('td', null, brand.brand),
              h('td', { className: 'ap-mono' }, num(brand.sales)),
              h('td', { className: 'ap-mono' }, brand.share === null || brand.share === undefined ? '—' : brand.share + '%'),
              h('td', { className: 'ap-mono' }, brand.yoy === null || brand.yoy === undefined ? '—' : '+' + brand.yoy + '%'))))),
          h('div', { style: { marginTop: 3 } }, sourceLink(market.sourceName, market.sourceUrl, '打开原始来源')))))
          : null,
        h('div', { style: { fontSize: 9.5, color: '#6f88ab', marginTop: 8, lineHeight: 1.7 } },
          '所有数字都来自上面列出的公开来源，点击「原始来源」可直接核对原文。没有来源的数字不会出现在这里。')
      )
    }

/** 通用：卡片容器 */
    function OCard(title, sub, children) {
      return h('div', { className: 'ap-card' },
        h('div', { className: 'ap-card-head' },
          h('span', { className: 'ap-card-title' }, title),
          sub ? h('span', { className: 'ap-card-sub' }, sub) : null),
        children)
    }

    /** 通用：键值行 + 来源链接 */
    function ORow(key, parts, linkUrl, linkTitle) {
      return h('div', { key, style: { fontSize: 10.5, color: '#9db4d6', padding: '5px 0', borderBottom: '1px dashed rgba(90,150,220,.12)', lineHeight: 1.7 } },
        parts,
        linkUrl ? h('a', { className: 'ap-quote-link', href: linkUrl, target: '_blank', rel: 'noopener noreferrer', title: linkTitle || '', style: { marginLeft: 6 } }, '来源 ↗') : null)
    }

    /** 海外独立页面：地图、关税、产能、销量、全球口径全部放这里 */
    function OverseasPage(props) {
      const { data, onBack, tab, setTab, onPickCountry, brand } = props
      const [globalPeriod, setGlobalPeriod] = useState('2026-H1')
      const [factoryBrand, setFactoryBrand] = useState('全部')
      const overseas = data.overseas || {}
      const factories = (data.overseasFactories && data.overseasFactories.factories) || []
      const salesDoc = data.overseasSales || {}
      const marketsAll = [...(salesDoc.markets || [])].sort((a, b) => (a.month < b.month ? 1 : -1))
      // 品牌家族匹配：顶部选中「奇瑞」时，海外也只显示奇瑞系（含子品牌与技术授权品牌）
      const BRAND_FAMILY = {
        奇瑞: /奇瑞|chery|omoda|jaecoo|exeed|星途|捷途|jetour|jeland|tenet/i,
        比亚迪: /比亚迪|byd|denza|腾势|方程豹|仰望/i,
        吉利: /吉利|geely|领克|lynk|极氪|zeekr|极星|polestar|smart|belgee|沃尔沃|volvo/i,
        长城: /长城|gwm|哈弗|haval|欧拉|ora|魏牌|wey|坦克|tank/i,
        长安: /长安|changan|深蓝|启源|阿维塔|avatr/i,
        上汽: /上汽|名爵|mg|荣威|roewe|大通|maxus|五菱|wuling/i,
        小鹏: /小鹏|xpeng/i,
        零跑: /零跑|leapmotor/i
      }
      // 映射表里没有的品牌（小米、特斯拉等）直接用品牌名匹配，避免退回「不过滤」导致显示全部品牌
      const escapedBrand = String(brand || '').replace(/[.*+?^${}()|[\]\\]/g, '\\      const familyPattern = BRAND_FAMILY[brand] || null')
      const familyPattern = BRAND_FAMILY[brand] || (brand ? new RegExp(escapedBrand, 'i') : null)
      const matchBrand = (name) => (familyPattern ? familyPattern.test(String(name || '')) : true)
      // 只保留该品牌家族相关的行；某市场若没有相关记录则整条去掉，避免留下空壳
      const markets = marketsAll
        .map((market) => ({ ...market, brands: (market.brands || []).filter((row) => matchBrand(row.brand)) }))
        .filter((market) => !familyPattern || market.brands.length > 0)
      const filteredCount = marketsAll.reduce((sum, market) => sum + (market.brands || []).length, 0) -
        markets.reduce((sum, market) => sum + market.brands.length, 0)
      const totals = salesDoc.totals || []
      const companies = salesDoc.companyOverseas || []
      const gaps = salesDoc.gaps || []
      const tariffs = overseas.tariffs || []
      const fx = overseas.fx
      const codes = ['USD', 'EUR', 'JPY', 'GBP', 'BRL', 'THB', 'MXN', 'TRY', 'AUD', 'RUB']
      const fxChips = fx && fx.rates ? codes.filter((code) => fx.rates[code]).map((code) => ({ code, value: fx.rates[code] })) : []
      const fxStamp = fx && fx.asOf ? String(fx.asOf).slice(0, 10) : ''
      const globalBrandDoc = data.globalBrands || null

      // 图表数据：市场销量、关税水平、工厂产能
      const marketBarRows = (() => {
        const rows = []
        for (const market of markets) {
          for (const item of market.brands) {
            rows.push({
              name: item.brand + '｜' + market.market,
              value: Number(item.sales) || 0,
              display: num(item.sales) + ' 辆'
            })
          }
        }
        return rows.sort((a, b) => b.value - a.value).slice(0, 12)
      })()

      const tariffBarRows = tariffs.map((row) => {
        const numbers = (String(row.rate).match(/\d+(?:\.\d+)?/g) || []).map(Number)
        const peak = numbers.length > 0 ? Math.max(...numbers) : 0
        return { name: row.market, value: peak, display: peak + '%' }
      }).sort((a, b) => b.value - a.value)

      // 产能：按品牌筛选后同步卡片与柱图
      const factoryCompanies = ['全部', ...new Set(factories.map((row) => row.company))]
      const visibleFactories = factoryBrand === '全部' ? factories : factories.filter((row) => row.company === factoryBrand)
      const factoryBarRows = visibleFactories
        .filter((row) => Number(row.capacity) > 0)
        .map((row) => ({
          name: row.company + ' · ' + row.country,
          value: Math.round(Number(row.capacity) / 10000),
          display: Math.round(Number(row.capacity) / 10000) + ' 万辆/年'
        }))
        .sort((a, b) => b.value - a.value)

      // 海外零售对比：各市场逐月中国品牌合计
      const marketMonths = [...new Set(markets.map((row) => row.month))].sort()
      const marketNames = [...new Set(markets.map((row) => row.market))]
      const marketSeriesRows = marketNames.map((name) => ({
        brand: name,
        values: marketMonths.map((month) => {
          const hit = markets.find((row) => row.market === name && row.month === month)
          if (!hit) return null
          return hit.brands.reduce((sum, item) => sum + (Number(item.sales) || 0), 0)
        })
      })).filter((row) => row.values.some((value) => value !== null))

      // 海外品牌份额：中国品牌合计 ÷ 该市场当月总量
      const shareRows = markets
        .filter((row) => Number(row.marketTotal) > 0)
        .map((row) => {
          const china = row.brands.reduce((sum, item) => sum + (Number(item.sales) || 0), 0)
          const percent = Math.round((china / Number(row.marketTotal)) * 1000) / 10
          return {
            name: row.market + ' ' + row.month.slice(2),
            value: percent,
            display: percent + '%（' + num(china) + ' / ' + num(row.marketTotal) + '）'
          }
        })
        .sort((a, b) => b.value - a.value)

      const globalChina = markets.reduce((sum, row) => sum + row.brands.reduce((inner, item) => inner + (Number(item.sales) || 0), 0), 0)

      // 各市场最近一个月中国品牌合计（零售对比条形图用）
      const marketLatestBarRows = marketNames
        .map((name) => {
          const items = markets.filter((row) => row.market === name)
          if (items.length === 0) return null
          const latest = items.sort((a, b) => (a.month < b.month ? 1 : -1))[0]
          const total = latest.brands.reduce((sum, item) => sum + (Number(item.sales) || 0), 0)
          return { name: name + ' ' + latest.month.slice(2), value: total, display: num(total) + ' 辆' }
        })
        .filter(Boolean)
        .sort((a, b) => b.value - a.value)

      const globalTotal = markets.reduce((sum, row) => sum + (Number(row.marketTotal) || 0), 0)

      const tabs = [
        { key: 'market', label: '市场与销量' },
        { key: 'policy', label: '关税与产能' },
        { key: 'global', label: '全球汽车口径' }
      ]

      const tabBar = h('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 } },
        tabs.map((item) => h('button', {
          key: item.key,
          type: 'button',
          className: 'ap-ctl',
          style: {
            padding: '4px 12px',
            fontSize: 11,
            background: tab === item.key ? 'rgba(34,211,238,.16)' : 'transparent',
            borderColor: tab === item.key ? 'rgba(34,211,238,.55)' : 'rgba(120,180,255,.22)',
            color: tab === item.key ? '#67e8f9' : '#9db4d6'
          },
          onClick: () => setTab(item.key)
        }, item.label)))

      const marketDetailRows = []
      for (const market of markets) {
        for (const brand of market.brands) {
          marketDetailRows.push(h('tr', { key: market.market + market.month + brand.brand },
            h('td', null, market.market),
            h('td', { className: 'ap-mono' }, market.month),
            h('td', null,
              brand.brand,
              brand.related ? h('span', { className: 'ap-tag', style: { marginLeft: 4, fontSize: 9 } }, '关联') : null),
            h('td', { className: 'ap-mono' }, num(brand.sales)),
            h('td', { className: 'ap-mono' }, brand.share === null || brand.share === undefined ? '—' : brand.share + '%'),
            h('td', { className: 'ap-mono', style: { color: (brand.yoy || 0) < 0 ? '#fda4af' : '#86efac' } },
              brand.yoy === null || brand.yoy === undefined ? '—' : (brand.yoy > 0 ? '+' : '') + brand.yoy + '%'),
            h('td', null, h('a', {
              className: 'ap-quote-link', href: market.sourceUrl, target: '_blank',
              rel: 'noopener noreferrer', title: market.sourceName
            }, '来源 ↗'))))
        }
      }
      const marketCards = h('div', { style: { maxHeight: 320, overflowY: 'auto' } },
        h('table', { className: 'ap-tbl' },
          h('thead', null, h('tr', null,
            h('th', null, '市场'), h('th', null, '月份'), h('th', null, '品牌'),
                          h('th', { className: 'ap-num' }, '销量'), h('th', { className: 'ap-num' }, '份额'), h('th', { className: 'ap-num' }, '同比'), h('th', null, '来源'))),
          h('tbody', null, marketDetailRows)))

      const marketBlock = h('div', null,
        OCard('全球覆盖地图',
          familyPattern
            ? '当前品牌：' + brand + ' · 覆盖 ' + markets.length + ' 个市场' + (markets.length === 0 ? '（该品牌暂无海外销量数据）' : '')
            : '点高亮国家查看真实数据与来源 · 颜色越深销量越高',
          h(OverseasMap, { tariffs, factories, markets, brandLabel: familyPattern ? brand : '', onPick: onPickCountry })),
        OCard('各市场中国品牌销量 TOP 12', '条形图 · 按销量排序',
          marketBarRows.length === 0
            ? h('div', { className: 'ap-empty' }, '暂无品牌销量数据。')
            : h(HBars, { rows: marketBarRows })),
        h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 } },
          OCard('全球车企销量份额', '按集团口径 · 可切换期间',
            globalBrandDoc && globalBrandDoc.periods
              ? h('div', null,
                h('div', { style: { display: 'flex', gap: 6, marginBottom: 6 } },
                  globalBrandDoc.periods.map((period) => h('button', {
                    key: period.period,
                    type: 'button',
                    className: 'ap-ctl',
                    style: {
                      padding: '2px 8px',
                      fontSize: 10,
                      background: globalPeriod === period.period ? 'rgba(34,211,238,.16)' : 'transparent',
                      borderColor: globalPeriod === period.period ? 'rgba(34,211,238,.55)' : 'rgba(120,180,255,.22)',
                      color: globalPeriod === period.period ? '#67e8f9' : '#9db4d6'
                    },
                    onClick: () => setGlobalPeriod(period.period)
                  }, period.label))),
                h(HBars, {
                  rows: (globalBrandDoc.periods.find((period) => period.period === globalPeriod) || globalBrandDoc.periods[0]).rows.map((row) => ({
                    name: row.group,
                    value: row.share !== undefined ? row.share : row.sales,
                    display: row.share !== undefined ? row.share + '%' : num(row.sales) + ' 万辆'
                  }))
                }),
                h('div', { style: { fontSize: 9.5, color: '#6f88ab', marginTop: 6, lineHeight: 1.7 } },
                  '中国车企在榜：比亚迪、吉利、奇瑞（2026H1 合计 13.5%）；中国汽车占世界份额约 31%。' +
                  ' 份额与销量为两个口径，切换期间不可直接相减。'))
              : h('div', { className: 'ap-empty' }, '暂无全球车企份额数据。')),
          OCard('海外零售对比', '各市场中国品牌月度合计 · 有月度数据的市场才连线',
            marketSeriesRows.length === 0
              ? h('div', { className: 'ap-empty' }, '暂无跨月数据。')
              : h('div', null,
                h(HBars, { rows: marketLatestBarRows }),
                (() => {
                  const multi = marketSeriesRows.filter((row) => row.values.filter((value) => value !== null).length > 1)
                  if (multi.length === 0) return null
                  return h('div', { style: { marginTop: 8 } },
                    h('div', { style: { fontSize: 9.5, color: '#7c9bc4', marginBottom: 4 } }, '多月明细（绿色为环比上升，红色为下降）'),
                    h('div', { style: { maxHeight: 200, overflowY: 'auto' } },
                      h('table', { className: 'ap-tbl' },
                        h('thead', null, h('tr', null,
                          h('th', null, '市场'),
                          marketMonths.map((month) => h('th', { key: month, className: 'ap-mono' }, month.slice(2))))),
                        h('tbody', null, multi.map((row) => h('tr', { key: row.brand },
                          h('td', null, row.brand),
                          row.values.map((value, index) => {
                            const previous = index > 0 ? row.values[index - 1] : null
                            const up = previous !== null && value !== null && value > previous
                            const down = previous !== null && value !== null && value < previous
                            return h('td', {
                              key: row.brand + marketMonths[index],
                              className: 'ap-mono',
                              style: { color: value === null ? '#5d7593' : up ? '#86efac' : down ? '#fda4af' : '#9db4d6' }
                            }, value === null ? '—' : num(value))
                          })))))))
                })(),
                h('div', { style: { fontSize: 9.5, color: '#6f88ab', marginTop: 6, lineHeight: 1.7 } },
                  '条形图为各市场最近一个月中国品牌销量合计；折线仅市场有连续月份数据时出现（目前德国有 5 个月）。')))),
        OCard('各市场品牌明细', markets.length + ' 个市场 · 可滚动', marketCards),
        OCard('市场总量（协会口径）', '只有总量、暂无分品牌',
          totals.map((row) => ORow(row.iso + row.month,
            h('span', null,
              h('span', { style: { color: '#67e8f9', fontWeight: 600 } }, row.market),
              ' · ' + row.month + ' · ' + num(row.total) + ' 辆' +
              (row.yoy === null || row.yoy === undefined ? '' : '（同比 ' + (row.yoy > 0 ? '+' : '') + row.yoy + '%）') +
              (row.ytd ? ' · 年内累计 ' + num(row.ytd) + ' 辆' : '')),
            row.sourceUrl, row.sourceName))),
        OCard('数据缺口', gaps.length + ' 项',
          gaps.map((gap, index) => h('div', { key: index, style: { fontSize: 10, color: '#8aa0c0', padding: '2px 0', lineHeight: 1.7 } }, '· ' + gap))))

      const fxRow = fxChips.length === 0
        ? h('div', { className: 'ap-empty' }, '汇率暂未取到。')
        : h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6 } },
          fxChips.map((item) => h('span', { key: item.code, className: 'ap-tag ap-mono' },
            item.code + ' ' + (item.value >= 100 ? Math.round(item.value) : item.value.toFixed(3)))))

      const tariffTable = h('table', { className: 'ap-tbl' },
        h('thead', null, h('tr', null,
          h('th', null, '市场'), h('th', null, '措施'), h('th', null, '税率'),
                          h('th', { className: 'ap-num' }, '生效'), h('th', { className: 'ap-num' }, '核验'), h('th', null, '来源'))),
        h('tbody', null, tariffs.map((row) => h('tr', { key: row.market },
          h('td', null, row.market),
          h('td', null, row.measure),
          h('td', { className: 'ap-mono', style: { color: '#fda4af' } }, row.rate),
          h('td', { className: 'ap-mono' }, row.effectiveFrom || '—'),
          h('td', { className: 'ap-mono' }, row.verifiedAt || row.asOf || '—'),
          h('td', null, h('a', { className: 'ap-quote-link', href: row.sourceUrl, target: '_blank', rel: 'noopener noreferrer', title: row.sourceName }, '原文 ↗'))))))

      const factoryCards = visibleFactories.map((row) => h('div', {
        key: row.company + row.country + row.city,
        style: { background: 'rgba(96,165,250,.05)', border: '1px solid rgba(120,180,255,.12)', borderRadius: 8, padding: '7px 9px', fontSize: 10.5, color: '#9db4d6', lineHeight: 1.6 }
      },
      h('div', null,
        h('span', { style: { color: '#67e8f9', fontWeight: 700 } }, row.company),
        ' · ' + row.country + (row.city && row.city !== '—' ? ' ' + row.city : '')),
      h('div', { style: { color: '#8aa0c0' } }, (row.capacity ? (row.capacity / 10000) + ' 万辆/年' : '产能未披露') + ' · ' + row.mode),
      h('div', null, row.status + (row.startYear ? '（' + row.startYear + '）' : '')),
      h('a', { className: 'ap-quote-link', href: row.sourceUrl, target: '_blank', rel: 'noopener noreferrer', title: row.sourceName }, '来源 ↗')))

      const companyCards = companies.map((row) => ORow(row.company + row.period,
        h('span', null,
          h('span', { style: { color: '#67e8f9', fontWeight: 600 } }, row.company),
          ' · ' + row.period + ' · ' + row.metric + ' ' + num(row.value) + ' 辆' +
          (row.yoy ? '（同比 +' + row.yoy + '%）' : '') +
          (row.note ? ' · ' + row.note : '')),
        row.sourceUrl, row.sourceName))

      const policyBlock = h('div', null,
        OCard('汇率水平', '1 CNY 可兑换的当地货币',
        fxChips.length === 0
        ? h('div', { className: 'ap-empty' }, '汇率暂未取到。')
        : h(HBars, { rows: fxChips.map((item) => ({ name: item.code, value: item.value, display: item.value >= 100 ? Math.round(item.value) : item.value.toFixed(3) })) })),
        OCard('汇率', '1 CNY =（数据时间 ' + fxStamp + '）', fxRow),
        OCard('关税水平对比', '左侧条形取税率上限，右侧文字为完整口径',
          tariffBarRows.length === 0
            ? h('div', { className: 'ap-empty' }, '暂无关税数据。')
            : h('div', null,
              h(HBars, { rows: tariffBarRows }),
              h('div', { style: { marginTop: 8, display: 'grid', gap: 4 } },
                tariffs.map((row) => h('div', {
                  key: row.market,
                  style: { fontSize: 9.5, color: '#8aa0c0', lineHeight: 1.6 },
                  title: String(row.rate) + '｜' + (row.detail || '')
                },
                h('span', { style: { color: '#9db4d6', fontWeight: 600 } }, row.market + '：'),
                h('span', {
                  style: { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }
                }, String(row.rate))))))),
        OCard('关税与贸易措施', tariffs.length + ' 个市场', tariffTable),
        OCard('海外产能布局', visibleFactories.length + ' 处工厂（' + factoryBrand + '）',
          h('div', null,
            h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 8 } },
              factoryCompanies.map((company) => h('button', {
                key: company,
                type: 'button',
                className: 'ap-tag',
                'data-tone': factoryBrand === company ? 'up' : undefined,
                style: { cursor: 'pointer', border: factoryBrand === company ? undefined : '1px solid rgba(120,180,255,.2)' },
                onClick: () => setFactoryBrand(company)
              }, company))),
            h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 } }, factoryCards))),
        OCard('海外工厂产能', '名义年产能 · 按企业归集',
          factoryBarRows.length === 0
            ? h('div', { className: 'ap-empty' }, '暂无已披露产能。')
            : h(HBars, { rows: factoryBarRows })),
        OCard('企业海外口径', companies.length + ' 条', companyCards))

      const globalRows = []
      for (const market of marketsAll) {
        const list = (market.topAll || []).filter((row) => matchBrand(row.brand))
        for (const row of list) globalRows.push({ market: market.market, month: market.month, ...row })
      }

      const globalTable = h('table', { className: 'ap-tbl' },
        h('thead', null, h('tr', null,
                            h('th', null, '市场'), h('th', null, '月份'), h('th', null, '品牌'),
                            h('th', null, '来源国/背景'), h('th', { className: 'ap-num' }, '销量'), h('th', { className: 'ap-num' }, '份额'), h('th', { className: 'ap-num' }, '同比'))),
        h('tbody', null, globalRows.map((row) => h('tr', { key: row.market + row.brand },
          h('td', null, row.market),
          h('td', { className: 'ap-mono' }, row.month),
          h('td', null, row.brand),
          h('td', { style: { color: '#8aa0c0' } }, row.origin || '—'),
          h('td', { className: 'ap-mono' }, num(row.sales)),
          h('td', { className: 'ap-mono' }, row.share === null || row.share === undefined ? '—' : row.share + '%'),
          h('td', { className: 'ap-mono', style: { color: (row.yoy || 0) < 0 ? '#fda4af' : '#86efac' } },
            row.yoy === null || row.yoy === undefined ? '—' : (row.yoy > 0 ? '+' : '') + row.yoy + '%')))))

      const globalBarRows = globalRows
        .map((row) => ({ name: row.brand + ' · ' + row.market, value: Number(row.sales) || 0, display: num(row.sales) + ' 辆' }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 12)

      const globalBlock = globalRows.length === 0
        ? OCard('全球汽车口径', '', h('div', { className: 'ap-empty' }, '暂无市场全品牌榜数据（目前仅俄罗斯提供）。'))
        : OCard('全球汽车口径 · 全品牌榜', '含非中国品牌，按市场列出',
          h('div', null, globalTable,
            h('div', { style: { fontSize: 9.5, color: '#6f88ab', marginTop: 6, lineHeight: 1.7 } },
              globalBarRows.length > 0 ? h(HBars, { rows: globalBarRows }) : null,
            h('div', { style: { fontSize: 9.5, color: '#6f88ab', margin: '6px 0', lineHeight: 1.7 } }, '条形图取销量前 12 名品牌，含非中国品牌。'),
            '全球口径下中国品牌只占一部分：俄罗斯 2026 年 10 月中国系品牌份额约 38.3%，前十里中俄相关品牌占七席。')))

      let content = marketBlock
      if (tab === 'policy') content = policyBlock
      if (tab === 'global') content = globalBlock

      return h('div', { className: 'ap-card ap-overseas-page' },
        h('div', { className: 'ap-card-head', style: { marginBottom: 8 } },
          h('button', { type: 'button', className: 'ap-ctl', onClick: onBack }, '← 返回国内'),
          h('span', { className: 'ap-card-title', style: { marginLeft: 8 } }, '海外市场研究'),
          h('span', { className: 'ap-card-sub', style: { marginLeft: 'auto' } },
            (familyPattern ? '品牌筛选：' + brand + '（含子品牌/关联品牌，已过滤 ' + filteredCount + ' 条其他品牌）｜' : '') +
            markets.length + ' 个市场 · ' + tariffs.length + ' 个关税口径 · ' + factories.length + ' 处工厂')),
        tabBar,
        content)
    }

/** 多品牌月度零售折线：把不同品牌放在同一张图上对比 */
    function MultiBrandChart(props) {
      const { months, rows, selected } = props
      if (!months || months.length === 0) return h('div', { className: 'ap-empty' }, '没有可用的月度销量数据。')
      const picked = (rows || []).filter((row) => selected.includes(row.brand))
      if (picked.length === 0) return h('div', { className: 'ap-empty' }, '请至少选择一个品牌。')

      const width = 720
      const height = 240
      const padL = 46
      const padR = 12
      const padTop = 14
      const padBottom = 30
      const innerW = width - padL - padR
      const innerH = height - padTop - padBottom

      const allValues = picked.flatMap((row) => row.values.filter((value) => value !== null))
      const maxValue = Math.max(1, ...allValues) * 1.12
      const stepX = months.length > 1 ? innerW / (months.length - 1) : innerW
      const xAt = (index) => padL + stepX * index
      const yAt = (value) => padTop + innerH * (1 - value / maxValue)

      const palette = ['#67e8f9', '#a3e635', '#f59e0b', '#f472b6', '#818cf8', '#fb7185', '#34d399', '#e879f9']

      const gridTicks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
        const value = maxValue * ratio
        return { y: yAt(value), label: Math.round(value / 10000) + ' 万' }
      })

      const legend = h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6 } },
        picked.map((row, rowIndex) => h('span', {
          key: row.brand,
          style: { display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 10, color: '#9db4d6' }
        },
        h('i', { style: { width: 14, height: 3, borderRadius: 2, background: palette[rowIndex % palette.length], display: 'inline-block' } }),
        row.brand)))

      return h('div', null,
        h('svg', {
          viewBox: '0 0 ' + width + ' ' + height,
          width: '100%',
          role: 'img',
          'aria-label': '多品牌月度零售对比'
      },
      gridTicks.map((tick) => h('g', { key: 'grid' + tick.y },
        h('line', { x1: padL, x2: width - padR, y1: tick.y, y2: tick.y, stroke: 'rgba(120,180,255,.12)', strokeWidth: 1 }),
        h('text', { x: padL - 6, y: tick.y + 3, textAnchor: 'end', fontSize: 9, fill: '#6f88ab' }, tick.label))),
      months.map((month, index) => h('text', {
        key: 'x' + month, x: xAt(index), y: height - 10, textAnchor: 'middle', fontSize: 9, fill: '#6f88ab'
      }, month.slice(5))),
      picked.map((row, rowIndex) => {
        const color = palette[rowIndex % palette.length]
        const points = row.values
          .map((value, index) => (value === null ? null : { x: xAt(index), y: yAt(value), value }))
          .filter(Boolean)
        const path = points.map((point, index) => (index === 0 ? 'M' : 'L') + point.x + ',' + point.y).join(' ')
        return h('g', { key: row.brand },
          h('path', { d: path, fill: 'none', stroke: color, strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round' }),
          points.map((point) => h('circle', {
            key: row.brand + point.x, cx: point.x, cy: point.y, r: 2.4, fill: color
          }, h('title', null, row.brand + ' ' + months[row.values.indexOf(point.value)] + '：' + point.value + ' 辆'))))
      })),
      legend)
    }

    function MetricView(props) {
      const { data, view, month, onBack, onOpenPolicy, onDrill } = props
      const analysis = data.analysis || {}
      const evidence = analysis.evidenceIndex || []
      const metric = view.metric
      const key = view.key
      const sources = data.sources || {}
      const source = sources[metric] || sources.policies
      const salesUrl = 'https://www.dongchedi.com/sales'

      const openSource = source && source.url
        ? h('a', { className: 'ap-src', href: source.url, target: '_blank', rel: 'noopener noreferrer' }, '打开数据源 ↗')
        : null

      const back = h('button', { type: 'button', className: 'ap-ctl', onClick: onBack }, '← 返回')
      const titleMap = {
        tool: '政策工具 · ' + key,
        brand: '品牌份额 · ' + key,
        brands: '品牌份额与 CR5',
        nev: '新能源渗透率',
        psi: '政策强度 PSI',
        policies: '政策条目与官方原文',
        region: '区域政策画像'
      }

      const policyTable = (rows) => h('table', { className: 'ap-tbl' },
        h('thead', null, h('tr', null, h('th', { className: 'ap-num' }, '日期'), h('th', null, '政策'), h('th', null, '工具'), h('th', null, '原文'))),
        h('tbody', null, rows.map((policy) => h('tr', { key: policy.id },
          h('td', { className: 'ap-mono' }, policy.publishDate),
          h('td', null, h('button', { type: 'button', className: 'ap-link', onClick: () => onOpenPolicy(policy.id) }, policy.title)),
          h('td', null, (policy.tools || []).join(' / ')),
          h('td', null, h('a', { className: 'ap-quote-link', href: policy.sourceUrl, target: '_blank', rel: 'noopener noreferrer' }, '官方原文 ↗'))
        )))
      )

      let body = null
      if (metric === 'tool') {
        // 与卡片同一口径：近三个月窗口 + 每个政策只归一个主工具
        const windowRows = (Array.isArray(data.recentPolicies) ? data.recentPolicies : []).filter(
          (policy) => (policy.primaryTool || policy.tools?.[0] || '') === key
        )
        const fallbackRows = evidence.filter((policy) => (policy.tools || []).includes(key))
        const rows = windowRows.length > 0 ? windowRows : fallbackRows
        body = rows.length
          ? h(React.Fragment, null,
            h('div', { className: 'ap-readout' },
              '近三个月（' + ((data.recentPolicies || []).length > 0 ? '含本期）' : '') +
              '该工具分类共 ' + rows.length + ' 份政策。统计口径：每个政策只归一个主工具，同一份文件不会在多类里重复出现。'),
            policyTable(rows))
          : h('div', { className: 'ap-empty' }, '近三个月该工具分类没有可核验政策。')
      } else if (metric === 'brand') {
        const models = ((data.modelMonthly || {})[month] || []).filter((row) => row.brand === key)
        const brandRows = (analysis.brands.rows || []).filter((row) => row.brand === key)
        body = h(React.Fragment, null,
          brandRows[0]
            ? h('div', { className: 'ap-readout' },
              key + ' 当月零售 ' + num(brandRows[0].retail) + ' 辆，全国份额 ' + fixed(brandRows[0].share) + '%。以下车型明细之和即品牌汇总值。')
            : null,
          models.length
            ? h('table', { className: 'ap-tbl' },
                  h('thead', null, h('tr', null, h('th', null, '车型'), h('th', null, '原始品牌'), h('th', { className: 'ap-num' }, '销量（辆）'), h('th', { className: 'ap-num' }, '占品牌'))),
              h('tbody', null, models.map((row) => h('tr', { key: row.model + row.rawBrand },
                h('td', null, row.model),
                h('td', null, row.rawBrand),
                h('td', { className: 'ap-mono' }, num(row.count)),
                h('td', { className: 'ap-mono' }, brandRows[0] && brandRows[0].retail ? fixed((row.count / brandRows[0].retail) * 100) + '%' : '—')
              ))))
            : h('div', { className: 'ap-empty' }, '本期没有该品牌的车型级明细。'),
          h('a', { className: 'ap-src', href: salesUrl, target: '_blank', rel: 'noopener noreferrer' }, '查看公开销量榜 ↗'))
      } else if (metric === 'brands') {
        const rows = analysis.brands.rows || []
        body = h('table', { className: 'ap-tbl' },
                  h('thead', null, h('tr', null, h('th', null, '品牌'), h('th', { className: 'ap-num' }, '零售（辆）'), h('th', { className: 'ap-num' }, '全国份额'), h('th', null, '下钻'))),
          h('tbody', null, rows.map((row) => h('tr', { key: row.brand },
            h('td', null, row.brand),
            h('td', { className: 'ap-mono' }, num(row.retail)),
            h('td', { className: 'ap-mono' }, fixed(row.share) + '%'),
            h('td', null, h('button', { type: 'button', className: 'ap-link', onClick: () => onDrill('brand', row.brand) }, '车型明细 →'))
          ))))
      } else if (metric === 'nev') {
        const rows = (data.salesSeries || []).filter((point) => point.national)
        body = h(React.Fragment, null,
          h('div', { className: 'ap-readout' }, '渗透率 =（纯电 + 插混 + 增程零售）÷ 全量乘用车零售。没有有效分省数据，因此不展示湖南数值。'),
          h('table', { className: 'ap-tbl' },
                  h('thead', null, h('tr', null, h('th', null, '月份'), h('th', { className: 'ap-num' }, '乘用车（辆）'), h('th', { className: 'ap-num' }, '新能源（辆）'), h('th', { className: 'ap-num' }, '渗透率'))),
            h('tbody', null, rows.map((point) => h('tr', { key: point.month },
              h('td', { className: 'ap-mono' }, point.month),
              h('td', { className: 'ap-mono' }, num(point.national.total)),
              h('td', { className: 'ap-mono' }, num(point.national.nev)),
              h('td', { className: 'ap-mono' }, fixed(point.national.share) + '%')
            )))),
          h('a', { className: 'ap-src', href: salesUrl, target: '_blank', rel: 'noopener noreferrer' }, '查看公开销量榜 ↗'))
      } else if (metric === 'psi') {
        body = h(React.Fragment, null,
          h('div', { className: 'ap-readout' }, 'PSI 仅比较有官方原文的政策强度，不代表销量影响。公式：100 × (1 − e^(−Σ(工具权重 × 层级系数 × 新鲜度) / 18))。'),
          policyTable(evidence))
      } else if (metric === 'policies') {
        body = policyTable(evidence)
      } else if (metric === 'region') {
        const ids = new Set((data.regionStats || {}).policyIds || [])
        body = h(React.Fragment, null,
          h('div', { className: 'ap-readout' }, '仅统计当前区域内带官方原文的政策。区域销量无有效公开数据，不在此估算。'),
          policyTable(evidence.filter((policy) => ids.has(policy.id))))
      }

      return h('div', { className: 'ap-card' },
        h('div', { className: 'ap-card-head' }, back, h('span', { className: 'ap-card-title' }, titleMap[metric] || '数据明细'), h('div', { className: 'ap-grow' }), openSource),
        h('div', { className: 'ap-meta' },
          h('span', { className: 'ap-tag', 'data-tone': 'up' }, '真实数据'),
          h('span', { className: 'ap-tag ap-mono' }, month),
          h('span', { className: 'ap-tag' }, '汇总值可追溯到下列记录')),
        body || h('div', { className: 'ap-empty' }, '没有可展示的数据。')
      )
    }

    // ── 面板 ──────────────────────────────────────────────────────────

    function Panel() {
      const [open, setOpen] = useState(false)
      const [month, setMonth] = useState(null)
      const [region, setRegion] = useState('')
      const [brand, setBrand] = useState('奇瑞')
      const [tick, setTick] = useState(0)
      const [data, setData] = useState(null)
      const [error, setError] = useState('')
      const [overseasTab, setOverseasTab] = useState('market')
      const [brandPicks, setBrandPicks] = useState([])
      const [errorHint, setErrorHint] = useState('')
      const [loading, setLoading] = useState(false)
      const [drag, setDrag] = useState({ x: 0, y: 0 })
      const [dragging, setDragging] = useState(false)
      const [view, setView] = useState({ kind: 'overview' })
      const [detail, setDetail] = useState(null)
      const [detailLoading, setDetailLoading] = useState(false)
      const [detailError, setDetailError] = useState('')
      const [report, setReport] = useState(null)
      const [reportCached, setReportCached] = useState(false)
      const [reportLoading, setReportLoading] = useState(false)
      const [reportError, setReportError] = useState('')
      const [auto, setAuto] = useState(() => {
        try {
          return window.localStorage.getItem('ap.auto') === '1'
        } catch {
          return false
        }
      })
      const [syncedAt, setSyncedAt] = useState(0)
      const [policyLevel, setPolicyLevel] = useState('all')
      const [policyQuery, setPolicyQuery] = useState('')
      const [libraryYear, setLibraryYear] = useState('all')
      const [openClause, setOpenClause] = useState(null)
      const dragRef = useRef(null)
      const inflight = useRef(null)
      const detailReq = useRef(null)
      const reportReq = useRef(null)
      const reportCache = useRef(new Map())

      useEffect(() => {
        const onToggle = () => setOpen((value) => !value)
        const onOpen = () => setOpen(true)
        window.addEventListener(TOGGLE_EVENT, onToggle)
        window.addEventListener('dsh-auto-policy-open', onOpen)
        return () => {
          window.removeEventListener(TOGGLE_EVENT, onToggle)
          window.removeEventListener('dsh-auto-policy-open', onOpen)
        }
      }, [])

      useEffect(() => {
        window.dispatchEvent(new CustomEvent(STATE_EVENT, { detail: { open } }))
        if (!open) return undefined
        const onKey = (event) => {
          if (event.key === 'Escape') setOpen(false)
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [open])

      useEffect(() => {
        if (!open) return undefined
        if (inflight.current) inflight.current.abort()
        const controller = new AbortController()
        inflight.current = controller
        setLoading(true)
        setError('')
        setErrorHint('')
        loadOverview(month, region, brand, controller.signal)
          .then((payload) => {
            setData(payload)
            setSyncedAt(Date.now())
            setLoading(false)
          })
          .catch((cause) => {
            if (cause && cause.name === 'AbortError') return
            setError(String((cause && cause.message) || cause))
            setErrorHint(cause && cause.hint ? String(cause.hint) : '')
            setLoading(false)
          })
        return () => controller.abort()
      }, [open, month, region, brand, tick])

      // 自动刷新：面板开着且开关打开时，每 5 分钟重新拉一次（服务端另有 8 分钟预热）
      useEffect(() => {
        if (!open || !auto) return undefined
        const id = window.setInterval(() => setTick((value) => value + 1), 5 * 60 * 1000)
        return () => window.clearInterval(id)
      }, [open, auto])

      const toggleAuto = useCallback(() => {
        setAuto((value) => {
          const next = !value
          try {
            window.localStorage.setItem('ap.auto', next ? '1' : '0')
          } catch {
            // 隐私模式下写不进去也不影响本次会话
          }
          return next
        })
      }, [])

      // 拖拽：只在头部按下时生效，且不吞掉按钮与下拉的点击
      const onHeadDown = useCallback((event) => {
        if (event.button !== 0) return
        if (event.target.closest && event.target.closest('button, select, option, input, a')) return
        dragRef.current = { sx: event.clientX, sy: event.clientY, ox: drag.x, oy: drag.y }
        setDragging(true)
        event.currentTarget.setPointerCapture?.(event.pointerId)
      }, [drag.x, drag.y])

      const onHeadMove = useCallback((event) => {
        if (!dragRef.current) return
        const nextX = dragRef.current.ox + (event.clientX - dragRef.current.sx)
        const nextY = dragRef.current.oy + (event.clientY - dragRef.current.sy)
        setDrag({ x: nextX, y: Math.max(-24, nextY) })
      }, [])

      const onHeadUp = useCallback(() => {
        dragRef.current = null
        setDragging(false)
      }, [])

      const openMetric = useCallback((metric, key) => {
        setView({ kind: 'metric', metric, key })
      }, [])

      const analysis = data && data.analysis ? data.analysis : null
      const sales = analysis && analysis.sales ? analysis.sales : {}
      const brands = analysis && analysis.brands ? analysis.brands : null
      const src = (data && data.sources) || {}
      const activeMonth = month || (data && data.month) || ''

      const toolRows = useMemo(() => {
        if (!analysis) return []
        // 单月可能只有一两条政策，工具结构改看近三个月窗口；每个政策只归一个主工具，份额合计 100%
        const recent = (data && data.recentToolMix) || []
        const source = recent.length > 0 ? recent : analysis.counts.byTool || []
        return source.slice(0, 6).map((item) => ({
          name: item.tool,
          value: item.count,
          onClick: () => openMetric('tool', item.tool),
          display: item.count + ' 条 · ' + item.share + '%'
        }))
      }, [analysis, openMetric])

      const brandRows = useMemo(() => {
        if (!brands || !brands.rows) return []
        return brands.rows.slice(0, 8).map((row) => ({
          name: row.brand,
          value: row.retail,
          onClick: () => openMetric('brand', row.brand),
          display: row.share.toFixed(1) + '%',
          color: row.yoy < 0 ? 'linear-gradient(90deg, ' + ROSE + ', #f97316)' : undefined
        }))
      }, [brands, openMetric])

      const clauses = useMemo(() => {
        if (!analysis || !analysis.layers || !analysis.layers.micro) return []
        return (analysis.layers.micro.clauseImpacts || []).slice(0, 12)
      }, [analysis])

      // 同一政策的多个条款合并成一条：政策层面的利好不必逐条罗列
      const clauseGroups = useMemo(() => {
        const groups = new Map()
        for (const clause of clauses) {
          const key = clause.policyId
          if (!groups.has(key)) {
            groups.set(key, {
              policyId: clause.policyId,
              policyTitle: clause.policyTitle,
              sourceUrl: clause.sourceUrl,
              direction: clause.direction,
              target: clause.target,
              items: []
            })
          }
          const group = groups.get(key)
          group.items.push(clause)
          // 有量化指标或方向明确的条款优先作为代表
          const weight = (clause.magnitude || 0) * 2 + (clause.direction && clause.direction !== 'neutral' ? 1 : 0)
          const currentBest = (group.best && group.best.weight) || -1
          if (weight > currentBest) group.best = { weight, clause }
        }
        return [...groups.values()]
      }, [clauses])

      const chain = useMemo(() => (analysis ? analysis.transmission || [] : []), [analysis])

      const goto = useCallback((delta) => {
        if (!activeMonth) return
        setMonth(shiftMonth(activeMonth, delta))
      }, [activeMonth])

      // 穿透：点政策 → 取详情（全文/条款/版本/官方链接）
      const openPolicy = useCallback((id) => {
        if (!id) return
        if (detailReq.current) detailReq.current.abort()
        const controller = new AbortController()
        detailReq.current = controller
        setView({ kind: 'policy', id })
        setDetail(null)
        setDetailError('')
        setDetailLoading(true)
        loadDetail(id, controller.signal)
          .then((payload) => {
            setDetail(payload)
            setDetailLoading(false)
          })
          .catch((cause) => {
            if (cause && cause.name === 'AbortError') return
            setDetailError(String((cause && cause.message) || cause))
            setDetailLoading(false)
          })
      }, [])

      // 报告：与工具同一套渲染，行情表随报告一起快照。
      // 生成一次就缓存（内存 + localStorage），再次点开直接复用，不重复请求、不重复消耗。
      const openReport = useCallback((force) => {
        const cacheKey = (activeMonth || 'latest') + '|' + brand
        if (!force) {
          const cached = reportCache.current.get(cacheKey)
          if (cached) {
            setView({ kind: 'report' })
            setReportError('')
            setReportLoading(false)
            setReportCached(true)
            setReport(cached)
            return
          }
          const stored = readStoredReport(cacheKey)
          if (stored) {
            reportCache.current.set(cacheKey, stored)
            setView({ kind: 'report' })
            setReportError('')
            setReportLoading(false)
            setReportCached(true)
            setReport(stored)
            return
          }
        }
        if (reportReq.current) reportReq.current.abort()
        const controller = new AbortController()
        reportReq.current = controller
        setView({ kind: 'report' })
        setReport(null)
        setReportError('')
        setReportCached(false)
        setReportLoading(true)
        loadReport(activeMonth, region, brand, controller.signal)
          .then((payload) => {
            reportCache.current.set(cacheKey, payload)
            storeReport(cacheKey, payload)
            setReport(payload)
            setReportLoading(false)
          })
          .catch((cause) => {
            if (cause && cause.name === 'AbortError') return
            setReportError(String((cause && cause.message) || cause))
            setReportLoading(false)
          })
      }, [activeMonth, region, brand])

      if (!open) return null

      const psi = analysis ? analysis.psi : null
      const counts = analysis ? analysis.counts : null
      const national = sales.national || null
      const hunan = sales.hunan || null
      const deltaTone = psi ? (psi.delta > 0 ? 'up' : psi.delta < 0 ? 'down' : 'flat') : 'flat'

      // 区域视图：所有 KPI 都用该地区口径，避免湖南与全国看起来一样
      const rs = data && data.regionStats ? data.regionStats : null
      const scopeName = rs ? rs.label : '国内'
      const scopePsi = region ? (rs ? rs.psi : null) : (psi ? psi.current : null)
      const scopeCount = region ? (rs ? rs.count : 0) : (counts ? counts.total : 0)
      const scopeLive = region ? (rs ? rs.live : 0) : (counts ? counts.live : 0)
      const scopeDelta = rs && rs.series && rs.series.length > 1
        ? Math.round((rs.series[rs.series.length - 1].psi - rs.series[rs.series.length - 2].psi) * 10) / 10
        : (psi ? psi.delta : 0)
      const scopeShare = region && hunan ? hunan.share : (national ? national.share : null)

      return h('div', {
        className: 'ap-layer',
        onMouseDown: (event) => {
          if (event.target === event.currentTarget) setOpen(false)
        }
      },
        h('div', {
          className: 'ap-shell',
          role: 'dialog',
          'aria-modal': 'false',
          'aria-label': '汽车政策研究台',
          style: { transform: 'translate(' + drag.x + 'px, ' + drag.y + 'px)' }
        },
          // 头部（可拖拽）
          h('div', {
            className: 'ap-head',
            'data-dragging': dragging ? 'true' : 'false',
            onPointerDown: onHeadDown,
            onPointerMove: onHeadMove,
            onPointerUp: onHeadUp,
            onPointerCancel: onHeadUp,
            onDoubleClick: () => setDrag({ x: 0, y: 0 })
          },
            h('div', { className: 'ap-mark' }, h(CarIcon, { size: 19 })),
            h('div', { className: 'ap-brand' },
              h('b', null, '汽车政策研究台'),
              h('span', { className: 'ap-mono' }, 'chery // policy desk · macro / meso / micro')
            ),
            data ? h('span', { className: 'ap-live' }, h('i'), data.dataset.mode === 'live' ? 'live' : 'empty') : null,
            h('div', { className: 'ap-grow' }),
            h('select', {
              className: 'ap-pick',
              'aria-label': '品牌',
              title: '选择要分析哪个品牌',
              value: brand,
              onChange: (event) => setBrand(event.target.value)
            }, (data && data.brands ? data.brands : ['奇瑞']).map((item) => h('option', { key: item, value: item }, item))),
            // 分省销量没有可核验来源，界面不再提供「湖南」切换，避免把全国数当湖南数看。
            h('div', { style: { display: 'flex', gap: 4, marginRight: 4 } },
              h('button', {
                type: 'button', className: 'ap-ctl',
                style: view.kind === 'overseasPage' ? { opacity: 0.6 } : { borderColor: 'rgba(34,211,238,.45)', color: '#67e8f9' },
                title: '国内市场口径',
                onClick: () => setView({ kind: 'overview' })
              }, '国内'),
              h('button', {
                type: 'button', className: 'ap-ctl',
                style: view.kind === 'overseasPage' ? { borderColor: 'rgba(34,211,238,.45)', color: '#67e8f9' } : { opacity: 0.6 },
                title: '海外市场（地图、关税、产能、销量）',
                onClick: () => setView({ kind: 'overseasPage' })
              }, '海外')),
            h('button', { type: 'button', className: 'ap-ctl', title: '上一月', 'aria-label': '上一月', onClick: () => goto(-1) }, h(Caret, { flip: true })),
            h('select', {
              className: 'ap-pick',
              'aria-label': '月份',
              value: activeMonth,
              onChange: (event) => setMonth(event.target.value)
            }, (data ? data.months : []).slice().reverse().map((item) => {
              const hasPolicy = (data.policyMonths || []).includes(item)
              const hasSales = (data.salesSeries || []).some((point) => point.month === item)
              const mark = hasPolicy ? ' ●' : hasSales ? ' ○' : ''
              return h('option', { key: item, value: item }, item + mark)
            })),
            h('button', { type: 'button', className: 'ap-ctl', title: '下一月', 'aria-label': '下一月', onClick: () => goto(1) }, h(Caret)),
            h('button', {
              type: 'button', className: 'ap-ctl',
              title: '立即重新计算（数据文件变化会自动生效）',
              onClick: () => setTick((value) => value + 1)
            }, loading ? '…' : '刷新'),
            h('button', {
              type: 'button', className: 'ap-ctl', 'data-on': auto ? 'true' : 'false',
              title: '每 5 分钟自动刷新', 'aria-pressed': auto ? 'true' : 'false',
              onClick: toggleAuto
            }, '自动'),
            h('button', {
              type: 'button', className: 'ap-ctl ap-report-btn',
              style: { borderColor: 'rgba(34,211,238,.45)', color: '#67e8f9' },
              title: '用当前选中的月份与品牌生成一份带质检的报告',
              onClick: openReport
            }, '生成报告'),
            h('button', { type: 'button', className: 'ap-ctl', title: '关闭（Esc）', 'aria-label': '关闭', onClick: () => setOpen(false) }, h(CloseIcon))
          ),

          // 主体
          h('div', { className: 'ap-body' },
            error
              ? h('div', { className: 'ap-card ap-error' },
                h('div', { className: 'ap-empty ap-error', style: { lineHeight: 1.75 } }, String(error)),
                errorHint ? h('div', { style: { fontSize: 10.5, color: '#8aa0c0', marginTop: 6, lineHeight: 1.7 } }, errorHint) : null,
                h('div', { style: { display: 'flex', gap: 8, marginTop: 8 } },
                  h('button', { type: 'button', className: 'ap-ctl', onClick: () => setTick((value) => value + 1) }, '重新加载')))
              : null,

            loading && !data
              ? h('div', { className: 'ap-skeleton' }, h('div', { className: 'ap-sk', style: { height: 132 } }), h('div', { className: 'ap-sk' }))
              : null,

            view.kind === 'overseasPage'
              ? h(OverseasPage, {
                data,
                brand,
                tab: overseasTab,
                setTab: setOverseasTab,
                onBack: () => setView({ kind: 'overview' }),
                onPickCountry: (iso, name) => setView({ kind: 'overseas', iso, name })
              })
              : view.kind === 'metric'
              ? h(MetricView, {
                data,
                view,
                month: activeMonth,
                onBack: () => setView({ kind: 'overview' }),
                onOpenPolicy: openPolicy,
                onDrill: openMetric
              })
              : view.kind === 'policy'
              ? h(PolicyDetail, {
                detail,
                loading: detailLoading,
                error: detailError,
                onBack: () => setView({ kind: 'overview' }),
                onOpen: openPolicy
              })
              : view.kind === 'overseas'
              ? h(OverseasDetail, {
                data,
                view,
                onBack: () => setView({ kind: 'overview' })
              })
              : view.kind === 'report'
                ? h(ReportView, {
                  report,
                  loading: reportLoading,
                  error: reportError,
                  cached: reportCached,
                  docxUrl: (chosenPath || OVERVIEW_PATHS[0]) + '/report.docx?month=' + encodeURIComponent(report?.month || activeMonth || ''),
                  onBack: () => setView({ kind: 'overview' }),
                  onRetry: () => openReport(true),
                  onRegenerate: () => openReport(true),
                  onDownload: downloadMarkdown
                })
                : data
              ? h(React.Fragment, null,
                analysis && analysis.counts && analysis.counts.total === 0 && data.latestPolicyMonth && data.latestPolicyMonth !== activeMonth
                  ? h('div', {
                    className: 'ap-card',
                    style: { padding: '8px 12px', borderColor: 'rgba(251,191,36,.38)', flexDirection: 'row', alignItems: 'center', gap: 8 }
                  },
                    h('span', { className: 'ap-tag', 'data-tone': 'down' }, '本月无新政策'),
                    h('span', { style: { fontSize: 11, color: '#9db4d6' } },
                      activeMonth + ' 没有收录到带官方原文的政策（文件库通常滞后 1—2 个月）。最近一期是 ' + data.latestPolicyMonth + '。'),
                    h('button', {
                      type: 'button', className: 'ap-ctl', style: { marginLeft: 'auto' },
                      onClick: () => setMonth(data.latestPolicyMonth)
                    }, '跳到 ' + data.latestPolicyMonth + ' ↗'))
                  : null,
                h(BrandStrip, { brand: data.brand, month: activeMonth, onOpen: openPolicy, source: src.brand }),

                h('div', { className: 'ap-kpis' },
                  h('div', { className: 'ap-kpi', style: { '--ap-accent': CYAN, cursor: 'pointer' }, onClick: () => openMetric('psi'), title: '查看 PSI 计算依据' },
                    h('div', { className: 'ap-kpi-label' }, '政策强度 PSI · ' + scopeName),
                    h('div', { className: 'ap-kpi-value ap-mono' }, scopePsi === null ? '—' : fixed(scopePsi), h('small', null, '/100')),
                    h('div', { className: 'ap-kpi-foot' },
                      h('span', { className: 'ap-tag', 'data-tone': deltaTone }, signed(scopeDelta) + ' 环比'),
                      h('span', null, '上月 ' + (psi ? fixed(psi.previous) : '—')),
                      h(SourceLink, { source: src.psi }))
                  ),
                  h('div', { className: 'ap-kpi', style: { '--ap-accent': BLUE, cursor: 'pointer' }, onClick: () => openMetric('policies'), title: '查看本期政策与官方原文' },
                    h('div', { className: 'ap-kpi-label' }, '本期政策 · ' + scopeName),
                    h('div', { className: 'ap-kpi-value ap-mono' }, scopeCount, h('small', null, '条')),
                    h('div', { className: 'ap-kpi-foot' },
                      h('span', null, rs ? ('官方原文 ' + scopeLive + ' 份') : ('国家 ' + levelCount(counts, 1) + ' · 省 ' + levelCount(counts, 2) + ' · 市 ' + levelCount(counts, 3) + ' · 国际 ' + levelCount(counts, 0))),
                      h(SourceLink, { source: src.policies }))
                  ),
                  h('div', { className: 'ap-kpi', style: { '--ap-accent': LIME, cursor: 'pointer' }, onClick: () => openMetric('nev'), title: '查看渗透率月度构成' },
                    h('div', { className: 'ap-kpi-label' },
                      'NEV 渗透率 · ' + (region && hunan ? scopeName : '国内') +
                      (region && !hunan ? '（无湖南分省数据）' : '')),
                    h('div', { className: 'ap-kpi-value ap-mono' }, scopeShare === null ? '—' : fixed(scopeShare), h('small', null, '%')),
                    h('div', { className: 'ap-kpi-foot' },
                      h('span', null, region && !hunan
                        ? '湖南无有效分省销量，此处为全国口径'
                        : '国内 ' + (national ? fixed(national.share) + '%' : '—') + (data.dataset.salesMode === 'live' ? '（懂车帝）' : '')),
                      h(SourceLink, { source: src.nev }))
                  ),
                  h('div', { className: 'ap-kpi', style: { '--ap-accent': AMBER, cursor: 'pointer' }, onClick: () => openMetric('brands'), title: '查看品牌份额与 CR5 构成' },
                    h('div', { className: 'ap-kpi-label' }, '品牌集中度 CR5'),
                    h('div', { className: 'ap-kpi-value ap-mono' }, brands && brands.cr5 ? fixed(brands.cr5) : '—', h('small', null, '%')),
                    h('div', { className: 'ap-kpi-foot' },
                      h('span', null, brands && brands.rows && brands.rows.length
                        ? '首位 ' + brands.rows[0].brand + ' ' + fixed(brands.rows[0].share) + '%'
                        : '本期无品牌排行'),
                      h(SourceLink, { source: src.cr5 }))
                  )
                ),

                rs
                  ? h('div', { className: 'ap-card' },
                    h('div', { className: 'ap-card-head' },
                      h('button', { type: 'button', className: 'ap-card-title ap-link', onClick: () => openMetric('region') }, '区域画像 · ' + rs.label + ' ↗'),
                      h('span', { className: 'ap-card-sub' }, '仅统计该地区（省 + 市州）政策'),
                      h(SourceLink, { source: src.policies })
                    ),
                    h('div', { className: 'ap-grid-3' },
                      h('div', null,
                        h('div', { className: 'ap-eyebrow' }, '政策条数'),
                        h('div', { className: 'ap-big ap-mono', style: { fontSize: 24 } }, scopeCount, h('span', null, '条')),
                        h('div', { style: { display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 4 } },
                          rs.levelMix.map((item) => h('span', { key: item.level, className: 'ap-tag' }, item.name + ' ' + item.count))),
                        h('div', { style: { marginTop: 6 } },
                          rs.issuers.map((item) => h('div', { key: item.name, style: { fontSize: 10.5, color: '#8aa0c0' } }, item.name + ' · ' + item.count)))
                      ),
                      h('div', null,
                        h('div', { className: 'ap-eyebrow' }, '区域政策强度 PSI'),
                        h(PsiBars, { series: rs.series })
                      ),
                      h('div', null,
                        h('div', { className: 'ap-eyebrow' }, '市州分布'),
                        rs.cities.length > 0
                          ? h(HBars, { rows: rs.cities.map((item) => ({ name: item.name, value: item.count, display: item.count + ' 条' })) })
                          : h('div', { className: 'ap-empty' }, '本期无市级政策')
                      )
                    )
                  )
                  : null,

                h('div', { className: 'ap-grid' },
                  h('div', { className: 'ap-card' },
                    h('div', { className: 'ap-card-head' },
                      h('button', { type: 'button', className: 'ap-card-title ap-link', onClick: () => openMetric('psi') }, '政策强度走势 ↗'),
                      h('span', { className: 'ap-card-sub' }, '近 6 个月 PSI'), h(SourceLink, { source: src.psi })
                    ),
                    h('React.Fragment', null,
                      (data.psiSeries || []).some((point) => point.psi > 0 || point.count > 0)
                        ? h(PsiBars, { series: data.psiSeries || [] })
                        : h('div', { className: 'ap-empty' }, '近 6 个月没有收录到带官方原文的政策，无法计算 PSI。'),
                      h('div', {
                        style: { fontSize: 9.5, color: '#6f88ab', marginTop: 6, lineHeight: 1.6 },
                        title: 'PSI = 100 × (1 − e^(−Σ(工具权重 × 层级系数 × 新鲜度) / 18))；新鲜度按 90 天半衰期衰减'
                      },
                        '按月计算：只用当月政策 × 工具权重 × 层级系数 × 90 天半衰期，不做跨月累加；柱上数字是当月政策条数。')
                    )
                  ),
                  h('div', { className: 'ap-card' },
                    h('div', { className: 'ap-card-head' },
                      h('button', { type: 'button', className: 'ap-card-title ap-link', onClick: () => openMetric('nev') }, '新能源渗透率 ↗'),
                      h('span', { className: 'ap-card-sub' },
                        h('span', { className: 'ap-legend' },
                          h('span', null, h('i', { className: 'ap-dot', style: { background: BLUE } }), '国内')),
                        h(SourceLink, { source: src.nev }))
                    ),
                    (data.salesSeries || []).some((point) => point.national)
                      ? h(ShareLines, { series: data.salesSeries || [] })
                      : h('div', { className: 'ap-empty' }, '所选月份没有销量数据，无法绘制渗透率。请切换到有销量的月份（2026-01 起）。')
                  ),


                  h('div', { className: 'ap-card' },
                    h('div', { className: 'ap-card-head' },
                      h('button', { type: 'button', className: 'ap-card-title ap-link', onClick: () => openMetric('policies') }, '政策工具结构 ↗'),
                      h('span', { className: 'ap-card-sub' }, '近 3 个月 · 每政策只计一个主工具'), h(SourceLink, { source: src.policies })
                    ),
                    h(HBars, { rows: toolRows })
                  ),
                  h('div', { className: 'ap-card' },
                    h('div', { className: 'ap-card-head' },
                      h('button', { type: 'button', className: 'ap-card-title ap-link', onClick: () => openMetric('brands') }, '品牌份额 TOP8 ↗'),
                      h('span', { className: 'ap-card-sub' }, '红色=同比下滑'), h(SourceLink, { source: src.brands })
                    ),
                    h(HBars, { rows: brandRows })
                  )
                ),
                  (() => {
                    const series = data.brandSeries
                    if (!series || !series.rows || series.rows.length === 0) return null
                    const rows = series.rows
                    // 默认选前 3 个品牌，用户可增减
                    const picks = brandPicks.length > 0 ? brandPicks : rows.slice(0, 3).map((row) => row.brand)
                    return h('div', { className: 'ap-card', style: { gridColumn: '1 / -1' } },
                      h('div', { className: 'ap-card-head' },
                        h('span', { className: 'ap-card-title' }, '多品牌零售对比'),
                        h('span', { className: 'ap-card-sub' }, '近 ' + series.months.length + ' 个月 · 同一张图对比不同品牌')),
                      h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 8 } },
                        rows.map((row) => {
                          const active = picks.includes(row.brand)
                          return h('button', {
                            key: row.brand,
                            type: 'button',
                            className: 'ap-tag',
                            'data-tone': active ? 'up' : undefined,
                            style: { cursor: 'pointer', border: active ? undefined : '1px solid rgba(120,180,255,.2)' },
                            onClick: () => setBrandPicks(active ? picks.filter((item) => item !== row.brand) : [...picks, row.brand])
                          }, row.brand)
                        })),
                      h(MultiBrandChart, { months: series.months, rows, selected: picks }),
                      h('div', { style: { fontSize: 9.5, color: '#6f88ab', marginTop: 6, lineHeight: 1.6 } },
                        '按品牌月度零售量绘制；点上方品牌标签可增删，最多同时对比 8 个品牌。数据源：懂车帝零售榜。'))
                  })(),


                h(MarketCard, { market: data.market, source: src.market }),

                (() => {
                  const layers = analysis && analysis.layers ? analysis.layers : null
                  if (!layers) return null
                  const groups = [
                    { key: 'macro', label: '宏观', sub: (layers.macro && layers.macro.object) || '总量与政策环境', question: (layers.macro && layers.macro.question) || '', metrics: (layers.macro && layers.macro.metrics) || '', rows: (layers.macro && layers.macro.findings) || [] },
                    { key: 'meso', label: '中观', sub: (layers.meso && layers.meso.object) || '产业与市场结构', question: (layers.meso && layers.meso.question) || '', metrics: (layers.meso && layers.meso.metrics) || '', rows: (layers.meso && layers.meso.findings) || [] },
                    { key: 'micro', label: '微观', sub: (layers.micro && layers.micro.object) || '企业与条款', question: (layers.micro && layers.micro.question) || '', metrics: (layers.micro && layers.micro.metrics) || '', rows: (layers.micro && layers.micro.findings) || [] }
                  ]
                  const total = groups.reduce((sum, group) => sum + group.rows.length, 0)
                  if (total === 0) return null

                  const renderRow = (row) =>
                    h('div', { key: row.id, style: { fontSize: 10.5, color: '#9db4d6', lineHeight: 1.65 } },
                      h('span', { style: { color: '#67e8f9', marginRight: 4 } }, row.id + ' '),
                      row.text,
                      h('div', { style: { display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 3 } },
                        (row.evidence || []).slice(0, 4).map((evidence) =>
                          String(evidence).startsWith('P-')
                            ? h('button', {
                              key: evidence, type: 'button', className: 'ap-tag ap-mono',
                              style: { border: 0, cursor: 'pointer' }, title: '打开该政策',
                              onClick: () => openPolicy(evidence)
                            }, evidence.replace('P-', ''))
                            : h('span', { key: evidence, className: 'ap-tag ap-mono', title: '数据证据' }, evidence.replace('D-', ''))),
                        h('span', {
                          className: 'ap-tag',
                          'data-tone': row.confidence === 'high' ? 'up' : row.confidence === 'low' ? 'down' : undefined
                        }, row.confidence === 'high' ? '高置信' : row.confidence === 'low' ? '低置信' : '中置信')))

                  const renderGroup = (group) =>
                    h('div', {
                      key: group.key,
                      style: {
                        minWidth: 0, background: 'rgba(96,165,250,.05)',
                        border: '1px solid rgba(120,180,255,.12)', borderRadius: 8, padding: '8px 9px'
                      }
                    },
                      h('div', { style: { display: 'flex', alignItems: 'baseline', gap: 6, marginBottom: 3 } },
                        h('span', { style: { fontSize: 12, fontWeight: 700, color: '#eaf6ff' } }, group.label),
                        h('span', { style: { fontSize: 9.5, color: '#6f88ab' } }, group.sub),
                        h('span', { className: 'ap-tag ap-mono', style: { marginLeft: 'auto' } }, group.rows.length + ' 条')),
                      group.question
                        ? h('div', { style: { fontSize: 9.5, color: '#7c9bc4', lineHeight: 1.55, marginBottom: 5 }, title: group.metrics ? '指标口径：' + group.metrics : undefined },
                          group.question)
                        : null,
                      group.rows.length === 0
                        ? h('div', { style: { fontSize: 10.5, color: '#5d7593' } }, '本期无结论')
                        : h('div', { style: { display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 240, overflowY: 'auto', paddingRight: 2 } },
                          group.rows.map(renderRow)))

                  return h('div', { className: 'ap-card' },
                    h('div', { className: 'ap-card-head' },
                      h('span', { className: 'ap-card-title' }, '三层分析 · 按分析对象分层'),
                      h('span', { className: 'ap-card-sub' }, total + ' 条结论 · 每条可追溯到证据')),
                    h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 } },
                      groups.map(renderGroup)),
                    h('div', { style: { fontSize: 9.5, color: '#6f88ab', marginTop: 6, lineHeight: 1.6 } },
                      '宏观=总量与政策环境，中观=产业与市场结构，微观=企业与条款；行政层级不作为分层依据。点证据编号可穿透到原文或数据来源；结论由规则引擎生成，不含模型推断。')
                  )
                })(),


                                h('div', { className: 'ap-card ap-overseas-entry' },
                  h('div', { className: 'ap-card-head' },
                    h('span', { className: 'ap-card-title' }, '海外市场'),
                    h('span', { className: 'ap-card-sub' }, '地图 · 关税 · 产能 · 销量 · 全球口径')),
                  h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' } },
                    h('span', { style: { fontSize: 10.5, color: '#8aa0c0' } },
                      ((data.overseasSales && (data.overseasSales.markets || []).length) || 0) + ' 个市场 · ' +
                      ((data.overseas && (data.overseas.tariffs || []).length) || 0) + ' 个关税口径 · ' +
                      ((data.overseasFactories && (data.overseasFactories.factories || []).length) || 0) + ' 处海外工厂'),
                    h('button', {
                      type: 'button', className: 'ap-ctl',
                      style: { marginLeft: 'auto', borderColor: 'rgba(34,211,238,.45)', color: '#67e8f9' },
                      onClick: () => setView({ kind: 'overseasPage' })
                    }, '打开海外市场 ↗'))),

                (() => {
                  const financials = data.financials || {}
                  const list = Object.values(financials).filter((company) => (company.periods || []).length > 0)
                  if (list.length === 0) return null
                  const unitOf = (company) => (company.currency === 'HKD' ? '亿港元' : '亿元')
                  return h('div', { className: 'ap-card' },
                    h('div', { className: 'ap-card-head' },
                      h('span', { className: 'ap-card-title' }, '主要上市车企 · 最新报告期业绩'),
                      h('span', { className: 'ap-card-sub' }, list.length + ' 家 · 东方财富数据中心')
                    ),
                    h('div', { style: { maxHeight: 320, overflowY: 'auto' } },
                      h('table', { className: 'ap-tbl' },
                        h('thead', null,
                          h('tr', null,
                  h('th', null, '公司'), h('th', { className: 'ap-num' }, '报告期'), h('th', { className: 'ap-num' }, '营业收入'),
                  h('th', { className: 'ap-num' }, '净利润'), h('th', { className: 'ap-num' }, '毛利率'), h('th', { className: 'ap-num' }, 'ROE'))),
                        h('tbody', null,
                          list.map((company) => {
                            const latest = company.periods[0]
                            const unit = unitOf(company)
                            const profitPositive = (latest.netProfit ?? 0) >= 0
                            return h('tr', { key: company.code },
                              h('td', null,
                                h('div', null, company.name,
                                  h('span', { style: { color: '#4b6079', marginLeft: 6, fontSize: 9.5 }, className: 'ap-mono' },
                                    company.code + (company.market === 'HK' ? ' ·HK' : ''))),
                                (() => {
                                  const forecast = (company.forecasts || [])[0]
                                  const rating = company.ratings && company.ratings.breakdown?.[0]
                                  const consensus = company.consensus
                                  const target = company.ratings && company.ratings.targetPrice
                                  const pdf = (company.reports || [])[0]
                                  if (!forecast && !rating && !consensus && !pdf) return null
                                  return h('div', { style: { marginTop: 2, display: 'flex', gap: 4, flexWrap: 'wrap' } },
                                    forecast
                                      ? h('span', {
                                        className: 'ap-tag',
                                        'data-tone': /预增|扭亏|续盈/.test(forecast.type) ? 'up' : /预减|首亏|续亏/.test(forecast.type) ? 'down' : undefined,
                                        title: forecast.content || ''
                                      }, '预告 ' + forecast.type)
                                      : null,
                                    rating
                                      ? h('span', { className: 'ap-tag', title: '近 ' + (company.ratings.windowDays ?? 180) + ' 天研报评级分布' },
                                        rating.name + '×' + rating.count)
                                      : null,
                                    consensus
                                      ? h('span', { className: 'ap-tag ap-mono', title: '一致预期：' + (consensus.years || []).map((item) => item.year + item.mark + ' ' + Number(item.eps).toFixed(2)).join(' / ') },
                                        '预期 ' + consensus.ratingOrgNum + '家')
                                      : null,
                                    target
                                      ? h('span', { className: 'ap-tag ap-mono', title: '目标价中位数（' + target.count + ' 份研报）' },
                                        '目标 ' + target.median)
                                      : null,
                                    pdf
                                      ? h('a', {
                                        className: 'ap-quote-link', style: { fontSize: 9.5 },
                                        href: pdf.pdfUrl, target: '_blank', rel: 'noopener noreferrer',
                                        title: pdf.title + '（巨潮资讯 PDF）'
                                      }, '季报PDF ↗')
                                      : null)
                                })()),
                              h('td', { className: 'ap-mono', style: { fontSize: 10 } }, latest.reportDate.slice(0, 7) + ' ' + latest.reportType),
                              h('td', { className: 'ap-mono' }, (latest.revenue / 1e8).toFixed(1) + ' ' + unit),
                              h('td', { className: 'ap-mono ' + (profitPositive ? 'ap-num-up' : 'ap-num-down') },
                                latest.netProfit === null ? '—' : (latest.netProfit / 1e8).toFixed(1) + ' ' + unit),
                              h('td', { className: 'ap-mono' }, latest.grossMargin === null || latest.grossMargin === undefined ? '—' : fixed(latest.grossMargin, 1) + '%'),
                              h('td', { className: 'ap-mono' }, latest.roe === null || latest.roe === undefined ? '—' : fixed(latest.roe, 1) + '%'))
                          }))
                      )),
                    h('div', { style: { fontSize: 9.5, color: '#6f88ab', marginTop: 6, lineHeight: 1.6 } },
                      'A 股为营业总收入与归母净利润，港股为营业额与股东应占溢利；各自本币，不做汇率折算。'))
                })(),

                (() => {
                  const rows = data.linkage || []
                  if (rows.length === 0) return null
                  const peak = rows.reduce((best, row) => (row.policyCount > (best?.policyCount ?? 0) ? row : best), null)
                  return h('div', { className: 'ap-card' },
                    h('div', { className: 'ap-card-head' },
                      h('span', { className: 'ap-card-title' }, '政策与财报 · 季度对照'),
                      h('span', { className: 'ap-card-sub' },
                        '样本 A 股 5 家 · 只做同向观察，不做因果归因')),
                    h('table', { className: 'ap-tbl' },
                      h('thead', null,
                        h('tr', null,
                          h('th', null, '季度'), h('th', { className: 'ap-num' }, '政策条数'), h('th', { className: 'ap-num' }, '季度 PSI'),
                          h('th', { className: 'ap-num' }, '平均毛利率'), h('th', { className: 'ap-num' }, '平均营收同比'))),
                      h('tbody', null,
                        rows.map((row) =>
                          h('tr', { key: row.quarter, 'data-focus': peak && row.quarter === peak.quarter ? 'true' : 'false' },
                            h('td', { className: 'ap-mono' }, row.quarter + (peak && row.quarter === peak.quarter ? ' ●' : '')),
                            h('td', { className: 'ap-mono' }, row.policyCount + ' 条'),
                            h('td', { className: 'ap-mono' }, fixed(row.psi, 1)),
                            h('td', { className: 'ap-mono' }, row.avgGrossMargin === null ? '—' : fixed(row.avgGrossMargin, 1) + '%'),
                            h('td', { className: 'ap-mono ' + (row.avgRevenueGrowth === null ? '' : row.avgRevenueGrowth >= 0 ? 'ap-num-up' : 'ap-num-down') },
                              row.avgRevenueGrowth === null ? '—' : signed(row.avgRevenueGrowth) + '%'))))
                    ),
                    h('div', { style: { fontSize: 9.5, color: '#6f88ab', marginTop: 6, lineHeight: 1.6 } },
                      '● 表示样本期内政策最密集的季度。政策按月计、财报按季计，两者只做同向对照；毛利率与营收同比为 A 股 5 家整车企业均值。'))
                })(),

                h('div', { className: 'ap-grid' },
                  h('div', { className: 'ap-card' },
                    h('div', { className: 'ap-card-head' },
                      h('span', { className: 'ap-card-title' }, '条款证据 · 原文定位'),
                      h('span', { className: 'ap-card-sub' }, '只摘录真实正文，不生成弹性')
                    ),
                    clauses.length === 0
                      ? h('div', { className: 'ap-empty' }, '本期无条款级标注。')
                      : h('div', { className: 'ap-clauses', style: { maxHeight: 340, overflowY: 'auto', paddingRight: 4 } },
                        clauseGroups.map((group) => {
                          const best = group.best ? group.best.clause : group.items[0]
                          const tone = DIRECTION[best.direction] || DIRECTION.neutral
                          const key = group.policyId
                          const isOpen = openClause === key
                          const merged = group.items.length > 1
                            ? group.items.map((item, index) => (index + 1) + '. ' + item.clauseText).join('\n')
                            : best.clauseText
                          const preview = group.items.length > 1
                            ? best.clauseText + '（本政策另有 ' + (group.items.length - 1) + ' 条同类条款）'
                            : best.clauseText
                          return h('div', { className: 'ap-clause', key },
                            h('span', { className: 'ap-tag', 'data-tone': tone.tone }, tone.label),
                            h('div', { style: { minWidth: 0 } },
                              h('button', {
                                type: 'button', className: 'ap-clause-policy ap-link', title: group.policyTitle,
                                style: { border: 0, background: 'transparent', padding: 0, font: 'inherit' },
                                onClick: () => openPolicy(group.policyId)
                              }, group.policyTitle),
                              h('div', {
                                className: 'ap-clause-text',
                                'data-open': isOpen ? 'true' : 'false',
                                title: '点击展开/收起本政策的全部条款',
                                onClick: () => setOpenClause((prev) => (prev === key ? null : key))
                              }, isOpen ? merged : preview),
                              h('div', {
                                style: { fontSize: 9.5, color: '#7fd7f5', marginTop: 3, lineHeight: 1.6 },
                                title: '按条款原文措辞与作用对象生成的规则解读，不是模型推断'
                              },
                                '解读：' +
                                (tone.tone === 'up' ? '对「' + group.target + '」形成正向支持'
                                  : tone.tone === 'down' ? '对「' + group.target + '」形成约束'
                                    : '对「' + group.target + '」的影响需结合实施口径判断') +
                                (best.magnitude >= 2 ? '；条款含明确量化指标，落地可追踪' : '；条款未量化，力度取决于后续执行') +
                                '（' + (group.items.length > 1 ? '合并 ' + group.items.length + ' 条，第 ' + group.items.map((item) => item.paragraph).join('、') + ' 段' : '第 ' + best.paragraph + ' 段') + '）')),
                            h('a', {
                              className: 'ap-quote-link', href: group.sourceUrl,
                              target: '_blank', rel: 'noopener noreferrer',
                              title: '打开官方原文'
                            }, '原文 ↗')
                          )
                        })
                      )
                  ),
                  h('div', { className: 'ap-card' },
                    h('div', { className: 'ap-card-head' },
                      h('button', { type: 'button', className: 'ap-card-title ap-link', onClick: () => openMetric('policies') }, '国内政策全库'),
                      h('span', { className: 'ap-card-sub' },
                        (data.libraryList || []).length + ' 条 · 本期 ' + (analysis.evidenceIndex || []).length + ' 条')
                    ),
                    h('input', {
                      type: 'search',
                      value: policyQuery,
                      placeholder: '搜索标题 / 发文机构 / 工具…',
                      onChange: (event) => setPolicyQuery(event.target.value),
                      style: {
                        width: '100%', height: 28, marginBottom: 6, padding: '0 8px',
                        fontSize: 11.5, color: 'inherit', background: 'rgba(148,190,255,.06)',
                        border: '1px solid rgba(120,180,255,.16)', borderRadius: 7
                      }
                    }),
                    h('div', { style: { display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 6 } },
                      [['all', '全部']].concat((data.libraryYears || []).map((year) => [year, year])).map(([value, label]) => {
                        const count = value === 'all'
                          ? (data.libraryList || []).length
                          : (data.libraryList || []).filter((policy) => String(policy.publishDate).startsWith(value)).length
                        return h('button', {
                          key: value, type: 'button', className: 'ap-ctl',
                          'data-on': libraryYear === value ? 'true' : 'false',
                          onClick: () => setLibraryYear(value)
                        }, label + ' ' + count)
                      })),
                    (() => {
                      const query = policyQuery.trim().toLowerCase()
                      const visible = (data.libraryList || [])
                        .filter((policy) => libraryYear === 'all' || String(policy.publishDate).startsWith(libraryYear))
                        .filter((policy) => {
                          if (!query) return true
                          const haystack = [policy.title, policy.issuer, (policy.tools || []).join(' ')].join(' ').toLowerCase()
                          return haystack.includes(query)
                        })
                      if (visible.length === 0) {
                        return h('div', { className: 'ap-empty' },
                          query ? '没有匹配「' + policyQuery + '」的政策，清空搜索试试。' : '该年份没有政策。')
                      }
                      return h('div', { className: 'ap-clauses', style: { maxHeight: 420, overflowY: 'auto', paddingRight: 4 } },
                        visible.map((policy) =>
                          h('div', { className: 'ap-clause', key: policy.id },
                            h('div', { style: { display: 'flex', flexDirection: 'column', gap: 3, alignItems: 'flex-start' } },
                              h('span', { className: 'ap-tag' }, policy.levelName),
                              policy.direction === 'positive'
                                ? h('span', { className: 'ap-tag', 'data-tone': 'up', title: '按正文措辞判定的方向' }, '利好')
                                : policy.direction === 'negative'
                                  ? h('span', { className: 'ap-tag', 'data-tone': 'down', title: '按正文措辞判定的方向' }, '约束')
                                  : null),
                            h('div', { style: { minWidth: 0 } },
                              h('button', {
                                type: 'button', className: 'ap-clause-policy ap-link', title: policy.title,
                                onClick: () => openPolicy(policy.id)
                              }, displayPolicyTitle(policy.title)),
                              h('div', { className: 'ap-clause-text' },
                                policy.publishDate + ' · ' + (policy.issuer || '未标注机构') +
                                (policy.tools && policy.tools.length ? ' · ' + policy.tools.join('/') : ''))),
                            h('a', { className: 'ap-quote-link', href: policy.sourceUrl, target: '_blank', rel: 'noopener noreferrer' }, '原文 ↗')
                          ))
                      )
                    })()
                  )
                ),

                analysis && analysis.gaps && analysis.gaps.length
                  ? h('div', { className: 'ap-card' },
                    h('div', { className: 'ap-card-head' },
                      h('span', { className: 'ap-card-title' }, '数据缺口'),
                      h('span', { className: 'ap-card-sub' }, analysis.gaps.length + ' 项')
                    ),
                    analysis.gaps.map((gap, index) =>
                      h('div', { key: index, style: { fontSize: 10.5, color: '#8aa0c0', padding: '2px 0' } }, '· ' + gap)))
                  : null
              )
              : null
          ),

          h('div', { className: 'ap-foot' },
            h('span', null, 'MODE ' + (data ? data.dataset.mode : '—')),
            h('span', null, '·'),
            h('span', null, 'LIB ' + (data ? data.library.total : '—') + ' 条'),
            h('span', null, '·'),
            h('span', null, 'ENGINE evidence-v2'),
            h('span', null, '·'),
            h('span', null, data && data.market ? 'QUOTE ' + (data.market.degraded ? 'cache' : 'eastmoney') : 'QUOTE —'),
            h('span', null, '·'),
            h('span', null, 'SALES ' + (data && data.dataset.salesMode === 'live' ? 'dongchedi' : 'unavailable')),
            h('span', null, '·'),
            h('span', {
              title: (data && data.sourceHealth ? data.sourceHealth : []).map((item) => `${item.name}: ${item.verdict}`).join('\n') || '未做源健康检查'
            }, 'SRC ' + (data && data.sourceHealth
              ? data.sourceHealth.filter((item) => item.verdict === 'live').length + '/' + data.sourceHealth.length
              : '—')),
            h('div', { className: 'ap-grow' }),
            h('span', null, syncedAt ? 'SYNC ' + new Date(syncedAt).toLocaleTimeString('zh-CN', { hour12: false }) : 'SYNC —'),
            h('span', null, '·'),
            h('span', null, '拖动标题移动 · 双击复位 · Esc 关闭')
          )
        )
      )
    }

    function levelCount(counts, level) {
      if (!counts || !counts.byLevel) return 0
      const hit = counts.byLevel.find((item) => Number(item.level) === Number(level))
      return hit ? hit.count : 0
    }

    // ── 入口 ──────────────────────────────────────────────────────────

    class Boundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { error: '' }
      }
      static getDerivedStateFromError(error) {
        return { error: String((error && error.message) || error) }
      }
      render() {
        if (this.state.error) {
          return h('div', { className: 'ap-layer' },
            h('div', { className: 'ap-shell', style: { height: 'auto', padding: 18 } },
              h('div', { className: 'ap-empty ap-error' }, '面板渲染出错：' + this.state.error)))
        }
        return this.props.children
      }
    }

    const GuardedPanel = () => h(Boundary, null, h(Panel))

    function apply(ctx) {
      ctx.effect(function () {
        const style = document.createElement('style')
        style.setAttribute('data-auto-policy', 'panel')
        style.textContent = CSS
        document.head.appendChild(style)
        return function () {
          if (style.parentNode) style.parentNode.removeChild(style)
        }
      }, 'auto-policy: panel styles')

      ctx.effect(function () {
        return ctx.slots.inject('sidebar.footer.action', function () {
          return ctx.slots.register(
            { name: 'sidebar.footer.action', id: 'auto-policy', order: 20, label: '汽车产业研究台' },
            SidebarEntry
          )
        })
      }, 'auto-policy: sidebar entry')

      ctx.effect(function () {
        return ctx.slots.inject('shell.overlay', function () {
          return ctx.slots.register(
            { name: 'shell.overlay', id: 'auto-policy-panel', order: 40, label: '汽车产业研究台' },
            GuardedPanel
          )
        })
      }, 'auto-policy: overlay panel')
    }

    return { inject: ['slots'], apply }
  }
})