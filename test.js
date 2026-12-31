// « Tester depuis chez moi » : c'est le navigateur du visiteur qui interroge les chaînes, donc depuis son pays.
(() => {
  const bouton = document.getElementById('tester'), etat = document.getElementById('etat'), barre = document.getElementById('barre'), filtre = document.getElementById('filtre')
  const T = D.test, attends = ms => new Promise(ok => setTimeout(ok, ms))
  const limite = (p, ms, sinon) => Promise.race([p, attends(ms).then(() => sinon)])

  // --- Flux directs : playlist, qualité, puis un morceau de vidéo, comme dans l'app ---
  // true : marche, false : refusé, null : le navigateur n'a pas le droit de savoir.
  async function lis(url, texte) {
    const stop = new AbortController(), minuterie = setTimeout(() => stop.abort(), 9000)
    try {
      const r = await fetch(url, { signal: stop.signal, credentials: 'omit' })
      if (!r.ok) return { ok: false }
      if (!texte) { stop.abort(); return { ok: true } }
      return { ok: true, url: r.url, texte: await r.text() }
    } catch (e) { return { ok: stop.signal.aborted ? false : null } } finally { clearTimeout(minuterie) }
  }
  const liens = r => r.texte.split('\n').map(l => l.trim()).filter(l => l && l[0] !== '#').map(l => new URL(l, r.url).href)
  async function flux(url) {
    let r = await lis(url, true)
    if (!r.ok) return r.ok === null ? natif(url) : false
    if (!r.texte.trimStart().startsWith('#EXTM3U')) return false
    if (r.texte.includes('#EXT-X-STREAM-INF')) {
      let bonne = null, inconnu = false
      for (const l of [...new Set(liens(r))].slice(0, 3)) { const q = await lis(l, true); if (q.ok) { bonne = q; break } if (q.ok === null) inconnu = true }
      // La liste répond mais cache la suite aux autres sites : le lecteur du navigateur peut encore trancher.
      if (!bonne) return inconnu ? natif(url) : false
      r = bonne
    }
    const morceau = liens(r).pop()
    if (!morceau) return false
    const v = await lis(morceau, false)
    return v.ok === null ? natif(url) : v.ok
  }
  // Certains navigateurs savent ouvrir ces flux eux-mêmes, sans demander l'accord du serveur.
  function natif(url) {
    const v = document.createElement('video')
    if (!v.canPlayType('application/vnd.apple.mpegurl')) return null
    v.muted = true; v.preload = 'metadata'
    return limite(new Promise(ok => { v.onloadedmetadata = () => ok(true); v.onerror = () => ok(null); v.src = url }), 9000, null).finally(() => { v.removeAttribute('src'); v.load() })
  }

  // --- YouTube : son lecteur dit tout de suite si la vidéo est lisible ici, sans la lancer ---
  let api
  const charge = () => api = api || limite(new Promise(ok => {
    window.onYouTubeIframeAPIReady = () => ok(true)
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => ok(false); document.head.append(s)
  }), 12000, false)
  const cache = document.createElement('div')
  cache.style.cssText = 'position:fixed;left:-999px;top:0;width:320px;height:180px;overflow:hidden'
  cache.setAttribute('aria-hidden', 'true'); document.body.append(cache)
  function lecteur(chemin) {
    const f = document.createElement('iframe')
    f.width = 320; f.height = 180; f.tabIndex = -1
    f.src = `https://www.youtube.com/embed/${chemin}${chemin.includes('?') ? '&' : '?'}enablejsapi=1&origin=${encodeURIComponent(location.origin)}`
    cache.append(f)
    return limite(new Promise(ok => new YT.Player(f, { events: {
      onError: () => ok(false),
      onReady: async e => { await attends(200); const d = (e.target.getVideoData && e.target.getVideoData()) || {}; ok(d.isPlayable !== false) }
    } })), 12000, null).finally(() => f.remove())
  }
  async function youtube(s) {
    if (!await charge()) return null
    const r = s.v ? await lecteur(s.v) : false
    return r || !s.c ? r : await lecteur('live_stream?channel=' + s.c) || r
  }

  // --- Le test ---
  const signe = { true: ['oui', '✓'], false: ['non', '✕'], null: ['doute', '?'] }
  function montre(c, r) {
    const [nom, s] = signe[r]
    c.dataset.e = nom
    const m = document.createElement('i'); m.textContent = s; m.title = T[nom]; m.setAttribute('aria-label', T[nom]); m.setAttribute('role', 'img'); c.append(m)
  }
  const compte = (l, e) => l.filter(c => c.dataset.e === e).length
  function resume(fini) {
    const l = [...cases], faits = l.filter(c => c.dataset.e).length, oui = compte(l, 'oui'), doute = compte(l, 'doute')
    barre.style.setProperty('--p', faits / l.length)
    etat.textContent = (fini ? T.fini : T.cours).replace('%1', oui).replace('%2', fini ? l.length : faits) + (fini && doute ? ' ' + T.inconnu.replace('%1', doute) : '')
    themes.querySelectorAll('button').forEach(b => {
      const du = l.filter(c => !b.dataset.t || c.dataset.t === b.dataset.t)
      if (du.every(c => c.dataset.e)) b.querySelector('span').textContent = `${compte(du, 'oui')} / ${du.length}`
    })
  }
  bouton.addEventListener('click', async () => {
    bouton.disabled = true; barre.hidden = false; filtre.hidden = true; document.body.classList.remove('filtre'); filtre.setAttribute('aria-pressed', false)
    cases.forEach(c => { delete c.dataset.e; const i = c.querySelector('i'); if (i) i.remove() })
    resume(false)
    let sources
    try { sources = await (await fetch(D.racine + 'test.json', { cache: 'no-cache' })).json() } catch { etat.textContent = T.erreur; barre.hidden = true; bouton.disabled = false; return }
    // Le thème affiché passe en premier.
    const ordre = [...cases].sort((a, b) => a.hidden - b.hidden)
    const suite = genre => ordre.map(c => ({ c, l: sources[c.dataset.id] || [] })).filter(x => ('h' in (x.l[0] || {})) === (genre === 'h'))
    const files = { h: suite('h'), y: suite('y') }
    // Un flux refusé a droit à un second essai. Deux files : les flux sont légers, les lecteurs YouTube beaucoup moins.
    let libres = 4; const attente = []
    const place = async f => { if (libres) libres--; else await new Promise(ok => attente.push(ok)); try { return await f() } finally { const n = attente.shift(); n ? n() : libres++ } }
    const ouvrier = async file => {
      for (let x; (x = file.shift());) {
        let r = false
        for (const s of x.l) { const un = await (s.h ? flux(s.h).then(r => r === false ? flux(s.h) : r) : place(() => youtube(s))); if (un) { r = true; break } if (un === null) r = null }
        montre(x.c, r); resume(false)
      }
    }
    await Promise.all([...Array(10)].map(() => ouvrier(files.h)).concat([...Array(4)].map(() => ouvrier(files.y))))
    resume(true); barre.hidden = true; bouton.disabled = false; bouton.textContent = T.encore; filtre.hidden = false
  })
  filtre.addEventListener('click', () => filtre.setAttribute('aria-pressed', document.body.classList.toggle('filtre')))
})()
