// Une copie simplifiée de l'app, pilotée par la télécommande dessinée à côté.
const ecran = document.getElementById('ecran')
const icones = [
  '<path d="M4 5h16a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 17H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 5zM8 20.5h8"/>',
  '<path d="M3 10h18v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM3 10l-.6-3.6L19.6 3l.7 3.700zM8.5 5.200l2 3.200M13.700 4.200l2 3.200"/>',
  '<path d="M7.5 7.5h12a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 6 19V9a1.5 1.5 0 0 1 1.5-1.5zM3 17V6a2 2 0 0 1 2-2h13M11.5 11.300v5.400l4.5-2.700z"/>'
]
let vue = 'accueil', tuile = 0, ligne = 0
const el = (nom, classe, texte) => { const e = document.createElement(nom); if (classe) e.className = classe; if (texte != null) e.textContent = texte; return e }

// replaceChildren manque aux navigateurs de télé anciens.
const remplit = (...quoi) => { ecran.textContent = ''; ecran.append(...quoi) }

function dessine() {
  const maintenant = new Date(), l = D.listes[tuile], logo = el('div', 'logo', 'Asena TV'), loup = el('img')
  loup.src = D.racine + 'loup-clair.svg'; loup.alt = ''; loup.width = 480; loup.height = 466; logo.append(loup)
  if (vue === 'accueil') {
    const tuiles = el('div', 'tuiles')
    D.tuiles.forEach((nom, i) => { const t = el('div', i === tuile ? 'on' : ''); t.innerHTML = `<svg viewBox="0 0 24 24">${icones[i]}</svg>`; t.append(el('span', '', nom)); tuiles.append(t) })
    const date = maintenant.toLocaleDateString(document.documentElement.lang, { weekday: 'long', day: 'numeric', month: 'long' })
    remplit(el('div', 'heure', maintenant.toTimeString().slice(0, 5)), el('div', 'date', date[0].toLocaleUpperCase(document.documentElement.lang) + date.slice(1)), logo, tuiles)
  } else if (vue === 'liste') {
    const liste = el('div', 'liste'), debut = Math.max(0, Math.min(ligne - 3, l.length - 6))
    l.slice(debut, debut + 6).forEach((nom, i) => { const r = el('div', debut + i === ligne ? 'on' : ''); if (tuile === 0) r.append(el('i', '', debut + i + 1)); r.append(el('span', '', nom)); liste.append(r) })
    remplit(liste)
  } else {
    const bas = el('div', 'bas'), nom = el('strong')
    if (tuile === 0) nom.append(el('i', '', ligne + 1))
    nom.append(el('span', '', l[ligne])); bas.append(nom)
    if (tuile > 0) bas.append(el('u')); else bas.append(el('em', '', `▲▼ ${D.kanal}   OK ${D.liste}`))
    remplit(logo, bas)
  }
}

function touche(k) {
  const n = D.listes[tuile].length, pas = k === 'bas' ? 1 : k === 'haut' ? -1 : 0
  if (vue === 'accueil') {
    if (k === 'gauche') tuile = Math.max(0, tuile - 1)
    if (k === 'droite') tuile = Math.min(2, tuile + 1)
    if (k === 'ok') { ligne = 0; vue = tuile === 0 ? 'lecture' : 'liste' }
  } else if (vue === 'liste') {
    ligne = (ligne + pas + n) % n
    if (k === 'ok') vue = 'lecture'
    if (k === 'retour') vue = tuile === 0 ? 'lecture' : 'accueil'
  } else {
    // Pendant la télé : haut avance d'une chaîne, comme sur toute télécommande.
    if (tuile === 0) { ligne = (ligne - pas + n) % n; if (k === 'ok' || k === 'gauche') vue = 'liste' }
    if (k === 'retour') vue = tuile === 0 ? 'accueil' : 'liste'
  }
  dessine()
}

document.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => touche(b.dataset.k)))
dessine()
// Chaînes : un thème à la fois. Sans JavaScript, tout est affiché.
const themes = document.getElementById('themes'), cases = document.querySelectorAll('#grille li')
const montre = b => {
  themes.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b))
  cases.forEach(c => { c.hidden = b.dataset.t !== '' && c.dataset.t !== b.dataset.t })
}
themes.querySelectorAll('button').forEach(b => b.addEventListener('click', () => montre(b)))
montre(themes.children[1])
// Sur une télé : le bouton est déjà choisi, il suffit d'appuyer sur OK.
if (/Android/.test(navigator.userAgent) && !('ontouchstart' in window)) document.getElementById('dl').focus({ preventScroll: true })
