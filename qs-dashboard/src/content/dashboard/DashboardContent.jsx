import React from 'react'
import {
  DataComponent,
  DataTable,
  Dropdown,
  EvidenceChart,
  Filters,
  MetricCard,
  Slider,
  SortableRegion,
  SortableItem,
  useDashboardTabs,
  useDataApp,
} from '../../data-app-public.jsx'
import {
  groups,
  unique,
  within,
  exact,
  summary,
  weights,
  simulate,
  labels,
  fields,
  pearson,
  median,
  changes,
} from './model.js'
import { World, RankMatrix, Bubbles, Dumbbell, Slopes } from './Visuals.jsx'

const common = ['area', 'subject', 'country', 'band', 'school']
const tabs = [
  { id: 'dashboard', label: '全球全景', filterIds: common },
  { id: 'schools', label: '名校格局', filterIds: common },
  { id: 'china', label: '中国内地高校', filterIds: ['area', 'subject', 'band'] },
  {
    id: 'compare',
    label: '高校对比',
    focusFields: ['detail'],
    filterIds: ['area', 'subject', 'band', 'school'],
    defaultFilters: { school: ['北京大学', '清华大学', '复旦大学', '上海交通大学', '浙江大学'] },
  },
  { id: 'scores', label: '声誉与科研', focusFields: ['detail'], filterIds: ['country', 'band'] },
  { id: 'model', label: '排名变化与模拟', focusFields: ['detail'], filterIds: [] },
]
const fmt = (n) => n.toLocaleString('zh-CN')
const col = (field, label) => ({ field, label })
const schoolCols = [
  col('name', '高校'),
  col('country', '国家或地区'),
  col('count', '上榜学科'),
  col('top10', '前 10'),
  col('top20', '前 20'),
  col('top50', '前 50'),
]
const scores = fields.map((k, i) => col(k, labels[i]))
const rawCols = [
  col('school', '高校'),
  col('country', '国家或地区'),
  col('subject', '学科'),
  col('rank', '2018 名次'),
  col('previous', '2017 名次'),
  ...scores,
  col('score', '公布总分'),
]
const bar = (x, y) => ({
  type: 'horizontalBar',
  x,
  y,
  showValues: true,
  showXAxisLabel: false,
  showYAxisLabel: false,
  colors: { [y]: '#247eac' },
})
function metric(id, title, n, rs, desc = '') {
  return {
    id,
    title,
    kind: 'metric',
    span: 3,
    child: (
      <MetricCard
        id={id}
        queryId="qs"
        title={title}
        value={fmt(n)}
        sourceRows={rs}
        displayRows={[{ [title]: n }]}
        description={desc}
      />
    ),
  }
}
function block(
  id,
  title,
  span,
  rs,
  display,
  child,
  description = '',
  controls = /** @type {React.ReactNode} */ (null),
) {
  return {
    id,
    title,
    kind: 'table',
    span,
    child: (
      <DataComponent
        variant="card"
        id={id}
        title={title}
        queryId="qs"
        kind="table"
        sourceRows={rs}
        displayRows={display}
        description={description}
        headerControls={controls}
      >
        {child}
      </DataComponent>
    ),
  }
}
function table(id, title, rs, rows, cols, span = 12, note = '') {
  return block(
    id,
    title,
    span,
    rs,
    rows,
    <>
      <DataTable rows={rows} columns={cols} />
      {note && <p className="qs-note">{note}</p>}
    </>,
  )
}
function chart(id, title, span, rs, rows, spec, height = 310, caption = '') {
  return {
    id,
    title,
    kind: 'chart',
    span,
    child: (
      <EvidenceChart
        variant="card"
        id={id}
        title={title}
        queryId="qs"
        spec={spec}
        rows={rows}
        sourceRows={rs}
        height={height}
      >
        {caption && <p className="qs-note">{caption}</p>}
      </EvidenceChart>
    ),
  }
}
function Layout({ id, lines }) {
  const rows = lines
    .filter((l) => l.length)
    .map((l) => ({
      id: id + '-' + l[0].id,
      items: l.map((b) => b.id),
      ...(l[0].kind === 'metric' ? { kind: 'metrics' } : {}),
    }))
  return (
    <SortableRegion
      id={'dashboard:' + id + ':canvas'}
      variant="canvas"
      spacing="standard"
      label="分析视图"
      columns={12}
      rows={rows}
    >
      {lines.flat().map((b) => (
        <SortableItem key={b.id} id={b.id} label={b.title} kind={b.kind} span={b.span}>
          {b.child}
        </SortableItem>
      ))}
    </SortableRegion>
  )
}
function overview(rs, setFilter) {
  const regions = summary(rs, 'country').sort((a, b) => b.count - a.count)
  const top = regions.slice(0, 10),
    leaders = top.map((d) => ({ 地区: d.name, 席位: d.count }))
  const areas = summary(rs, 'area')
    .sort((a, b) => b.count - a.count)
    .map((d) => ({ 领域: d.name, 席位: d.count }))
  const grid = top.flatMap((d) =>
    areas.map((a) => ({
      地区: d.name,
      领域: a.领域,
      席位: rs.filter((r) => r.area === a.领域 && r.country === d.name && within(r, 50)).length,
    })),
  )
  const short = rs.filter((r) => top.some((d) => d.name === r.country))
  return [
    [
      metric('countries', '国家或地区', regions.length, rs),
      metric('universities', '上榜高校', unique(rs, 'school').length, rs),
      metric('subjects', '细分学科', unique(rs, 'subject').length, rs),
      metric('places', '上榜席位', rs.length, rs, '一所学校在一个学科上榜，计为一个席位。'),
    ],
    [
      block(
        'world',
        '上榜席位分布',
        7,
        rs,
        regions,
        <World data={regions} choose={(k) => setFilter('country', k)} />,
        '按原表国家或地区划分，选择地图区域可筛选。底图来自 Natural Earth，world-atlas 2.0.2。',
      ),
      chart(
        'leading',
        '上榜席位最多的国家和地区',
        5,
        short,
        leaders,
        bar('地区', '席位'),
        335,
        top[0].name +
          '占当前席位的 ' +
          ((100 * top[0].count) / rs.length).toFixed(1) +
          '%，其余地区共 ' +
          fmt(rs.length - top[0].count) +
          ' 席。',
      ),
    ],
    [
      chart('areas', '各领域上榜席位', 5, rs, areas, bar('领域', '席位'), 330),
      chart(
        'regions',
        '各领域前 50 席位（上榜总数前十地区）',
        7,
        short,
        grid,
        { type: 'heatmap', x: '领域', series: '地区', y: '席位', reverseRows: true, showValues: true },
        330,
      ),
    ],
    [
      table('regional-table', '各地上榜规模与名次分布', rs, regions, [
        col('name', '国家或地区'),
        col('schools', '高校'),
        col('subjects', '学科'),
        col('count', '席位'),
        col('top10', '前 10 席位'),
        col('top20', '前 20 席位'),
        col('top50', '前 50 席位'),
      ]),
    ],
  ]
}
function matrix(id, title, rs, names) {
  const selected = rs.filter((r) => names.includes(r.school))
  return block(
    id,
    title,
    12,
    selected,
    selected,
    <RankMatrix rows={selected} names={names} />,
    '按名次分档，区间和并列沿用原表。只显示至少一所入选高校上榜的学科。',
  )
}
function schools(rs) {
  const data = summary(rs)
  const broad = [...data].sort((a, b) => b.count - a.count)
  const strong = [...data].sort((a, b) => b.top10 - a.top10 || b.top50 - a.top50).slice(0, 10)
  const names = data.slice(0, 8).map((d) => d.name)
  const top = strong.filter((d) => d.top10)
  return [
    [
      block(
        'bubbles',
        '上榜范围与前 10 学科数',
        top.length ? 7 : 12,
        rs,
        data,
        <Bubbles data={data} />,
        '每个气泡代表一所高校。相同坐标可能重叠，完整数据见下表。',
      ),
      ...(top.length
        ? [
            chart(
              'elite',
              '前 10 学科数领先的高校',
              5,
              rs.filter((r) => top.some((d) => d.name === r.school)),
              top.map((d) => ({ 高校: d.name, 学科数: d.top10 })),
              bar('高校', '学科数'),
              365,
            ),
          ]
        : []),
    ],
    [table('roster', '高校学科覆盖与前列名次', rs, broad, schoolCols)],
    [matrix('elite-matrix', '前 50 学科数领先高校的学科分布（最多 8 所）', rs, names)],
  ]
}
function china(rs) {
  const cn = rs.filter((r) => r.country === '中国内地')
  if (!cn.length) return []
  const data = summary(cn)
  const selected = data.slice(0, 8).map((d) => d.name)
  const leaders = data.filter((d) => d.top50).slice(0, 10)
  const areas = unique(rs, 'area')
  const region = areas.map((a) => ({
    领域: a,
    内地: cn.filter((r) => r.area === a && within(r, 50)).length,
    全球: rs.filter((r) => r.area === a && within(r, 50)).length,
  }))
  const benchmarks = [...groups(rs, 'subject')]
    .map(([subject, rows]) => {
      const best = rows
        .filter((r) => r.country === '中国内地')
        .sort((a, b) => parseInt(a.rank) - parseInt(b.rank))
      const world = rows.filter((r) => within(r, 50))
      return {
        subject,
        lead:
          best
            .filter((r) => r.rank === best[0]?.rank)
            .map((r) => r.school)
            .join('、') || '—',
        best: best[0]?.rank ?? '—',
        count: best.length,
        world: world.length,
        local: best.filter((r) => within(r, 50)).length,
        share: world.length
          ? Number(((100 * best.filter((r) => within(r, 50)).length) / world.length).toFixed(1))
          : null,
      }
    })
    .sort((a, b) => b.local - a.local || b.count - a.count)
  return [
    [
      metric('cn-unis', '内地上榜高校', data.length, cn),
      metric('cn-count', '内地上榜席位', cn.length, cn),
      metric('cn-fifty', '全球前 50 席位', cn.filter((r) => within(r, 50)).length, cn),
      metric('cn-ten', '全球前 10 席位', cn.filter((r) => within(r, 10)).length, cn),
    ],
    [
      ...(leaders.length
        ? [
            chart(
              'cn-best',
              '内地高校的前 50 学科数',
              6,
              cn.filter((r) => leaders.some((d) => d.name === r.school)),
              leaders.map((d) => ({ 高校: d.name, 学科数: d.top50 })),
              bar('高校', '学科数'),
              320,
            ),
          ]
        : []),
      ...(region.some((r) => r.全球)
        ? [
            chart(
              'cn-regions',
              '内地占全球前 50 席位的比例（%）',
              leaders.length ? 6 : 12,
              rs,
              region
                .filter((r) => r.全球)
                .map((r) => ({ 领域: r.领域, 占比: Number(((r.内地 / r.全球) * 100).toFixed(1)) })),
              bar('领域', '占比'),
              320,
              '分母为所选范围内各领域的全球前 50 席位，包含并列。',
            ),
          ]
        : [
            block(
              'cn-none',
              '前 50 席位占比',
              12,
              rs,
              [],
              <p className="qs-note">所选名次范围不含前 50 名。</p>,
            ),
          ]),
    ],
    [
      table(
        'cn-subject',
        '各学科的内地最佳名次与全球对照',
        rs,
        benchmarks,
        [
          col('subject', '学科'),
          col('lead', '内地最佳高校（含同档）'),
          col('best', '最佳名次'),
          col('count', '内地上榜数'),
          col('local', '内地前 50'),
          col('world', '全球前 50'),
          col('share', '内地占比 (%)'),
        ],
        12,
        '内地按原表 China 分组。最佳名次为当前筛选范围内的最高名次。',
      ),
    ],
    [matrix('cn-matrix', '内地前 50 学科数领先高校（最多 8 所）', cn, selected)],
    [
      table(
        'cn-roster',
        '内地高校完整列表',
        cn,
        data,
        schoolCols.filter((c) => c.field !== 'country'),
      ),
    ],
  ]
}
function compare(rs, picks, choice, setChoice) {
  const data = summary(rs)
  const names = picks?.length ? picks : data.slice(0, 6).map((d) => d.name)
  const scope = rs.filter((r) => names.includes(r.school))
  const pool = unique(scope, 'subject')
  const subject = pool.includes(choice) ? choice : pool[0]
  const detail = scope.filter((r) => r.subject === subject)
  const valid = detail.filter((r) => Number.isFinite(r.academic) && Number.isFinite(r.employer))
  const selector = (
    <div className="qs-picker">
      <Dropdown label="指标学科" choices={pool} value={subject} onChange={setChoice} />
    </div>
  )
  const compact = summary(scope)
  const common20 = [...groups(scope, 'subject')]
    .filter(([, rows]) => rows.filter((r) => within(r, 20)).length === names.length)
    .map(([s]) => s)
  return [
    [
      table(
        'comp-count',
        '各校进入全球前列的学科数',
        scope,
        compact,
        schoolCols,
        12,
        (picks?.length ? '' : '未指定高校时展示前 50 学科数领先的 6 所。') +
          (names.length > 1
            ? '所选高校共同进入前 20 的学科有 ' +
              common20.length +
              ' 个' +
              (common20.length ? '，包括' + common20.slice(0, 6).join('，') : '') +
              '。'
            : ''),
      ),
    ],
    [
      block(
        'comp-pairs',
        '声誉对比',
        12,
        detail,
        valid,
        <Dumbbell
          rows={valid.map((r) => ({ ...r, name: r.school }))}
          left="学术声誉"
          right="雇主声誉"
          a="academic"
          b="employer"
        />,
        '同一学科，统一使用 0 至 100 分。',
        selector,
      ),
    ],
    [matrix('comp-map', '所选高校的学科排名', scope, names)],
    [table('comp-detail', '学科评分明细', scope, scope, rawCols)],
  ]
}
function reputation(rs) {
  const a = median(rs.map((r) => r.academic)),
    e = median(rs.map((r) => r.employer))
  const active = fields.filter((f) => rs.some((r) => Number.isFinite(r[f])))
  const scatter = rs.map((r) => ({ name: r.school, 学术声誉: r.academic, 雇主声誉: r.employer }))
  const gaps = rs
    .map((r) => ({ ...r, gap: Number((r.employer - r.academic).toFixed(1)) }))
    .sort((x, y) => Math.abs(y.gap) - Math.abs(x.gap))
  const corr = active.flatMap((f) =>
    active.map((g) => ({
      横轴: labels[fields.indexOf(f)],
      纵轴: labels[fields.indexOf(g)],
      ...pearson(rs, f, g),
    })),
  )
  const dist = active.flatMap((f) =>
    rs.filter((r) => Number.isFinite(r[f])).map((r) => ({ 指标: labels[fields.indexOf(f)], 得分: r[f] })),
  )
  const science = rs
    .filter((r) => Number.isFinite(r.citations))
    .map((r) => ({ name: r.school, 学术声誉: r.academic, 篇均引用: r.citations }))
  const s = {
    type: 'scatter',
    x: '学术声誉',
    y: '雇主声誉',
    stackable: false,
    referenceLines: [
      { axis: 'x', value: a, label: '学术中位数' },
      { axis: 'y', value: e, label: '雇主中位数' },
    ],
  }
  return [
    [
      chart(
        'quadrants',
        '学术与雇主声誉分布',
        science.length ? 6 : 12,
        rs,
        scatter,
        s,
        350,
        '当前样本 ' +
          fmt(rs.length) +
          ' 所，学术声誉中位数 ' +
          Number(a?.toFixed(2)) +
          '，雇主声誉中位数 ' +
          Number(e?.toFixed(2)) +
          '。雇主声誉不代表就业率。',
      ),
      ...(science.length
        ? [
            chart(
              'research',
              '学术声誉与篇均引用得分',
              6,
              rs.filter((r) => Number.isFinite(r.citations)),
              science,
              { type: 'scatter', x: '学术声誉', y: '篇均引用', stackable: false },
              350,
              '仅包含有篇均引用得分的 ' + science.length + ' 所高校。',
            ),
          ]
        : []),
    ],
    [
      chart(
        'correlations',
        '评分指标相关性',
        6,
        rs,
        corr,
        {
          type: 'heatmap',
          x: '横轴',
          series: '纵轴',
          y: 'value',
          yLabel: '相关系数',
          showValues: true,
          missingValues: 'gap',
          valueFormat: { style: 'decimal', maximumFractionDigits: 2 },
          colorDomain: [-1, 1],
        },
        310,
        '皮尔逊相关系数按两项均有分数的高校计算。样本不足或得分无变化时留空。',
      ),
      chart(
        'box',
        '各项得分分布',
        6,
        rs,
        dist,
        { type: 'boxPlot', x: '指标', y: '得分' },
        310,
        '仅显示该学科已公布的指标，缺失值不计入。',
      ),
    ],
    [
      table('gaps', '两项声誉差距最大的高校', rs, gaps, [
        col('school', '高校'),
        col('country', '国家或地区'),
        col('rank', '名次'),
        ...scores,
        col('gap', '雇主减学术'),
      ]),
    ],
  ]
}
function simulation(rs, overrides, set) {
  const base = weights(rs[0])
  const values = overrides ?? base.map((x) => x ?? 0)
  const sum = values.reduce((a, b) => a + b, 0)
  const out = simulate(rs, values)
  const series = changes(rs),
    up = series.filter((r) => r.delta > 0)
  const adj = values
    .map((v, i) => ({
      指标: labels[i],
      原权重: base[i],
      模拟权重: sum ? Number(((v * 100) / sum).toFixed(2)) : null,
    }))
    .filter((r) => r.原权重 != null)
  const levers = (
    <div data-reviewed-rows="">
      <div className="qs-levers">
        {labels.map((l, i) =>
          base[i] == null ? (
            <div key={l} className="qs-note">
              {l} · 该学科不计分
            </div>
          ) : (
            <Slider
              key={l}
              label={l}
              min={0}
              max={100}
              step={1}
              value={values[i]}
              onChange={(x) => set(values.map((v, j) => (j === i ? Number(x) : v)))}
            />
          ),
        )}
      </div>
      <p className="qs-note" aria-live="polite">
        {sum
          ? '各项按输入比例折算至 100%。' + adj.map((r) => r.指标 + ' ' + r.模拟权重 + '%').join(' · ')
          : '请至少保留一项正权重。'}
      </p>
    </div>
  )
  const reset = (
    <button className="qs-reset" onClick={() => set(null)}>
      恢复原权重
    </button>
  )
  const perf = series.length
    ? [
        [
          metric('two-year', '两年名次均精确', series.length, series),
          metric('climbed', '名次上升', up.length, up),
          metric('unchanged', '名次不变', series.filter((r) => !r.delta).length, series),
          metric('dropped', '名次下降', series.filter((r) => r.delta < 0).length, series),
        ],
        [
          ...(up.length
            ? [
                block(
                  'slopes',
                  '2017 至 2018 年名次提升',
                  5,
                  up.slice(0, 7),
                  up.slice(0, 7),
                  <Slopes rows={up.slice(0, 7)} />,
                ),
              ]
            : []),
          table(
            'changes',
            '两年可比名次',
            series,
            series,
            [col('school', '高校'), col('previous', '2017'), col('rank', '2018'), col('delta', '上升名次')],
            up.length ? 7 : 12,
            '正数表示上升。排名区间、上年空缺及 2018 年未收录的高校不参与精确升降统计。',
          ),
        ],
      ]
    : [
        [
          block(
            'no-prior',
            '2017 年名次',
            12,
            rs,
            [],
            <p className="qs-note">该学科缺少可比较的上年名次。</p>,
          ),
        ],
      ]
  return [
    [
      block('weights', '模拟评分权重', 6, rs, adj, levers, '每个滑块为相对权重，默认值取自当前学科。', reset),
      ...(sum
        ? [
            chart(
              'weights-bar',
              '原权重与模拟权重（%）',
              6,
              rs,
              adj,
              {
                type: 'bar',
                x: '指标',
                y: '原权重',
                fields: ['原权重', '模拟权重'],
                stackable: false,
                showValues: true,
              },
              245,
            ),
          ]
        : []),
    ],
    ...(sum
      ? [
          [
            table(
              'modeled',
              '权重模拟结果',
              rs.filter((r) => base.every((v, i) => v == null || Number.isFinite(r[fields[i]]))),
              out,
              [
                col('school', '高校'),
                col('country', '国家或地区'),
                col('official', '官方名次'),
                col('baseline', '原权重复算'),
                col('modeled', '模拟名次'),
                col('move', '模拟提升'),
                col('points', '模拟得分'),
              ],
              12,
              '共 ' +
                out.length +
                ' 所，剔除 ' +
                (rs.length - out.length) +
                ' 所缺少计分项的高校。模拟提升相对原权重复算名次，同分并列。公布分数有舍入，复算与 QS 官方名次可能不同。',
            ),
          ],
        ]
      : []),
    ...perf,
    [
      table(
        'all-year',
        '完整学科榜单（含区间名次）',
        rs,
        rs,
        rawCols.filter((c) => c.field !== 'subject'),
      ),
    ],
  ]
}
export function DashboardContent() {
  const {
    snapshot,
    queries,
    filters,
    setFilter,
    reviewedRows,
    viewFocus,
    setDashboardFocus,
    assumptions,
    setAssumptions,
  } = useDataApp()
  const { activeTabId } = useDashboardTabs(tabs)
  const tab = tabs.find((t) => t.id === activeTabId) ?? tabs[0]
  const all = queries.qs.rows
  const options = unique(all, 'subject')
  const subject = options.includes(viewFocus?.detail) ? String(viewFocus?.detail) : '计算机科学与信息系统'
  const selectSubject = (x) => setDashboardFocus({ detail: x })
  const offset = options.indexOf(subject)
  const keys = fields.map((f) => 'qs' + offset + f)
  const adjust = keys.every(
    (k) => Number.isFinite(assumptions[k]) && assumptions[k] >= 0 && assumptions[k] <= 100,
  )
    ? keys.map((k) => assumptions[k])
    : null
  const setAdjust = (values) =>
    setAssumptions((prev) => {
      const next = { ...prev }
      keys.forEach((k, i) => {
        if (values) next[k] = values[i]
        else delete next[k]
      })
      return next
    })
  const one = ['model', 'scores'].includes(tab.id)
  const filtered = reviewedRows('qs')
  const rs = one ? filtered.filter((r) => r.subject === subject) : filtered
  const picker = one ? (
    <Dropdown label="细分学科" showLabel value={subject} choices={options} onChange={selectSubject} />
  ) : null
  const picks = Array.isArray(filters.school) ? filters.school : []
  const lines = !rs.length
    ? []
    : tab.id === 'schools'
      ? schools(rs)
      : tab.id === 'china'
        ? china(rs)
        : tab.id === 'compare'
          ? compare(rs, picks, subject, selectSubject)
          : tab.id === 'scores'
            ? reputation(rs)
            : tab.id === 'model'
              ? simulation(rs, adjust, setAdjust)
              : overview(rs, setFilter)
  return (
    <div className="qs-root">
      <Filters
        sticky
        filters={(snapshot.filters ?? []).filter((f) => tab.filterIds.includes(f.id))}
        queries={queries}
        values={filters}
        onChange={setFilter}
        clearLabel="重置筛选"
        ariaLabel="当前页面筛选"
      >
        {picker}
      </Filters>
      {lines.length ? (
        <Layout key={tab.id} id={tab.id} lines={lines} />
      ) : (
        <p className="qs-empty">没有符合条件的记录，请放宽筛选范围。</p>
      )}
    </div>
  )
}
