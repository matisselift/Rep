/* Langues de Lest. Écrit par appli-gym/tools/i18n/ : ne pas modifier dans le dépôt.
   L'appli reste écrite en français ; ce fichier traduit ce qui s'affiche, au moment où ça s'affiche.
   Les données (noms d'exercices, d'aliments, de séances) restent enregistrées telles quelles : changer de langue ne casse rien.
   Langue : celle choisie dans les réglages (rep.lang), sinon celle du téléphone, sinon l'anglais. */
(() => {
const LANGS = [["fr", "Français"], ["en", "English"], ["es", "Español"], ["de", "Deutsch"], ["it", "Italiano"], ["pt", "Português"], ["nl", "Nederlands"]];
const CODES = LANGS.map(l => l[0]), SRC = document.currentScript.src, V = (SRC.match(/\?v=(\w+)/) || [])[0] || "", BASE = SRC.replace(/[^/]*$/, "");
const phone = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || "fr"];
const auto = () => { for (const l of phone) { const k = String(l).slice(0, 2).toLowerCase(); if (CODES.includes(k)) return k; } return "en"; };
let pick = null; try { pick = localStorage.getItem("rep.lang"); } catch { }
if (!CODES.includes(pick)) pick = null;
const lang = pick || auto();
const loc = phone.find(l => String(l).slice(0, 2).toLowerCase() === lang) || {fr: "fr-FR", en: "en-GB", es: "es-ES", de: "de-DE", it: "it-IT", pt: "pt-BR", nl: "nl-NL"}[lang];
const name = k => LANGS.find(l => l[0] === k)[1];
const L = window.LEST = {lang, loc, langs: LANGS, pick, auto: auto(), dec: ",", t: s => s, foods: Promise.resolve(null), food: s => s,
  set(k) { try { k ? localStorage.setItem("rep.lang", k) : localStorage.removeItem("rep.lang"); } catch { } setTimeout(() => location.reload(), 120); },
  // liste déroulante des réglages, la même côté Perfs et côté Calories
  select: () => `<select class="lgsel" data-lang aria-label="Langue"><option value="">${esc(({fr: "Langue du téléphone", en: "Phone language", es: "Idioma del teléfono", de: "Sprache des Handys", it: "Lingua del telefono", pt: "Idioma do celular", nl: "Taal van je telefoon"})[lang])} (${name(L.auto)})</option>${LANGS.map(([k, n]) => `<option value="${k}"${k === pick ? " selected" : ""}>${n}</option>`).join("")}</select>`};
const esc = s => s.replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
document.addEventListener("change", e => { const s = e.target; if (s && s.matches && s.matches("select[data-lang]")) L.set(s.value); });
document.documentElement.lang = lang;
if (lang === "fr") return;

/* ---------- dates et nombres ---------- */
const day0 = new Date(2026, 0, 4, 12); // un dimanche
const dn = o => Array.from({length: 7}, (_, i) => new Intl.DateTimeFormat(loc, o).format(new Date(+day0 + i * 864e5)).replace(/\.$/, ""));
const cap = s => s.charAt(0).toLocaleUpperCase(loc) + s.slice(1);
L.months = Array.from({length: 12}, (_, i) => new Intl.DateTimeFormat(loc, {month: "short"}).format(new Date(2026, i, 15)).replace(/\.$/, ""));
L.days = dn({weekday: "short"}); L.daysLong = dn({weekday: "long"}).map(cap);
L.letters = [1, 2, 3, 4, 5, 6, 0].map(i => cap(L.days[i]).charAt(0));
// en anglais et en allemand les jours gardent leur majuscule au milieu d'une phrase
L.low = s => /^(en|de)$/.test(lang) ? s : s.toLowerCase();
L.dec = (1.5).toLocaleString(loc).includes(",") ? "," : ".";
for (const [P, k] of [[Date.prototype, "toLocaleDateString"], [Date.prototype, "toLocaleTimeString"], [Number.prototype, "toLocaleString"]]) {
  const f = P[k]; P[k] = function (l, o) { return f.call(this, l === "fr-FR" ? loc : l, o); };
}

/* ---------- saisie libre : noms d'exercices et repas dictés, ramenés aux mots français que l'appli comprend ---------- */
const flat = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss");
// mots d'exercices -> mots-clés de la reconnaissance des muscles (muscAuto)
const MUS = {
  es: [[/muneca|antebrazo/, "wrist"], [/gemelo|pantorrilla/, "mollet"], [/\baduc/, "adduct"], [/plancha|flexion lateral|abdominal/, "crunch"], [/rumano|rigida/, "romanian"], [/buenos dias|lumbar a 45|hiperextension/, "good morning"], [/menton/, "upright row"], [/cerrado|diamante/, "serre"], [/dominadas? supin/, "supination"], [/fondos.*(banco|maquina)/, "bench dip"], [/press.*(tras nuca|landmine|cubano)/, "neck press"], [/extension.*nuca/, "triceps"], [/frances/, "skull"], [/trineo/, "sled"], [/subida|bajada/, "step up"], [/cruce de poleas|press (declinado|larsen|spoto|en el suelo|con mancuernas)/, "bench"], [/frontal/, "front raise"], [/press (de )?banca|press de pecho|aperturas|pectoral/, "bench"], [/inclinado/, "developpe incline"], [/press militar|press de hombro|elevacion(es)? lateral|hombro/, "shoulder press"], [/pajaro/, "oiseau"], [/dominada|jalon|remo/, "traction"], [/remo/, "rowing"], [/encogimiento/, "shrug"], [/fondos/, "dips"], [/flexiones/, "pompes"], [/biceps|triceps|martillo/, "biceps"], [/extension (de|a una) (pierna|cuadriceps)|cuadriceps/, "leg extension"], [/prensa/, "leg press"], [/sentadilla|zancada|desplante/, "squat"], [/peso muerto/, "deadlift"], [/femoral|isquio/, "leg curl"], [/gluteo|abduc|empuje de cadera|puente/, "glute"]],
  de: [[/handgelenk|unterarm/, "wrist"], [/waden/, "mollet"], [/adduk/, "adduct"], [/bauch|sit ?-?ups?/, "crunch"], [/rumanisch|gestreckten/, "romanian"], [/ruckenstreck/, "good morning"], [/aufrechtes rudern/, "upright row"], [/\benge/, "serre"], [/untergriff/, "supination"], [/bank-? ?dips/, "bench dip"], [/nackendruck/, "neck press"], [/schlitten/, "sled"], [/uberzug/, "pull over"], [/kabel(zug)?flieg/, "bench"], [/frontheben/, "front raise"], [/abduk/, "abduct"], [/beinstreck/, "leg extension"], [/bankdruck|brustpresse|fliegende|butterfly|brust/, "bench"], [/schragbank/, "developpe incline"], [/schulterdruck|uberkopfdruck|seitheben|schulter/, "shoulder press"], [/reverse (fly|butterfly)|vorgebeugtes seitheben/, "oiseau"], [/klimmzug|klimmzuge|latzug|latziehen|rudern/, "traction"], [/rudern/, "rowing"], [/schulterheben/, "shrug"], [/liegestutz/, "pompes"], [/bizeps|trizeps|hammercurl|stirndrucken/, "biceps"], [/beinpresse/, "leg press"], [/kniebeuge|ausfallschritt/, "squat"], [/kreuzheben/, "deadlift"], [/beinbeuger|beincurl/, "leg curl"], [/gesass|hufthebe|beckenheben|abduktor/, "glute"]],
  it: [[/pols[oi]|avambracc/, "wrist"], [/polpacc/, "mollet"], [/adduz|adduttor/, "adduct"], [/addominal|plank|flessione laterale/, "crunch"], [/rumeno|gambe tese/, "romanian"], [/al mento/, "upright row"], [/strett[aio]/, "serre"], [/supin/, "supination"], [/dip (su|alla)/, "bench dip"], [/estension.*(testa|nuca)/, "triceps"], [/slitta/, "sled"], [/alzat[ae] frontal/, "front raise"], [/abduz|abduttor/, "abduct"], [/\blento\b/, "shoulder press"], [/panca|croci|chest press|pettorali/, "bench"], [/inclinata/, "developpe incline"], [/lento avanti|spalle|alzate laterali/, "shoulder press"], [/alzate posteriori/, "oiseau"], [/trazioni|tirata verticale|lat machine|rematore|pulley/, "traction"], [/rematore|pulley/, "rowing"], [/scrollate/, "shrug"], [/parallele/, "dips"], [/piegamenti/, "pompes"], [/bicipiti|tricipiti|martello/, "biceps"], [/quadricipiti/, "leg extension"], [/pressa/, "leg press"], [/affondi/, "squat"], [/stacco/, "deadlift"], [/femorali/, "leg curl"], [/glutei|abductor|ponte/, "glute"]],
  pt: [[/punho|antebraco/, "wrist"], [/panturrilha/, "mollet"], [/\badu[ct]/, "adduct"], [/prancha|abdominal|flexao lateral/, "crunch"], [/romeno|\bstiff/, "romanian"], [/bom dia|lombar a 45|hiperextensao/, "good morning"], [/remada alta/, "upright row"], [/fechada|diamante/, "serre"], [/barra fixa supin/, "supination"], [/mergulho n[oa]/, "bench dip"], [/treno\b/, "sled"], [/subida (no|lateral)|descida/, "step up"], [/voador inverso/, "oiseau"], [/peck|voador/, "bench"], [/abduc|abdut/, "abduct"], [/supino|crucifixo|peitoral|peito/, "bench"], [/inclinado/, "developpe incline"], [/desenvolvimento|elevacao lateral|ombro/, "shoulder press"], [/crucifixo inverso/, "oiseau"], [/barra fixa|puxada|remada|pulldown/, "traction"], [/remada/, "rowing"], [/encolhimento/, "shrug"], [/paralelas|mergulho/, "dips"], [/flexao(?! (lateral|nordica))|flexoes/, "pompes"], [/biceps|triceps|rosca|martelo/, "biceps"], [/extensora|extensao de pernas?|quadriceps/, "leg extension"], [/agachamento|afundo|avanco|bulgaro/, "squat"], [/levantamento terra|terra|stiff/, "deadlift"], [/flexora|posterior de coxa/, "leg curl"], [/gluteo|elevacao pelvica|abdut/, "glute"]],
  nl: [[/pols|onderarm/, "wrist"], [/kuit/, "mollet"], [/buikspier/, "crunch"], [/roemeens|gestrekte benen/, "romanian"], [/\bsmalle/, "serre"], [/kabelrow/, "rowing"], [/beenstrek/, "leg extension"], [/bankdruk|borst/, "bench"], [/schuine bank|incline/, "developpe incline"], [/schouder|zijwaarts/, "shoulder press"], [/optrek|roeien/, "traction"], [/roeien/, "rowing"], [/opdruk/, "pompes"], [/beenpers/, "leg press"], [/kniebuig|uitval/, "squat"], [/beenbuig/, "leg curl"], [/bil|heupstoot/, "glute"]]};
L.mus = n => { const x = flat(n); return (MUS[lang] || []).filter(([r]) => r.test(x)).map(a => a[1]).join(" "); };
// phrase d'un repas : mots de liaison, nombres et mesures
const MEAL = {
  en: [[/ and | then | with /g, ", "], [/\b(i ate|i had|i drank)\b/g, ""], [/\b(teaspoons?|tsps?)\b( of)?/g, "petite cuillère"], [/\b(tablespoons?|tbsps?|spoons?|spoonfuls?)\b( of)?/g, "grande cuillère"], [/\bslices?\b( of)?/g, "tranche"], [/\b(glass|glasses|cups?)\b( of)?/g, "verre"], [/\bbowls?\b( of)?/g, "bol"], [/\bhandfuls?\b( of)?/g, "poignée"], [/\bsquares?\b( of)?/g, "carré"], [/\b(pieces?|units?)\b( of)?/g, "pièce"], [/\b(servings?|scoops?)\b( of)?/g, "scoop"], [/\bgrams?\b/g, "g"], [/\bof\b/g, ""], [/\beggs\b/g, "egg"], [["half", "a|an|one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"]]],
  es: [[/ y | luego | con /g, ", "], [/\b(he comido|comi|bebi)\b/g, ""], [/\b(cucharaditas?|cucharillas?)( de (cafe|te))?\b( de)?/g, "petite cuillère"], [/\bcucharadas?( soperas?)?\b( de)?/g, "grande cuillère"], [/\b(rebanadas?|lonchas?|rodajas?|tajadas?)\b( de)?/g, "tranche"], [/\b(vasos?|tazas?)\b( de)?/g, "verre"], [/\b(boles|bol|cuencos?)\b( de)?/g, "bol"], [/\bpunados?\b( de)?/g, "poignée"], [/\bonzas?\b( de)?/g, "carré"], [/\b(piezas?|unidad(es)?)\b( de)?/g, "pièce"], [/\b(cazos?|dosis|scoops?|medidas?)\b( de)?/g, "scoop"], [/\bgramos?\b/g, "g"], [/\bhuevos\b/g, "huevo"], [["medio|media", "un|una|uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez"]]],
  de: [[/ und | dann | mit /g, ", "], [/\b(ich habe|gegessen|getrunken)\b/g, ""], [/\b(teeloffel|tl)\b/g, "petite cuillère"], [/\b(essloffel|el|loffel)\b/g, "grande cuillère"], [/\bscheiben?\b/g, "tranche"], [/\b(glas|glaser|tassen?)\b/g, "verre"], [/\b(schalen?|schussel)\b/g, "bol"], [/\b(handvoll|hand voll)\b/g, "poignée"], [/\bstuck(chen)?\b/g, "pièce"], [/\b(portion(en)?|messloffel|scoops?)\b/g, "scoop"], [/\bbecher\b/g, "pot"], [/\bgramm\b/g, "g"], [/\beier\b/g, "ei"], [["halbe?[rsn]?", "eine?[nrms]?", "zwei", "drei", "vier", "funf", "sechs", "sieben", "acht", "neun", "zehn"]]],
  it: [[/ e | poi | con /g, ", "], [/\b(ho mangiato|ho bevuto)\b/g, ""], [/\bcucchiain[oi]\b( di| d')?/g, "petite cuillère"], [/\bcucchiai[o]?\b( di| d')?/g, "grande cuillère"], [/\bfett[ae]\b( di)?/g, "tranche"], [/\b(bicchier[ei]|tazz[ae])\b( di)?/g, "verre"], [/\bciotol[ae]\b( di)?/g, "bol"], [/\b(manciat[ae]|pugn[oi])\b( di)?/g, "poignée"], [/\bquadratin[oi]\b( di)?/g, "carré"], [/\bpezz[oi]\b( di)?/g, "pièce"], [/\b(misurin[oi]|scoops?|dos[ei])\b( di)?/g, "scoop"], [/\bvasett[oi]\b( di)?/g, "pot"], [/\bgrammi\b/g, "g"], [/\buova\b/g, "uovo"], [["mezz[oa]", "un|uno|una", "due", "tre", "quattro", "cinque", "sei", "sette", "otto", "nove", "dieci"]]],
  pt: [[/ e | depois | com /g, ", "], [/\b(eu comi|comi|bebi)\b/g, ""], [/\b(colher(es)? de cha|colherinhas?)\b( de)?/g, "petite cuillère"], [/\bcolher(es)?( de sopa)?\b( de)?/g, "grande cuillère"], [/\bfatias?\b( de)?/g, "tranche"], [/\b(copos?|xicaras?)\b( de)?/g, "verre"], [/\b(tigelas?|bowls?)\b( de)?/g, "bol"], [/\bpunhados?\b( de)?/g, "poignée"], [/\bquadradinhos?\b( de)?/g, "carré"], [/\b(pedacos?|unidades?)\b( de)?/g, "pièce"], [/\b(scoops?|doses?|medidas?)\b( de)?/g, "scoop"], [/\bpotes?\b( de)?/g, "pot"], [/\bgramas?\b/g, "g"], [/\bovos\b/g, "ovo"], [["meio|meia", "um|uma", "dois|duas", "tres", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez"]]],
  nl: [[/ en | dan | met /g, ", "], [/\b(ik heb|gegeten|gedronken)\b/g, ""], [/\b(theelepels?|tl)\b/g, "petite cuillère"], [/\b(eetlepels?|el|lepels?)\b/g, "grande cuillère"], [/\b(sneetjes?|plakjes?|sneden|snee|plakken)\b/g, "tranche"], [/\b(glas|glazen|kop(je|jes)?)\b/g, "verre"], [/\b(kommen|kom|kommetjes?)\b/g, "bol"], [/\b(handjes?|handvol)\b/g, "poignée"], [/\b(blokjes?)\b/g, "carré"], [/\b(stuks?)\b/g, "pièce"], [/\b(scoops?|maatscheppen|maatschep)\b/g, "scoop"], [/\bbakjes?\b/g, "pot"], [/\bgram\b/g, "g"], [/\beieren\b/g, "ei"], [["halve?", "een", "twee", "drie", "vier", "vijf", "zes", "zeven", "acht", "negen", "tien"]]]};
L.meal = s => {
  let t = flat(s);
  for (const [r, w] of MEAL[lang]) if (Array.isArray(r)) r.forEach((n, i) => { t = t.replace(new RegExp(`(^|[,;+\\n]\\s*)(?:${n})\\s+`, "g"), `$1${i || 0.5} `); }); else t = t.replace(r, w);
  return t.replace(/ +/g, " ").replace(/(cuillère|tranche|verre|bol|poignée|carré|pièce|scoop|pot) (de|di|of|d') ?/g, "$1 ");
};
L.state = {en: /\braw\b|cook|grill|roast|boil|fried|steam|bak/, es: /crud|cocid|cocin|asad|plancha|frit|vapor|horno/, de: /\broh|gekocht|gebraten|gegrillt|gebacken|frittiert|gedampft/, it: /crud|cott|bollit|grigli|arrost|fritt|vapore|forno/, pt: /\bcru|cozid|grelhad|assad|frit|vapor/, nl: /rauw|gekookt|gebakken|gegrild|gefrituurd|gestoomd|geroosterd/}[lang];

/* ---------- traduction ---------- */
let D = null, F = null, PATS = [], G = {};
const cache = new Map();
const nz = s => s.replace(/[\s\u00a0\u202f]+/g, " ").replace(/’/g, "'").trim();
const LET = /[A-Za-zÀ-ÿŒœ]/, NUMG = "([\\d\\s.,:+−±≈%/–-]*\\d[\\d\\s.,:+−±≈%/–-]*)";
// motifs courts : on n'accepte du texte libre que pour ceux-ci, sinon seulement des nombres (« {0} kg »)
const FREE = /^(repère |Tu vises|Ex\. |Évolution |Lancer |Séance |Demain : |Repas |Meal |Créer |Reprendre |Commencer |Faire |dernière fois |Ajouter à |Garder |Produit |complétée par |Prochain : |Source : |Importé|dernière : |la dernière fois : )|bouclée$|en %$/;
function init() {
  D = window.LEST_DICT || {}; G = D["@"] || {};
  for (const k in D) {
    if (!/\{\d\}/.test(k)) continue;
    const lit = k.split(/\{\d\}/), n = lit.join("").replace(/[^A-Za-zÀ-ÿ]/g, "").length, free = n >= 14 || FREE.test(k), ord = [];
    const re = "^" + k.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{(\d)\}/g, (m, i) => { ord.push(+i); return free ? "(.+?)" : NUMG; }) + "$";
    PATS.push({k, n, re, ord, lit: lit.reduce((a, b) => b.length > a.length ? b : a, "")});
  }
  PATS.sort((a, b) => b.n - a.n);
}
const own = k => Object.prototype.hasOwnProperty.call(D, k) ? D[k] : F && Object.prototype.hasOwnProperty.call(F, k) ? F[k] : null;
function word(c) {
  let r = own(c); if (r != null) return r;
  const a = c.charAt(0), up = a.toLocaleUpperCase("fr"), lo = a.toLocaleLowerCase("fr");
  if (a !== up && (r = own(up + c.slice(1))) != null) return L.low(r.charAt(0)) + r.slice(1);
  if (a !== lo && (r = own(lo + c.slice(1))) != null) return cap(r);
  return null;
}
const all = (parts, sep) => { let hit = false; const o = parts.map(p => { const r = tr(p); if (r != null) hit = true; return r ?? p; }); return hit ? o.join(sep) : null; };
// ce qui remplit un trou : une valeur, ou une liste « Pecs, Dos et Bras »
function fill(g) {
  const r = tr(g); if (r != null) return r;
  if (/, | et /.test(g)) { const p = g.split(/(, | et )/), o = p.map((x, i) => i % 2 ? (x === " et " ? ` ${G.et || "&"} ` : x) : LET.test(x) ? tr(x) : x); if (!o.includes(null)) return o.join(""); }
  return g;
}
function tr(c) {
  if (!LET.test(c)) return null;
  let r = word(c); if (r != null) return r;
  const m = c.match(/^([^A-Za-zÀ-ÿŒœ\d«"(]*)(.*?)([\s·›✓,≈]*)$/);
  if (m && (m[1] || m[3]) && m[2]) { r = tr(m[2]); return r == null ? null : m[1] + r + m[3]; }
  if (c.includes(" · ")) return all(c.split(" · "), " · ");
  for (const p of PATS) {
    if (!c.includes(p.lit)) continue;
    const x = c.match(p.rx ||= new RegExp(p.re)); if (!x) continue;
    const v = []; p.ord.forEach((i, j) => { v[i] = fill(x[j + 1]); });
    return D[p.k].replace(/\{(\d)\}/g, (_, i) => v[i] ?? "");
  }
  const s = c.split(/(?<!\bEx)(?<=[.?!]) (?=[A-ZÀ-ÝŒ«])/);
  if (s.length > 1) return all(s, " ");
  // « Poulet, Riz blanc » : résumé d'un repas, noms d'aliments raccourcis
  if (F && c.includes(", ")) { const o = c.split(", ").map(x => word(x)); if (!o.includes(null)) return o.join(", "); }
  return null;
}
L.t = s => {
  const c = nz(String(s)); if (!c || !D) return s;
  let r = cache.get(c);
  if (r === undefined) { r = tr(c); if (cache.size > 6000) cache.clear(); cache.set(c, r); if (r == null && window.__miss && LET.test(c)) window.__miss(c); }
  if (r == null) return s;
  return s.match(/^\s*/)[0] + r + s.match(/\s*$/)[0];
};
const done = new WeakMap(), SKIP = /^(SCRIPT|STYLE|TEXTAREA)$/, AT = ["placeholder", "aria-label", "title", "alt"];
function text(n) {
  const s = n.data; if (!s || done.get(n) === s || n.parentNode && (SKIP.test(n.parentNode.nodeName) || n.parentNode.closest?.("[data-lang]"))) return;
  const r = L.t(s); done.set(n, r); if (r !== s) n.data = r;
}
function attrs(e, one) {
  for (const a of one ? [one] : AT) { const s = e.getAttribute && e.getAttribute(a); if (!s) continue; const k = done.get(e) || {}; if (k[a] === s) continue; const r = L.t(s); k[a] = r; done.set(e, k); if (r !== s) e.setAttribute(a, r); }
  // champ prérempli par l'appli (nom de séance, de repas) : seulement les noms connus
  if (!one && e.nodeName === "INPUT" && /^(text|)$/.test(e.getAttribute("type") || "") && e.getAttribute("value")) { const r = D && word(nz(e.value)); if (r != null) e.value = r; }
}
function walk(n) {
  if (n.nodeType === 3) return text(n);
  if (n.nodeType !== 1 && n.nodeType !== 9) return;
  if (n.nodeType === 1) { if (SKIP.test(n.nodeName)) { attrs(n); return; } attrs(n); }
  const w = document.createTreeWalker(n, 5); let x;
  while ((x = w.nextNode())) x.nodeType === 3 ? text(x) : attrs(x);
}
// appelé avant l'affichage : on ne voit jamais passer le français
new MutationObserver(ms => { if (!D) return; for (const m of ms) { if (m.type === "childList") m.addedNodes.forEach(walk); else if (m.type === "characterData") text(m.target); else attrs(m.target, m.attributeName); } })
  .observe(document, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: AT});
L.ready = () => { init(); walk(document); if (D["@"]?.change) { const e = document.createElement("style"); e.textContent = `.calx .k-pick[data-done] button[aria-pressed=true]::after{content:"${G.change}"!important}`; document.head.append(e); } };
// noms des aliments : chargés à part (gros fichier), puis l'écran est relu
L.foods = fetch(BASE + "aliments-" + lang + ".json" + V).then(r => r.ok ? r.json() : null).then(j => { if (!j) return null; F = j; for (const k in j) { const a = k.split(",")[0]; if (a !== k && !(a in j)) j[a] = j[k].split(",")[0]; } cache.clear(); walk(document); return j; }).catch(() => null);
L.food = s => F && F[s] || s;
document.write('<script src="' + BASE + lang + ".js" + V + '"><\/script><script>LEST.ready()<\/script>');
})();
