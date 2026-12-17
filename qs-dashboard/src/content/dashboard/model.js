export const fields = ['academic', 'employer', 'citations', 'h']
export const labels = ['学术声誉', '雇主声誉', '篇均引用', 'H 指数']
export const unique = (rows, k) => [...new Set(rows.map((r) => r[k]))]
export const exact = (v) => (v && /^\d+=?$/.test(String(v)) ? parseInt(v, 10) : null)
export const within = (r, n) => (exact(r.rank) ?? Infinity) <= n
export function groups(rows, k) {
  const result = new Map()
  for (const row of rows) {
    if (!result.has(row[k])) result.set(row[k], [])
    result.get(row[k]).push(row)
  }
  return result
}
export function summary(rows, k = 'school') {
  return [...groups(rows, k)]
    .map(([name, rs]) => ({
      name,
      country: rs[0].country,
      count: rs.length,
      schools: unique(rs, 'school').length,
      subjects: unique(rs, 'subject').length,
      top10: rs.filter((r) => within(r, 10)).length,
      top20: rs.filter((r) => within(r, 20)).length,
      top50: rs.filter((r) => within(r, 50)).length,
    }))
    .sort(
      (a, b) =>
        b.top50 - a.top50 || b.top10 - a.top10 || b.count - a.count || a.name.localeCompare(b.name, 'zh'),
    )
}
export function changes(rows) {
  return rows
    .filter((r) => exact(r.previous) && exact(r.rank))
    .map((r) => ({ ...r, delta: parseInt(r.previous) - parseInt(r.rank) }))
    .sort((a, b) => b.delta - a.delta || parseInt(a.rank) - parseInt(b.rank))
}
export function median(xs) {
  const a = xs.filter(Number.isFinite).sort((a, b) => a - b)
  return a.length ? (a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2 : null
}
export function pearson(rs, x, y) {
  const pairs = rs.filter((r) => Number.isFinite(r[x]) && Number.isFinite(r[y]))
  const avg = (k) => pairs.reduce((s, r) => s + r[k], 0) / pairs.length
  const a = avg(x),
    b = avg(y)
  let xx = 0,
    yy = 0,
    xy = 0
  for (const r of pairs) {
    xx += (r[x] - a) ** 2
    yy += (r[y] - b) ** 2
    xy += (r[x] - a) * (r[y] - b)
  }
  return { value: xx * yy ? Number((xy / Math.sqrt(xx * yy)).toFixed(3)) : null, n: pairs.length }
}
export const weights = (r) => fields.map((_, i) => r['w' + i])
export function simulate(rs, inputs) {
  if (!rs.length) return []
  const base = weights(rs[0]),
    w = base.map((v, i) => (v == null ? 0 : inputs[i]))
  const sum = w.reduce((a, b) => a + b, 0)
  if (!sum) return []
  const valid = rs.filter((r) => fields.every((f, i) => base[i] == null || Number.isFinite(r[f])))
  function rank(ws, total) {
    const scores = valid
      .map((r) => ({
        school: r.school,
        score:
          Math.round((100 * fields.reduce((a, k, i) => a + (r[k] ?? 0) * (ws[i] ?? 0), 0)) / total + 1e-8) /
          100,
      }))
      .sort((a, b) => b.score - a.score)
    let pos = 0
    return new Map(
      scores.map(({ school, score }, i) => {
        if (!i || scores[i - 1].score !== score) pos = i + 1
        return [school, { pos, score }]
      }),
    )
  }
  const orig = rank(base, 100),
    sim = rank(w, sum)
  return valid
    .map((r) => ({
      school: r.school,
      country: r.country,
      official: r.rank,
      baseline: orig.get(r.school).pos,
      modeled: sim.get(r.school).pos,
      move: orig.get(r.school).pos - sim.get(r.school).pos,
      points: sim.get(r.school).score,
      ...Object.fromEntries(labels.map((l, i) => [l + '权重 %', Number(((w[i] * 100) / sum).toFixed(2))])),
    }))
    .sort((a, b) => a.modeled - b.modeled || a.baseline - b.baseline)
}
