import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  changes,
  exact,
  groups,
  median,
  pearson,
  simulate,
  summary,
  unique,
  weights,
  within,
} from '../qs-dashboard/src/content/dashboard/model.js'
const docs = new URL("../docs/", import.meta.url)
const manifest = JSON.parse(readFileSync(new URL("data-app-build.json", docs)))
const rows = JSON.parse(readFileSync(new URL(manifest.snapshot.path, docs))).queries.qs.rows
const bySubject = groups(rows, 'subject')
const cs = bySubject.get('计算机科学与信息系统')
test('原表范围和唯一性', () => {
  assert.deepEqual(
    [rows.length, ...['school', 'country', 'subject', 'area'].map((k) => unique(rows, k).length)],
    [11533, 1128, 74, 48, 5],
  )
  assert.equal(new Set(rows.map((r) => r.institution + '|' + r.sheet)).size, rows.length)
  assert.equal(
    rows.filter((r) => r.subject === '人类学').every((r) => r.area === '社会科学与管理'),
    true,
  )
})
test('名次区间、并列和前五十边界', () => {
  assert.equal(exact('51-100'), null)
  assert.equal(exact('43='), 43)
  assert.equal(exact(null), null)
  assert.ok(within({ rank: '50=' }, 50))
  assert.equal(bySubject.get('化学').filter((r) => within(r, 50)).length, 51)
  assert.equal(changes([{ rank: '1', previous: '51-100' }]).length, 0)
  assert.equal(changes([{ rank: '1', previous: '5=' }])[0].delta, 4)
})
test('高校统计和跨校共有学科', () => {
  const list = summary(rows)
  for (const [name, counts] of [
    ['清华大学', [33, 21, 10, 3]],
    ['北京大学', [38, 29, 10, 2]],
    ['麻省理工学院', [32, 31, 27, 24]],
  ]) {
    const d = list.find((r) => r.name === name)
    assert.deepEqual([d.count, d.top50, d.top20, d.top10], counts)
  }
  assert.equal(
    [...bySubject.values()].filter(
      (rs) => rs.filter((r) => ['北京大学', '清华大学'].includes(r.school) && within(r, 20)).length === 2,
    ).length,
    5,
  )
})
test('内地与全球分区核对', () => {
  const data = summary(rows, 'country'),
    cn = data.find((d) => d.name === '中国内地')
  assert.deepEqual([cn.count, cn.schools, cn.top50, cn.top10], [577, 74, 88, 5])
  for (let n of [10, 20, 50])
    assert.equal(
      data.reduce((a, d) => a + d['top' + n], 0),
      rows.filter((r) => Number(r.rank.replace('=', '')) <= n).length,
    )
})
test('两年可比较样本和缺年', () => {
  assert.equal(changes(cs).length, 49)
  assert.deepEqual(
    [...bySubject].filter(([, rs]) => !rs.some((r) => r.previous)).map(([s]) => s),
    ['古典学与古代史', '图书馆与信息管理'],
  )
})
test('中位数与两两完整的相关系数', () => {
  assert.equal(median([0, null, 3, 1, 5]), 2)
  assert.equal(median(cs.map((r) => r.academic)), 49.55)
  assert.deepEqual(
    pearson(
      [
        { x: 1, y: 2 },
        { x: 2, y: 1 },
        { x: null, y: 4 },
      ],
      'x',
      'y',
    ),
    { value: -1, n: 2 },
  )
  assert.equal(pearson([{ x: 1, y: 2 }], 'x', 'y').value, null)
})
test('全部学科权重与模拟基准', () => {
  for (const rs of bySubject.values()) {
    const base = weights(rs[0])
    assert.equal(
      base.reduce((a, b) => a + (b ?? 0), 0),
      100,
    )
    const sim = simulate(rs, base)
    assert.ok(sim.length > 0 && sim.every((r) => r.move === 0))
    assert.deepEqual(
      simulate(
        rs,
        base.map((x) => 2 * x),
      ),
      sim,
    )
  }
  assert.deepEqual(weights(bySubject.get('统计与运筹学')[0]), [50, 10, 20, 20])
  assert.equal(simulate(cs, [0, 0, 0, 0]).length, 0)
  assert.equal(simulate(cs, [100, 0, 0, 0])[0].school, '卡内基梅隆大学')
  assert.equal(simulate(bySubject.get('酒店与休闲管理'), [80, 15, 5, 0]).length, 40)
  assert.equal(simulate(cs, [40, 30, 15, 15])[0].points, 94.31)
})
test('模拟同分同位且跳过重复名次', () => {
  const rs = [90, 90, 80].map((v, i) => ({ ...cs[i], academic: v }))
  assert.deepEqual(
    simulate(rs, [100, 0, 0, 0]).map((r) => r.modeled),
    [1, 1, 3],
  )
})
