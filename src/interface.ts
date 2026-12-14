import { verses, ringTarget } from './trip'
import { musicStatus } from './score'
import { PI, TAU, sin, cos, mod, abs, clamp } from './base'
import { areas, locations, lookouts, road, zone, coins, length, wrap } from './route'
import { data, format, modes, targets, limits, held, save } from './ride'
export const $ = (id: string) => document.getElementById(id)
// Measure the rendered centreline. The checkpoint coordinate is not arc length.
const distanceKm = targets.map((length, mode) => {
  const start = mode === 2 ? 960 : 0
  let distance = 0
  for (let i = 0; i < length; i++) {
    distance += road(start + i).p.distanceTo(road(start + i + 1).p)
  }
  return distance / 1000
})
const icon = (name: string) => '<svg><use href="#' + name + '"/></svg>'
const btn = (action: string, name: string, svg = '', primary = false, detail = '') =>
  '<button class="' +
  (primary ? 'primary' : 'option') +
  '" data-do="' +
  action +
  '">' +
  (svg ? icon(svg) : '') +
  '<span>' +
  name +
  '</span>' +
  (detail ? '<small class="desc">' + detail + '</small>' : '') +
  '</button>'
const weather = ['晴天', '多云', '小雨', '樱吹雪'],
  hours = ['深夜', '清晨', '正午', '黄昏'],
  quality = ['低', '中', '高', '极高', '电影']
export const views = ['标准跟随', '近景跟随', '远景探索', '侧面跟拍', '第一人称']
const line = (a, b) => '<div class="pair"><span>' + a + '</span><b>' + b + '</b></div>'
export const timeText = () => format(data.hour * 60)
const pair = (name: string, key: string, content: string) =>
  '<label>' + name + content.replace('~', 'data-setting="' + key + '"') + '</label>'
const dropdown = (title: string, key: string, list: string[]) =>
  pair(
    title,
    key,
    '<select ~>' +
      list
        .map(
          (v, i) =>
            '<option value="' +
            i +
            '" ' +
            ((key === 'hour' ? Math.round(data.hour / 6) % 4 : data[key]) === i ? 'selected' : '') +
            '>' +
            v +
            '</option>',
        )
        .join('') +
      '</select>',
  )
const range = (title, key) =>
  pair(title, key, '<input ~ type="range" min="0" max="1" step=".01" value="' + data[key] + '">')
const toggle = (title, key) =>
  pair(title, key, '<input ~ type="checkbox" ' + (data[key] ? 'checked' : '') + '>')
let timer = 0
export function notify(s: string) {
  $('toast').innerText = s
  $('toast').hidden = false
  clearTimeout(timer)
  timer = window.setTimeout(() => ($('toast').hidden = true), 2060)
}
export function ui(g: any) {
  function home() {
    $('actions').innerHTML =
      btn(data.saved ? 'resume' : 'start', data.saved ? '继续骑行' : '开始骑行', 'play', true) +
      '<div class="moods"><button data-do="relax">' +
      icon('crest') +
      '随风漫游</button><button data-do="fast">' +
      icon('arrow') +
      '六门追风</button></div>' +
      btn('choose', '选择场景', 'route') +
      btn('race', '计时挑战', 'cup') +
      '<div class="row"><button data-do="settings">' +
      icon('tune') +
      '游戏设置</button><i></i><button data-do="help">' +
      icon('key') +
      '操作说明</button></div>'
  }
  function show(title: string, content: string, wide = false, locked = false) {
    $('overlay').hidden = false
    $('panel').className = wide ? 'wide' : ''
    $('panel').innerHTML =
      '<h2>' +
      icon('crest') +
      title +
      '</h2>' +
      (!locked ? '<button data-do="back" aria-label="返回" class="close">×</button>' : '') +
      content
    $('panel').scrollTop = 0
  }
  function showPanel(id: string) {
    if (id === 'album') {
      const cards = areas
        .map((area, i) => {
          const img = data.album[i]
          const pic =
            img && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(img)
              ? '<img src="' + img + '">'
              : '<div>' + icon('camera') + '</div>'
          return (
            '<article>' +
            pic +
            '<h3>' +
            area +
            '</h3><p>' +
            (img ? verses[i] : '在此区域按 P 留影') +
            '</p></article>'
          )
        })
        .join('')
      show(
        '花影旅册　' + data.album.filter(Boolean).length + ' / 5',
        '<div id="cards">' +
          cards +
          '<article><h3>追风 · 个人最佳</h3><p>' +
          data.high +
          ' 分</p><p>每处保留最近一张照片。集齐五景，解锁「五景留影」。</p></article></div>' +
          btn('back', '返回', '', true),
        true,
      )
    }
    if (id === 'choose')
      show(
        '选择场景',
        '<p>选择自由骑行的起点。沿山路前行即可环游全岛。</p>' +
          areas
            .map((v, i) =>
              btn(
                'go' + i,
                v,
                'pin',
                false,
                ['落樱与石灯', '海风与浪花', '灯火与街巷', '朱门与远山', '紫藤与流萤'][i],
              ),
            )
            .join(''),
      )
    if (id === 'race')
      show(
        '计时挑战',
        '<p>在时限内通过所有检查点。沿途收集紫晶，可以补充冲刺体力。</p>' +
          [1, 2]
            .map(
              (i) =>
                btn(
                  'trial' + i,
                  modes[i],
                  'cup',
                  false,
                  distanceKm[i].toFixed(2) + ' km　' + format(limits[i]),
                ) + line('个人最佳', data.best[i] ? data.best[i].toFixed(2) + ' 秒' : '尚未完赛'),
            )
            .join(''),
      )
    if (id === 'pause')
      show(
        '旅途小憩',
        btn('back', '继续骑行', 'play', true) +
          btn('map', '岛屿地图', 'route') +
          btn('album', '花影旅册', 'camera') +
          btn('settings', '游戏设置', 'tune') +
          btn('help', '操作说明', 'key') +
          btn('retry', g.mode ? '重新挑战' : '回到路中央', 'arrow') +
          btn('home', g.mode ? '结束挑战并返回' : '保存并返回主界面'),
      )
    if (id === 'settings')
      show(
        '游戏设置',
        '<label class="song"><span id="songTitle">♫　' +
          musicStatus.title.replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
          '</span><strong>选择本地音乐</strong><input id="trackFile" hidden type="file" accept="audio/mpeg,audio/ogg,audio/wav,audio/mp4"></label>' +
          dropdown('画面质量', 'quality', quality) +
          dropdown('天气', 'weather', weather) +
          dropdown('时段', 'hour', hours) +
          toggle('昼夜流转', 'cycle') +
          toggle('微光粒子', 'glow') +
          toggle('画面后处理（高及以上）', 'post') +
          toggle('环境光遮蔽', 'ao') +
          toggle('拍照与主页景深', 'dof') +
          toggle('冲刺动感模糊', 'motion') +
          range('泛光强度', 'bloom') +
          toggle('辅助回正', 'assist') +
          range('环境与音效', 'sound') +
          range('背景音乐', 'music') +
          '<p>所有画质均使用完整人物模型。画质影响分辨率、阴影和视距。</p>' +
          btn('back', '完成', '', true),
      )
    if (id === 'help')
      show(
        '操作说明',
        [
          ['随风漫游 / 追风挑战', 'T / E'],
          ['留影 / 旅册', 'P / J'],
          ['踩踏 / 刹车', 'W / S'],
          ['向左 / 向右', 'A / D'],
          ['冲刺 / 紧急刹车', 'Shift + W / 空格'],
          ['返回路中央', 'R'],
          ['切换镜头 / 拍照', 'C / F'],
          ['地图 / 显隐界面', 'M / H'],
          ['暂停或返回', 'Esc'],
          ['环视 / 变焦', '拖动 / 滚轮'],
        ]
          .map(([a, b]) => line(a, b))
          .join('') +
          '<p>自由骑行时按 T 自动慢骑。按 E 开始 18 秒追风，向左或向右按住方向键对准光门，松开回到中路。五个区域各有一套路线，正中光门每次多得 80 分，连续穿门能累加分数。按 P 留影或用 F 自选角度。靠近路旁的金色菱形路标，发现隐藏观景点。</p>' +
          btn('back', '知道了', '', true),
      )
    if (id === 'map') {
      show(
        '鸣樱岛',
        '<canvas class="map" id="big" width="840" height="840"></canvas>' +
          line(
            '区域探索　' + data.visited.length + '/5',
            '秘景　' + data.spots.length + '/5　　紫晶　' + data.collected.length + '/120',
          ) +
          '<p>已获成就　' +
          (data.achievements.join(' · ') || '暂无') +
          '</p>' +
          btn('back', '返回', '', true),
        true,
      )
      drawMap(g, true)
    }
  }
  function result(ok: boolean, best: boolean) {
    show(
      ok ? (best ? '刷新最佳成绩' : '挑战成功') : '时间到',
      line(modes[g.mode], g.time.toFixed(2) + ' 秒') +
        line('检查点', g.cp + ' / ' + (g.mode === 1 ? 10 : 6)) +
        line('个人最佳', data.best[g.mode] ? data.best[g.mode].toFixed(2) + ' 秒' : '未完成') +
        btn('retry', '再次挑战', 'play', true) +
        btn('home', '返回主界面'),
      false,
      true,
    )
  }
  let last = -Infinity
  function hud(t: number) {
    if (t - last < 0.066 && t >= last) return
    last = t
    $('km').innerText = Math.round(g.speed * 3.6)
      .toString()
      .padStart(2, '0')
    $('meters').innerText = '里程　' + (g.dist / 1000).toFixed(2) + ' km'
    $('loc').innerText = areas[zone(g.s)]
    $('env').innerHTML =
      icon(data.weather === 3 ? 'crest' : 'sun') + weather[data.weather] + '　' + timeText()
    $('collect').innerHTML = icon('gem') + data.collected.length + ' <small>/ 120</small>'
    $('charge').firstElementChild.setAttribute(
      'style',
      'width:' + g.stamina + '%;' + (g.rest ? 'background:#f4898a' : ''),
    )
    $('energy').innerText = g.rest ? '体力恢复中' : g.sprint > 0.5 ? '冲刺中' : '冲刺体力'
    $('count').innerText =
      g.count > 0 ? String(Math.ceil(g.count)) : g.mode && g.time < 0.85 ? '出发' : ''
    $('task').hidden = !g.mode
    if (g.mode)
      $('task').innerText =
        modes[g.mode] +
        '　' +
        format(Math.ceil(limits[g.mode] - g.time)) +
        '　◆ ' +
        g.cp +
        ' / ' +
        (g.mode === 1 ? 10 : 6)
    $('hint').hidden = g.time > 7 || g.cruise || g.run
    $('trip').hidden = !!g.mode
    $('dash').innerHTML = g.run ? '<kbd>E</kbd> 结束追风' : '<kbd>E</kbd> 追风'
    $('cruise').classList.toggle('lit', g.cruise)
    $('cruise').innerHTML = g.cruise ? '<kbd>T</kbd> 漫游中' : '<kbd>T</kbd> 漫游'
    $('cruise').hidden = $('card').hidden = $('albumBtn').hidden = g.run
    $('stamina').hidden = g.cruise
    $('racebar').hidden = !(g.run || g.summary > 0)
    $('racebar').classList.toggle('flash', g.flash > 0.28)
    if (g.run) {
      let target = ringTarget(g)
      $('racebar').innerHTML =
        '<b>' +
        g.left.toFixed(1) +
        ' s</b>　' +
        (target.x === 0 ? '◆ 中路' : target.x > 0 ? '◀ 左路' : '右路 ▶') +
        '　' +
        Math.ceil(target.s - g.s) +
        ' m　<i>' +
        g.hits +
        '/6</i>　连击 ×' +
        g.combo +
        '<div><span style="width:' +
        (g.left / 18) * 100 +
        '%"></span></div>'
    } else if (g.summary > 0)
      $('racebar').innerText =
        g.medal + '　' + g.points + ' 分　穿门 ' + g.hits + '/6　最长连击 ×' + g.record
    if (g.cruise && !g.summary) {
      $('task').hidden = false
      $('task').innerText =
        '花影旅册　' +
        data.album.filter(Boolean).length +
        '/5　·　' +
        (data.album[zone(g.s)] ? '已留影' : '按 P 留影')
    }
    $('hud').classList.toggle('burst', g.boost > 0)
    drawMap(g, false)
  }
  return { home, showPanel, result, hud }
}
function drawMap(g: any, big: boolean) {
  const c = ($(big ? 'big' : 'radar') as HTMLCanvasElement).getContext('2d'),
    n = c.canvas.width,
    mid = n / 2
  c.clearRect(0, 0, n, n)
  c.save()
  c.translate(mid, mid)
  let R = road(g.s),
    yaw = R.yaw
  let xy = (s, x = 0) => {
    let p = road(s).at(x)
    if (big) return [p.x * 0.77, p.z * 0.77]
    p.sub(R.at(g.x))
    return [(-p.x * cos(yaw) + p.z * sin(yaw)) * 3, -(p.x * sin(yaw) + p.z * cos(yaw)) * 3]
  }
  function marker(p, col, r) {
    c.fillStyle = col
    c.beginPath()
    c.arc(p[0], p[1], r, 0, TAU)
    c.fill()
  }
  marker([0, 0], big ? '#29355a' : '#53778d', mid - 1)
  c.save()
  c.clip()
  function path(x: number) {
    c.beginPath()
    for (let i = big ? 0 : -95; i <= (big ? 2400 : 95); i += big ? 10 : 5) {
      let p = xy(big ? i : g.s + i, x)
      c.lineTo(p[0], p[1])
    }
  }
  path(13)
  if (!big) {
    c.lineTo(mid * 2, -mid * 2)
    c.lineTo(mid * 2, mid * 2)
  }
  c.fillStyle = '#617e71'
  c.fill()
  path(0)
  c.lineWidth = big ? 17 : 34
  c.strokeStyle = '#2a394f'
  c.stroke()
  c.lineWidth = big ? 8 : 22
  c.strokeStyle = '#ffe1aa'
  c.stroke()
  if (big) {
    c.textAlign = 'center'
    c.font = 'bold 52px Songti SC,serif'
    c.fillStyle = '#fff1c9'
    c.fillText('鸣 樱 岛', 0, -6)
    c.font = '23px Georgia'
    c.fillText('V I O L E T   H O R I Z O N', 0, 37)
    for (let i = 0; i < 5; i++) {
      const p = xy(i * 480 + 183)
      marker(p, '#ffe4a0', 13)
      c.font = 'bold 29px PingFang SC'
      c.fillStyle = '#fff9ec'
      c.fillText(areas[i], p[0] * 0.68, p[1] * 0.69 + 6)
    }
    data.spots.forEach((i) => marker(xy(lookouts[i]), '#ffc14b', 11))
  } else {
    coins.forEach((o, i) => {
      if (abs(wrap(o.s - g.s)) < 54 && !data.collected.includes(i)) marker(xy(o.s, o.x), '#9a45de', 7)
    })
    c.translate(0, 0)
    c.save()
    c.rotate(PI + yaw)
    c.fillStyle = '#fff'
    c.font = 'bold 23px Georgia'
    c.textAlign = 'center'
    c.fillText('N', 0, -126)
    c.restore()
  }
  let p = xy(g.s, g.x)
  c.translate(p[0], p[1])
  c.rotate(big ? PI - yaw - g.angle : -g.angle)
  c.fillStyle = '#fff7eb'
  c.strokeStyle = '#664083'
  c.lineWidth = 5
  c.beginPath()
  c.moveTo(0, -24)
  c.lineTo(16, 14)
  c.lineTo(0, 8)
  c.lineTo(-16, 14)
  c.closePath()
  c.fill()
  c.stroke()
  c.restore()
  c.restore()
}
