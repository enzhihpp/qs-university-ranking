import React, { useState } from 'react'
import paths from './map.json'
import { groups } from './model.js'

const blues = ['#b9ddeb', '#83c5dc', '#469eca', '#2378af', '#15518c', '#103560']
export function World({ data, choose }) {
  const [hover, set] = useState('')
  const lookup = new Map(data.map((d) => [d.name, d]))
  const color = (n) => blues[[1, 10, 50, 100, 500, 1000].filter((x) => n >= x).length - 1]
  const active = lookup.get(hover) ?? data[0]
  return (
    <div className="qs-world" data-reviewed-rows="">
      <div className="qs-key" aria-live="polite">
        {active && (
          <>
            <b>{active.name}</b>
            <span>{active.count.toLocaleString()} 个席位</span>
            <span>{active.schools} 所高校</span>
            <span>前 50 占 {active.top50} 席</span>
          </>
        )}
      </div>
      <svg viewBox="0 0 900 405" aria-label="上榜席位分布，选择国家或地区可筛选全页" role="group">
        {paths.map(([k, d], i) => {
          const row = lookup.get(k)
          return (
            <path
              key={i}
              d={d ?? ''}
              fillRule="evenodd"
              fill={row ? (hover === k ? '#e9954b' : color(row.count)) : 'var(--qs-blank)'}
              stroke="var(--surface)"
              strokeWidth=".8"
              {...(row
                ? {
                    tabIndex: 0,
                    role: 'button',
                    'aria-label': k + ' ' + row.count + ' 席',
                    onFocus: () => set(k ?? ''),
                    onBlur: () => set(''),
                    onMouseEnter: () => set(k ?? ''),
                    onMouseLeave: () => set(''),
                    onClick: () => choose(k),
                    onKeyDown: (e) => {
                      if (['Enter', ' '].includes(e.key)) {
                        e.preventDefault()
                        choose(k)
                      }
                    },
                  }
                : {})}
            />
          )
        })}
      </svg>
      <div className="qs-key qs-legend">
        <span>上榜席位</span>
        {['1', '10', '50', '100', '500', '1,000'].map((v, i) => (
          <span key={v}>
            <i style={{ background: blues[i] }} />
            {v}+
          </span>
        ))}
        <span>
          <i style={{ background: 'var(--qs-blank)' }} />
          无记录
        </span>
      </div>
    </div>
  )
}
export function RankMatrix({ rows, names }) {
  const bySubject = groups(rows, 'subject')
  const subjects = [...bySubject].map(([subject, list]) => ({
    subject,
    area: list[0].area,
    dict: new Map(list.map((r) => [r.school, r.rank])),
  }))
  const tones = ['#134c78', '#217cac', '#a6d7ea', '#d8ebf4', '#eef4f8']
  return (
    <div data-reviewed-rows="">
      <div className="qs-key qs-legend">
        {['前 10', '11–20', '21–50', '51–100', '101 及以后'].map((v, i) => (
          <span key={v}>
            <i style={{ background: tones[i] }} />
            {v}
          </span>
        ))}
        <span>— 当前范围无记录　= 并列</span>
      </div>
      <div className="qs-scroll">
        <table className="qs-grid">
          <thead>
            <tr>
              <th>学科</th>
              {names.map((n) => (
                <th key={n}>{n}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {subjects.map(({ subject, area, dict }, i) => (
              <React.Fragment key={subject}>
                {subjects[i - 1]?.area !== area && (
                  <tr>
                    <th className="qs-area" colSpan={names.length + 1}>
                      {area}
                    </th>
                  </tr>
                )}
                <tr>
                  <th>{subject}</th>
                  {names.map((n) => {
                    const v = dict.get(n)
                    const pos = parseInt(v, 10)
                    const j = [10, 20, 50, 100].filter((t) => pos > t).length
                    return (
                      <td
                        key={n}
                        style={v ? { background: tones[j], color: j < 2 ? 'white' : '#153651' } : {}}
                      >
                        {v ?? '—'}
                      </td>
                    )
                  })}
                </tr>
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
const palette = ['#277ec3', '#ed8f46', '#059b92', '#9b69c4', '#cc5877', '#789c3b', '#8393ab']
export function Bubbles({ data }) {
  const [focus, set] = useState('')
  const regions = ['美国', '英国', '中国内地', '澳大利亚', '加拿大', '日本']
  const key = (d) => (regions.includes(d.country) ? regions.indexOf(d.country) : 6)
  const active = data.find((d) => d.name === focus) ?? data[0]
  const xmax = Math.max(5, ...data.map((d) => d.count)),
    ymax = Math.max(5, ...data.map((d) => d.top10))
  const step = (n) => (n > 20 ? 10 : n > 10 ? 5 : n > 5 ? 2 : 1)
  const ticks = (n) => Array.from({ length: Math.floor(n / step(n)) + 1 }, (_, i) => i * step(n))
  const points = [...data].reverse()
  return (
    <div data-reviewed-rows="">
      <div className="qs-key">
        <b>{active?.name}</b>
        {active && (
          <span>
            {active.country} · 上榜 {active.count} 科，前 50 有 {active.top50} 科，前 10 有 {active.top10} 科
          </span>
        )}
      </div>
      <div className="qs-plot">
        <svg
          viewBox="0 0 760 375"
          role="group"
          aria-label="横轴为上榜学科数，纵轴为前十学科数，气泡面积为前五十学科数"
        >
          {ticks(ymax).map((v) => (
            <g key={v} transform={'translate(0 ' + (323 - (278 * v) / ymax) + ')'}>
              <path d="M48 0H730" stroke="currentColor" opacity=".13" />
              <text x="36" y="4" textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          {ticks(xmax).map((v) => (
            <text key={v} x={48 + (660 * v) / xmax} y="348" textAnchor="middle">
              {v}
            </text>
          ))}
          <text x="16" y="18">
            前 10 学科数
          </text>
          <text x="730" y="370" textAnchor="end">
            上榜学科数
          </text>
          {points.map((d) => (
            <circle
              key={d.name}
              tabIndex={0}
              onFocus={() => set(d.name)}
              onMouseEnter={() => set(d.name)}
              aria-label={
                d.name + ' 上榜 ' + d.count + ' 科，前十 ' + d.top10 + ' 科，前五十 ' + d.top50 + ' 科'
              }
              cx={48 + (660 * d.count) / xmax}
              cy={323 - (278 * d.top10) / ymax}
              r={d.top50 ? Math.sqrt(d.top50) * 2.9 : 2.5}
              fill={palette[key(d)]}
              fillOpacity={d.name === focus ? 1 : 0.63}
              stroke={d.name === focus ? 'currentColor' : 'var(--surface)'}
              strokeWidth={d.name === focus ? 2 : 0.8}
            />
          ))}
        </svg>
      </div>
      <div className="qs-key qs-legend">
        {[...regions, '其他'].map(
          (r, i) =>
            data.some((d) => key(d) === i) && (
              <span key={r}>
                <i style={{ background: palette[i] }} />
                {r}
              </span>
            ),
        )}
        <span>气泡面积表示前 50 学科数，零值用小点标记</span>
      </div>
    </div>
  )
}
export function Dumbbell({ rows, left, right, a, b, max = 100 }) {
  return (
    <div data-reviewed-rows="">
      <div className="qs-key qs-legend">
        <span>
          <i style={{ background: palette[0] }} />
          {left}
        </span>
        <span>
          <i style={{ background: palette[1] }} />
          {right}
        </span>
      </div>
      {rows.map((r, i) => (
        <div className="qs-dumb" key={i}>
          <span>{r.name}</span>
          <b>{r[a]}</b>
          <div>
            <em style={{ left: (r[a] * 100) / max + '%' }} />
            <i
              style={{
                left: (Math.min(r[a], r[b]) * 100) / max + '%',
                width: (Math.abs(r[a] - r[b]) * 100) / max + '%',
              }}
            />
            <em style={{ left: (r[b] * 100) / max + '%' }} />
          </div>
          <b>{r[b]}</b>
        </div>
      ))}
    </div>
  )
}
export function Slopes({ rows }) {
  const active = rows.slice(0, 8)
  return (
    <div data-reviewed-rows="">
      <div className="qs-key qs-legend">上升幅度前 {active.length} 所 · 两侧刻度均为第 1 至 50 名</div>
      <div className="qs-plot">
        <svg viewBox="0 0 330 350">
          {[1, 10, 20, 30, 40, 50].map((n) => (
            <g key={n} transform={'translate(0 ' + (30 + n * 5.7) + ')'}>
              <text x="20" y="4">
                {n}
              </text>
              <path d="M45 0H300" stroke="currentColor" opacity=".12" />
            </g>
          ))}
          <text x="48" y="18">
            2017
          </text>
          <text x="266" y="18">
            2018
          </text>
          {active.map((r, i) => (
            <g key={r.school} stroke={palette[i % 7]} strokeWidth="2">
              <line x1="60" x2="282" y1={30 + 5.7 * parseInt(r.previous)} y2={30 + 5.7 * parseInt(r.rank)} />
              <circle cx="60" cy={30 + 5.7 * parseInt(r.previous)} r="3" />
              <circle cx="282" cy={30 + 5.7 * parseInt(r.rank)} r="3" />
            </g>
          ))}
        </svg>
      </div>
      {active.map((r, i) => (
        <div className="qs-slope-key" key={r.school}>
          <i style={{ background: palette[i % 7] }} />
          <span>{r.school}</span>
          <b>
            {r.previous} → {r.rank}
          </b>
        </div>
      ))}
    </div>
  )
}
