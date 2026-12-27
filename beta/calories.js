/* Lest bêta : partie calories.
   Données : data/aliments.json (CIQUAL 2025 complétée BLS/USDA), data/complements.json
   (étiquettes Open Food Facts), code-barres en direct via Open Food Facts.
   Stockage local : localStorage "rep.cal.v1". Valeurs pour 100 g.
   Une valeur absente = inconnue, jamais comptée comme 0 sans le dire. */
(() => {
const V = "5", PV = "4"; // versions des fichiers de données (aliments et compléments, produits)
const KEY = "rep.cal.v1", MKEY = "rep.mode";
// langue de l'affichage (lang/i18n.js) ; les données restent enregistrées avec leurs noms français
const LG = window.LEST || {lang: "fr", dec: ",", t: s => s, food: s => s, foods: Promise.resolve()}, DEC = LG.dec;
const MEALS0 = [["pdj", "Petit-déjeuner"], ["dej", "Déjeuner"], ["din", "Dîner"], ["col", "Collations"]];
// repas choisis par l'utilisateur (nombre et noms), sinon les 4 classiques
const mealsList = () => (C.mealcfg && C.mealcfg.length ? C.mealcfg : MEALS0);
// code, nom, unité, groupe
const NUT = [["kcal","Énergie","kcal","m"],["prot","Protéines","g","m"],["carb","Glucides","g","m"],["sugar","dont sucres","g","m"],["fiber","Fibres","g","m"],["fat","Lipides","g","m"],["sfa","dont saturés","g","m"],["mufa","Monoinsaturés","g","m"],["pufa","Polyinsaturés","g","m"],["trans","Trans","g","m"],["chol","Cholestérol","mg","m"],["salt","Sel","g","m"],["water","Eau","g","m"],["alcohol","Alcool","g","m"],
["omega3","Oméga-3 total","g","ag"],["ala","Oméga-3 ALA","g","ag"],["epa","Oméga-3 EPA","g","ag"],["dha","Oméga-3 DHA","g","ag"],["omega6","Oméga-6 total","g","ag"],["la","Acide linoléique","g","ag"],
["vit_a","Vitamine A","µg","vit"],["vit_d","Vitamine D","µg","vit"],["vit_e","Vitamine E","mg","vit"],["vit_k1","Vitamine K1","µg","vit"],["vit_c","Vitamine C","mg","vit"],["b1","B1 Thiamine","mg","vit"],["b2","B2 Riboflavine","mg","vit"],["b3","B3 Niacine","mg","vit"],["b5","B5 Ac. pantothénique","mg","vit"],["b6","B6","mg","vit"],["b7","B8 Biotine","µg","vit"],["b9","B9 Folates","µg","vit"],["b12","B12","µg","vit"],
["ca","Calcium","mg","min"],["fe","Fer","mg","min"],["mg","Magnésium","mg","min"],["p","Phosphore","mg","min"],["k","Potassium","mg","min"],["na","Sodium","mg","min"],["zn","Zinc","mg","min"],["cu","Cuivre","mg","min"],["mn","Manganèse","mg","min"],["se","Sélénium","µg","min"],["i","Iode","µg","min"],
["leu","Leucine","g","aa"],["ile","Isoleucine","g","aa"],["val","Valine","g","aa"],["lys","Lysine","g","aa"],["met","Méthionine","g","aa"],["phe","Phénylalanine","g","aa"],["thr","Thréonine","g","aa"],["trp","Tryptophane","g","aa"],["his","Histidine","g","aa"]];
const NM = Object.fromEntries(NUT.map(n => [n[0], n]));
const MAIN = ["kcal", "prot", "carb", "fat", "water", "alcohol"];
const GRPS = [["m", "Sucres, fibres, graisses, sel"], ["vit", "Vitamines"], ["min", "Minéraux"], ["ag", "Acides gras"], ["aa", "Acides aminés essentiels"]];
// Repères adultes [homme, femme], vérifiés le 23/12/2026.
// ANSES, « Les références nutritionnelles en vitamines et minéraux » (avis 2018-SA-0238) ; fibres : ANSES, 30 g/j ;
// manganèse : non traité par l'ANSES, valeur EFSA 2013. Zinc : niveau moyen de phytates (600 mg/j).
// b1, b3 (selon l'énergie), fe (femmes) et ca (18-24 ans) : ajustés dans repere().
const REF = {fiber:[30,30],vit_a:[750,650],vit_d:[15,15],vit_e:[10,9],vit_k1:[79,79],vit_c:[110,110],b1:[1.1,0.9],b2:[1.6,1.6],b3:[17.4,14],b5:[6,5],b6:[1.7,1.6],b7:[40,40],b9:[330,330],b12:[4,4],ca:[950,950],fe:[11,11],mg:[380,300],p:[550,550],k:[3500,3500],zn:[11.7,9.3],cu:[1.9,1.5],mn:[3,3],se:[70,70],i:[150,150]};
const QL = {a:"mesurée",c:"calculée par la source",t:"traces","<":"sous la limite de détection",z:"zéro naturel",i:"estimée d'un aliment équivalent",e:"étiquette du produit",im:"importée d'une autre appli"};

// « < 20 µg » : la table sait seulement que c'est sous cette limite. Compter la limite entière gonflait les totaux (iode, sélénium).
// On compte 0, et si la limite dépasse 5 % du repère pour 100 g, la valeur est trop imprécise : traitée comme inconnue.
const GROS = {se:3.5,i:7.5,vit_a:35,vit_d:0.75,vit_e:0.5,vit_k1:4,vit_c:5.5,b1:0.08,b2:0.08,b3:0.8,b5:0.3,b6:0.085,b7:2,b9:16.5,b12:0.2,ca:47,fe:0.55,mg:18,p:28,k:175,na:75,zn:0.55,cu:0.095,mn:0.15,fiber:1.5,salt:0.2,chol:15,fat:1,sfa:1,sugar:1.5,carb:1.5};
const flou = (v, c) => !v || v[0] == null || v[1] === "p" || v[1] === "<" && v[0] > (GROS[c] ?? Infinity);
const val = v => !v || v[0] == null || v[1] === "<" ? 0 : v[0];

/* ---------- coffre : double de toutes les données (Perfs et Calories) dans IndexedDB ----------
   Le stockage simple (localStorage) peut perdre les dernières écritures si le téléphone tue l'appli, ou être vidé.
   Chaque enregistrement est recopié ici ; à l'ouverture, si le coffre est plus récent, on remet tout.
   rep.vs = numéro du dernier enregistrement, présent des deux côtés. */
const VS = "rep.vs", vkey = k => /^(gymlog|rep)\./.test(k) && k !== VS;
const vault = (() => {
  const P = Storage.prototype, put0 = P.setItem, del0 = P.removeItem;
  let db = null, seq = 0, ready = false, timer = 0, told = false, last = {};
  const lsSeq = () => +localStorage.getItem(VS) || 0;
  const open = () => new Promise((ok, ko) => {
    const r = indexedDB.open("rep-coffre", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("s"); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ko(r.error);
  });
  const read = () => new Promise((ok, ko) => { const r = db.transaction("s").objectStore("s").get("tout"); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
  const flush = () => {
    clearTimeout(timer); timer = 0;
    if (!db || !ready || lsSeq() < seq) return; // stockage vidé sous nos pieds : on garde le bon double
    const data = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (vkey(k)) data[k] = localStorage.getItem(k); }
    last = data;
    try { const t = db.transaction("s", "readwrite", {durability: "strict"}); t.objectStore("s").put({seq: lsSeq(), at: Date.now(), data}, "tout"); t.commit?.(); }
    catch { db = null; open().then(d => { db = d; }).catch(() => { }); }
  };
  const touch = () => {
    if (lsSeq() < seq) for (const k in last) if (localStorage.getItem(k) == null) try { put0.call(localStorage, k, last[k]); } catch { }
    seq = Math.max(seq, lsSeq()) + 1;
    try { put0.call(localStorage, VS, seq); } catch { }
    if (!timer) timer = setTimeout(flush, 60);
  };
  P.setItem = function (k, v) {
    if (this !== localStorage || !vkey(String(k))) return put0.call(this, k, v);
    try { put0.call(this, k, v); }
    catch (e) { if (!told) { told = true; setTimeout(() => impToast("Enregistrement impossible : le stockage du téléphone est plein ou bloqué."), 0); } throw e; }
    if (ready) touch();
  };
  P.removeItem = function (k) { del0.call(this, k); if (ready && this === localStorage && vkey(String(k))) touch(); };
  const parse = x => { try { return JSON.parse(x) || {}; } catch { return {}; } };
  (async () => {
    try {
      db = await open();
      const v = await read();
      if (v && v.seq > lsSeq()) {
        const old = parse(localStorage.getItem("gymlog.v1"));
        for (const k in v.data) put0.call(localStorage, k, v.data[k]);
        // une séance notée entre-temps par l'autre version de l'appli n'est jamais écrasée
        if (Object.keys(old).length) put0.call(localStorage, "gymlog.v1", JSON.stringify({...old, ...parse(v.data["gymlog.v1"])}));
        put0.call(localStorage, VS, v.seq);
        return location.reload();
      }
    } catch { }
    ready = true; touch();
  })();
  addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
  return {flush};
})();

/* ---------- état ---------- */
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } };
let C = load();
C.days ||= {}; C.weights ||= {}; C.recents ||= []; C.custom ||= []; C.fav ||= []; C.lastU ||= {}; C.recipes ||= [];
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(C)) } catch { } };
const iso = d => { const z = new Date(d); z.setMinutes(z.getMinutes() - z.getTimezoneOffset()); return z.toISOString().slice(0, 10) };
let day = iso(new Date()), cview = "jour", dayNow = day;
// l'appli reste souvent ouverte en fond d'un jour à l'autre : si le journal montrait « aujourd'hui », il passe au nouveau jour
function newDay() {
  const t = iso(new Date()); if (t === dayNow || document.querySelector(".csheet")) return;
  if (day === dayNow) day = t;
  if (wday === dayNow) wday = t;
  dayNow = t;
  if (document.body.classList.contains("calmode") && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || "")) renderCal();
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") newDay(); });
setInterval(newDay, 20000);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const r1 = x => Math.round(x * 10) / 10;
const fmt = (x, u) => x == null ? "?" : (u === "kcal" || x >= 100 ? Math.round(x) : x >= 10 ? r1(x) : Math.round(x * 100) / 100).toLocaleString("fr-FR");
const norm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe");

/* ---------- recherche : petits mots ignorés, pluriels tolérés, noms courants reliés aux noms des tables ---------- */
const STOP = new Set("de du des d l la le les a au aux en et ou the of un une".split(" "));
// mot tapé -> autres écritures acceptées
const SYN = {bbq: ["barbecue"], barbecue: ["bbq"], mcdo: ["mcdonald"], macdo: ["mcdonald"], macdonald: ["mcdonald"], mcdonalds: ["mcdonald"], proteinee: ["protein", "proteine"], proteine: ["protein"], proteines: ["protein"], protein: ["proteine"],
  creatine: ["kreatin"], preworkout: ["pre workout"], cola: ["coca"], yaourt: ["yogourt", "yoghurt"], yoghurt: ["yaourt"], ketchup: ["ketchup"], edulcorant: ["sucralose"], cacahuete: ["arachide", "peanut"], cacahuetes: ["arachide", "peanut"], hache: ["hachee"], hachee: ["hache"],
  cuit: ["cuite"], cuite: ["cuit"], cru: ["crue"], crue: ["cru"], grille: ["grillee"], grillee: ["grille"], fume: ["fumee"], seche: ["sechee", "sec"], electrolyte: ["electrolit"], isolat: ["isolate"], isolate: ["isolat", "iso"], vegan: ["vegetal", "vegetale"], vegetale: ["vegan", "vegetal"]};
// aliments des tables -> mots de tous les jours, cherchés en plus du nom
const ALIAS = [
  [/^boisson (a l|a la|au) (amande|avoine|soja|riz|noix de coco|coco|chataigne)/, "lait vegetal"], [/appertise|en conserve/, "boite conserve"], [/^poulet filet/, "blanc escalope aiguillette"], [/^dinde (filet|escalope)/, "blanc escalope aiguillette"],
  [/^flocons d avoine (bouillis|cuits)/, "porridge"], [/^avoine (crue|flocon)|^flocons? d avoine/, "oatmeal"], [/^muesli croustillant/, "granola"], [/beurre de cacahuete/, "peanut butter puree"], [/^cola |soda au cola|^boisson .*cola/, "coca pepsi"],
  [/^fruit du dragon|^pitaya/, "pitaya fruit du dragon"], [/^cafe au lait/, "latte"], [/^eau de source gazeuse ou plate/, "cristaline"], [/^mais doux/, "corn"], [/^gombo/, "okra"], [/^sandwich grec/, "doner kebab"], [/^pain de mie/, "toast"], [/^creme de riz/, "cream of rice"], [/^jambon cuit/, "jambon blanc"], [/^nem /, "rouleau imperial"], [/^pates .*ble complet/, "completes"], [/^semoule de ble/, "couscous"], [/^spaghetti|^pates seches standard/, "spaghetti macaroni penne coquillettes"], [/^falafel/, "pois chiche"], [/^boisson isotonique/, "sport effort"],
];
const clean = t => norm(t).replace(/(\d)\s+%/g, "$1%").replace(/m ?& ?m[’']?s?\b/g, "mms").replace(/\bo[’' ]?tacos/g, "otacos").replace(/domino[’']s/g, "dominos").replace(/\bmc ?(do(nald)?[’']?s?)\b/g, (m, a) => a.startsWith("donald") ? "mcdonald" : "mcdo").replace(/[^a-z0-9%]+/g, " ").trim();
const skey = (name, sub) => { const k = clean(name); return ` ${k} ${sub ? clean(sub) + " " : ""}${ALIAS.reduce((a, [r, w]) => r.test(k) ? a + "| " + w + " " : a, "")}`; };
const DERIV = / (seche|sechee|souffle|nectar|jus|poudre|puree|fourre|fourree|sirop|huile|sauce|farine|sandwich(?! grec)|pizza|plantain|terre|salade|chips|compote|confiture|norvegienne|restaurant|fast food|surgele|surgelee|fume|fumee|vinaigre|tarte|glace) /;
// un mot tapé -> [[écriture, mot entier exigé, pénalité]]
function tokens(q) {
  const all = clean(q).split(" ").filter(Boolean), t = all.filter(w => !STOP.has(w));
  return (t.length ? t : all).map(w => {
    const L = [[w, false, 0]], one = w.length > 3 ? w.replace(/([^s])s$|(eau|eu|ou)x$/, "$1$2") : w;
    if (one !== w) L.push([one, true, 0.2]);
    for (const y of (SYN[w] || []).concat(one !== w && SYN[one] || [])) L.push([y, false, 1]);
    return L;
  });
}
// pénalité d'un mot dans une clé (0 = premier mot du nom), -1 s'il n'y est pas
function hit(k, alts) {
  let best = -1;
  for (const [w, full, pen] of alts) {
    if (!k.includes(w)) continue;
    let i = k.indexOf(" " + w + " "), sc = 0;
    if (i < 0 && !full) { i = k.indexOf(" " + w); sc = i >= 0 && /^[sex]+ /.test(k.slice(i + 1 + w.length, i + 4 + w.length)) ? 0.1 : 1.5; }
    if (i >= 0) sc += pen + (i === 0 ? 0 : 4) + (k.lastIndexOf("|", i) >= 0 ? 1 : 0);
    else if (!full && w.length > 3) sc = 9 + pen;
    else continue;
    if (best < 0 || sc < best) best = sc;
    if (best < 0.5) break;
  }
  return best;
}

/* ---------- données ---------- */
// tables en plus de CIQUAL ; CHAIN : tables officielles des chaînes de restauration
const TABS = {bls: "table BLS 4.0 (Max Rubner-Institut, Allemagne)", usda: "FoodData Central (USDA, États-Unis)", ch: "Base de données suisse des valeurs nutritives (OSAV)", mcd: "brochure nutrition McDonald's France 2025", fgy: "table nutrition Five Guys France 2026", quk: "déclaration nutritionnelle Quick France, août 2026", bk: "valeurs publiées par Burger King France, décembre 2026"};
// dossier des données : vide dans la bêta, "calories/" dans l'appli publique (tools/build_publique.py)
const BASE = window.REP_CAL || "";
const CHAIN = {mcd: 1, fgy: 1, quk: 1, bk: 1};
let DB = null, loading = null;
function loadDB() {
  if (DB) return Promise.resolve(DB);
  return loading ||= Promise.all([
    fetch(BASE + "data/aliments.json?v=" + V).then(r => r.json()),
    fetch(BASE + "data/complements.json?v=" + V).then(r => r.json()),
    LG.foods
  ]).then(([a, s]) => {
    const list = [];
    for (const f of a.foods) list.push({id: f.id, name: f.fr, sub: f.sgrp || f.grp || "", src: "ciq", tab: f.s, n: f.n, imp: f.imp, serving: f.p || null});
    for (const f of s.items) list.push({id: f.id, name: f.name, sub: f.brands, src: "sup", n: f.n, serving: +f.serving_g || null, type: f.type});
    for (const x of list) { x.k = norm(x.name + " " + (x.src === "sup" ? x.sub : "")); x.s = skey(x.name, x.src === "sup" || CHAIN[x.tab] ? x.sub : "");
      // autre langue : on cherche d'abord dans le nom traduit, le nom français marche aussi
      const o = LG.food(x.name); if (o !== x.name) { x.l = norm(o); x.s = ` ${clean(o)} |${x.s}`; } }
    DB = list;
    const by = new Map(list.map(x => [x.id, x.n])); refresh("dataV", V, it => by.get(it.id));
    return DB;
  });
}
// produits de marque (Open Food Facts, les plus scannés en France), chargés à la 1re recherche
let PR = null, PIX = null, prLoading = null;
// PBAD : fiches refusées au contrôle (tools/controle.py) ; pr2 : réserve de produits plus rares, chargée à la demande
let PBAD = new Set(), pr2 = null;
const indexProd = (r, i) => { r.k = " " + clean(r[1] + " " + r[2]) + " "; PIX.set("off:" + r[0], i); };
const loadRare = () => pr2 ||= loadProds().then(() => fetch(BASE + "data/produits2.json?v=" + PV)).then(r => { if (!r.ok) throw 0; return r.json(); }).then(j => {
  const n = PR.length; PR = PR.concat(j.items);
  for (let i = n; i < PR.length; i++) indexProd(PR[i], i);
  pr2.ok = true;
}).catch(e => { pr2 = null; throw e; });
const PCODES = ["kcal", "prot", "carb", "fat", "sugar", "sfa", "fiber", "salt"];
function loadProds() {
  if (PR) return Promise.resolve(PR);
  return prLoading ||= fetch(BASE + "data/produits.json?v=" + PV).then(r => { if (!r.ok) throw 0; return r.json(); }).then(j => {
    PR = j.items; PIX = new Map();
    PR.forEach(indexProd); PBAD = new Set(j.bad);
    fixEst();
    refresh("prodV", PV, it => PIX.has(it.id) && prodItem(PR[PIX.get(it.id)]).n);
    return PR;
  }).catch(e => { prLoading = null; throw e; });
}
// 23/12 : la 1re liste de produits mélangeait étiquette et micronutriments estimés par Open Food Facts.
// Une seule fois : ce qui a été noté avec reprend les valeurs de l'étiquette.
function fixEst() {
  if (C.fixEst) return;
  const fix = it => {
    if (it?.src !== "off" || !it.n || Object.keys(it.n).length < 15) return;
    if (PIX.has(it.id)) it.n = prodItem(PR[PIX.get(it.id)]).n; else for (const c in it.n) if (!PCODES.includes(c) && c !== "na") delete it.n[c];
  };
  for (const d in C.days) if (d >= "2026-12-23") for (const m in C.days[d].meals || {}) C.days[d].meals[m].forEach(fix);
  C.recents.forEach(fix); C.fav.forEach(fix);
  for (const r of (C.saved || []).concat(C.recipes)) (r.items || []).forEach(fix);
  C.fixEst = 1; save();
}
// 27/12 : tables relues, micronutriments corrigés. Une fois par version des données, ce qui est déjà noté reprend les
// valeurs corrigées ; calories et macros notées ne bougent pas, les valeurs complétées à la main (C.over) non plus.
function refresh(key, ver, get) {
  if (C[key] === ver) return;
  const keep = ["kcal", "prot", "carb", "fat"];
  const fix = it => {
    const n = it?.n && it.id && get(it); if (!n) return;
    it.n = Object.assign({}, n, Object.fromEntries(keep.filter(c => it.n[c]).map(c => [c, it.n[c]])));
  };
  for (const d in C.days) for (const m in C.days[d].meals || {}) C.days[d].meals[m].forEach(fix);
  C.recents.forEach(fix); C.fav.forEach(fix);
  for (const r of (C.saved || []).concat(C.recipes)) (r.items || []).forEach(fix);
  C[key] = ver; save();
}
function prodItem(r) {
  const n = {};
  PCODES.forEach((c, i) => { if (r[4 + i] != null) n[c] = [r[4 + i], "e"]; });
  for (const c in r[12] || {}) if (c !== "y" && c !== "v") n[c] = [r[12][c], "e"];
  if (n.salt) n.na = [Math.round(n.salt[0] * 400), "e"];
  return {id: "off:" + r[0], name: r[1], sub: r[2], src: "off", n, serving: r[3] || null, yr: r[12]?.y, lab: r[12]?.v};
}
function searchProds(q) {
  const t = tokens(q);
  if (!PR || t.map(L => L[0][0]).join("").length < 2) return [];
  const own = new Set((DB || []).filter(x => x.src === "sup").map(x => x.id)), out = [];
  for (let i = 0; i < PR.length; i++) {
    let sc = i / 4000, ok = true; // liste triée des plus scannés aux moins scannés
    for (const L of t) { const h = hit(PR[i].k, L); if (h < 0) { ok = false; break; } sc += h >= 4 && h < 9 ? h - 4 : h; }
    if (ok && !own.has("off:" + PR[i][0])) out.push([sc + Math.min(3, PR[i][1].length / 25), i]);
  }
  // même nom, même marque, mêmes calories : un seul (formats différents du même produit)
  const seen = new Map(), res = [];
  for (const [, i] of out.sort((a, b) => a[0] - b[0])) {
    const r = PR[i], ks = seen.get(r.k) || [];
    if (ks.some(k => Math.abs(k - r[4]) <= Math.max(3, k * 0.05))) continue;
    seen.set(r.k, ks.concat(r[4])); if (res.push(prodItem(r)) >= 40) break;
  }
  return res;
}
const findFood = id => (DB || []).find(x => x.id === id) || C.custom.find(x => x.id === id) || recFoods().find(x => x.id === id) || (PIX?.has(id) ? prodItem(PR[PIX.get(id)]) : undefined);

/* ---------- recettes maison : C.recipes = [{id, name, items, cooked (g), parts}] ---------- */
const recWeight = r => +r.cooked > 0 ? +r.cooked : r.items.reduce((a, it) => a + (+it.g || 0), 0);
// valeurs pour 100 g de plat ; "p" = au moins un ingrédient sans valeur, le chiffre est donc un minimum
function recFood(r) {
  const T = totals(r.items), w = recWeight(r), n = {};
  if (w > 0) for (const c in T.t) if (c !== "water") n[c] = [Math.round(T.t[c] / w * 1e6) / 1e4, T.unk[c] ? "p" : "c"];
  const ps = +r.parts > 0 && w > 0 ? Math.round(w / r.parts) : null;
  return {id: r.id, name: r.name, sub: `Recette, ${r.items.length} ingrédient${r.items.length > 1 ? "s" : ""}`, src: "rec", n, part: ps, serving: ps, k: norm(r.name)};
}
const recFoods = () => on("recette") ? C.recipes.map(recFood) : [];

function search(q) {
  const t = tokens(q), cq = clean(q), raw = / (cru|cuit)/.test(" " + cq);
  if (!t.length || !DB) return [];
  const out = [];
  for (const x of DB.concat(C.custom, recFoods())) {
    const k = x.s || skey(x.name);
    let ok = true, sc = 0;
    for (const L of t) { const h = hit(k, L); if (h < 0) { ok = false; break; } sc += h; }
    if (!ok) continue;
    sc += x.src !== "ciq" ? 3 : CHAIN[x.tab] && !cq.includes(clean(x.sub)) ? 4 : 0;
    sc += Math.min(6, x.name.length / 16);
    // l'aliment simple passe avant ses versions transformées, sauf si on les demande
    if (x.src === "ciq") { const d = k.match(DERIV); if (d && !cq.includes(d[1].slice(0, 5))) sc += 3; }
    if (!raw && /, cru|crue/.test(x.k)) sc += 0.5;
    out.push([sc, x]);
  }
  out.sort((a, b) => a[0] - b[0]);
  return out.slice(0, 60).map(o => o[1]);
}

/* ---------- portions en mesures de cuisine (poids moyens, modifiables) ---------- */
const TSP = "petite cuillère", TBSP = "grande cuillère";
function unitsFor(x) {
  if (!x) return [];
  if (x.src === "rec") return x.part ? [["part", x.part]] : [];
  if (/^(mcd|fgy|quk|bk):/.test(x.id) && x.serving) return [["portion", x.serving]];
  const k = norm((x.name || "") + " " + (x.sub || "")), nm = norm(x.name || ""), U = [];
  const has = r => r.test(k), add = (l, g) => { if (g > 0 && !U.some(u => u[0] === l)) U.push([l, Math.round(g * 10) / 10]); };
  const powder = /whey|proteine|isolat|caseine|gainer|poudre|cacao|farine|maizena|fecule/.test(k);
  const sup = x.src === "sup" && x.type !== "creme_de_riz";
  if (sup || /whey|proteine en poudre|isolat de|caseine|gainer/.test(nm)) add(/creatine/.test(k) ? "dose" : "scoop", x.serving || x.n?._serv || (/creatine/.test(k) ? 5 : 30));
  if (/(^|\s)oeufs?(\s|,|$)/.test(nm) && !/blanc|jaune|poudre|pates|chocolat|lapin|poisson|lump|caille/.test(nm)) add("œuf", 50);
  if (/blanc d.?oeuf/.test(nm)) add("blanc d'œuf", 33);
  if (/jaune d.?oeuf/.test(nm)) add("jaune d'œuf", 17);
  const solid = /viande|volaille|poulet|dinde|boeuf|porc|veau|agneau|poisson|thon|saumon|cabillaud|crevette|steak|escalope|filet|fruits? cru|legume|pomme de terre|pates|riz|semoule|quinoa|pain|baguette|biscuit|gateau|pizza|sandwich/.test(k) && !/huile|sauce|creme|beurre|confiture|miel|farine|flocon/.test(nm);
  if ((!solid || powder) && !/(^|\s)oeuf/.test(nm)) {
    const tsp = /huile/.test(nm) ? 4.5 : /beurre(?! de)|margarine/.test(nm) ? 5 : /sucre/.test(nm) && !/sucre de canne liquide/.test(nm) ? 4 : /miel|confiture|sirop|pate a tartiner|beurre de cacahuete|puree d.?(amande|cacahuete|noisette)/.test(nm) ? 7 : powder ? 3 : /sel/.test(nm) ? 6 : 5;
    const tbsp = /huile/.test(nm) ? 13 : /beurre(?! de)|margarine/.test(nm) ? 15 : /sucre/.test(nm) ? 12 : /miel|confiture|sirop|pate a tartiner|beurre de cacahuete|puree d.?(amande|cacahuete|noisette)/.test(nm) ? 20 : powder || /flocon|avoine|muesli|creme de riz/.test(k) || x.type === "creme_de_riz" ? 8 : /graine|chia|lin|sesame/.test(nm) ? 10 : 15;
    add(TSP, tsp); add(TBSP, tbsp);
  }
  if (/pain de mie/.test(nm)) add("tranche", 25); else if (/(^|\s)pain|baguette/.test(nm) && !/epice|chapelure|raisin/.test(nm)) add("tranche", 30);
  if (/jambon|blanc de (poulet|dinde)/.test(nm)) add("tranche", 40);
  if (/saumon fume/.test(nm)) add("tranche", 30);
  if (/bacon|lard/.test(nm)) add("tranche", 15);
  if (/fromage|emmental|cheddar|comte|gouda/.test(nm) && !/blanc|frais/.test(nm)) add("tranche", 20);
  if (/skyr/.test(nm)) add("pot", 150); else if (/yaourt|yoghourt|fromage blanc|petit suisse|dessert lacte|creme dessert/.test(nm)) add("pot", /petit suisse/.test(nm) ? 60 : 125);
  if (/compote/.test(nm)) add("pot", 100);
  if (/(^|\s)lait(\s|,|$)|jus|boisson|soda|smoothie|the |cafe/.test(nm) && !/poudre|concentre|chocolat au lait|riz au lait/.test(nm)) add("verre", 200);
  if (/cereales|muesli|granola|flocon/.test(k)) add("bol", 40);
  if (/soupe|potage|veloute/.test(nm)) add("bol", 250);
  const fruit = [[/banane/, 120], [/(^|\s)pomme(,|\s|$)(?!de terre)/, 150], [/orange/, 150], [/kiwi/, 75], [/clementine|mandarine/, 60], [/avocat/, 140], [/peche|nectarine/, 130], [/poire/, 150], [/tomate(,|\s|$)/, 100], [/datte/, 8], [/abricot/, 45]];
  for (const [r, g] of fruit) if (r.test(nm) && !/jus|compote|sec|seche|confiture|chips/.test(nm)) { add("pièce", g); break; }
  if (/chocolat/.test(nm) && !/boisson|lait chocolate|pate a tartiner/.test(nm)) add("carré", 5);
  if (/amande|noix|noisette|cajou|pistache|cacahuete|arachide/.test(nm) && !/lait|beurre|puree|huile|poudre/.test(nm)) add("poignée", 30);
  return U;
}
const uLabel = (u, n) => { const c = +n; return `${String(c).replace(".", DEC)} ${c > 1 ? u.split(" ").map(w => /^d'/.test(w) ? w : w + "s").join(" ") : u}`; };
const qtyTxt = it => it.u && it.uc ? `${uLabel(it.u, it.uc)} (${fmt(it.g)} g)` : `${fmt(it.g)} g`;
const isFav = id => C.fav.some(f => f.id === id);
const star = on => `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="${on ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3.2l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17.2l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>`;
// code-barres dans un cadre de visée
const barI = `<svg viewBox="0 0 32 24" width="36" height="27" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 7V4a2 2 0 0 1 2-2h3M25 2h3a2 2 0 0 1 2 2v3M30 17v3a2 2 0 0 1-2 2h-3M7 22H4a2 2 0 0 1-2-2v-3"/><g stroke-linecap="butt"><path d="M8 7v10M15 7v10M24 7v10" stroke-width="2.4"/><path d="M11.5 7v10M18.5 7v10M21 7v10" stroke-width="1.3"/></g></svg>`;
const mic = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>`;
const snap = (x, food) => ({id: x.id, name: x.name, sub: food?.sub || x.sub || "", src: x.src, n: x.n, serving: x.serving || food?.serving || null, type: food?.type || x.type});
function copyItems(from, to, keys) {
  const S = dayOf(from), T = dayOf(to); let n = 0;
  for (const k of keys || Object.keys(S.meals || {})) for (const it of S.meals[k] || []) { (T.meals[k] ||= []).push(JSON.parse(JSON.stringify(it))); n++; }
  save(); return n;
}

/* ---------- calculs ---------- */
const dayOf = d => (C.days[d] ||= {meals: {pdj: [], dej: [], din: [], col: []}});
// valeurs complétées par l'utilisateur (depuis l'étiquette), par aliment : C.over[id][code] = [valeur, "u"]
const nOf = it => { const o = C.over?.[it.id]; return o ? Object.assign({}, it.n, o) : it.n; };
// valeur d'une ligne du journal, « ? » si elle est inconnue
const mv = (it, c, u) => { const v = nOf(it)[c]; return v && v[0] != null ? fmt(val(v) * it.g / 100, u) : "?"; };
function totals(items) {
  const t = {}, unk = {}, who = {};
  for (const it of items) { const n = nOf(it); for (const [c] of NUT) {
    const v = n[c];
    if (v && v[0] != null) t[c] = (t[c] || 0) + val(v) * it.g / 100;
    if (flou(v, c)) { unk[c] = (unk[c] || 0) + 1; (who[c] ||= []).push(it); }
  } }
  return {t, unk, who, n: items.length};
}
const allItems = d => Object.values(dayOf(d).meals || {}).flat();
// Équations du calculateur de Julien Venesson (julienvenesson.fr), coefficients repris de sa page.
// w kg, h cm, a ans, m = homme, L = masse maigre kg (null si masse grasse inconnue)
const EQS = [
  ["mifflin", "Mifflin-St Jeor (1990)", (w, h, a, m) => 10 * w + 6.25 * h - 5 * a + (m ? 5 : -161)],
  ["hb", "Harris-Benedict (1919)", (w, h, a, m) => m ? 66.473 + 13.7516 * w + 5.0033 * h - 6.755 * a : 655.0955 + 9.5634 * w + 1.8496 * h - 4.6756 * a],
  ["roza", "Harris-Benedict révisée, Roza & Shizgal (1994)", (w, h, a, m) => m ? 88.362 + 13.397 * w + 4.799 * h - 5.677 * a : 447.593 + 9.247 * w + 3.098 * h - 4.33 * a],
  ["black", "Black et al. (1996)", (w, h, a, m) => (m ? 1.083 : 0.963) * Math.pow(w, 0.48) * Math.pow(h / 100, 0.5) * Math.pow(a, -0.13) * (1000 / 4.1855)],
  ["schofield", "Schofield (1985)", (w, h, a, m) => {
    const t = a < 18 ? [17.686, 658.2, 13.384, 692.6] : a < 30 ? [15.057, 692.2, 14.818, 486.6] : a < 60 ? [11.472, 873.1, 8.126, 845.6] : [11.711, 587.7, 9.082, 658.5];
    return m ? t[0] * w + t[1] : t[2] * w + t[3]; }],
  ["henry", "Oxford / Henry (2005)", w => 14.2 * w + 593],
  ["lorenzo", "De Lorenzo (1999)", (w, h) => 9 * w + 11.7 * h - 857],
  ["haafw", "ten Haaf & Weijs (2014), poids", (w, h, a, m) => 0.239 * (49.94 * w + 24.59 * h - 34.014 * a + 799.257 * (m ? 1 : 0) + 122.502)],
  ["tinw", "Tinsley (2019), poids", w => 24.8 * w + 10],
  ["cun80", "Cunningham (1980), masse maigre", (w, h, a, m, L) => L && 500 + 22 * L, 1],
  ["cun91", "Cunningham (1991), masse maigre", (w, h, a, m, L) => L && 370 + 21.6 * L, 1],
  ["haafl", "ten Haaf & Weijs (2014), masse maigre", (w, h, a, m, L) => L && 0.239 * (95.272 * L + 2026.161), 1],
  ["tinl", "Tinsley (2019), masse maigre", (w, h, a, m, L) => L && 25.9 * L + 284, 1],
];
// jour d'entraînement : séance notée ce jour-là, sinon (aujourd'hui et après) le programme ; l'utilisateur peut forcer
function trainAuto(d) {
  try { const a = JSON.parse(localStorage.getItem("gymlog.v1") || "{}"); if (Object.values(a).some(x => x && x.date === d)) return "séance notée"; } catch { }
  try {
    const P = JSON.parse(localStorage.getItem("gymlog.plan") || "null");
    if (d >= iso(new Date()) && P && Array.isArray(P.days) && P.days.length && P.start) {
      const L = P.days.length, n = Math.round((new Date(d + "T12:00") - new Date(P.start + "T12:00")) / 864e5);
      if (P.days[((n % L) + L) % L]) return "programme";
    }
  } catch { }
  return "";
}
const isTrain = d => { const o = C.days[d]?.tr; return o === true || o === false ? o : !!trainAuto(d); };
// réglages : chaque option est active sauf si l'utilisateur l'a coupée (C.set[clé] = false)
const on = k => C.set?.[k] !== false;
const OPTS = [
  ["Journal", [["micro", "Micronutriments", "Ligne du journal, micros des aliments perso et des objectifs"], ["eau", "Eau bue", "Carte Eau du journal"], ["rep", "Répartition par repas", "Barres protéines et lipides sous chaque repas"], ["tr", "Jours d'entraînement et de repos", "Objectif différent selon les séances"], ["hier", "Bouton « Comme hier »", "Recopier le repas de la veille en un tap"]]],
  ["Ajout d'aliments", [["mesures", "Mesures de cuisine", "Cuillères, œuf, scoop, tranche…"], ["voix", "Saisie à la voix", "Bouton micro à côté de la recherche"], ["rapide", "Ajout rapide", "Juste des kcal et des macros"], ["recette", "Recettes maison", "Un plat enregistré, tu pèses juste ta part"], ["cru", "Badges Cru / Cuit", "Sur les aliments"]]],
  ["Suivi", [["maint", "Maintenance réelle", "Calculée avec ton poids et ton journal"], ["bilan", "Bilan de la semaine", "Propose d'ajuster tes calories selon ta balance"], ["week", "Carte Semaine", "Total et moyenne de la semaine"]]]];
const gear = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>`;
const setBtn = `<button class="k-setb" data-settings>${gear}<span>Réglages</span></button>`;
const lastCopy = () => { const t = +localStorage.getItem("rep.lastexport"); return t ? "Dernière copie : " + dLabel(iso(t)).toLowerCase() + "." : "Aucune copie pour l'instant."; };
// jours de journal notés depuis la dernière copie : rappel discret à partir de 7
function copyDue() {
  if (window.svFresh?.()) return 0; // copie en ligne récente
  if (Date.now() < (+localStorage.getItem("rep.snooze") || 0)) return 0;
  const t = +localStorage.getItem("rep.lastexport") || 0; if (Date.now() - t < 7 * 864e5) return 0;
  const n = Object.keys(C.days).filter(d => d > (t ? iso(t) : "") && kcalOf(d) > 0).length;
  return n >= 7 ? n : 0;
}
function openSettings() {
  const draw = () => `<p class="k-mut" style="margin-top:0">Coupe ce qui ne te sert pas pour un suivi plus simple. Tes données sont gardées, tu peux tout réactiver.</p>
    <div class="k-row k-presets"><button type="button" class="k-btn k-soft" data-preset="simple">Mode simple</button><button type="button" class="k-btn k-soft" data-preset="all">Tout activer</button></div>
    ${OPTS.map(([g, L]) => `<p class="k-mg">${g}</p><div class="k-cc k-setl">${L.map(([k, l, d]) => `<label class="k-sw"><span><b>${l}</b><small>${d}</small></span><input type="checkbox" data-opt="${k}"${on(k) ? " checked" : ""}><i></i></label>`).join("")}</div>`).join("")}
    <p class="k-mg">Sauvegarde</p><div class="k-cc" style="margin-bottom:8px"><p class="k-mut" style="margin:0 0 10px"><b>Sauvegarde en ligne</b><br>${svLine()}</p><div class="k-row" style="gap:8px"><button type="button" class="k-btn k-ok" data-sav="" style="flex:1">${localStorage.getItem("rep.sav") ? "Gérer" : "Activer"}</button><button type="button" class="k-btn k-soft" data-sav="enter" style="flex:1">J'ai déjà un code</button></div></div><div class="k-cc"><p class="k-mut" style="margin:0 0 10px"><b>Copie dans un fichier</b><br>Séances et calories dans un seul fichier, à garder dans Fichiers ou iCloud. ${lastCopy()}</p><div class="k-row" style="gap:8px"><button type="button" class="k-btn k-soft" data-bkx style="flex:1">Faire une copie</button><button type="button" class="k-btn k-soft" data-bki style="flex:1">Restaurer</button></div></div>
    <p class="k-note">Produits de marque : Open Food Facts et ses contributeurs, licence ODbL. Aliments : CIQUAL 2025 (ANSES), BLS 4.0 (Max Rubner-Institut, CC BY 4.0), USDA FoodData Central, Base de données suisse des valeurs nutritives (OSAV). Chaînes : tables officielles des enseignes.</p>
    ${window.LEST ? `<p class="k-mg">Langue</p><div class="k-lg">${LEST.select()}</div>` : ""}
    <p class="k-mg">Un bug ? Une idée ?</p><button type="button" class="k-btn k-acc k-full" data-fb>Nous écrire</button>`;
  sheet("Réglages", draw(), bd => {
    bd.addEventListener("change", e => { const x = e.target.closest("[data-opt]"); if (!x) return; C.set ||= {}; if (x.checked) delete C.set[x.dataset.opt]; else C.set[x.dataset.opt] = false; save(); renderCal(); });
    bd.addEventListener("click", e => {
      const sv = e.target.closest("[data-sav]"); if (sv) return window.repSauv?.("cal", sv.dataset.sav, () => { if (bd.isConnected) bd.innerHTML = draw(); });
      if (e.target.closest("[data-fb]")) return window.repFeedback?.("cal");
      if (e.target.closest("[data-bkx]")) { bkExport(); bd.innerHTML = draw(); return renderCal(); }
      if (e.target.closest("[data-bki]")) return bkImport();
      const pr = e.target.closest("[data-preset]"); if (!pr) return;
      C.set = {}; if (pr.dataset.preset === "simple") for (const [, L] of OPTS) for (const [k] of L) if (!["hier", "mesures"].includes(k)) C.set[k] = false;
      save(); bd.innerHTML = draw(); renderCal();
    });
  });
}
const trOn = () => on("tr") && !!(C.profile?.tr && (+C.profile.trp || +C.profile.trm));
function goals(d) {
  const g = goalsBase();
  if (!g || !d || !trOn()) return g;
  const t = isTrain(d), adj = t ? +C.profile.trp || 0 : -(+C.profile.trm || 0);
  if (!adj) return Object.assign(g, {train: t, adj: 0});
  return Object.assign(g, {kcal: g.kcal + adj, carb: Math.max(0, Math.round(g.carb + adj / 4)), train: t, adj});
}
function goalsBase() {
  const p = C.profile;
  if (!p) return null;
  if (p.mode === "manu") return {kcal: +p.mk, prot: +p.mp, carb: +p.mc, fat: +p.mf, manual: true};
  const w = +p.weight, h = +p.height, a = +p.age, bf = +p.bf;
  const L = bf > 2 && bf < 70 ? w * (1 - bf / 100) : null;
  let eq = EQS.find(e => e[0] === p.eq) || EQS[0], note = "";
  if (eq[3] && !L) { note = "Masse grasse manquante : calcul fait avec Mifflin-St Jeor."; eq = EQS[0]; }
  const bmr = eq[2](w, h, a, p.sex !== "f", L);
  const form = Math.round(bmr * (+p.act || 1.55)), real = p.useTdee && +p.tdee > 800 ? +p.tdee : 0;
  const calc = Math.round((real || form) * (1 + (+p.goal || 0))), kcal = +p.fix > 0 ? +p.fix : calc;
  const prot = Math.round(w * (+p.pkg || 2)), fat = Math.round(w * (+p.fkg || 0.9));
  const carb = Math.max(0, Math.round((kcal - prot * 4 - fat * 9) / 4));
  return {kcal, calc, fixed: +p.fix > 0, prot, fat, carb, bmr: Math.round(bmr), form, real, eqName: eq[1], note, L: L && Math.round(L * 10) / 10};
}
// maintenance réelle : apport moyen des jours notés − variation de poids (droite de tendance) × 7700 kcal/kg, sur 28 jours
function realTdee() {
  const today = iso(new Date()), from = addD(today, -28), N = 28;
  const days = Array.from({length: N}, (_, i) => addD(from, i)).filter(d => d < today);
  const logged = days.filter(d => kcalOf(d) > 0);
  const ws = Object.keys(C.weights).filter(d => d >= from && d <= today).sort();
  const span = ws.length > 1 ? (new Date(ws.at(-1)) - new Date(ws[0])) / 864e5 : 0;
  const need = {days: Math.max(0, 10 - logged.length), span: Math.max(0, 14 - span), w: Math.max(0, 4 - ws.length)};
  if (need.days || need.span || need.w) return {ok: false, need, logged: logged.length, nw: ws.length};
  const xs = ws.map(d => (new Date(d) - new Date(ws[0])) / 864e5), ys = ws.map(d => +C.weights[d]);
  const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length;
  const slope = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const avg = logged.reduce((a, d) => a + kcalOf(d), 0) / logged.length;
  return {ok: true, tdee: Math.round((avg - slope * 7700) / 10) * 10, avg: Math.round(avg), slope, wk: slope * 7, logged: logged.length, nw: ws.length};
}
// bilan de la semaine : rythme voulu (kg/semaine) contre rythme réel ; propose un objectif, l'utilisateur décide
const paceDef = g => g.manual ? 0 : Math.max(-1, Math.min(0.5, Math.round((g.calc - (g.real || g.form)) * 7 / 7700 / 0.05) * 0.05));
function bilan() {
  const g = goalsBase(), p = C.profile; if (!g) return null;
  if (p.pace == null) return {st: "pace"};
  const today = iso(new Date());
  if (C.bil?.at && today < addD(C.bil.at, 7)) return {st: "wait", next: addD(C.bil.at, 7), g};
  const r = realTdee(); if (!r.ok) return {st: "data", r};
  const w7 = Array.from({length: 7}, (_, i) => goals(addD(today, -i)).kcal), cur = w7.reduce((a, b) => a + b, 0) / 7;
  const low = p.sex === "f" ? 1200 : 1500, floor = Math.max(g.manual ? low : Math.max(low, g.bmr), g.prot * 4 + g.fat * 9);
  const bmi = g.manual ? 0 : p.weight / (p.height / 100) ** 2;
  const o = {r, g, cur, off: r.avg - cur};
  if (p.pace < 0 && ((bmi && bmi < 18.5) || (!g.manual && +p.age < 18))) return {st: "stop", ...o};
  // ce qu'il faudrait manger, à 300 kcal près de ce qui est mangé en vrai (pas de saut brutal)
  const raw = r.tdee + p.pace * 1100, need = Math.max(r.avg - 300, Math.min(r.avg + 300, raw)), d = need - cur;
  // objectif déjà bon, ou palier qui partirait dans l'autre sens : c'est l'écart avec ce qui est mangé qui compte
  if (Math.abs(raw - cur) < 80 || Math.abs(d) < 80 || d * (raw - cur) < 0) return {st: "ok", ...o};
  let to = Math.round((g.kcal + d) / 10) * 10, capped = false;
  if (d < 0 && to < floor) { to = Math.ceil(floor / 10) * 10; capped = true; }
  if (d < 0 && to > g.kcal - 30) return {st: "floor", floor, ...o};
  return {st: "prop", to, d: to - g.kcal, capped, ...o};
}
// eau : boissons notées (ml) ; repère EFSA = 2,5 L (homme) / 2 L (femme) d'eau totale, dont ~80 % par les boissons
const wSet = () => +(C.profile ? C.profile.wgoal : C.wgoal) > 0;
const waterGoal = () => wSet() ? Math.round(+(C.profile ? C.profile.wgoal : C.wgoal) * 1000) : (C.profile?.sex === "f" ? 1600 : 2000);
const drop = `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 2.5c-.3 0-.6.2-.8.4C9 5.6 5 10.7 5 14.5a7 7 0 0 0 14 0c0-3.8-4-8.9-6.2-11.6-.2-.2-.5-.4-.8-.4z"/></svg>`;
const dumb = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/></svg>`;
const moon = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>`;
// repère de la source pour cette personne
function repere(c, si) {
  const p = C.profile || {}, v = REF[c]?.[si];
  if (c === "b1" || c === "b3") { const mj = (goalsBase()?.kcal || (si ? 2100 : 2600)) / 239; return Math.round(mj * (c === "b1" ? 0.1 : 1.6) * 10) / 10; }
  if (c === "fe" && si && C.fe16) return 16;
  if (c === "ca" && p.mode === "calc" && +p.age >= 18 && +p.age < 25) return 1000;
  return v;
}
// repère d'un micronutriment : celui saisi par l'utilisateur, sinon celui de la source
// (gardé dans C.micro tant que les objectifs ne sont pas enregistrés, puis dans le profil)
const microSet = () => C.profile?.micro || C.micro || {};
const refOf = (c, si) => +microSet()[c] || repere(c, si);
const sexIdx = () => C.profile?.sex === "f" ? 1 : 0;

/* ---------- interface : interrupteur Perfs | Calories ---------- */
const sw = document.createElement("div");
sw.className = "mswitch";
sw.innerHTML = '<span class="mk"></span><button data-m="perf">Perfs</button><button data-m="cal">Calories</button>';
document.body.append(sw);
const root = document.createElement("div"); root.id = "cal"; root.className = "calx"; document.body.append(root);
const cnav = document.createElement("div"); cnav.className = "calnav";
cnav.innerHTML = '<button data-cv="jour">Journal</button><button data-cv="poids">Suivi</button><button data-cv="obj">Objectifs</button>';
document.body.append(cnav);
function placeMk() {
  const b = sw.querySelector(`[aria-pressed=true]`), mk = sw.querySelector(".mk");
  if (!b) return;
  mk.style.width = b.offsetWidth + "px";
  mk.style.transform = `translateX(${b.offsetLeft - 4}px)`;
}
function setMode(m, anim) {
  const apply = () => {
    document.body.classList.toggle("calmode", m === "cal");
    document.documentElement.classList.toggle("calhtml", m === "cal");
    sw.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.m === m)));
    placeMk();
    const tc = document.querySelector('meta[name="theme-color"]');
    if (tc) tc.content = m === "cal" ? "#0b0b0d" : "#f2f1ed";
    if (m === "cal") { renderCal(); setTimeout(warm, 4000); }
    window.scrollTo(0, 0);
    setTimeout(() => impPop(m), 900);
  };
  try { localStorage.setItem(MKEY, m) } catch { }
  if (!anim || matchMedia("(prefers-reduced-motion: reduce)").matches) return apply();
  // voile circulaire qui part de l'interrupteur
  const b = sw.querySelector(`[data-m="${m}"]`).getBoundingClientRect();
  const x = b.left + b.width / 2, y = b.top + b.height / 2;
  const veil = document.createElement("div");
  veil.className = "calveil" + (m === "cal" ? "" : " lt");
  document.body.append(veil);
  const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const a = veil.animate([{clipPath: `circle(0px at ${x}px ${y}px)`}, {clipPath: `circle(${R}px at ${x}px ${y}px)`}], {duration: 420, easing: "cubic-bezier(.5,0,.2,1)", fill: "forwards"});
  a.onfinish = () => {
    apply();
    veil.animate([{opacity: 1}, {opacity: 0}], {duration: 260, fill: "forwards"}).onfinish = () => veil.remove();
  };
}
sw.addEventListener("click", e => { const b = e.target.closest("button"); if (b && b.getAttribute("aria-pressed") !== "true") setMode(b.dataset.m, true) });
addEventListener("resize", placeMk);

cnav.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  cview = b.dataset.cv; renderCal(); window.scrollTo(0, 0);
});

/* ---------- vues ---------- */
function renderCal() {
  cnav.querySelectorAll("button").forEach(b => b.setAttribute("aria-current", String(b.dataset.cv === cview)));
  if (cview === "poids") return renderPoids();
  if (cview === "obj") return renderObj();
  renderJour();
}
const MCOURT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const dList = d => LG.lang !== "fr" ? new Date(d + "T12:00").toLocaleDateString(LG.loc, {weekday: "short", day: "numeric", month: "short"}) : dLabel(d).replace(/^(\S{3})\S* (\S+) \S+$/, (m, a, b) => `${a}. ${b} ${MCOURT[+d.slice(5, 7) - 1]}`);
const dLabel = d => {
  const t = iso(new Date()), y = iso(Date.now() - 864e5);
  const s = new Date(d + "T12:00").toLocaleDateString("fr-FR", {weekday: "long", day: "numeric", month: "long"});
  return d === t ? "Aujourd'hui" : d === y ? "Hier" : s.charAt(0).toUpperCase() + s.slice(1);
};
const bar = (v, max, col) => `<div class="k-bar"><i style="width:${max ? Math.min(100, 100 * v / max) : 0}%;background:${col}"></i></div>`;

const addD = (d, n) => { const x = new Date(d + "T12:00"); x.setDate(x.getDate() + n); return iso(x); };
const dShort = d => { const [y, m, j] = d.split("-"); return `${j}/${m}`; };
// semaine (lundi → dimanche) du jour affiché : kcal de chaque jour + total de la semaine
const kcalOf = d => C.days[d] ? totals(Object.values(C.days[d].meals || {}).flat()).t.kcal || 0 : 0;
let wkref = null;
function weekStrip(g, ref = day, nav = false) {
  const x = new Date(ref + "T12:00"), mon = addD(ref, -((x.getDay() + 6) % 7)), today = iso(new Date());
  const ds = Array.from({length: 7}, (_, i) => addD(mon, i)), ks = ds.map(kcalOf);
  const gk = ds.map(d => g ? goals(d).kcal : 0), gsum = gk.reduce((a, b) => a + b, 0);
  const tot = ks.reduce((a, b) => a + b, 0), max = Math.max(g ? Math.max(...gk) * 1.15 : 0, ...ks, 1);
  const past = ds.filter(d => d <= today), done = past.filter(d => kcalOf(d) > 0);
  const avg = done.length ? done.reduce((a, d) => a + kcalOf(d), 0) / done.length : 0;
  const gavg = done.length && g ? done.reduce((a, d) => a + goals(d).kcal, 0) / done.length : g?.kcal;
  const cols = ds.map((d, i) => {
    const k = ks[i], hgt = Math.round(k / max * 100), fut = d > today;
    const st = !g || !k ? "" : Math.abs(k - gk[i]) / gk[i] <= 0.05 ? " ok" : k > gk[i] ? " hi" : "";
    return `<button class="k-wd${d === (nav ? today : day) ? " on" : ""}${fut ? " fut" : ""}" data-goday="${d}"><span class="k-wb"><i class="${st}" style="height:${hgt}%"></i>${g ? `<em style="bottom:${Math.round(gk[i] / max * 100)}%"></em>` : ""}</span><small>${LG.letters ? LG.letters[i] : "LMMJVSD"[i]}</small><b>${k ? (k >= 1000 ? (k / 1000).toFixed(1).replace(".", DEC) + "k" : Math.round(k)) : "–"}</b></button>`;
  }).join("");
  return `<div class="k-cc k-week"><div class="k-row"><h3>Semaine</h3><span class="k-sp"></span>${nav ? `<button class="k-ar k-arsm" data-wk="-7" aria-label="Semaine précédente">‹</button>` : ""}<span class="k-mut" style="font-size:13px;margin:0 6px">${dShort(ds[0])} – ${dShort(ds[6])}</span>${nav ? `<button class="k-ar k-arsm" data-wk="7"${ds[6] >= today ? " disabled" : ""} aria-label="Semaine suivante">›</button>` : ""}</div>
    <div class="k-wcols">${cols}</div>
    <div class="k-wtot"><div><small>Total</small><b>${fmt(tot, "kcal")}</b>${g ? `<span> / ${fmt(gsum, "kcal")} kcal</span>` : " kcal"}</div>${done.length ? `<div style="text-align:right"><small>Moyenne / jour noté</small><b>${fmt(avg, "kcal")}</b>${g ? `<span class="${Math.abs(avg - gavg) / gavg <= 0.05 ? "k-okt" : ""}"> ${avg >= gavg ? "+" : "−"}${fmt(Math.abs(avg - gavg), "kcal")}</span>` : ""}</div>` : ""}</div>
    ${g ? bar(tot, gsum, "#7a5cff") + `<p class="k-leg"><i style="background:#22c55e"></i>dans l'objectif (±5 %)<i style="background:#7a5cff"></i>en dessous<i style="background:#c9bfff"></i>au-dessus</p>` : ""}</div>`;
}
// cartes réductibles : « − » en haut à droite, la carte devient une petite tuile rangée en grille sous la date
let uopen = null;
const isMin = id => !!C.ui?.min?.[id];
const minBtn = id => `<button class="k-min" data-min="${id}" aria-label="Réduire">−</button>`;
let mopen = {};
function microsHTML(t, T) {
  const si = sexIdx();
  let h = `<p class="k-note" style="margin-top:0">Barres : part ${Object.keys(microSet()).length ? "de tes objectifs (repère ANSES pour ceux que tu n'as pas saisis)" : "du repère adulte" + (C.profile ? "" : " (homme par défaut)")}. En jaune : aliments dont la valeur est inconnue, le total est donc un minimum.</p>`;
  h += `<details class="k-more k-srcs"><summary>D'où viennent les repères</summary><p class="k-note">Vitamines, minéraux et fibres : ANSES (B1 et B3 calculées sur tes calories, zinc pour une alimentation moyenne en phytates). Manganèse : EFSA. Repères pour adultes en bonne santé, hors grossesse et allaitement.</p></details>`;
  for (const [gk, gl] of GRPS) {
    const codes = NUT.filter(n => n[3] === gk && !MAIN.includes(n[0]));
    h += `<details class="k-cc k-fsec"${gk === "vit" || gk === "min" ? " open" : ""}><summary><h3>${gl}</h3></summary>`;
    for (const [c, l, u] of codes) {
      const v = t[c], ref = refOf(c, si), un = T.unk[c] || 0;
      h += `<div class="k-nut"><span>${l}</span><span class="k-v">${v == null ? "?" : fmt(v, u)} ${u}${ref ? ` <span class="k-mut">/ ${fmt(ref, u)}</span>` : ""}</span>${ref ? bar(v || 0, ref, (v || 0) >= ref ? "var(--c-ok)" : "#8b74ff") : ""}${c === "fe" && si && !microSet().fe ? `<button type="button" class="k-fe16" data-fe16>${C.fe16 ? "Repère pour règles abondantes. Revenir à 11 mg" : "Règles abondantes ? Repère à 16 mg"}</button>` : ""}${un ? `<button class="k-un" data-unk="${c}">${un} aliment${un > 1 ? "s" : ""} sans valeur ${uopen === c ? "▴" : "▾"}</button>${uopen === c ? `<div class="k-unl">${T.who[c].map(it => `<button data-ufic="${esc(it.id)}">${esc(it.name)}<span>Compléter</span></button>`).join("")}</div>` : ""}` : ""}</div>`;
    }
    h += `</details>`;
  }
  return h;
}
function openMicros() {
  sheet("Micronutriments du jour", "", bd => {
    const draw = () => { const T = totals(allItems(day)); bd.innerHTML = microsHTML(T.t, T); };
    draw();
    bd.addEventListener("click", e => {
      if (e.target.closest("[data-fe16]")) { if (C.fe16) delete C.fe16; else C.fe16 = true; save(); draw(); return renderCal(); }
      const uk = e.target.closest("[data-unk]"); if (uk) { const op = [...bd.querySelectorAll("details")].map(d => d.open); uopen = uopen === uk.dataset.unk ? null : uk.dataset.unk; draw(); bd.querySelectorAll("details").forEach((d, i) => d.open = op[i]); return; }
      const uf = e.target.closest("[data-ufic]"); if (uf) { const id = uf.dataset.ufic, it = allItems(day).find(x => x.id === id); openFiche(findFood(id) || it, uopen, () => { const op = [...bd.querySelectorAll("details")].map(d => d.open), y = bd.scrollTop; draw(); bd.querySelectorAll("details").forEach((d, i) => d.open = op[i]); bd.scrollTop = y; }); }
    });
  });
}
function renderJour() {
  const g = goals(day), items = allItems(day), T = totals(items), t = T.t;
  const kc = t.kcal || 0;
  let h = `<div class="k-mhd"><div class="k-row"><small>Ton journal</small><span class="k-sp"></span>${setBtn}</div><h1 class="k-mega">Calories<span>.</span></h1></div><div class="k-dnav"><button data-d="-1" aria-label="Jour précédent">‹</button><b>${dLabel(day)}</b><button data-d="1" aria-label="Jour suivant">›</button></div>`;
  if (!g) h += `<div class="k-cc"><h3>Commence par ton objectif</h3><p class="k-mut">Âge, taille, poids, activité : l'appli calcule tes calories et tes macros. Tu peux tout modifier.</p><button class="k-btn k-acc k-full" data-cv-go="obj">Définir mon objectif</button><button class="k-btn k-soft k-full" data-import style="margin-top:8px">Tu viens d'une autre appli ? Importer tes données</button></div>`;
  if (g && trOn()) {
    const tr = g.train, o = C.days[day]?.tr, why = o === true || o === false ? "choisi par toi" : trainAuto(day) || "pas de séance prévue";
    h += `<button class="k-trp${tr ? " on" : ""}" data-tr>${tr ? dumb : moon}<span><b>${tr ? "Jour d'entraînement" : "Jour de repos"}</b><small>${why}${g.adj ? ` · ${g.adj > 0 ? "+" : "−"}${Math.abs(g.adj)} kcal` : ""}</small></span><i>Changer</i></button>`;
  }
  const left = g ? g.kcal - kc : null;
  h += `<div class="k-cc k-hero"><small class="k-mut">${g ? "Calories restantes" : "Calories consommées"}</small>
    <div class="k-big${left != null && left < 0 ? " k-neg" : ""}">${fmt(g ? left : kc, "kcal")}</div>
    <small class="k-mut">${fmt(kc, "kcal")} mangées${g ? " sur " + fmt(g.kcal, "kcal") + " kcal" : " kcal"}</small>
    ${g ? bar(kc, g.kcal, "#8b74ff") : ""}
    <div class="k-macros">${[["prot", "Protéines", "var(--c-p)"], ["carb", "Glucides", "var(--c-g)"], ["fat", "Lipides", "var(--c-l)"]].map(([c, l, col]) =>
      `<div><small>${l}</small><b>${fmt(t[c] || 0)}</b><span class="k-mut"> ${g ? "/ " + g[c] : ""} g</span>${g ? bar(t[c] || 0, g[c], col) : ""}</div>`).join("")}</div></div>`;
  // repas en lignes fines ; un tap déplie les aliments
  const ml = mealsList(), D0 = dayOf(day), yd = addD(day, -1), hier = {};
  // répartition : part de l'objectif du jour réglée par repas (sinon partagée également)
  const shP = shares("prot"), shL = shares("fat");
  const rpmOf = k => g && on("rep") && shP[k] != null ? {prot: g.prot * shP[k] / 100, fat: g.fat * shL[k] / 100} : null;
  if (on("hier") && day === iso(new Date())) for (const [k] of ml) if (C.days[yd]?.meals?.[k]?.length) hier[k] = 1;
  const orph = Object.keys(D0.meals || {}).filter(k => (D0.meals[k] || []).length && !ml.some(m => m[0] === k)).map(k => [k, MEALS0.find(m => m[0] === k)?.[1] || (k === "imp" ? "Importé" : "Ancien repas")]);
  h += `<div class="k-cc k-meals">`;
  for (const [k, l] of [...ml, ...orph]) {
    const its = D0.meals[k] || [], mt = totals(its).t, op = its.length && mopen[k], rpm = rpmOf(k);
    h += `<div class="k-ml${op ? " op" : ""}"><button class="k-mlh" ${its.length ? `data-mo="${k}"` : `data-add="${k}"`}><span class="k-mlt"><b>${esc(l)}</b><small>${its.length ? esc(its.map(i => i.name.split(",")[0]).join(", ")) : "Rien de noté"}</small>${its.length && rpm ? `<span class="k-rpm">${[["prot", "P", "var(--c-p)"], ["fat", "L", "var(--c-l)"]].map(([c, lt, col]) => `<span><em>${lt} ${fmt(mt[c] || 0)}<i> / ${Math.round(rpm[c])} g</i></em>${rpm[c] ? bar(mt[c] || 0, rpm[c], col) : ""}</span>`).join("")}</span>` : ""}</span>${its.length ? `<span class="k-mlk">${fmt(mt.kcal || 0, "kcal")}<small> kcal</small></span>` : ""}</button>${!its.length && hier[k] ? `<button class="k-hier" data-hier="${k}">Comme hier</button>` : ""}<button class="k-plus" data-add="${k}" aria-label="Ajouter à ${esc(l)}">+</button></div>`;
    if (op) {
      h += `<div class="k-mlb">`;
      its.forEach((it, i) => {
        h += `<div class="k-it" data-it="${k}:${i}"><div class="k-nm"><div>${stateTag(it.name)}${esc(it.name)}</div><small>${qtyTxt(it)} · P ${mv(it, "prot")} · G ${mv(it, "carb")} · L ${mv(it, "fat")}</small></div><b>${mv(it, "kcal", "kcal")}</b></div>`;
      });
      h += `<div class="k-row k-mlact"><button class="k-add k-savem" data-savem="${k}">Enregistrer ce repas</button>${day !== iso(new Date()) ? `<button class="k-add k-copym" data-copym="${k}">Copier vers aujourd'hui</button>` : ""}</div></div>`;
    }
  }
  if (g && on("rep") && items.length) h += `<button class="k-add k-splb" data-split>Régler la répartition protéines / lipides</button>`;
  h += `</div>`;
  if (items.length && day !== iso(new Date())) h += `<button class="k-btn k-soft k-full k-copyd" data-copyd>Copier toute la journée vers aujourd'hui</button>`;
  if (on("eau")) {
    const wml = dayOf(day).water || 0, wg = waterGoal(), fw = Math.round(t.water || 0);
    h += `<div class="k-cc k-water"><div class="k-row"><span class="k-wic">${drop}</span><div><small class="k-mut">Eau bue</small><div class="k-wl">${(wml / 1000).toLocaleString("fr-FR", {maximumFractionDigits: 2})}<span> / ${(wg / 1000).toLocaleString("fr-FR", {maximumFractionDigits: 2})} L</span></div></div><span class="k-sp"></span><button class="k-wset" data-wgoal>Objectif</button></div><div class="k-wbts"><button class="k-wbt k-wm" data-wa="-250" aria-label="Retirer 250 ml"${wml ? "" : " disabled"}>−</button><button class="k-wbt" data-wa="250">+250<small>ml</small></button><button class="k-wbt" data-wa="500">+500<small>ml</small></button><button class="k-wbt" data-wa="750">+750<small>ml</small></button></div>${bar(wml, wg, "#38bdf8")}${fw >= 50 ? `<p class="k-note" style="margin:8px 0 0">+ environ ${(Math.round(fw / 50) * 50).toLocaleString("fr-FR")} ml apportés par tes aliments</p>` : ""}</div>`;
  }
  if (on("bilan") && day === iso(new Date()) && C.profile?.pace != null) { const b = bilan(); if (b?.st === "prop") h += `<button class="k-cc k-microl" data-cv-go="poids"><span><b>Bilan de la semaine</b><small>Je te propose ${b.d > 0 ? "+" : "−"}${fmt(Math.abs(b.d), "kcal")} kcal par jour</small></span><i>›</i></button>`; }
  if (items.length && on("micro")) {
    const si = sexIdx(), refs = NUT.filter(n => (n[3] === "vit" || n[3] === "min") && refOf(n[0], si));
    const ok = refs.filter(n => (t[n[0]] || 0) >= refOf(n[0], si)).length, unk = refs.filter(n => T.unk[n[0]]).length;
    h += `<button class="k-cc k-microl" data-micros><span><b>Micronutriments</b><small>${ok}/${refs.length} repères atteints${unk ? ` · <em>${unk} incomplets</em>` : ""}</small></span><i>›</i></button>`;
  }
  const due = items.length ? copyDue() : 0;
  if (due) h += `<div class="k-cc k-due"><b>Mets une copie à l'abri</b><p class="k-mut">${due} jours de journal depuis ta dernière copie. Si tu perds ton téléphone, ils partent avec.</p><div class="k-row" style="gap:8px"><button class="k-btn k-ok" data-bkx style="flex:1">Faire une copie</button><button class="k-btn k-soft" data-bkl style="flex:1">Plus tard</button></div></div>`;
  root.innerHTML = h;
}

// équations mises en avant, avec à qui elles conviennent
const EQMAIN = [
  ["mifflin", "La plus fiable pour la plupart des gens. Prends-la si tu ne connais pas ta masse grasse."],
  ["tinl", "Faite sur des pratiquants de muscu. La plus adaptée si tu es musclé et que tu connais ta masse grasse."],
  ["cun80", "La référence classique pour les sportifs. Demande ta masse grasse."],
  ["haafw", "Faite sur des sportifs, sans masse grasse. Bien si tu t'entraînes beaucoup sans connaître ton taux."],
];
function renderObj() {
  const p = Object.assign({mode: "calc", sex: "m", age: 25, height: 178, weight: 75, act: 1.55, goal: 0, pkg: 2, fkg: 0.9, eq: "mifflin", bf: "", mk: "", mp: "", mc: "", mf: "", micro: {}, wgoal: C.wgoal || ""}, C.profile || {});
  const g = goals(), si = p.sex === "f" ? 1 : 0;
  const seg = (name, opts, cur) => `<div class="k-seg" data-seg="${name}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${l}</button>`).join("")}</div>`;
  const eqName = id => EQS.find(e => e[0] === id)[1].replace(/, masse maigre$/, " · masse maigre");
  const eqBtn = (id, desc) => `<button type="button" data-v="${id}" aria-pressed="${id === p.eq}"><b>${eqName(id)}</b>${desc ? `<span>${desc}</span>` : ""}</button>`;
  const others = EQS.filter(e => !EQMAIN.some(m => m[0] === e[0]));
  root.innerHTML = `<div class="k-mhd"><div class="k-row"><small>Ton besoin du jour</small><span class="k-sp"></span>${setBtn}</div><h1 class="k-mega sm">Objectifs<span>.</span></h1></div>${g ? `<div class="k-cc k-hero"><small>Ton objectif par jour</small><div class="k-big">${fmt(g.kcal, "kcal")}<span class="u">kcal</span></div><div class="k-macros">${[["Protéines", g.prot], ["Glucides", g.carb], ["Lipides", g.fat]].map(([l, v]) => `<div><small>${l}</small><b>${fmt(v)}</b><span class="k-mut"> g</span></div>`).join("")}</div></div>` : ""}<form class="k-cc" id="objf" novalidate>
    ${seg("mode", [["calc", "Calculer mon besoin"], ["manu", "Je saisis mes besoins"]], p.mode).replace('class="k-seg"', 'class="k-seg k-tabs"')}
    <div data-part="calc"${p.mode === "calc" ? "" : " hidden"}>
      <label>Sexe</label>${seg("sex", [["m", "Homme"], ["f", "Femme"]], p.sex)}
      <div class="k-grid2"><div><label>Âge</label><input name="age" type="number" inputmode="numeric" value="${esc(p.age)}"></div><div><label>Taille (cm)</label><input name="height" type="number" inputmode="numeric" value="${esc(p.height)}"></div></div>
      <label>Poids (kg)</label><input name="weight" type="number" inputmode="decimal" step="0.1" value="${esc(p.weight)}">
      <label class="k-step">Métabolisme de base</label>
      <p class="k-note k-hint" style="margin:0 0 8px">Toutes se trompent d'environ 10 % selon les gens. Prends celle qui te ressemble, puis ajuste avec ta balance.</p>
      <div class="k-acts k-pick" data-seg="eq"${C.profile?.mode === "calc" ? " data-done" : ""}>${EQMAIN.map(([id, d]) => eqBtn(id, d)).join("")}
        <details class="k-more"${others.some(e => e[0] === p.eq) ? " open" : ""}><summary>Autres équations</summary>${others.map(e => eqBtn(e[0], "")).join("")}</details></div>
      <div data-part="bf"${EQS.find(e => e[0] === p.eq)?.[3] ? "" : " hidden"}><label>Masse grasse (%)</label><input name="bf" type="number" inputmode="decimal" step="0.5" value="${esc(p.bf || "")}" placeholder="ex. 14"><p class="k-note" style="margin:6px 0 0">Idéalement mesurée (DEXA, pince bien utilisée). Un chiffre au hasard fausse le résultat.</p></div>
      <label class="k-step" id="st-act">Activité</label><div class="k-acts k-pick" data-seg="act"${C.profile?.mode === "calc" ? " data-done" : ""}>${[[1.2, "Sédentaire", "pas ou peu d'exercice"], [1.375, "Légèrement actif", "sport 1 à 3 fois par semaine"], [1.55, "Modérément actif", "sport 3 à 5 fois par semaine"], [1.725, "Très actif", "sport soutenu 6 à 7 fois par semaine"], [1.9, "Intensément actif", "entraînement intense et métier physique"]].map(([v, l, d]) => `<button type="button" data-v="${v}" aria-pressed="${String(v) === String(p.act)}"><b>${l}</b><span>${d}</span></button>`).join("")}</div>
      <label class="k-step" id="st-goal">Objectif</label>${seg("goal", [[-0.2, "Sèche −20 %"], [-0.1, "Sèche −10 %"], [0, "Maintien"], [0.1, "Prise +10 %"]], p.goal)}
      <div class="k-grid2 k-bigin"><div><label>Protéines (g par kg)</label><input name="pkg" type="number" inputmode="decimal" step="0.1" value="${esc(p.pkg)}"></div><div><label>Lipides (g par kg)</label><input name="fkg" type="number" inputmode="decimal" step="0.1" value="${esc(p.fkg)}"></div></div>
    </div>
    <div data-part="manu"${p.mode === "manu" ? "" : " hidden"}>
      <label>Calories par jour (kcal)</label><input name="mk" type="number" inputmode="numeric" value="${esc(p.mk)}" placeholder="obligatoire">
      <div class="k-grid3"><div><label>Protéines (g)</label><input name="mp" type="number" inputmode="decimal" value="${esc(p.mp)}" placeholder="obligatoire"></div><div><label>Glucides (g)</label><input name="mc" type="number" inputmode="decimal" value="${esc(p.mc)}" placeholder="obligatoire"></div><div><label>Lipides (g)</label><input name="mf" type="number" inputmode="decimal" value="${esc(p.mf)}" placeholder="obligatoire"></div></div>
      <p class="k-note" id="mchk" style="margin:8px 0 0"></p>
      <label>Sexe (pour les repères micros)</label>${seg("sex", [["m", "Homme"], ["f", "Femme"]], p.sex).replace('data-seg="sex"', 'data-seg="sex2"')}
    </div>
    ${on("micro") ? `<button type="button" class="k-btn k-soft k-full k-mibtn" id="mibtn"><span>Modifier mes besoins en micronutriments<small></small></span><i>›</i></button>` : ""}
    <details class="k-more k-ext"${p.tr || p.wgoal ? " open" : ""}><summary>Jours d'entraînement et eau</summary>
      <label>Objectif différent les jours d'entraînement</label>${seg("tr", [["", "Non, le même"], ["1", "Oui"]], p.tr ? "1" : "")}
      <div data-part="tr"${p.tr ? "" : " hidden"}><div class="k-grid2"><div><label>Entraînement (+ kcal)</label><input name="trp" type="number" inputmode="numeric" value="${esc(p.trp || "")}" placeholder="0"></div><div><label>Repos (− kcal)</label><input name="trm" type="number" inputmode="numeric" value="${esc(p.trm || "")}" placeholder="0"></div></div>
      <p class="k-note" style="margin:6px 0 0">À toi de choisir les écarts. Ils sont ajoutés ou retirés sur les glucides. Jour d'entraînement = séance notée dans Perfs, ou prévue au programme ; tu peux changer chaque jour dans le journal.</p></div>
      <label>Eau à boire par jour (L)</label><input name="wgoal" type="number" inputmode="decimal" step="0.1" value="${esc(p.wgoal || "")}" placeholder="${p.sex === "f" ? "1,6" : "2"} (repère EFSA)">
    </details>
    <p class="k-err" id="oerr" hidden></p>
    <button class="k-btn k-acc k-full" style="margin-top:16px">Enregistrer</button></form>
    <div class="k-cc k-links">${[["data-meals", "Mes repas", `${mealsList().length} par jour, renommer ou en ajouter`], on("rep") && ["data-split", "Répartition par repas", "Protéines et lipides"], ["data-import", "Importer mes données", "Depuis une autre appli"]].filter(Boolean).map(([a, l, d]) => `<button type="button" class="lk" ${a}><span>${l}<small>${d}</small></span><i>›</i></button>`).join("")}</div>
    ${g && !g.manual ? `<div class="k-cc" id="ores"><h3>${fmt(g.kcal, "kcal")} kcal par jour</h3><p class="k-mut">Protéines ${g.prot} g · Glucides ${g.carb} g · Lipides ${g.fat} g<br>${g.fixed ? `Ajusté avec ton bilan de la semaine (le calcul donnait ${fmt(g.calc, "kcal")} kcal)<br>` : ""}${g.real ? `Base : ta maintenance réelle, ${fmt(g.real, "kcal")} kcal (onglet Suivi)<br>` : ""}${trOn() ? `Entraînement ${C.profile.trp ? "+" + C.profile.trp : "±0"} kcal · repos ${C.profile.trm ? "−" + C.profile.trm : "±0"} kcal<br>` : ""}Métabolisme de base : ${g.bmr} kcal (${esc(g.eqName)})${g.L ? `<br>Masse maigre : ${String(g.L).replace(".", DEC)} kg` : ""}</p>${g.note ? `<p class="k-note">${g.note}</p>` : ""}<p class="k-note">${g.real ? "Calculée avec ton journal et ta balance." : "C'est une estimation de départ. Après 2 à 3 semaines de journal et de pesées, l'onglet Suivi calcule ta vraie maintenance."}</p>${g.fixed ? `<button type="button" class="k-btn k-soft k-full" data-nofix>Revenir au calcul</button>` : ""}</div>` : ""}`;
  const f = root.querySelector("#objf");
  const part = n => f.querySelector(`[data-part=${n}]`);
  const val = n => f.querySelector(`[name=${n}]`).value;
  const mchk = () => {
    const k = +val("mk"), m = 4 * +val("mp") + 4 * +val("mc") + 9 * +val("mf");
    f.querySelector("#mchk").textContent = m ? `Tes macros font ${Math.round(m)} kcal${k && Math.abs(m - k) / k > 0.05 ? ` (écart de ${Math.round(m - k)} kcal avec tes calories)` : ""}.` : "";
  };
  mchk(); f.addEventListener("input", mchk);
  const mib = f.querySelector("#mibtn"), miTxt = () => { const n = Object.keys(microSet()).length; mib.querySelector("small").textContent = n ? `${n} modifié${n > 1 ? "s" : ""} par toi` : "Repères conseillés pour l'instant"; };
  if (mib) { miTxt(); mib.addEventListener("click", () => openMicroGoals(f.querySelector(`[data-seg=${part("manu").hidden ? "sex" : "sex2"}] [aria-pressed=true]`)?.dataset.v === "f" ? 1 : 0, miTxt)); }
  f.addEventListener("click", e => {
    const b = e.target.closest("[data-seg] button"); if (!b) return;
    const box = b.closest("[data-seg]");
    if (box.classList.contains("k-pick")) {
      // choix fait : les autres options se replient ; un tap sur le choix les rouvre
      if (box.hasAttribute("data-done") && b.getAttribute("aria-pressed") === "true") { box.removeAttribute("data-done"); return; }
      box.setAttribute("data-done", "");
      const nx = box.dataset.seg === "eq" && EQS.find(x => x[0] === b.dataset.v)[3] ? part("bf") : root.querySelector(box.dataset.seg === "eq" ? "#st-act" : "#st-goal");
      setTimeout(() => { nx.scrollIntoView({behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start"}); if (nx === part("bf")) nx.querySelector("input").focus({preventScroll: true}); }, 60);
    }
    box.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    if (box.dataset.seg === "mode") { part("calc").hidden = b.dataset.v !== "calc"; part("manu").hidden = b.dataset.v !== "manu"; const r = root.querySelector("#ores"); if (r) r.hidden = b.dataset.v !== "calc"; }
    if (box.dataset.seg === "tr") part("tr").hidden = !b.dataset.v;
    if (box.dataset.seg === "eq") part("bf").hidden = !EQS.find(x => x[0] === b.dataset.v)[3];
  });
  f.addEventListener("submit", e => {
    e.preventDefault();
    const pick = n => f.querySelector(`[data-seg=${n}] [aria-pressed=true]`)?.dataset.v;
    const np = {mode: pick("mode"), micro: microSet()};
    for (const k of ["age", "height", "weight", "pkg", "fkg", "bf", "mk", "mp", "mc", "mf"]) np[k] = val(k);
    np.tr = !!pick("tr"); np.trp = Math.abs(+val("trp") || 0); np.trm = Math.abs(+val("trm") || 0);
    np.wgoal = +String(val("wgoal")).replace(",", ".") > 0 ? +String(val("wgoal")).replace(",", ".") : "";
    const o = C.profile;
    np.goal = pick("goal");
    if (o?.pace != null && (+o.goal || 0) === (+np.goal || 0) && o.mode === np.mode) np.pace = o.pace;
    if (o?.fix && ["goal", "act", "eq"].every(k => String(o[k]) === String(pick(k)))) np.fix = o.fix;
    if (C.profile?.tdee) { np.tdee = C.profile.tdee; np.useTdee = C.profile.useTdee; }
    for (const k of ["act", "goal", "eq"]) np[k] = pick(k);
    np.sex = pick(np.mode === "manu" ? "sex2" : "sex");
    let err = "";
    if (np.mode === "manu") { if (!(+np.mk > 0 && +np.mp > 0 && +np.mc >= 0 && np.mc !== "" && +np.mf > 0)) err = "Renseigne tes calories et tes trois macros."; }
    else if (!(+np.age > 0 && +np.height > 0 && +np.weight > 0)) err = "Renseigne ton âge, ta taille et ton poids.";
    else if (EQS.find(x => x[0] === np.eq)[3] && !(+np.bf > 2 && +np.bf < 70)) err = "Cette équation a besoin de ta masse grasse.";
    const eb = f.querySelector("#oerr"); eb.hidden = !err; eb.textContent = err;
    if (err) return;
    C.profile = np; delete C.micro;
    // une pesée seulement si le poids vient d'être changé ici (ou s'il n'y en a aucune), pas à chaque réglage enregistré
    if (np.mode === "calc" && np.weight && (!Object.keys(C.weights).length || +np.weight !== +o?.weight)) C.weights[iso(new Date())] = +np.weight;
    save(); cview = "jour"; renderCal(); window.scrollTo(0, 0);
  });
}

// besoins en micronutriments : tous modifiables, avec un avertissement avant d'enregistrer
function openMicroGoals(si, after) {
  const list = NUT.filter(n => !MAIN.includes(n[0])), num = x => String(x).replace(".", DEC), cur = microSet();
  sheet("Mes besoins en micronutriments", `<p class="k-mut" style="margin-top:0">Par jour. En gris : le repère conseillé. Tape un chiffre pour le remplacer, laisse vide pour garder le repère.</p>
    ${GRPS.map(([gk, gl]) => `<p class="k-mg">${gl}</p>` + list.filter(n => n[3] === gk).map(([c, l, u]) => { const r = repere(c, si); return `<label class="k-mi"><span>${l}<small>${r ? `repère ${fmt(r, u)} ${u}` : "pas de repère"}</small></span><input data-mic="${c}" type="text" inputmode="decimal" autocomplete="off" placeholder="${r ? num(r) : "—"}" value="${cur[c] ? num(cur[c]) : ""}"><em>${u}</em></label>`; }).join("")).join("")}
    ${Object.keys(cur).length ? `<button type="button" class="k-btn k-gh k-full" data-mir style="margin-top:18px">Tout remettre aux repères</button>` : ""}
    <div class="k-misave"><p class="k-err" hidden></p><button type="button" class="k-btn k-acc k-full" data-mis>Enregistrer</button></div>`, (bd, close) => {
    const inputs = [...bd.querySelectorAll("[data-mic]")], err = bd.querySelector(".k-err");
    const done = m => { if (C.profile) C.profile.micro = m; else C.micro = m; save(); close(); after?.(); };
    bd.addEventListener("input", e => { e.target.classList.remove("k-bad"); err.hidden = true; });
    bd.querySelector("[data-mir]")?.addEventListener("click", () => inputs.forEach(i => { i.value = ""; }));
    bd.querySelector("[data-mis]").addEventListener("click", () => {
      const m = {}; let bad = null;
      for (const i of inputs) {
        const s = i.value.trim().replace(/\s/g, "").replace(",", "."); if (!s) continue;
        if (/^\d*\.?\d+$/.test(s) && +s > 0) m[i.dataset.mic] = +s; else { i.classList.add("k-bad"); bad ||= i; }
      }
      if (bad) { err.textContent = "Mets un chiffre au-dessus de 0, ou laisse vide."; err.hidden = false; bad.focus(); return; }
      // revenir au repère n'a pas besoin d'avertissement
      const ch = list.filter(([c]) => m[c] && m[c] !== +cur[c] && m[c] !== repere(c, si));
      for (const [c] of list) if (m[c] === repere(c, si) && !cur[c]) delete m[c];
      if (!ch.length) return done(m);
      sheet("Attention", `<p class="k-aw">Ces besoins sont déjà calculés pour toi : la plupart selon ton sexe (repères de l'ANSES), les vitamines B1 et B3 selon tes calories.</p>
        <div class="k-awl">${ch.map(([c, l, u]) => { const o = +cur[c] || repere(c, si); return `<div><span>${l}</span><b>${o ? `<s>${fmt(o, u)}</s> ` : ""}${num(m[c])} ${u}</b></div>`; }).join("")}</div>
        <p class="k-aw"><b>Es-tu sûr de vouloir les modifier ?</b></p>
        <button type="button" class="k-btn k-acc k-full" data-awy>Oui, modifier</button><button type="button" class="k-btn k-gh k-full" data-awn style="margin-top:8px">Non, revenir</button>`, (b2, c2) => {
        b2.querySelector("[data-awy]").addEventListener("click", () => { c2(); done(m); });
        b2.querySelector("[data-awn]").addEventListener("click", c2);
      });
    });
  });
}

let wper = 90, wedit = null, wday = null, wcal = null; // wcal = mois affiché (YYYY-MM) ou null si fermé
function wCalendar(today) {
  const [y, m] = wcal.split("-").map(Number), first = new Date(y, m - 1, 1), n = new Date(y, m, 0).getDate();
  const lead = (first.getDay() + 6) % 7, mo = first.toLocaleDateString("fr-FR", {month: "long", year: "numeric"});
  const prevM = iso(new Date(y, m - 2, 15)).slice(0, 7), nextM = iso(new Date(y, m, 15)).slice(0, 7);
  let cells = "";
  for (let i = 0; i < lead; i++) cells += "<span></span>";
  for (let j = 1; j <= n; j++) {
    const d = `${wcal}-${String(j).padStart(2, "0")}`, fut = d > today;
    cells += `<button type="button" data-wpick="${d}"${fut ? " disabled" : ""} class="${d === wday ? "on" : ""}${d === today ? " td" : ""}${C.weights[d] ? " has" : ""}">${j}</button>`;
  }
  return `<div class="k-calp"><div class="k-calh"><button type="button" class="k-ar" data-wmon="${prevM}" aria-label="Mois précédent">‹</button><b>${mo.charAt(0).toUpperCase() + mo.slice(1)}</b><button type="button" class="k-ar" data-wmon="${nextM}"${nextM > today.slice(0, 7) ? " disabled" : ""} aria-label="Mois suivant">›</button></div>
    <div class="k-calg">${["L", "M", "M", "J", "V", "S", "D"].map(x => `<i>${x}</i>`).join("")}${cells}</div>
    <p class="k-note" style="margin:8px 0 0"><span class="k-dot"></span> jour déjà pesé</p></div>`;
}
const kg = v => String(Math.round(v * 10) / 10).replace(".", DEC);
function wChart(pts) {
  if (pts.length < 2) return "";
  const W = 320, H = 190, L = 36, R = 14, T = 22, B = 26;
  const ys = pts.map(p => p[1]);
  let mn = Math.min(...ys), mx = Math.max(...ys); const pad = Math.max(0.4, (mx - mn) * 0.12); mn -= pad; mx += pad;
  const t0 = +new Date(pts[0][0]), t1 = +new Date(pts.at(-1)[0]);
  const X = d => L + (t1 === t0 ? 0.5 : (+new Date(d) - t0) / (t1 - t0)) * (W - L - R), Y = v => T + (1 - (v - mn) / (mx - mn)) * (H - T - B);
  const line = pts.map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(" ");
  const grid = [mx - pad, (mn + mx) / 2, mn + pad].map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#ffffff1a"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${kg(v)}</text>`).join("");
  // étoile : point le plus bas en sèche, le plus haut en prise, rien en maintien
  const g = C.profile?.mode === "calc" ? +C.profile.goal : 0;
  let star = "", cap = "";
  if (g) {
    const pick = pts.reduce((b, p) => (g < 0 ? p[1] <= b[1] : p[1] >= b[1]) ? p : b);
    const cx = X(pick[0]), cy = Y(pick[1]);
    star = `<g class="k-star" transform="translate(${cx - 11} ${cy - 11}) scale(.22)"><path d="M50 0C53 42 58 47 100 50C58 53 53 58 50 100C47 58 42 53 0 50C42 47 47 42 50 0Z"/></g>`;
    cap = `<p class="k-cap"><svg viewBox="0 0 100 100"><path d="M50 0C53 42 58 47 100 50C58 53 53 58 50 100C47 58 42 53 0 50C42 47 47 42 50 0Z"/></svg>${g < 0 ? "Plus bas de ta sèche" : "Plus haut de ta prise"} : <b>${kg(pick[1])} kg</b> le ${dShort(pick[0])}</p>`;
  }
  const area = `${L},${H - B} ${line} ${X(pts.at(-1)[0]).toFixed(1)},${H - B}`;
  return `<svg class="k-chart" viewBox="0 0 ${W} ${H}">${grid}
    <polygon points="${area}" fill="url(#kwg)"/><defs><linearGradient id="kwg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#7a5cff" stop-opacity=".35"/><stop offset="1" stop-color="#7a5cff" stop-opacity="0"/></linearGradient></defs>
    <polyline class="k-wl" pathLength="1" fill="none" stroke="#7a5cff" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="${line}"/>
    ${pts.length <= 45 ? pts.map(p => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="3" fill="#f2f1ed"/>`).join("") : ""}${star}
    <text x="${L}" y="${H - 6}">${dShort(pts[0][0])}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${dShort(pts.at(-1)[0])}</text></svg>${cap}`;
}
function maintCard() {
  const r = realTdee(), g = goalsBase();
  if (!r.ok) {
    const n = r.need, miss = [n.days && `${n.days} jour${n.days > 1 ? "s" : ""} de journal en plus`, (n.span || n.w) && `des pesées sur au moins 2 semaines (${r.nw} en 4 semaines, il en faut 4)`].filter(Boolean).join(" et ");
    return `<div class="k-cc k-mt"><h3>Ta maintenance réelle</h3><p class="k-mut" style="margin:4px 0 10px">Calculée avec ce que tu manges et l'évolution de ton poids, plus fiable qu'une formule. Il manque ${miss}.</p>${bar(Math.min(r.logged, 10), 10, "#7a5cff")}<p class="k-note" style="margin:6px 0 0">${r.logged}/10 jours notés sur les 4 dernières semaines.</p></div>`;
  }
  const calc = g && !g.manual, using = calc && g.real;
  const wk = r.wk, wtxt = Math.abs(wk) < 0.05 ? "poids stable" : `${wk > 0 ? "+" : "−"}${kg(Math.abs(wk))} kg par semaine`;
  return `<div class="k-cc k-mt"><small class="k-mut">Ta maintenance réelle</small><div class="k-wbig">${fmt(r.tdee, "kcal")}<span> kcal/jour</span></div>
    <p class="k-mut" style="margin:6px 0 0">Tu as mangé en moyenne ${fmt(r.avg, "kcal")} kcal (${r.logged} jours notés) avec ${wtxt} sur 4 semaines.${calc ? ` La formule donnait ${fmt(g.form, "kcal")} kcal (${r.tdee >= g.form ? "+" : "−"}${fmt(Math.abs(r.tdee - g.form), "kcal")}).` : ""}</p>
    ${calc ? (using ? `<p class="k-okt" style="margin:10px 0 0;font-weight:700">Tes objectifs partent de ta maintenance réelle (${fmt(g.real, "kcal")} kcal).</p>${Math.abs(g.real - r.tdee) >= 30 ? `<button class="k-btn k-acc k-full" data-usetdee="1" data-v="${r.tdee}" style="margin-top:10px">Mettre à jour : ${fmt(r.tdee, "kcal")} kcal</button>` : ""}<button class="k-btn k-soft k-full" data-usetdee="0" style="margin-top:8px">Revenir à la formule</button>` : `<button class="k-btn k-acc k-full" data-usetdee="1" data-v="${r.tdee}" style="margin-top:12px">Partir de ${fmt(r.tdee, "kcal")} kcal pour mes objectifs</button>`) : ""}
    <p class="k-note" style="margin:8px 0 0">Les jours non notés et l'eau retenue faussent le chiffre : plus tu notes, plus il est juste.</p></div>`;
}
const paceTxt = v => Math.abs(v) < 0.025 ? "poids stable" : `${v > 0 ? "+" : "−"}${(Math.round(Math.abs(v) * 100) / 100).toLocaleString("fr-FR")} kg par semaine`;
let paceEd = null;
function bilanCard() {
  const b = bilan(); if (!b) return "";
  const p = C.profile, box = (x, c = "") => `<div class="k-cc k-bil${c}"><div class="k-row"><h3>Bilan de la semaine</h3><span class="k-sp"></span>${p.pace != null && paceEd == null ? `<button class="k-wset" data-pace="ed">Rythme</button>` : ""}</div>${x}</div>`;
  if (b.st === "pace" || paceEd != null) {
    const v = paceEd ?? (p.pace ?? paceDef(goalsBase()));
    return box(`<p class="k-mut" style="margin:4px 0 0">À quel rythme veux-tu que ton poids bouge ? Chaque semaine, je compare avec ta balance et je te propose un ajustement. Tu acceptes ou non.</p>
      <div class="k-wstep"><button type="button" class="k-wbt k-wm" data-pace="-" aria-label="Moins"${v <= -0.99 ? " disabled" : ""}>−</button><div><b>${Math.abs(v) < 0.025 ? "0" : (v > 0 ? "+" : "−") + (Math.round(Math.abs(v) * 100) / 100).toLocaleString("fr-FR")}</b><span>kg par semaine</span></div><button type="button" class="k-wbt k-wm" data-pace="+" aria-label="Plus"${v >= 0.49 ? " disabled" : ""}>+</button></div>
      <button class="k-btn k-acc k-full" data-pace="ok">Valider ce rythme</button>`);
  }
  const line = b.r?.ok ? `<div class="k-bil2"><div><small>Tu vises</small><b>${paceTxt(p.pace).replace("par semaine", "/ sem.")}</b></div><div><small>Ta balance, 4 semaines</small><b>${paceTxt(b.r.wk).replace("par semaine", "/ sem.")}</b></div></div>` : "";
  const eat = b.off != null && Math.abs(b.off) >= 100 ? `<p class="k-note" style="margin:8px 0 0">Tu as mangé en moyenne ${fmt(b.r.avg, "kcal")} kcal, soit ${fmt(Math.abs(b.off), "kcal")} de ${b.off > 0 ? "plus" : "moins"} que ton objectif : je pars de ce que tu manges vraiment. Vérifie que tes journées sont notées en entier, sinon le calcul est faux.</p>` : "";
  if (b.st === "data") { const n = b.r.need; return box(`<p class="k-mut" style="margin:4px 0 0">Tu vises : ${paceTxt(p.pace)}. Pour comparer, il me faut encore ${[n.days && `${n.days} jour${n.days > 1 ? "s" : ""} de journal`, (n.span || n.w) && "4 pesées sur au moins 2 semaines"].filter(Boolean).join(" et ")}.</p>`); }
  if (b.st === "wait") return box(`<p class="k-mut" style="margin:4px 0 0">${C.bil.act === "yes" ? `Objectif ajusté à ${fmt(b.g.kcal, "kcal")} kcal.` : "Objectif gardé."} Tu vises : ${paceTxt(p.pace)}. Prochain bilan ${dLabel(b.next).toLowerCase()}.</p>`);
  if (b.st === "ok") return box(line + (eat ? `<p style="margin:10px 0 0;font-weight:700">Ton objectif est bon, je n'y touche pas.</p><p class="k-mut" style="margin:4px 0 0">L'écart vient de ce que tu manges : ${fmt(b.r.avg, "kcal")} kcal en moyenne, soit ${fmt(Math.abs(b.off), "kcal")} de ${b.off > 0 ? "plus" : "moins"} que prévu.</p>` : `<p class="k-okt" style="margin:10px 0 0;font-weight:700">Ton objectif colle à ton rythme, rien à changer.</p>`));
  if (b.st === "stop") return box(line + `<p class="k-warn">Je ne propose pas de baisse de calories avec ${+p.age < 18 ? "ton âge" : "un poids déjà sous le repère de l'OMS (IMC de 18,5)"}. Pour perdre du poids, vois ça avec un médecin ou un diététicien.</p>`);
  if (b.st === "floor") return box(line + `<p class="k-warn">Il faudrait descendre sous ${fmt(b.floor, "kcal")} kcal pour tenir ce rythme. Je ne propose pas plus bas : vise un rythme plus lent.</p>` + eat);
  return box(line + `<div class="k-wbig">${fmt(b.to, "kcal")}<span> kcal par jour</span></div>
    <p class="k-mut" style="margin:6px 0 12px">Je te propose ça au lieu de ${fmt(b.g.kcal, "kcal")}, soit ${b.d > 0 ? "+" : "−"}${fmt(Math.abs(b.d), "kcal")} kcal, sur les glucides.${b.capped ? " Je ne descends pas plus bas." : ""}</p>
    <div class="k-row" style="gap:8px"><button class="k-btn k-ok" data-bil="yes" data-v="${b.to}" style="flex:1">Accepter</button><button class="k-btn k-soft" data-bil="no" style="flex:1">Garder ${fmt(b.g.kcal, "kcal")}</button></div>` + eat);
}
function setGoalKcal(v) {
  const p = C.profile, g = goalsBase();
  if (g.manual) { p.mc = Math.max(0, Math.round(+p.mc + (v - +p.mk) / 4)); p.mk = v; } else p.fix = v;
}
function renderPoids() {
  const ds = Object.keys(C.weights).sort(), today = iso(new Date());
  if (!wday || wday > today) wday = today;
  const from = wper ? iso(new Date(Date.now() - wper * 864e5)) : "";
  const pts = ds.filter(d => d >= from).map(d => [d, C.weights[d]]);
  const last = ds.at(-1), first = pts[0];
  const diff = last && first && pts.length > 1 ? C.weights[last] - first[1] : null;
  const rows = ds.slice().reverse().map((d, i, arr) => {
    const prev = arr[i + 1], dv = prev ? C.weights[d] - C.weights[prev] : null;
    if (wedit === d) return `<form class="k-wrow k-wed" data-wd="${d}"><span>${dLabel(d)}</span><input name="v" type="number" inputmode="decimal" step="0.1" value="${C.weights[d]}"><button class="k-btn k-ok" type="submit">OK</button><button class="k-btn k-del" type="button" data-wdel="${d}">Suppr.</button></form>`;
    return `<button class="k-wrow" data-wedit="${d}"><span>${dList(d)}</span><b>${kg(C.weights[d])} kg</b><small class="${dv > 0 ? "up" : dv < 0 ? "dn" : ""}">${dv == null ? "" : (dv > 0 ? "+" : dv < 0 ? "−" : "±") + kg(Math.abs(dv))}</small><i>Modifier</i></button>`;
  }).join("");
  root.innerHTML = `<div class="k-mhd"><div class="k-row"><small>Poids et semaine</small><span class="k-sp"></span>${setBtn}</div><h1 class="k-mega sm">Suivi<span>.</span></h1></div>
    <div class="k-cc k-hero"><form id="wf">
      <div class="k-dstep"><button type="button" class="k-ar" data-wstep="-1" aria-label="Jour précédent">‹</button><button type="button" class="k-dlab" data-wcal><b>${dLabel(wday)}</b><small>${wday === today ? new Date().toLocaleDateString("fr-FR", {day: "numeric", month: "long"}) : C.weights[wday] ? "déjà pesé : " + kg(C.weights[wday]) + " kg" : "Toucher pour le calendrier"}</small></button><button type="button" class="k-ar" data-wstep="1"${wday >= today ? " disabled" : ""} aria-label="Jour suivant">›</button></div>
      ${wcal ? wCalendar(today) : ""}
      <label>Poids (kg)</label><input name="w" type="number" inputmode="decimal" step="0.1" placeholder="ex. 78,4" value="${esc(C.weights[wday] || "")}">
      <button class="k-btn k-ok k-full" style="margin-top:12px">Noter</button></form></div>
    <div class="k-cc"><div class="k-row"><div><small class="k-mut">Dernière pesée</small><div class="k-wbig">${last ? kg(C.weights[last]) : "—"}<span> kg</span></div></div><span class="k-sp"></span>${diff != null ? `<div class="k-wdiff ${diff > 0 ? "up" : diff < 0 ? "dn" : ""}">${diff > 0 ? "+" : diff < 0 ? "−" : "±"}${kg(Math.abs(diff))} kg<small>sur la période</small></div>` : ""}</div>
      <div class="k-seg k-per" style="margin:12px 0 4px">${[[30, "1 mois"], [90, "3 mois"], [180, "6 mois"], [0, "Tout"]].map(([v, l]) => `<button type="button" data-wper="${v}" aria-pressed="${v === wper}">${l}</button>`).join("")}</div>
      ${pts.length > 1 ? wChart(pts) : `<p class="k-mut" style="margin:14px 0 4px">Note ton poids au moins deux jours pour voir la courbe.</p>`}</div>
    ${rows ? `<div class="k-cc"><h3 style="margin-bottom:6px">Historique des pesées</h3><p class="k-note" style="margin:0 0 6px">Touche une pesée pour la corriger ou la supprimer.</p>${rows}</div>` : ""}
    ${on("bilan") ? bilanCard() : ""}
    ${on("maint") ? maintCard() : ""}
    ${on("week") ? weekStrip(goals(), wkref || today, true) : ""}`;
  const setW = (d, v) => { C.weights[d] = v; if (C.profile && d === Object.keys(C.weights).sort().at(-1)) C.profile.weight = v; save(); };
  root.querySelector("#wf").addEventListener("submit", e => {
    e.preventDefault(); const fd = new FormData(e.target), v = parseFloat(String(fd.get("w")).replace(",", ".")), d = wday;
    if (v > 20 && v < 400 && d <= today) { setW(d, v); renderPoids(); }
  });
  root.querySelectorAll(".k-wed").forEach(f => {
    f.addEventListener("submit", e => { e.preventDefault(); const v = parseFloat(String(f.v.value).replace(",", ".")); if (v > 20 && v < 400) setW(f.dataset.wd, v); wedit = null; renderPoids(); });
    setTimeout(() => f.v.focus(), 30);
  });
}
root.addEventListener("click", e => {
  if (cview !== "poids") return;
  const pa = e.target.closest("[data-pace]");
  if (pa && C.profile) {
    const v = paceEd ?? C.profile.pace ?? paceDef(goalsBase()), k = pa.dataset.pace;
    if (k === "ok") { C.profile.pace = Math.round(v * 100) / 100; delete C.bil; paceEd = null; save(); } else paceEd = k === "ed" ? v : Math.max(-1, Math.min(0.5, v + (k === "+" ? 0.05 : -0.05)));
    return renderPoids();
  }
  const bi = e.target.closest("[data-bil]"); if (bi && C.profile) { if (bi.dataset.bil === "yes") setGoalKcal(+bi.dataset.v); C.bil = {at: iso(new Date()), act: bi.dataset.bil}; save(); renderPoids(); return impToast(bi.dataset.bil === "yes" ? `Objectif : ${fmt(+bi.dataset.v, "kcal")} kcal` : "Objectif gardé"); }
  const ut = e.target.closest("[data-usetdee]"); if (ut && C.profile) { delete C.profile.fix; C.profile.useTdee = ut.dataset.usetdee === "1"; if (C.profile.useTdee) C.profile.tdee = +ut.dataset.v; save(); return renderPoids(); }
  const t = e.target;
  const st = t.closest("[data-wstep]"); if (st) { wday = addD(wday, +st.dataset.wstep); if (wcal) wcal = wday.slice(0, 7); return renderPoids(); }
  if (t.closest("[data-wcal]")) { wcal = wcal ? null : wday.slice(0, 7); return renderPoids(); }
  const mo = t.closest("[data-wmon]"); if (mo) { wcal = mo.dataset.wmon; return renderPoids(); }
  const pk = t.closest("[data-wpick]"); if (pk) { wday = pk.dataset.wpick; wcal = null; renderPoids(); return root.querySelector("#wf [name=w]")?.focus(); }
  const pr = t.closest("[data-wper]"); if (pr) { wper = +pr.dataset.wper; return renderPoids(); }
  const ed = t.closest("[data-wedit]"); if (ed) { wedit = ed.dataset.wedit; return renderPoids(); }
  const dl = t.closest("[data-wdel]"); if (dl) { const last = () => Object.keys(C.weights).sort().at(-1), was = last(); delete C.weights[dl.dataset.wdel]; if (C.profile && dl.dataset.wdel === was && last()) C.profile.weight = C.weights[last()]; wedit = null; save(); return renderPoids(); }
});

root.addEventListener("click", e => {
  const t = e.target;
  const d = t.closest("[data-d]"); if (d) { const x = new Date(day + "T12:00"); x.setDate(x.getDate() + +d.dataset.d); day = iso(x); return renderJour() }
  const go = t.closest("[data-cv-go]"); if (go) { cview = go.dataset.cvGo; return renderCal() }
  if (t.closest("[data-bkx]")) { bkExport(); return renderJour(); }
  if (t.closest("[data-nofix]")) { delete C.profile.fix; save(); return renderObj(); }
  if (t.closest("[data-bkl]")) { localStorage.setItem("rep.snooze", Date.now() + 5 * 864e5); return renderJour(); }
  if (t.closest("[data-meals]")) return openMeals();
  if (t.closest("[data-split]")) return openSplit();
  if (t.closest("[data-settings]")) return openSettings();
  if (t.closest("[data-import]")) return openImport("cal");
  if (t.closest("[data-micros]")) return openMicros();
  const mo = t.closest("[data-mo]"); if (mo) { mopen[mo.dataset.mo] = !mopen[mo.dataset.mo]; return renderJour(); }
  const wk = t.closest("[data-wk]"); if (wk) { wkref = addD(wkref || iso(new Date()), +wk.dataset.wk); return renderPoids(); }
  const uk = t.closest("[data-unk]"); if (uk) { uopen = uopen === uk.dataset.unk ? null : uk.dataset.unk; return renderJour(); }
  const uf = t.closest("[data-ufic]"); if (uf) { const id = uf.dataset.ufic, it = allItems(day).find(x => x.id === id); return openFiche(findFood(id) || it, uopen); }
  const mn = t.closest("[data-min]"), mx = t.closest("[data-max]");
  if (mn || mx) { C.ui ||= {}; C.ui.min ||= {}; if (mn) C.ui.min[mn.dataset.min] = 1; else delete C.ui.min[mx.dataset.max]; save(); return renderJour(); }
  const sm = t.closest("[data-savem]"); if (sm) return openSaveMeal(sm.dataset.savem);
  const cm = t.closest("[data-copym]"), cd = t.closest("[data-copyd]"), hi = t.closest("[data-hier]");
  if (cm || cd || hi) {
    const td = iso(new Date()), n = hi ? copyItems(addD(td, -1), td, [hi.dataset.hier]) : copyItems(day, td, cm ? [cm.dataset.copym] : null);
    if (!hi) { day = td; window.scrollTo(0, 0); }
    renderJour(); return impToast(`${n} aliment${n > 1 ? "s" : ""} copié${n > 1 ? "s" : ""} ${hi ? "depuis hier" : "dans aujourd'hui"}`);
  }
  if (t.closest("[data-wgoal]")) return openWaterGoal();
  const wa = t.closest("[data-wa]"); if (wa) { const D = dayOf(day); D.water = Math.max(0, (D.water || 0) + +wa.dataset.wa); if (!D.water) delete D.water; save(); return renderJour(); }
  if (t.closest("[data-tr]")) { const D = dayOf(day), nv = !isTrain(day); if (nv === !!trainAuto(day)) delete D.tr; else D.tr = nv; save(); return renderJour(); }
  const gd = t.closest("[data-goday]"); if (gd) { day = gd.dataset.goday; cview = "jour"; renderCal(); return window.scrollTo(0, 0); }
  const a = t.closest("[data-add]"); if (a) return openAdd(a.dataset.add);
  const it = t.closest("[data-it]"); if (it) { const [k, i] = it.dataset.it.split(":"); return openQty(dayOf(day).meals[k][+i], k, +i) }
});

/* ---------- feuilles ---------- */
function sheet(title, html, onmount) {
  const s = document.createElement("div"); s.className = "csheet";
  s.innerHTML = `<div class="pan calx"><div class="sh-hd"><h3>${title}</h3><button class="sh-x" aria-label="Fermer">×</button></div><div class="bd">${html}</div></div>`;
  document.body.append(s);
  requestAnimationFrame(() => s.classList.add("on"));
  const close = () => { s._onclose?.(); s.classList.remove("on"); setTimeout(() => s.remove(), 300) };
  s.addEventListener("click", e => { if (e.target === s || e.target.closest(".sh-x")) close() });
  onmount && onmount(s.querySelector(".bd"), close, s);
  return close;
}
// état cru / cuit lu dans le nom : la 1re source d'erreur de pesée
const W = w => new RegExp(`(?<![\\p{L}])(${w})(?![\\p{L}])`, "iu");
const RAW = W("cru|crue|crus|crues"), COOKED = W("cuit|cuite|cuits|cuites|bouilli|bouillie|grillé|grillée|grillés|grillées|rôti|rôtie|poêlé|poêlée|frit|frite|frits|braisé|braisée|vapeur|au four|sauté|sautée|à l'eau|cuisiné|cuisinée");
const ICO_RAW = `<svg viewBox="0 0 24 24"><path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14zm0 0l7-7"/></svg>`;
const ICO_COOK = `<svg viewBox="0 0 24 24"><path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5.3 1.5 1 2.5 2 2.5-1-3 0-6 1-8z"/></svg>`;
const stateTag = (name, sub = "") => { if (!on("cru")) return ""; const c = COOKED.test(name) || (!RAW.test(name) && COOKED.test(sub)), r = RAW.test(name) || (!COOKED.test(name) && RAW.test(sub)); return c && !r ? `<span class="k-st k-cook">${ICO_COOK}Cuit</span>` : r && !c ? `<span class="k-st k-raw">${ICO_RAW}Cru</span>` : ""; };
const srcTag = x => x.src === "sup" ? `<span class="k-tag k-sup">${x.type === "creme_de_riz" ? "Crème de riz" : "Complément"}</span>` : x.src === "off" ? `<span class="k-tag k-off">Produit</span>` : x.src === "rec" ? `<span class="k-tag k-rec">Recette</span>` : x.src === "perso" ? `<span class="k-tag">Perso</span>` : "";
const resRow = x => `<div class="k-res" data-pick="${esc(x.id)}"><div class="k-it k-nm" style="flex:1;min-width:0"><div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600">${isFav(x.id) ? `<span class="k-fst">${star(true)}</span>` : ""}${stateTag(x.name, x.sub)}${esc(x.name)}${srcTag(x)}</div><small class="k-mut">${esc(x.sub || "")}</small></div><span class="k-mut">${fmt(nOf(x).kcal?.[0], "kcal")} kcal</span></div>`;

function openMeals() {
  let L = mealsList().map(m => [...m]);
  const draw = bd => {
    bd.innerHTML = `<p class="k-note" style="margin:0 0 10px">Choisis combien de repas tu fais et comment tu les appelles.</p>
      <div class="k-row" style="gap:8px;margin-bottom:10px"><button type="button" class="k-btn k-gh" data-pre="cl" style="flex:1">Classique</button><button type="button" class="k-btn k-gh" data-pre="meal" style="flex:1">Meal 1, 2…</button><button type="button" class="k-btn k-gh" data-pre="rep" style="flex:1">Repas 1, 2…</button></div>
      ${L.map(([k, n], i) => `<div class="k-mrow"><span class="k-mn">${i + 1}</span><input data-mi="${i}" value="${esc(n)}" maxlength="30" placeholder="Nom du repas">${L.length > 1 ? `<button type="button" class="k-btn k-del" data-mdel="${i}" aria-label="Retirer">Retirer</button>` : ""}</div>`).join("")}
      ${L.length < 10 ? `<button type="button" class="k-add" data-madd>+ Ajouter un repas</button>` : ""}
      <button type="button" class="k-btn k-acc k-full" data-msave style="margin-top:14px">Enregistrer</button>
      <p class="k-note" style="margin:8px 0 0">Retirer un repas ne supprime pas ce que tu as déjà noté dedans.</p>`;
  };
  sheet("Mes repas", "", (bd, close) => {
    draw(bd);
    const sync = () => bd.querySelectorAll("[data-mi]").forEach(i => L[+i.dataset.mi][1] = i.value);
    const used = new Set(Object.values(C.days || {}).flatMap(d => Object.keys(d.meals || {})));
    const newKey = () => { let j = 1; while (L.some(m => m[0] === "r" + j) || used.has("r" + j)) j++; return "r" + j; };
    bd.addEventListener("click", e => {
      const t = e.target; sync();
      const pre = t.closest("[data-pre]");
      if (pre) {
        const v = pre.dataset.pre;
        if (v === "cl") L = MEALS0.map(m => [...m]);
        else L = L.map((m, i) => [m[0], (v === "meal" ? "Meal " : "Repas ") + (i + 1)]);
        return draw(bd);
      }
      if (t.closest("[data-madd]")) { const n = L.length + 1, base = L.every(m => /^Meal \d+$/.test(m[1])) ? "Meal " : L.every(m => /^Repas \d+$/.test(m[1])) ? "Repas " : null; L.push([newKey(), base ? base + n : "Repas " + n]); draw(bd); return bd.querySelector(`[data-mi="${L.length - 1}"]`).focus(); }
      const d = t.closest("[data-mdel]"); if (d) { L.splice(+d.dataset.mdel, 1); return draw(bd); }
      if (t.closest("[data-msave]")) {
        L = L.map((m, i) => [m[0], m[1].trim() || "Repas " + (i + 1)]);
        C.mealcfg = L; save(); close(); renderJour();
      }
    });
  });
}

function openSaveMeal(k) {
  const its = dayOf(day).meals[k] || [], label = mealsList().find(m => m[0] === k)?.[1] || "Repas";
  if (!its.length) return;
  const T = totals(its).t;
  sheet("Enregistrer le repas", `<p class="k-note" style="margin:0 0 10px">Tu pourras le remettre en un tap depuis « + Ajouter », n'importe quel jour.</p>
    <label>Nom</label><input id="mn" maxlength="40" value="${esc(label)}" placeholder="ex. Midi riz poulet">
    <div class="k-cc" style="margin:12px 0 0;background:#16171a">${its.map(it => `<div class="k-nut"><span>${esc(it.name)}</span><span class="k-v">${fmt(it.g)} g</span></div>`).join("")}<div class="k-nut"><span><b>Total</b></span><span class="k-v">${fmt(T.kcal || 0, "kcal")} kcal · P ${fmt(T.prot || 0)} g</span></div></div>
    <button class="k-btn k-acc k-full" id="ms" style="margin-top:14px">Enregistrer</button>`, (bd, close) => {
    const inp = bd.querySelector("#mn");
    bd.querySelector("#ms").addEventListener("click", () => {
      const name = inp.value.trim() || label;
      C.saved ||= [];
      const rec = {name, items: JSON.parse(JSON.stringify(its))}, i = C.saved.findIndex(m => m.name.toLowerCase() === name.toLowerCase());
      if (i >= 0) C.saved[i] = rec; else C.saved.unshift(rec);
      save(); close(); renderJour();
    });
  });
}

// suite d'un choix : ingrédient de recette (cb) ou fiche quantité du repas
const take = (x, meal, cb) => setTimeout(() => cb ? cb(x) : openQty({id: x.id, name: x.name, src: x.src, g: x.serving || (x.src === "sup" && x.type !== "creme_de_riz" ? 30 : 100), n: x.n}, meal, -1, x), 120);
function openAdd(meal, cb) {
  sheet(cb ? "Ajouter un ingrédient" : "Ajouter un aliment", `
    <div class="k-qrow"><input id="q" type="search" placeholder="Aliment ou marque" autocomplete="off">${on("voix") && !cb ? `<button type="button" class="k-mic" id="vo" aria-label="Dire ce que j'ai mangé">${mic}</button>` : ""}</div>
    <button class="k-btn k-scanb" id="bc">${barI}<span>Scanner un code-barres</span></button>
    <div class="k-row k-3b" style="margin:8px 0 10px"><button class="k-btn k-gh" id="pe" style="flex:1">Aliment perso</button>${on("recette") && !cb ? `<button class="k-btn k-gh" id="re" style="flex:1">Recette</button>` : ""}</div>
    <div id="rs"><p class="k-mut">Chargement de la base…</p></div>
    ${on("rapide") && !cb ? `<button type="button" class="k-quick" id="qa">Ajout rapide : juste des kcal et des macros</button>` : ""}`, (bd, close) => {
    const q = bd.querySelector("#q"), rs = bd.querySelector("#rs");
    const pick = x => { close(); take(x, meal, cb); };
    let all = false;
    const showRecents = () => {
      const rec = C.recents.filter(r => !isFav(r.id) && r.src !== "rec").slice(0, 15), sv = cb ? [] : C.saved || [], rc = cb ? [] : recFoods(), noRec = x => !cb || x.src !== "rec";
      rs.innerHTML = (C.fav.some(noRec) ? `<small class="k-mut k-favh">${star(true)} Favoris</small>` + C.fav.filter(noRec).map(resRow).join("") + `<div style="height:12px"></div>` : "")
        + (rc.length ? `<small class="k-mut">Mes recettes</small>` + rc.map(x => `<div class="k-res k-sv"><button type="button" class="k-svb" data-pick="${esc(x.id)}"><b>${esc(x.name)}</b><small class="k-mut">${fmt(x.n.kcal?.[0], "kcal")} kcal pour 100 g${x.part ? ` · part de ${x.part} g` : ""}</small></button><button type="button" class="k-btn k-soft k-mini" data-edrec="${esc(x.id)}">Modifier</button></div>`).join("") + `<div style="height:12px"></div>` : "")
        + (sv.length ? `<small class="k-mut">Mes repas enregistrés</small>` + sv.map((m, i) => `<div class="k-res k-sv"><button type="button" class="k-svb" data-useml="${i}"><b>${esc(m.name)}</b><small class="k-mut">${m.items.length} aliment${m.items.length > 1 ? "s" : ""} · ${fmt(totals(m.items).t.kcal || 0, "kcal")} kcal</small></button><button type="button" class="k-btn k-del" data-delml="${i}">Suppr.</button></div>`).join("") + `<div style="height:12px"></div>` : "")
        + (rec.length ? `<small class="k-mut">Récents</small>` + rec.map(resRow).join("") : sv.length || rc.length ? "" : `<p class="k-mut">Tape un aliment ou un produit : riz, skyr Danone…</p>`);
    };
    rs.addEventListener("click", e => {
      const u = e.target.closest("[data-useml]");
      if (u) { const m = C.saved[+u.dataset.useml]; (dayOf(day).meals[meal] ||= []).push(...m.items.map(x => JSON.parse(JSON.stringify(x)))); save(); close(); renderJour(); return; }
      const d = e.target.closest("[data-delml]");
      if (d) { if (d.dataset.sure) { C.saved.splice(+d.dataset.delml, 1); save(); showRecents(); } else { d.dataset.sure = "1"; d.textContent = "Sûr ?"; } }
    });
    let perr = false;
    loadDB().then(() => { q.value ? run() : showRecents(); return loadProds().then(() => { if (q.value.trim()) run(); }, () => { perr = true; if (q.value.trim()) run(); }); })
      .catch(() => { rs.innerHTML = `<p class="k-mut">Impossible de charger la base d'aliments.</p>` });
    let tm, rare = "";
    const run = () => {
      if (!DB) return;
      const r0 = search(q.value).filter(x => !cb || x.src !== "rec"), P = searchProds(q.value), r = r0.filter(x => isFav(x.id)).concat(r0.filter(x => !isFav(x.id)));
      const cut = !all && P.length && r.length > 15 ? r.slice(0, 12) : r;
      rs.innerHTML = q.value.trim() ? (r.length || P.length || (!PR && !perr) ? cut.map(resRow).join("") + (cut.length < r.length ? `<button type="button" class="k-btn k-soft k-full k-mall" data-all>Voir ${r.length - cut.length} autres aliments</button>` : "")
        + (P.length ? `<small class="k-mut k-prh">Produits de marque</small>` + P.map(resRow).join("") : !PR && !perr ? `<p class="k-mut">Chargement des produits de marque…</p>` : "") : `<p class="k-mut">Rien trouvé. Essaie un autre mot, le code-barres ou un aliment perso.</p>`)
        + (PR && !pr2?.ok ? `<button type="button" class="k-btn k-soft k-full k-mall" data-rare>${rare || "Chercher dans les produits plus rares"}</button>` : "") : "";
      if (!q.value.trim()) showRecents();
    };
    q.addEventListener("input", () => { all = false; clearTimeout(tm); tm = setTimeout(run, 120) });
    rs.addEventListener("click", e => {
      if (e.target.closest("[data-all]")) { all = true; return run(); }
      if (e.target.closest("[data-rare]")) {
        rare = "Chargement…"; run();
        return loadRare().then(() => { rare = ""; run(); }, () => { rare = "Pas de connexion, réessayer"; run(); });
      }
      const er = e.target.closest("[data-edrec]"); if (er) { close(); return setTimeout(() => openRecipe(meal, C.recipes.find(r => r.id === er.dataset.edrec)), 120); }
      const p = e.target.closest("[data-pick]"); if (!p) return;
      const id = p.dataset.pick;
      const x = findFood(id) || C.fav.find(r => r.id === id) || C.recents.find(r => r.id === id);
      if (x) pick(x);
    });
    bd.querySelector("#bc").addEventListener("click", () => { close(); setTimeout(() => openBarcode(meal, cb), 120) });
    bd.querySelector("#pe").addEventListener("click", () => { close(); setTimeout(() => openCustom(meal, cb), 120) });
    bd.querySelector("#re")?.addEventListener("click", () => { close(); setTimeout(() => openRecipe(meal), 120) });
    bd.querySelector("#qa")?.addEventListener("click", () => { close(); setTimeout(() => openQuick(meal), 120) });
    bd.querySelector("#vo")?.addEventListener("click", () => { close(); setTimeout(() => openVoice(meal, true), 120) });
    setTimeout(() => q.focus(), 300);
  });
}

function itemPreview(n, g) {
  const k = c => (n[c]?.[0] ?? null);
  const f = c => k(c) == null ? "?" : (n[c][1] === "p" ? "≥ " : "") + fmt(val(n[c]) * g / 100);
  return `<div class="k-macros"><div><small>Calories</small><b>${k("kcal") == null ? "?" : fmt(k("kcal") * g / 100, "kcal")}</b></div><div><small>Protéines</small><b>${f("prot")} g</b></div><div><small>Glucides</small><b>${f("carb")} g</b></div><div><small>Lipides</small><b>${f("fat")} g</b></div></div>`;
}

function openQty(it, meal, idx, food) {
  const edit = idx >= 0, own = C.custom.find(x => x.id === it.id);
  const serving = food?.serving || it.serving;
  const U = on("mesures") ? unitsFor(food || findFood(it.id) || it) : [];
  let u = edit ? (it.u && U.find(x => x[0] === it.u) ? it.u : null) : (C.lastU[it.id] && U.find(x => x[0] === C.lastU[it.id]) ? C.lastU[it.id] : null);
  const ug = () => U.find(x => x[0] === u)?.[1] || 1;
  const startV = u ? (edit && it.uc ? it.uc : 1) : it.g;
  sheet(esc(it.name), `
    <button type="button" class="k-favb${isFav(it.id) ? " on" : ""}" id="fv">${star(isFav(it.id))}<span>${isFav(it.id) ? "Dans tes favoris" : "Ajouter aux favoris"}</span></button>
    ${U.length ? `<div class="k-seg k-units" id="un"><button type="button" data-u="" aria-pressed="${!u}">Grammes</button>${U.map(([l, g]) => `<button type="button" data-u="${esc(l)}" aria-pressed="${l === u}">${esc(l)}<small>≈ ${String(g).replace(".", DEC)} g</small></button>`).join("")}</div>` : ""}
    <label id="gl">${u ? "Nombre" : "Quantité (g)"}</label><div class="k-qtyw"><input id="g" type="number" inputmode="decimal" step="any" value="${startV}"><span id="geq" class="k-mut"></span></div>
    <div class="k-seg" id="kgch" style="margin-top:8px"></div>
    <label>Repas</label><div class="k-seg" id="ml">${mealsList().map(([k, l]) => `<button type="button" data-m="${k}" aria-pressed="${k === meal}">${esc(l)}</button>`).join("")}</div>
    <div id="pv" style="margin:6px 0 14px">${itemPreview(nOf(it), it.g)}</div>
    ${(food || findFood(it.id))?.lab === 0 ? `<p class="k-labw">La photo de l'étiquette montre des chiffres un peu différents, compare avec ton paquet.</p>` : ""}
    <button class="k-btn k-ok k-full" id="ok">${edit ? "Enregistrer" : "Ajouter"}</button>
    <div class="k-row" style="margin-top:10px"><button class="k-btn k-gh" id="fi" style="flex:1">Voir la fiche complète</button>${edit ? `<button class="k-btn k-red" id="del" style="flex:1">Retirer</button>` : ""}</div>
    ${own ? `<button class="k-btn k-gh k-full" id="ed" style="margin-top:10px">Modifier ou supprimer cet aliment</button>` : ""}`,
  (bd, close) => {
    const gi = bd.querySelector("#g"), pv = bd.querySelector("#pv"), geq = bd.querySelector("#geq"), gch = bd.querySelector("#kgch");
    let m = meal;
    const val = () => parseFloat(String(gi.value).replace(",", ".")) || 0;
    const grams = () => u ? Math.round(val() * ug() * 10) / 10 : val();
    const chips = () => { gch.innerHTML = (u ? [0.5, 1, 2, 3, 4] : [30, 50, 100, 150, 200, 250]).map(v => `<button type="button" data-g="${v}">${u ? String(v).replace(".", DEC) : v + " g"}</button>`).join("") + (!u && serving && !U.some(x => x[1] === serving) ? `<button type="button" data-g="${serving}">1 dose (${serving} g)</button>` : ""); };
    const upd = () => { pv.innerHTML = itemPreview(nOf(it), grams()); geq.textContent = u ? `= ${fmt(grams())} g` : ""; };
    chips(); upd();
    gi.addEventListener("input", upd);
    bd.querySelector("#fv").addEventListener("click", e => {
      const b = e.currentTarget, on = !isFav(it.id);
      C.fav = on ? [snap(it, food)].concat(C.fav.filter(f => f.id !== it.id)).slice(0, 40) : C.fav.filter(f => f.id !== it.id); save();
      b.classList.toggle("on", on); b.innerHTML = `${star(on)}<span>${on ? "Dans tes favoris" : "Ajouter aux favoris"}</span>`;
    });
    bd.addEventListener("click", e => {
      const ub = e.target.closest("[data-u]");
      if (ub) { const g0 = grams(); u = ub.dataset.u || null; bd.querySelectorAll("#un button").forEach(x => x.setAttribute("aria-pressed", String(x === ub))); bd.querySelector("#gl").textContent = u ? "Nombre" : "Quantité (g)"; gi.value = u ? 1 : (g0 || 100); chips(); upd(); return; }
      const b = e.target.closest("[data-g]"); if (b) { gi.value = b.dataset.g; upd() }
      const mb = e.target.closest("[data-m]"); if (mb) { m = mb.dataset.m; bd.querySelectorAll("#ml button").forEach(x => x.setAttribute("aria-pressed", String(x === mb))) }
    });
    bd.querySelector("#ok").addEventListener("click", () => {
      const g = grams();
      if (!(g > 0)) return gi.focus();
      const D = dayOf(day);
      const rec = {id: it.id, name: it.name, src: it.src, g, n: it.n, serving: serving || null};
      if (u) { rec.u = u; rec.uc = val(); C.lastU[it.id] = u; } else delete C.lastU[it.id];
      if (it.src === "import" || it.src === "quick") Object.assign(rec, {sub: it.sub, _k: it._k});
      if (edit && m === meal) D.meals[meal][idx] = rec;
      else { if (edit) D.meals[meal].splice(idx, 1); (D.meals[m] ||= []).push(rec); }
      C.recents = [{id: it.id, name: it.name, sub: food?.sub || it.sub || "", src: it.src, n: it.n, serving: serving || null, type: food?.type}].concat(C.recents.filter(r => r.id !== it.id)).slice(0, 30);
      save(); close(); renderJour();
    });
    bd.querySelector("#del")?.addEventListener("click", () => { dayOf(day).meals[meal].splice(idx, 1); save(); close(); renderJour() });
    bd.querySelector("#fi").addEventListener("click", () => openFiche(food || findFood(it.id) || it, null, upd));
    bd.querySelector("#ed")?.addEventListener("click", () => {
      const g = grams(); close();
      // une fois corrigé, on revient sur la quantité avec les bonnes valeurs
      setTimeout(() => openCustom(meal, null, own, x => setTimeout(() => edit ? openQty(dayOf(day).meals[meal][idx], meal, idx, x) : openQty(Object.assign({}, it, {name: x.name, n: x.n, g: g || it.g}), meal, -1, x), 120)), 120);
    });
  });
}

function openFiche(x, focus, back) {
  let edit = focus || null;
  const draw = bd => {
    const n = nOf(x), cnt = NUT.filter(([c]) => !flou(n[c], c)).length, unknown = NUT.length - cnt;
    const row = ([c, l, u]) => {
      const v = n[c], part = v && v[1] === "p";
      if (flou(v, c)) return edit === c
        ? `<form class="k-nut k-fill" data-fillf="${c}"><span>${l}</span><span class="k-v"><input name="v" type="number" inputmode="decimal" step="any" placeholder="pour 100 g"> ${u} <button class="k-btn k-ok">OK</button></span></form>`
        : `<button class="k-nut k-unk" data-fill="${c}"><span>${l}</span><span class="k-v">${v && v[0] != null ? (part ? "≥ " : "< ") + fmt(v[0], u) + " " + u : "?"} <i>Compléter</i></span></button>`;
      const q = v[1], val = q === "t" ? "traces" : q === "<" ? "< " + fmt(v[0], u) + " " + u : fmt(v[0], u) + " " + u;
      return `<div class="k-nut"><span class="${q === "i" ? "k-imp" : q === "u" ? "k-usr" : ""}">${l}${q === "i" ? " ≈" : q === "u" ? " · toi" : ""}</span><span class="k-v">${val}${q === "u" ? ` <button class="k-x" data-unfill="${c}" aria-label="Effacer">×</button>` : ""}</span></div>`;
    };
    const sec = (title, codes) => { const known = codes.filter(([c]) => !flou(n[c], c)).length; return `<details class="k-cc k-fsec"${known || codes.some(z => z[0] === edit) || title === "Énergie et macros" ? " open" : ""}><summary><h3>${title}</h3><small>${known}/${codes.length} connues</small></summary>${codes.map(row).join("")}</details>`; };
    const src = TABS[x.tab] || (x.src === "ciq" ? "Table CIQUAL 2025 (ANSES)" + (x.imp ? ", complétée par " + Object.keys(x.imp).map(k => k === "bls" ? "BLS 4.0 (Allemagne)" : "USDA (États-Unis)").join(" et ") : "")
      : x.src === "sup" ? "Étiquette du produit (Open Food Facts)" + (Object.values(x.n).some(v => v[1] === "i") ? " + profil type pour les valeurs absentes" : "")
      : x.src === "off" ? (["Fiche Open Food Facts. La photo de l'étiquette montre des chiffres différents : compare avec ton paquet", "Étiquette du produit (Open Food Facts), chiffres vérifiés sur la photo", "Chiffres relus sur la photo de l'étiquette (Open Food Facts)"][x.lab] || "Étiquette du produit (Open Food Facts)") + (x.yr ? `, photographiée en ${x.yr} : la recette a pu changer` : "") : x.src === "rec" ? "Calculé avec tes ingrédients (≥ : un ingrédient n'a pas cette valeur, c'est un minimum)" : "Saisi par toi");
    bd.innerHTML = `<p class="k-mut" style="margin-top:0">Pour 100 g · <b style="color:var(--c-ink)">${cnt}</b> valeurs connues, <span style="color:#fbbf24">${unknown} inconnues</span> sur les ${NUT.length} suivies</p>
      <p class="k-note" style="margin:0 0 10px">Une valeur inconnue n'est jamais comptée comme 0. Si elle est sur l'étiquette, touche « Compléter ».</p>
      ${sec("Énergie et macros", NUT.filter(z => z[3] === "m"))}${sec("Vitamines", NUT.filter(z => z[3] === "vit"))}${sec("Minéraux", NUT.filter(z => z[3] === "min"))}${sec("Acides gras", NUT.filter(z => z[3] === "ag"))}${sec("Acides aminés", NUT.filter(z => z[3] === "aa"))}
      <p class="k-note">Source : ${src}. <span class="k-imp">≈ violet</span> : estimée d'un aliment équivalent. <span class="k-usr">· toi</span> : complétée par toi, appliquée à chaque fois que tu notes cet aliment.</p>`;
    const f = bd.querySelector("[data-fillf]");
    if (f) { const i = f.querySelector("input"); setTimeout(() => { i.focus(); f.scrollIntoView({block: "center"}); }, 30); }
  };
  sheet(esc(x.name), "", (bd, close, s) => {
    s._onclose = back;
    draw(bd);
    bd.addEventListener("click", e => {
      const fl = e.target.closest("[data-fill]"); if (fl) { edit = fl.dataset.fill; return draw(bd); }
      const uf = e.target.closest("[data-unfill]"); if (uf) { delete C.over[x.id][uf.dataset.unfill]; save(); draw(bd); renderCal(); }
    });
    bd.addEventListener("submit", e => {
      const f = e.target.closest("[data-fillf]"); if (!f) return;
      e.preventDefault();
      const v = parseFloat(String(f.v.value).replace(",", "."));
      if (v >= 0) { C.over ||= {}; (C.over[x.id] ||= {})[f.dataset.fillf] = [v, "u"]; save(); renderCal(); }
      edit = null; draw(bd);
    });
  });
}

// apports de référence des étiquettes (règlement UE 1169/2011)
const NRV = {vit_a:800,vit_d:5,vit_e:12,vit_k1:75,vit_c:80,b1:1.1,b2:1.4,b3:16,b5:6,b6:1.4,b7:50,b9:200,b12:2.5,ca:800,fe:14,mg:375,p:700,k:2000,zn:10,cu:1,mn:2,se:55,i:150};
// prep : valeurs du produit préparé ; water : eau, dont les minéraux sont souvent saisis par litre au lieu de 100 g
function offToN(nm, prep, water) {
  const M = {"energy-kcal_100g":["kcal",1],"proteins_100g":["prot",1],"carbohydrates_100g":["carb",1],"sugars_100g":["sugar",1],"fiber_100g":["fiber",1],"fat_100g":["fat",1],"saturated-fat_100g":["sfa",1],"monounsaturated-fat_100g":["mufa",1],"polyunsaturated-fat_100g":["pufa",1],"trans-fat_100g":["trans",1],"cholesterol_100g":["chol",1e3],"salt_100g":["salt",1],"sodium_100g":["na",1e3],"alcohol_100g":["alcohol",0.789],"omega-3-fat_100g":["omega3",1],"vitamin-a_100g":["vit_a",1e6],"vitamin-d_100g":["vit_d",1e6],"vitamin-e_100g":["vit_e",1e3],"vitamin-k_100g":["vit_k1",1e6],"vitamin-c_100g":["vit_c",1e3],"vitamin-b1_100g":["b1",1e3],"vitamin-b2_100g":["b2",1e3],"vitamin-pp_100g":["b3",1e3],"vitamin-b6_100g":["b6",1e3],"vitamin-b9_100g":["b9",1e6],"vitamin-b12_100g":["b12",1e6],"biotin_100g":["b7",1e6],"pantothenic-acid_100g":["b5",1e3],"calcium_100g":["ca",1e3],"iron_100g":["fe",1e3],"magnesium_100g":["mg",1e3],"phosphorus_100g":["p",1e3],"potassium_100g":["k",1e3],"zinc_100g":["zn",1e3],"copper_100g":["cu",1e3],"manganese_100g":["mn",1e3],"selenium_100g":["se",1e6],"iodine_100g":["i",1e6]};
  const n = {};
  for (const k in M) { const v = parseFloat(nm[prep ? k.replace("_100g", "_prepared_100g") : k]); if (!isNaN(v) && v >= 0 && !(water && NUT.some(z => z[0] === M[k][0] && z[3] !== "m"))) n[M[k][0]] = [Math.round(v * M[k][1] * 1e4) / 1e4, "e"] }
  // un 0 en micronutriment est presque toujours une case laissée vide : on préfère « inconnu »
  for (const c in n) if (!n[c][0] && !PCODES.includes(c) && c !== "na") delete n[c];
  // erreurs d'unité (µg saisis pour des mg…) : sous 2 % ou au-dessus de 3 fois l'apport de référence UE pour 100 g, inconnu.
  // Mêmes règles que tools/micros.py, sans la photo de l'étiquette pour trancher.
  for (const c in NRV) if (n[c]?.[0] && (n[c][0] < NRV[c] * 0.02 || n[c][0] > NRV[c] * (c === "vit_e" && n.fat?.[0] > 60 ? 11 : 3))) delete n[c];
  // micronutriments recopiés d'une base inconnue par un contributeur (aucune étiquette n'en porte autant sans biotine) : écartés
  const more = Object.keys(n).filter(c => !PCODES.includes(c) && c !== "na");
  if (more.length >= 9 && (n.cu || n.mn || n.se) && !n.b7) for (const c of more) delete n[c];
  return n;
}
// fiche scannée absente de la liste : elle a été refusée au contrôle, ou ses chiffres ne tiennent pas debout
function doubt(x, code) {
  const v = c => x.n[c]?.[0] || 0, k = v("kcal"), sum = v("prot") + v("carb") + v("fat");
  const e = 4 * v("prot") + 4 * v("carb") + 9 * v("fat") + 2 * v("fiber") + 7 * v("alcohol");
  if (!x.n.prot || !x.n.carb || !x.n.fat) return "";
  if (sum > 102 || k > 905 || v("sugar") > v("carb") + 2 || v("sfa") > v("fat") + 1.5) return "valeurs impossibles";
  if (Math.abs(e - k) > Math.max(15, k * 0.2)) return `${fmt(k)} kcal affichées, environ ${fmt(e)} d'après les macros`;
  return PBAD.has(code) || PBAD.has(code.padStart(13, "0")) ? "valeurs douteuses, ou contredites par la photo de son étiquette" : "";
}
// scan : détecteur natif du navigateur s'il existe, sinon ZXing (chargé seulement à la 1re utilisation)
let zxingP = null;
const loadZXing = () => zxingP ||= new Promise((ok, ko) => { const sc = document.createElement("script"); sc.src = BASE + "vendor/zxing.min.js?v=1"; sc.onload = () => ok(window.ZXing); sc.onerror = ko; document.head.append(sc); });
function openBarcode(meal, cb) {
  sheet("Code-barres", `<div class="k-scan"><video id="cam" playsinline muted autoplay></video><div class="k-scanf"><i></i></div><p id="cst">Ouverture de l'appareil photo…</p></div>
    <label>Ou tape les chiffres</label><div class="k-row" style="gap:8px"><input id="code" inputmode="numeric" placeholder="Ex. 3017620422003"><button class="k-btn k-acc" id="go">Chercher</button></div><div id="out" style="margin-top:12px"></div>`, (bd, close, sh) => {
    const out = bd.querySelector("#out"), cst = bd.querySelector("#cst"), vid = bd.querySelector("#cam");
    let stream = null, stop = () => {}, done = false;
    const go = async code => {
      code = String(code || bd.querySelector("#code").value).replace(/\D/g, "");
      if (code.length < 6) return;
      bd.querySelector("#code").value = code;
      await Promise.all([loadDB(), loadProds()]).catch(() => {});
      const local = findFood("off:" + code) || findFood("off:" + code.padStart(13, "0"));
      if (local) { close(); return take(local, meal, cb); }
      out.innerHTML = `<p class="k-mut">Recherche du produit ${code}…</p>`;
      try {
        const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_fr,brands,nutriments,serving_quantity,categories_tags`);
        const j = await r.json();
        if (!j.product) { out.innerHTML = `<p class="k-mut">Produit ${code} introuvable dans Open Food Facts. Tu peux le créer en aliment perso.</p>`; done = false; return }
        const p = j.product, nm = p.nutriments || {}, prep = nm["energy-kcal_100g"] == null && nm["energy-kcal_prepared_100g"] != null;
        const water = (p.categories_tags || []).includes("en:waters") && !(nm["energy-kcal_100g"] > 0), n = offToN(nm, prep, water);
        if (water) for (const c of ["kcal", "prot", "carb", "fat"]) n[c] ||= [0, "z"];
        if (n.na && !n.salt) n.salt = [r1(n.na[0] * 2.5 / 1000), "e"];
        const x = {id: "off:" + code, name: p.product_name_fr || p.product_name || "Produit " + code, sub: (p.brands || "") + (prep ? " · valeurs du produit préparé" : ""), src: "off", n, serving: +p.serving_quantity || null};
        if (!n.kcal) { out.innerHTML = `<p class="k-mut">Ce produit n'a pas de valeurs nutritionnelles dans Open Food Facts.</p>`; done = false; return }
        const why = doubt(x, code);
        if (why) {
          out.innerHTML = `<p class="k-mut"><b>${esc(x.name)}</b> : la fiche Open Food Facts a l'air fausse (${why}). Compare avec l'étiquette, ou recopie-la en aliment perso.</p><button class="k-btn k-soft k-full" id="anyway">L'étiquette dit pareil, continuer</button>`;
          out.querySelector("#anyway").onclick = () => { close(); take(x, meal, cb); };
          done = false; return;
        }
        close(); take(x, meal, cb);
      } catch { out.innerHTML = `<p class="k-mut">Pas de connexion à Open Food Facts.</p>`; done = false; }
    };
    const found = code => { if (done) return; done = true; navigator.vibrate?.(60); bd.querySelector(".k-scan").classList.add("ok"); cst.textContent = "Code lu : " + code; go(code); };
    sh._onclose = () => { stop(); stream?.getTracks().forEach(t => t.stop()); };
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { cst.textContent = "Appareil photo indisponible ici : tape les chiffres."; return; }
      try { stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: {ideal: "environment"}, width: {ideal: 1280}, height: {ideal: 720}}, audio: false}); }
      catch { cst.textContent = "Accès à l'appareil photo refusé. Autorise-le dans les réglages de Safari, ou tape les chiffres."; return; }
      if (!sh.isConnected) return stream.getTracks().forEach(t => t.stop());
      vid.srcObject = stream; await vid.play().catch(() => {});
      cst.textContent = "Vise le code-barres";
      const fmts = ["ean_13", "ean_8", "upc_a", "upc_e"];
      if ("BarcodeDetector" in window && (await BarcodeDetector.getSupportedFormats?.() || []).includes("ean_13")) {
        const det = new BarcodeDetector({formats: fmts}); let on = true; stop = () => on = false;
        const tick = async () => { if (!on || done) return; try { const r = await det.detect(vid); if (r[0]) return found(r[0].rawValue); } catch {} setTimeout(tick, 120); };
        tick();
      } else {
        try {
          const Z = await loadZXing(), hints = new Map();
          hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E]);
          hints.set(Z.DecodeHintType.TRY_HARDER, true);
          const rd = new Z.MultiFormatReader(); rd.setHints(hints);
          const cv = document.createElement("canvas"), cx = cv.getContext("2d", {willReadFrequently: true}); let on = true; stop = () => on = false;
          const tick = () => {
            if (!on || done) return;
            const w = vid.videoWidth, h = vid.videoHeight;
            if (w) { const cw = Math.round(w * 0.8), ch = Math.round(h * 0.4); cv.width = cw; cv.height = ch; cx.drawImage(vid, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, cw, ch);
              try { const r = rd.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(cv)))); if (r) return found(r.getText()); } catch {} }
            setTimeout(tick, 150);
          };
          tick();
        } catch { cst.textContent = "Lecteur indisponible : tape les chiffres."; }
      }
    })();
    bd.querySelector("#go").addEventListener("click", () => go());
    bd.querySelector("#code").addEventListener("keydown", e => { if (e.key === "Enter") go() });
  });
}
// part (en %) de l'objectif du jour pour chaque repas : celle réglée par l'utilisateur,
// sinon le reste partagé également entre les repas non réglés (marche pour n'importe quel nombre de repas)
function shares(c) {
  const ml = mealsList(), sp = C.split || {}, set = k => sp[k]?.[c] != null;
  const used = ml.reduce((a, [k]) => a + (set(k) ? sp[k][c] : 0), 0), free = ml.filter(([k]) => !set(k)).length;
  const rest = free ? Math.max(0, 100 - used) / free : 0;
  return Object.fromEntries(ml.map(([k]) => [k, set(k) ? sp[k][c] : rest]));
}
function openSplit() {
  const g = goals(day), NU = [["prot", "Protéines", "var(--c-p)"], ["fat", "Lipides", "var(--c-l)"]];
  const pc = x => Math.round(x * 10) / 10, pcs = x => pc(x).toLocaleString("fr-FR");
  const draw = () => {
    const sh = {prot: shares("prot"), fat: shares("fat")}, tot = c => Object.values(sh[c]).reduce((a, b) => a + b, 0);
    return `<p class="k-mut" style="margin-top:0">Quelle part de tes protéines et lipides du jour tu prévois à chaque repas. Ex. un pré-entraînement presque que glucides : mets-le bas. Touche un chiffre pour le taper au %. Les repas que tu ne touches pas se partagent le reste.</p>
      ${mealsList().map(([k, l]) => `<div class="k-cc k-spl"><b>${esc(l)}</b>${NU.map(([c, n, col]) => `<div class="k-splr"><span style="color:${col}">${n}</span><button type="button" class="k-wbt" data-sp="${k}:${c}:-5" aria-label="Moins">−</button><em><span class="k-spi"><input type="number" inputmode="numeric" min="0" max="100" data-spv="${k}:${c}" value="${pc(sh[c][k])}" aria-label="${n} en %"> %</span>${g ? `<i>${Math.round(g[c] * sh[c][k] / 100)} g</i>` : ""}</em><button type="button" class="k-wbt" data-sp="${k}:${c}:5" aria-label="Plus">+</button></div>`).join("")}</div>`).join("")}
      ${NU.map(([c, n]) => { const t = pc(tot(c)); return t !== 100 ? `<p class="k-warn">${n} : ${pcs(t)} % au total, ${t > 100 ? "tu dépasses ton objectif du jour" : "il manque " + pcs(100 - t) + " %"}.</p>` : ""; }).join("")}
      <button type="button" class="k-btn k-soft k-full" data-speq style="margin-top:6px">Répartir également</button>`;
  };
  sheet("Répartition par repas", draw(), bd => {
    bd.addEventListener("click", e => {
      const b = e.target.closest("[data-sp]"), eq = e.target.closest("[data-speq]");
      if (!b && !eq) return;
      if (eq) delete C.split;
      else {
        const [k, c, d] = b.dataset.sp.split(":"), cur = shares(c)[k];
        C.split ||= {}; C.split[k] ||= {};
        C.split[k][c] = Math.min(100, Math.max(0, Math.round((cur + +d) / 5) * 5));
      }
      save(); bd.innerHTML = draw(); renderJour();
    });
    // valeur tapée à la main (au %, pas seulement par 5)
    bd.addEventListener("change", e => {
      const x = e.target.closest("[data-spv]"); if (!x) return;
      const [k, c] = x.dataset.spv.split(":"), v = parseFloat(String(x.value).replace(",", "."));
      if (isNaN(v)) return;
      C.split ||= {}; C.split[k] ||= {}; C.split[k][c] = Math.min(100, Math.max(0, Math.round(v)));
      save(); bd.innerHTML = draw(); renderJour();
    });
  });
}
function openWaterGoal() {
  let v = waterGoal();
  const L = x => (x / 1000).toLocaleString("fr-FR", {minimumFractionDigits: 2, maximumFractionDigits: 2});
  sheet("Objectif d'eau", `<p class="k-mut" style="margin-top:0">Ce que tu veux boire par jour. Repère EFSA : ${C.profile?.sex === "f" ? "1,6" : "2"} L de boissons.</p>
    <div class="k-wstep"><button type="button" class="k-wbt k-wm" data-ws="-250" aria-label="Moins 250 ml">−</button><div><b id="wv">${L(v)}</b><span>L par jour</span></div><button type="button" class="k-wbt k-wm" data-ws="250" aria-label="Plus 250 ml">+</button></div>
    <label>Ou tape une valeur (L)</label><input id="wi" type="number" inputmode="decimal" step="0.05" value="${v / 1000}">
    <button class="k-btn k-ok k-full" id="ok" style="margin-top:14px">Enregistrer</button>
    ${wSet() ? `<button class="k-btn k-gh k-full" id="wr" style="margin-top:8px">Revenir au repère EFSA</button>` : ""}`, (bd, close) => {
    const wv = bd.querySelector("#wv"), wi = bd.querySelector("#wi");
    const set = x => { v = Math.min(8000, Math.max(250, Math.round(x / 50) * 50)); wv.textContent = L(v); };
    bd.querySelectorAll("[data-ws]").forEach(b => b.addEventListener("click", () => { set(v + +b.dataset.ws); wi.value = v / 1000; }));
    wi.addEventListener("input", () => { const x = parseFloat(wi.value.replace(",", ".")); if (x > 0) set(x * 1000); });
    const done = w => { if (C.profile) C.profile.wgoal = w; else C.wgoal = w; save(); close(); renderJour(); };
    bd.querySelector("#ok").addEventListener("click", () => done(v / 1000));
    bd.querySelector("#wr")?.addEventListener("click", () => done(""));
  });
}
// correction d'un aliment perso : appliquée partout où il a été copié (journal, récents, favoris, repas enregistrés, recettes)
function fixCustom(x) {
  const fix = it => { if (it.id === x.id) { it.name = x.name; it.n = x.n; } };
  for (const d in C.days) for (const m in C.days[d].meals || {}) C.days[d].meals[m].forEach(fix);
  C.recents.forEach(fix); C.fav.forEach(fix);
  for (const r of (C.saved || []).concat(C.recipes)) (r.items || []).forEach(fix);
}
// old : aliment perso à corriger ; back : suite après la correction
function openCustom(meal, cb, old, back) {
  sheet(old ? "Modifier l'aliment perso" : "Aliment perso", `<p class="k-mut" style="margin-top:0">Recopie l'étiquette, valeurs pour 100 g.</p>
    <label>Nom</label><input id="nm" placeholder="Ex. Granola maison">
    <div class="k-grid2"><div><label>Calories (kcal)</label><input id="kcal" type="number" inputmode="decimal"></div><div><label>Protéines (g)</label><input id="prot" type="number" inputmode="decimal"></div>
    <div><label>Glucides (g)</label><input id="carb" type="number" inputmode="decimal"></div><div><label>Lipides (g)</label><input id="fat" type="number" inputmode="decimal"></div>
    <div><label>Fibres (g)</label><input id="fiber" type="number" inputmode="decimal"></div><div><label>Sel (g)</label><input id="salt" type="number" inputmode="decimal"></div></div>
    ${on("micro") ? `<button type="button" class="k-btn k-soft k-micb" id="addmi">+ Ajouter des micronutriments</button>` : ""}
    <div id="mibox" hidden><p class="k-note" style="margin:4px 0 0">Facultatif, pour 100 g. Laisse vide ce qui n'est pas sur l'étiquette : la valeur restera inconnue.</p>${GRPS.map(([gk, gl]) => `<p class="k-mg">${gl}</p>` + NUT.filter(n => n[3] === gk && !MAIN.includes(n[0]) && !["fiber", "salt"].includes(n[0])).map(([c, l, u]) => `<div class="k-mi"><span>${l} <small>${u}</small></span><input data-mi="${c}" type="number" inputmode="decimal" step="any"></div>`).join("")).join("")}</div>
    <button class="k-btn k-ok k-full" id="ok" style="margin-top:14px">${old ? "Enregistrer" : "Créer et ajouter"}</button>
    ${old ? `<p class="k-note" style="margin:8px 0 0">La correction s'applique aussi à ce que tu as déjà noté avec cet aliment.</p><button class="k-btn k-red k-full" id="cd" style="margin-top:14px">Supprimer cet aliment</button><p class="k-note" style="margin:8px 0 0">Si tu le supprimes, ce que tu as déjà noté dans ton journal ne change pas.</p>` : ""}`, (bd, close) => {
    if (old) {
      const n = nOf(old), box = c => bd.querySelector("#" + c) || bd.querySelector(`[data-mi="${c}"]`);
      bd.querySelector("#nm").value = old.name;
      for (const c in n) { const i = box(c); if (i && n[c]?.[0] != null) i.value = n[c][0]; }
      bd.querySelector("#cd").addEventListener("click", e => {
        const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Sûr ? Toucher encore pour supprimer"; return; }
        const out = f => f.id !== old.id;
        C.custom = C.custom.filter(out); C.fav = C.fav.filter(out); C.recents = C.recents.filter(out); delete C.lastU[old.id];
        save(); close(); renderCal(); impToast("Aliment supprimé");
      });
    }
    bd.querySelector("#addmi")?.addEventListener("click", e => { const b = bd.querySelector("#mibox"); b.hidden = !b.hidden; e.currentTarget.textContent = b.hidden ? "+ Ajouter des micronutriments" : "− Masquer les micronutriments"; });
    bd.querySelector("#ok").addEventListener("click", () => {
      const name = bd.querySelector("#nm").value.trim(); if (!name) return bd.querySelector("#nm").focus();
      const n = {};
      for (const c of ["kcal", "prot", "carb", "fat", "fiber", "salt"]) { const v = parseFloat(bd.querySelector("#" + c).value.replace(",", ".")); if (!isNaN(v) && v >= 0) n[c] = [v, "e"] }
      bd.querySelectorAll("[data-mi]").forEach(i => { const v = parseFloat(i.value.replace(",", ".")); if (!isNaN(v) && v >= 0) n[i.dataset.mi] = [v, "e"]; });
      if (!n.kcal) return bd.querySelector("#kcal").focus();
      if (old) {
        // les valeurs complétées depuis la fiche étaient dans le formulaire : elles font maintenant partie de l'aliment
        const x = Object.assign(C.custom.find(f => f.id === old.id) || {}, {name, n, k: norm(name)}); delete x.s;
        if (C.over) delete C.over[old.id];
        fixCustom(x); save(); close(); renderCal(); impToast("Aliment corrigé");
        return back?.(x);
      }
      const x = {id: "perso:" + Date.now().toString(36), name, sub: "Perso", src: "perso", n, k: norm(name)};
      C.custom.push(x); save(); close();
      take(x, meal, cb);
    });
  });
}

/* ---------- recette maison ---------- */
let recDraft = null; // brouillon gardé si la feuille est fermée par erreur
function openRecipe(meal, rec) {
  const R = rec ? JSON.parse(JSON.stringify(rec)) : recDraft || {name: "", items: [], cooked: "", parts: ""};
  if (!rec) recDraft = R;
  const pf = v => parseFloat(String(v).replace(",", ".")) || 0;
  const sum = () => {
    const w = recWeight(R); if (!R.items.length || !(w > 0)) return "";
    const f = recFood(R), raw = R.items.reduce((a, it) => a + (+it.g || 0), 0);
    return `<small class="k-mut">${R.parts > 0 ? `Une part (${f.part} g)` : "Pour 100 g de plat"}</small><div class="k-rsum">${itemPreview(f.n, f.part || 100)}</div>${pf(R.cooked) > raw * 1.6 ? `<p class="k-warn">Le plat pèse bien plus que ses ingrédients (${fmt(raw)} g) : as-tu compté le poids du récipient ?</p>` : ""}`;
  };
  sheet(rec ? "Modifier la recette" : "Nouvelle recette", `<label>Nom du plat</label><input id="rn" maxlength="50" placeholder="Ex. Bolognaise maison" value="${esc(R.name)}">
    <label>Ingrédients</label><div id="ri"></div>
    <button type="button" class="k-add" id="ra">+ Ajouter un ingrédient</button>
    <div class="k-grid2"><div><label>Poids du plat cuit (g)</label><input id="rw" type="number" inputmode="decimal" step="any" placeholder="somme" value="${esc(R.cooked || "")}"></div><div><label>Nombre de parts</label><input id="rp" type="number" inputmode="decimal" step="any" placeholder="facultatif" value="${esc(R.parts || "")}"></div></div>
    <p class="k-note" style="margin:6px 0 10px">Pèse le plat une fois cuit, sans le récipient : la cuisson change le poids, pas les calories. Vide = somme des ingrédients.</p>
    <div id="rs2"></div><p class="k-err" id="rerr" hidden></p>
    <button class="k-btn k-ok k-full" id="ok" style="margin-top:12px">${rec ? "Enregistrer" : "Enregistrer et peser ma part"}</button>
    ${rec ? `<button class="k-btn k-red k-full" id="rd" style="margin-top:8px">Supprimer la recette</button><p class="k-note" style="margin:8px 0 0">Ce que tu as déjà noté dans ton journal ne change pas.</p>` : ""}`, (bd, close) => {
    const el = id => bd.querySelector(id), upd = () => { el("#rs2").innerHTML = sum(); el("#rerr").hidden = true; };
    const draw = () => {
      el("#ri").innerHTML = R.items.length ? R.items.map((it, i) => `<div class="k-ing"><span>${stateTag(it.name)}${esc(it.name)}</span><input type="number" inputmode="decimal" step="any" data-ig="${i}" value="${it.g}" aria-label="Grammes"><em>g</em><button type="button" class="k-vx" data-idel="${i}" aria-label="Retirer">×</button></div>`).join("") : `<p class="k-mut" style="margin:0 0 8px">Ajoute chaque ingrédient avec son poids avant cuisson, huile comprise.</p>`;
      upd();
    };
    draw();
    el("#rn").addEventListener("input", e => { R.name = e.target.value; el("#rerr").hidden = true; });
    el("#rw").addEventListener("input", e => { R.cooked = pf(e.target.value) || ""; upd(); });
    el("#rp").addEventListener("input", e => { R.parts = pf(e.target.value) || ""; upd(); });
    bd.addEventListener("input", e => { const i = e.target.closest("[data-ig]"); if (i) { R.items[+i.dataset.ig].g = pf(i.value); upd(); } });
    bd.addEventListener("click", e => { const d = e.target.closest("[data-idel]"); if (d) { R.items.splice(+d.dataset.idel, 1); draw(); } });
    el("#ra").addEventListener("click", () => openAdd(meal, x => {
      R.items.push({id: x.id, name: x.name, src: x.src, g: 100, n: x.n}); draw();
      const i = bd.querySelector(`[data-ig="${R.items.length - 1}"]`); i?.focus(); i?.select();
    }));
    el("#ok").addEventListener("click", () => {
      const er = m => { el("#rerr").hidden = false; el("#rerr").textContent = m; };
      const name = R.name.trim(); if (!name) { er("Donne un nom à ton plat."); return el("#rn").focus(); }
      if (!R.items.length) return er("Ajoute au moins un ingrédient.");
      const z = R.items.find(it => !(it.g > 0)); if (z) return er(`Il manque le poids de « ${z.name} ».`);
      const o = {id: rec?.id || "rec:" + Date.now().toString(36), name, items: R.items, cooked: R.cooked, parts: R.parts};
      const i = C.recipes.findIndex(r => r.id === o.id); if (i >= 0) C.recipes[i] = o; else C.recipes.unshift(o);
      if (!rec) recDraft = null;
      save(); close();
      if (rec) return impToast("Recette enregistrée");
      take(recFood(o), meal);
    });
    el("#rd")?.addEventListener("click", e => {
      const b = e.currentTarget; if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Sûr ? Toucher encore pour supprimer"; return; }
      C.recipes = C.recipes.filter(r => r.id !== rec.id); C.fav = C.fav.filter(f => f.id !== rec.id); C.recents = C.recents.filter(f => f.id !== rec.id);
      save(); close(); impToast("Recette supprimée");
    });
  });
}

/* ---------- ajout rapide (kcal et macros sans aliment) ---------- */
function openQuick(meal) {
  sheet("Ajout rapide", `<p class="k-mut" style="margin-top:0">Pour un resto ou un repas dont tu connais juste les chiffres. Les micronutriments resteront inconnus.</p>
    <label>Nom (facultatif)</label><input id="qn" placeholder="Ex. Burger au resto">
    <div class="k-grid2"><div><label>Calories (kcal)</label><input id="qk" type="number" inputmode="decimal" placeholder="obligatoire"></div><div><label>Protéines (g)</label><input id="qp" type="number" inputmode="decimal"></div>
    <div><label>Glucides (g)</label><input id="qc" type="number" inputmode="decimal"></div><div><label>Lipides (g)</label><input id="qf" type="number" inputmode="decimal"></div></div>
    <button class="k-btn k-ok k-full" id="ok" style="margin-top:14px">Ajouter</button>`, (bd, close) => {
    bd.querySelector("#ok").addEventListener("click", () => {
      const v = id => num(bd.querySelector(id).value), k = v("#qk");
      if (!(k > 0)) return bd.querySelector("#qk").focus();
      const n = {kcal: [k, "u"]}; [["prot", "#qp"], ["carb", "#qc"], ["fat", "#qf"]].forEach(([c, id]) => { const x = v(id); if (x != null) n[c] = [x, "u"]; });
      (dayOf(day).meals[meal] ||= []).push({id: "quick:" + Date.now().toString(36), name: bd.querySelector("#qn").value.trim() || "Ajout rapide", sub: "Ajout rapide", src: "quick", g: 100, n});
      save(); close(); renderJour();
    });
    setTimeout(() => bd.querySelector("#qk").focus(), 300);
  });
}

/* ---------- saisie à la voix ou au texte libre : « 200 g de poulet, 2 œufs, 1 scoop de whey » ---------- */
const NUMW = {un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, demi: 0.5, "demie": 0.5, douze: 12, quinze: 15, vingt: 20, trente: 30, cinquante: 50, cent: 100};
const UNITRX = [[/^(kg|kilos?)\b/, "kg"], [/^(g|gr|grammes?)\b/, "g"], [/^(ml|millilitres?)\b/, "ml"], [/^(cl|centilitres?)\b/, "cl"], [/^(dl|d[ée]cilitres?)\b/, "dl"], [/^(l|litres?)\b/, "l"],
  [/^(petites? cuill?[eè]res?|cuill?[eè]res? (a|à) (cafe|café)|c\.? ?(a|à) ?c(afe|afé)?\.?|cc)\b/, TSP], [/^(grandes? cuill?[eè]res?|cuill?[eè]res? (a|à) soupe|c\.? ?(a|à) ?s(oupe)?\.?|cs)\b/, TBSP], [/^cuill?[eè]res?\b/, TBSP],
  [/^(scoops?|mesures?|doses?)\b/, "scoop"], [/^tranches?\b/, "tranche"], [/^pots?\b/, "pot"], [/^verres?\b/, "verre"], [/^bols?\b/, "bol"], [/^poign[ée]es?\b/, "poignée"], [/^carr[ée]s?\b/, "carré"], [/^(pi[eè]ces?|unit[ée]s?)\b/, "pièce"]];
const GENERIC = {[TSP]: 5, [TBSP]: 15, scoop: 30, tranche: 30, pot: 125, verre: 200, bol: 250, "poignée": 30, "carré": 5, "pièce": 100};
function parseMeal(txt) {
  // « 1,5 banane » : la virgule entre deux chiffres est une décimale, pas une séparation
  const t0 = String(txt || "").replace(/(\d),(?=\d)/g, "$1.");
  const segs = String(LG.meal ? LG.meal(t0) : t0).toLowerCase().replace(/œ/g, "oe").split(/[,;\n+]|\s+et\s+|\s+puis\s+|\s+avec\s+/).map(x => x.trim()).filter(Boolean);
  return segs.map(seg => {
    let s = seg.replace(/^(j'ai mang[ée]|j'ai bu|mang[ée]|bu)\s+/, ""), q = null, unit = null;
    let m = s.match(/^(\d+(?:[.,]\d+)?)\s*/);
    if (m) { q = parseFloat(m[1].replace(",", ".")); s = s.slice(m[0].length); }
    else { m = s.match(/^([a-zéè]+)(\s+et\s+demie?)?\s+/); if (m && NUMW[m[1]] != null) { q = NUMW[m[1]] + (m[2] ? 0.5 : 0); s = s.slice(m[0].length); } else { m = s.match(/^(des|du|de la|de l'|d'|le|la|les|l')\s*/); if (m) s = s.slice(m[0].length); } }
    for (const [r, uu] of UNITRX) { const mm = s.match(r); if (mm) { unit = uu; s = s.slice(mm[0].length).trim(); break; } }
    s = s.replace(/^(de |d'|du |des |de la |de l')/, "").trim();
    return {raw: seg, q, unit, food: s};
  }).filter(x => x.food.length > 1);
}
function resolveLine(L) {
  const q = norm(L.food.replace(/\boeufs\b/, "oeuf")), w0 = q.split(/\s+/)[0], state = /cru|cuit|grill|poel|roti|vapeur|frit/.test(q) || !!LG.state?.test(q);
  const r = search(q).slice(0, 40).map((x, i) => {
    let sc = i * 0.25;
    if (x.k.startsWith(w0) || x.l && x.l.startsWith(w0.replace(/s$/, ""))) sc -= 4;
    if (!state && /cuit|grill|poel|roti/.test(x.k) && /viande|volaille|poulet|dinde|boeuf|porc|poisson|riz|pates|semoule|quinoa|lentille|haricot|pois/.test(x.k + q)) sc -= 3;
    if (/poulet|dinde/.test(q) && /filet|blanc|escalope/.test(x.k)) sc -= 3;
    if (!q.includes("plantain") && /plantain/.test(x.k)) sc += 6;
    if (/pilon|aile|cuisse|et peau|abats|foie|gesier|pane|nugget|seche|en poudre/.test(x.k) && !/pilon|aile|cuisse|peau|foie|pane|nugget|sec|poudre/.test(q)) sc += 4;
    if (/^eau( plate)?$/.test(q) && /^eau du robinet/.test(x.k)) sc -= 9;
    if (/oeuf/.test(q) && !/blanc|jaune/.test(q) && /^oeuf (dur|cru)/.test(x.k)) sc -= 6;
    return [sc, x];
  }).sort((a, b) => a[0] - b[0]).map(o => o[1]);
  return r.slice(0, 6);
}
function lineGrams(L, x) {
  const U = unitsFor(x), find = l => U.find(u => u[0] === l)?.[1];
  if (L.unit === "kg") return {g: L.q * 1000};
  if (L.unit === "g" || L.unit === "ml") return {g: L.q};
  if (L.unit === "cl") return {g: L.q * 10};
  if (L.unit === "dl") return {g: L.q * 100};
  if (L.unit === "l") return {g: L.q * 1000};
  if (L.unit) { const ug = find(L.unit) ?? find(L.unit === "scoop" ? "dose" : "") ?? GENERIC[L.unit]; return {g: (L.q || 1) * ug, u: find(L.unit) ? L.unit : null, uc: L.q || 1}; }
  if (L.q != null) { const pc = U.find(u => ["œuf", "pièce", "portion", "scoop", "dose", "pot", "tranche", "blanc d'œuf", "jaune d'œuf"].includes(u[0])); if (pc) return {g: L.q * pc[1], u: pc[0], uc: L.q}; return {g: L.q > 10 ? L.q : L.q * 100, guess: L.q <= 10}; }
  const pc = U.find(u => ["œuf", "pièce", "portion", "scoop", "pot"].includes(u[0])); if (pc) return {g: pc[1], u: pc[0], uc: 1};
  return {g: 100, guess: true};
}
function openVoice(meal, listen) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  sheet("Dis ce que tu as mangé", `<p class="k-mut" style="margin-top:0">Avec les quantités, séparées par des virgules. Ex. : « 200 g de poulet, 150 g de riz basmati cuit, 2 œufs, 1 scoop de whey, 1 grande cuillère d'huile d'olive ».</p>
    ${SR ? `<button type="button" class="k-bigmic" id="mc">${mic}<span>Appuie et parle</span></button>` : `<p class="k-note">Sur iPhone, touche le micro du clavier pour dicter.</p>`}
    <textarea class="k-ta" id="vt" rows="3" placeholder="Ou écris ici…"></textarea>
    <button class="k-btn k-acc k-full" id="an" style="margin-top:10px">Analyser</button>
    <div id="vr"></div>`, (bd, close, s) => {
    const vt = bd.querySelector("#vt"), vr = bd.querySelector("#vr"), mc = bd.querySelector("#mc");
    let rec = null, lines = [];
    const stop = () => { try { rec?.stop(); } catch { } rec = null; mc?.classList.remove("on"); if (mc) mc.querySelector("span").textContent = "Appuie et parle"; };
    s._onclose = stop;
    const startRec = () => {
      if (!SR) return;
      if (rec) return stop();
      rec = new SR(); rec.lang = LG.loc || "fr-FR"; rec.interimResults = true; rec.continuous = true;
      const base = vt.value ? vt.value.replace(/\s*$/, ", ") : "";
      rec.onresult = e => { let t = ""; for (const r of e.results) t += r[0].transcript; vt.value = base + t.trim(); };
      rec.onerror = ev => { stop(); bd.querySelector(".k-verr")?.remove(); mc.insertAdjacentHTML("afterend", `<p class="k-note k-verr">${ev?.error === "not-allowed" ? "Micro bloqué : autorise-le dans ton navigateur, ou utilise le clavier." : "Utilise le clavier."}</p>`); vt.focus(); };
      rec.onend = () => { if (rec) { stop(); if (vt.value.trim()) analyse(); } };
      try { rec.start(); mc.classList.add("on"); mc.querySelector("span").textContent = "J'écoute… touche pour finir"; } catch { stop(); }
    };
    mc?.addEventListener("click", startRec);
    const draw = () => {
      if (!lines.length) { vr.innerHTML = `<p class="k-err">Je n'ai rien reconnu. Essaie « 200 g de poulet, 100 g de riz ».</p>`; return; }
      vr.innerHTML = `<div class="k-cc k-vlist">${lines.map((L, i) => {
        const x = L.opts[L.sel];
        return `<div class="k-vl"><div class="k-vlh"><small class="k-mut">« ${esc(L.raw)} »</small><button type="button" class="k-vx" data-vx="${i}" aria-label="Retirer">×</button></div>
          ${x ? `<select data-vs="${i}">${L.opts.map((o, j) => `<option value="${j}"${j === L.sel ? " selected" : ""}>${esc(o.name)}</option>`).join("")}</select>
          <div class="k-row" style="margin-top:6px"><input type="number" inputmode="decimal" step="any" data-vg="${i}" value="${Math.round(L.g * 10) / 10}" style="width:110px"><span class="k-mut">g${L.u ? ` · ${uLabel(L.u, L.uc)}` : ""}${L.guess ? ` · <em class="k-guess">quantité à vérifier</em>` : ""}</span><span class="k-sp"></span><b>${fmt((x.n.kcal?.[0] || 0) * L.g / 100, "kcal")} kcal</b></div>` : `<p class="k-err" style="margin:4px 0 0">Aucun aliment trouvé pour « ${esc(L.food)} ».</p>`}</div>`;
      }).join("")}</div><button class="k-btn k-ok k-full" id="vok">Ajouter ${lines.filter(L => L.opts.length).length} aliment${lines.filter(L => L.opts.length).length > 1 ? "s" : ""}</button>`;
    };
    const setFood = (L, j) => { L.sel = j; const r = lineGrams(L.p, L.opts[j]); Object.assign(L, {g: r.g, u: r.u || null, uc: r.uc || null, guess: !!r.guess}); };
    const analyse = async () => {
      vr.innerHTML = `<p class="k-mut">Analyse…</p>`;
      try { await loadDB(); } catch { vr.innerHTML = `<p class="k-err">Base d'aliments indisponible.</p>`; return; }
      lines = parseMeal(vt.value).map(p => { const L = {raw: p.raw, food: p.food, p, opts: resolveLine(p), sel: 0}; if (L.opts.length) setFood(L, 0); return L; });
      draw();
    };
    bd.querySelector("#an").addEventListener("click", () => { stop(); if (!vt.value.trim()) { vr.innerHTML = `<p class="k-note">Écris d'abord ce que tu as mangé.</p>`; return vt.focus(); } analyse(); });
    vr.addEventListener("change", e => {
      const sv = e.target.closest("[data-vs]"); if (sv) { setFood(lines[+sv.dataset.vs], +sv.value); draw(); }
      const gv = e.target.closest("[data-vg]"); if (gv) { const L = lines[+gv.dataset.vg]; L.g = num(gv.value) || 0; L.u = null; L.guess = false; draw(); }
    });
    vr.addEventListener("click", e => {
      const x = e.target.closest("[data-vx]"); if (x) { lines.splice(+x.dataset.vx, 1); return draw(); }
      if (e.target.closest("#vok")) {
        const D = dayOf(day); let n = 0;
        for (const L of lines) { const x = L.opts[L.sel]; if (!x || !(L.g > 0)) continue;
          const r = {id: x.id, name: x.name, src: x.src, g: Math.round(L.g * 10) / 10, n: x.n, serving: x.serving || null}; if (L.u) { r.u = L.u; r.uc = L.uc; }
          (D.meals[meal] ||= []).push(r); n++;
          C.recents = [snap(x, x)].concat(C.recents.filter(z => z.id !== x.id)).slice(0, 30); }
        save(); close(); renderJour(); impToast(`${n} aliment${n > 1 ? "s" : ""} ajouté${n > 1 ? "s" : ""}`);
      }
    });
    if (listen && SR) setTimeout(startRec, 350); else setTimeout(() => vt.focus(), 300);
  });
}

/* ---------- import depuis une autre appli (captures → IA de l'utilisateur → texte collé ici) ---------- */
const upI = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px"><path d="M12 20V9"/><path d="M7 14l5-5 5 5"/><path d="M5 4h14"/></svg>`;
// hors du français : texte en anglais, compris par toutes les IA ; les clés du JSON ne changent pas
const impPrompt = () => LG.lang === "fr" ? impPromptFr() : `Help me move my old data into the Lest app. I'm sending you screenshots of my old app (nutrition such as FatSecret or MyFitnessPal, and/or workouts such as Hevy or Strong).

Copy ONLY what is visible in the screenshots. Do not make up or estimate anything: if a value is not visible, leave the field out. Keep food, exercise and workout names in the language of the screenshots.
Answer with a single JSON block, with no other text around it, in this format:

{"rep_import":1,"source":"app name",
"calories":[{"date":"YYYY-MM-DD","meal":"breakfast|lunch|dinner|snack","name":"food","grams":150,"kcal":250,"prot":20,"carb":30,"fat":5,"fiber":2,"sugar":3,"salt":0.5}],
"weights":[{"date":"YYYY-MM-DD","kg":78.4}],
"sessions":[{"date":"YYYY-MM-DD","title":"Push","minutes":65,"exercises":[{"name":"Bench press","sets":[{"kg":80,"reps":8}]}]}]}

Rules:
- One "calories" line per visible food. If only daily totals are visible, one line per day with "name":"Total du jour" and no "meal".
- kcal, prot, carb, fat, fiber, sugar, salt = values for the amount eaten (not per 100 g). "grams" only if the amount is shown in grams.
- "salt" is in grams: if the app shows sodium in mg, multiply by 0.0025.
- Energy in kJ: divide by 4.184. Weight in lb: multiply by 0.4536.
- "minutes" only if the workout duration is shown.
- Bodyweight sets: "kg":0. Include warm-ups if they are shown.
- If the year is not visible, use the most likely one (it is now ${new Date().getFullYear()}, no future dates).
- Leave empty the lists you have no data for.`;
const impPromptFr = () => `Tu vas m'aider à transférer mes anciennes données dans l'appli Lest. Je t'envoie des captures d'écran de mon ancienne appli (nutrition comme FatSecret ou MyFitnessPal, et/ou musculation comme Hevy ou Strong).

Recopie UNIQUEMENT ce qui est visible sur les captures. N'invente rien, n'estime rien : si une valeur n'est pas visible, ne mets pas le champ.
Réponds avec un seul bloc JSON, sans aucun texte autour, au format suivant :

{"rep_import":1,"source":"nom de l'appli",
"calories":[{"date":"AAAA-MM-JJ","meal":"petit-dejeuner|dejeuner|diner|collation","name":"aliment","grams":150,"kcal":250,"prot":20,"carb":30,"fat":5,"fiber":2,"sugar":3,"salt":0.5}],
"weights":[{"date":"AAAA-MM-JJ","kg":78.4}],
"sessions":[{"date":"AAAA-MM-JJ","title":"Push","minutes":65,"exercises":[{"name":"Développé couché","sets":[{"kg":80,"reps":8}]}]}]}

Règles :
- Une ligne "calories" par aliment visible. Si seuls les totaux du jour sont visibles, une ligne par jour avec "name":"Total du jour" et sans "meal".
- kcal, prot, carb, fat, fiber, sugar, salt = valeurs de la portion mangée (pas pour 100 g). "grams" seulement si la quantité est affichée en grammes.
- Énergie en kJ : divise par 4,184. Poids en lb : multiplie par 0,4536.
- "minutes" seulement si la durée de la séance est affichée.
- Séries au poids du corps : "kg":0. Échauffements compris s'ils sont affichés.
- Si l'année n'est pas visible, prends la plus probable (nous sommes en ${new Date().getFullYear()}, aucune date dans le futur).
- Laisse vides les listes dont tu n'as pas les données.`;
const MEALMAP = [[/petit|break|matin/i, "pdj"], [/d[ée]j|lunch|midi/i, "dej"], [/d[îi]ner|dinner|souper|soir/i, "din"], [/colla|snack|go[ûu]ter|encas/i, "col"]];
const okDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(new Date(d + "T12:00")) && d <= iso(new Date()) && d >= "2000-01-01";
const num = v => { const x = typeof v === "string" ? parseFloat(v.replace(",", ".")) : +v; return isFinite(x) && x >= 0 ? x : null; };
function impParse(txt) {
  let t = String(txt || "").replace(/```(json)?/gi, "");
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  if (a < 0 || b < a) throw new Error("Je ne trouve pas de données dans ce texte. Colle toute la réponse de l'IA.");
  let j; try { j = JSON.parse(t.slice(a, b + 1)); } catch { throw new Error("La réponse est coupée ou mal formée. Demande à l'IA de renvoyer le bloc JSON en entier."); }
  const out = {source: String(j.source || "ancienne appli").slice(0, 40), cal: [], w: [], s: [], bad: 0};
  for (const e of Array.isArray(j.calories) ? j.calories : []) {
    const kc = num(e?.kcal); if (!e || !okDate(e.date) || kc == null) { out.bad++; continue; }
    const meal = MEALMAP.find(([r]) => r.test(e.meal || ""))?.[1] || "imp";
    const n = {kcal: kc}; for (const c of ["prot", "carb", "fat", "fiber", "sugar", "salt"]) { const v = num(e[c]); if (v != null) n[c] = v; }
    out.cal.push({date: e.date, meal, name: String(e.name || "Total du jour").slice(0, 80), grams: num(e.grams) || null, n});
  }
  for (const e of Array.isArray(j.weights) ? j.weights : []) { const k = num(e?.kg); if (e && okDate(e.date) && k > 20 && k < 400) out.w.push({date: e.date, kg: Math.round(k * 10) / 10}); else out.bad++; }
  for (const e of Array.isArray(j.sessions) ? j.sessions : []) {
    if (!e || !okDate(e.date) || !Array.isArray(e.exercises)) { out.bad++; continue; }
    const ex = e.exercises.filter(x => x && x.name).map(x => ({name: String(x.name).slice(0, 60), sets: (Array.isArray(x.sets) ? x.sets : []).map(z => ({w: num(z?.kg) ?? "", r: num(z?.reps) ?? ""})).filter(z => z.r !== "" || z.w !== "")})).filter(x => x.sets.length);
    if (ex.length) out.s.push({date: e.date, title: String(e.title || "Séance").slice(0, 40), min: num(e.minutes) || 0, ex}); else out.bad++;
  }
  if (!out.cal.length && !out.w.length && !out.s.length) throw new Error("Aucune donnée utilisable : vérifie que les dates sont bien au format AAAA-MM-JJ.");
  return out;
}
function impMerge(d) {
  const r = {cal: 0, w: 0, s: 0, skip: 0}, src = d.source;
  // déjà importé avant (par jour) : seuls ces exemplaires sont sautés, un aliment mangé deux fois le même jour est gardé deux fois
  const had = {};
  for (const x of new Set(d.cal.map(e => e.date))) for (const it of Object.values(C.days[x]?.meals || {}).flat()) if (it.src === "import") had[x + "|" + it._k] = (had[x + "|" + it._k] || 0) + 1;
  for (const e of d.cal) {
    const D = dayOf(e.date), L = (D.meals[e.meal] ||= []);
    const g = e.grams || 100, n = {};
    for (const [c, v] of Object.entries(e.n)) n[c] = [Math.round(v * (e.grams ? 100 / e.grams : 1) * 100) / 100, "im"];
    const key = norm(e.name) + "|" + e.n.kcal;
    if (had[e.date + "|" + key] > 0) { had[e.date + "|" + key]--; r.skip++; continue; }
    L.push({id: "imp:" + key, name: e.name, sub: "Importé de " + src, src: "import", _k: key, g, n}); r.cal++;
  }
  for (const e of d.w) { if (C.weights[e.date] == null) { C.weights[e.date] = e.kg; r.w++; } else r.skip++; }
  save();
  if (d.s.length) {
    let all = {}; try { all = JSON.parse(localStorage.getItem("gymlog.v1") || "{}"); } catch { }
    const has = new Set(Object.values(all).map(x => x && x.date + "|" + norm(String(x.title || ""))));
    for (const e of d.s) {
      if (has.has(e.date + "|" + norm(e.title))) { r.skip++; continue; }
      const id = "imp" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t0 = new Date(e.date + "T18:00").getTime();
      const x = {id, v: 1, title: e.title, date: e.date, startedAt: e.min ? t0 : null, endedAt: t0 + e.min * 60e3, note: "Importé de " + src, exercises: e.ex.map((z, i) => ({id: "e" + id + i, name: z.name, rir: false, sets: z.sets.map(q => ({w: q.w, r: q.r, q: "", done: true}))}))};
      all[id] = x; has.add(e.date + "|" + norm(e.title)); r.s++;
    }
    try { localStorage.setItem("gymlog.v1", JSON.stringify(all)); } catch { }
  }
  return r;
}
function openImport(kind) {
  const perf = kind === "perf";
  sheet("Importer d'une autre appli", `<p class="k-mut" style="margin-top:0">${perf ? "Tes anciennes séances (Hevy, Strong…), et aussi ton journal et tes pesées" : "Ton ancien journal (FatSecret, MyFitnessPal…), tes pesées, et aussi tes séances"} : récupère tout en quelques captures.</p>
    <ol class="k-steps"><li><b>Fais des captures</b> de ton ancienne appli : journal, pesées, séances.</li>
    <li><b>Copie le texte</b> ci-dessous et envoie-le avec tes captures à ChatGPT, Claude ou Gemini.</li>
    <li><b>Colle sa réponse</b> ici. Tu vérifies l'aperçu avant que quoi que ce soit soit ajouté.</li></ol>
    <button class="k-btn k-ok k-full" id="icp">Copier le texte pour l'IA</button>
    <details class="k-more"><summary>Voir le texte</summary><textarea class="k-ta" id="ipr" readonly rows="8">${esc(impPrompt())}</textarea></details>
    <label>Réponse de l'IA</label><textarea class="k-ta" id="ita" rows="5" placeholder="Colle ici le bloc qui commence par {&quot;rep_import&quot;"></textarea>
    <p class="k-err" id="ier" hidden></p>
    <button class="k-btn k-acc k-full" id="ipv" style="margin-top:10px">Voir l'aperçu</button>
    <div id="ires"></div>`, (bd, close) => {
    if (perf) bd.closest(".pan").classList.add("k-lite");
    const er = bd.querySelector("#ier"), res = bd.querySelector("#ires");
    bd.querySelector("#icp").addEventListener("click", async e => {
      const b = e.currentTarget, txt = impPrompt();
      try { await navigator.clipboard.writeText(txt); b.textContent = "Copié. Envoie-le avec tes captures"; }
      catch { const ta = bd.querySelector("#ipr"); bd.querySelector("details").open = true; ta.focus(); ta.select(); b.textContent = "Sélectionné : copie-le"; }
    });
    let data = null;
    bd.querySelector("#ipv").addEventListener("click", () => {
      er.hidden = true; res.innerHTML = "";
      try { data = impParse(bd.querySelector("#ita").value); } catch (x) { er.textContent = x.message; er.hidden = false; return; }
      const days = new Set(data.cal.map(e => e.date)), kc = {};
      data.cal.forEach(e => kc[e.date] = (kc[e.date] || 0) + e.n.kcal);
      const sets = data.s.reduce((a, x) => a + x.ex.reduce((b, y) => b + y.sets.length, 0), 0);
      const rng = arr => { const v = arr.slice().sort(); return v.length ? (v[0] === v.at(-1) ? dShort(v[0]) : `du ${dShort(v[0])} au ${dShort(v.at(-1))}`) : ""; };
      res.innerHTML = `<div class="k-cc k-ipv"><h3>Aperçu · ${esc(data.source)}</h3>
        ${data.cal.length ? `<div class="k-ipr"><b>${days.size} jour${days.size > 1 ? "s" : ""} de journal</b><span>${data.cal.length} ligne${data.cal.length > 1 ? "s" : ""}, ${rng([...days])}</span></div>${[...days].sort().slice(-4).map(d => `<div class="k-ipl"><span>${dLabel(d)}</span><b>${fmt(kc[d], "kcal")} kcal</b></div>`).join("")}` : ""}
        ${data.w.length ? `<div class="k-ipr"><b>${data.w.length} pesée${data.w.length > 1 ? "s" : ""}</b><span>${rng(data.w.map(x => x.date))}</span></div>` : ""}
        ${data.s.length ? `<div class="k-ipr"><b>${data.s.length} séance${data.s.length > 1 ? "s" : ""}, ${sets} séries</b><span>${rng(data.s.map(x => x.date))}</span></div>${data.s.slice(-3).map(x => `<div class="k-ipl"><span>${dShort(x.date)} · ${esc(x.title)}</span><b>${x.ex.length} exo${x.ex.length > 1 ? "s" : ""}</b></div>`).join("")}` : ""}
        ${data.bad ? `<p class="k-note" style="color:#fbbf24">${data.bad} ligne${data.bad > 1 ? "s" : ""} ignorée${data.bad > 1 ? "s" : ""} (date ou valeur manquante).</p>` : ""}
        <p class="k-note">Rien n'est remplacé : ce qui existe déjà dans Lest est gardé, les doublons sont sautés. Les micronutriments de ces aliments resteront inconnus.</p>
        <button class="k-btn k-ok k-full" id="igo">Importer</button></div>`;
      res.querySelector("#igo").addEventListener("click", () => {
        const r = impMerge(data); close();
        const msg = [r.cal && `${r.cal} aliment${r.cal > 1 ? "s" : ""}`, r.w && `${r.w} pesée${r.w > 1 ? "s" : ""}`, r.s && `${r.s} séance${r.s > 1 ? "s" : ""}`].filter(Boolean).join(", ") || "rien de nouveau";
        const tt = `Importé : ${msg}${r.skip ? ` (${r.skip} déjà là)` : ""}`;
        // les séances des Perfs sont chargées au démarrage : on recharge la page pour les afficher
        if (r.s) { try { sessionStorage.setItem("rep.imptoast", tt); } catch { } return setTimeout(() => location.reload(), 250); }
        try { renderCal(); } catch { }
        impToast(tt);
      });
      res.scrollIntoView({behavior: "smooth", block: "start"});
    });
  });
}
function impToast(t) {
  const d = document.createElement("div"); d.className = "k-toast"; d.textContent = t; document.body.append(d);
  requestAnimationFrame(() => d.classList.add("on")); setTimeout(() => { d.classList.remove("on"); setTimeout(() => d.remove(), 400); }, 3200);
}
try { const tt = sessionStorage.getItem("rep.imptoast"); if (tt) { sessionStorage.removeItem("rep.imptoast"); setTimeout(() => impToast(tt), 900); } } catch { }
// iPhone, ouvert dans un navigateur : l'icône de l'écran d'accueil a sa propre mémoire, à part de celle de Safari.
// On prévient avant que des données soient notées au mauvais endroit (une fois par semaine au plus).
function tabPop() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!ios || navigator.standalone || matchMedia("(display-mode: standalone)").matches) return false;
  if (document.querySelector(".csheet, .k-pop, dialog[open]")) return true;
  if (Date.now() - (+localStorage.getItem("rep.tabpop") || 0) < 7 * 864e5) return false;
  localStorage.setItem("rep.tabpop", Date.now());
  const has = Object.keys(C.days).some(d => Object.values(C.days[d].meals || {}).flat().length) || Object.keys(C.weights).length || (localStorage.getItem("gymlog.v1") || "{}").length > 2;
  const o = document.createElement("div");
  o.className = "k-pop" + (document.body.classList.contains("calmode") ? "" : " lt");
  o.innerHTML = `<div class="k-popc" role="dialog" aria-modal="true" aria-labelledby="ktt">
    <span class="k-popi"><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3"/><path d="M8 7l4-4 4 4"/><path d="M7 11H5v10h14V11h-2"/></svg></span>
    <small class="k-popt">Important</small>
    <h2 id="ktt">Installe Lest<span>.</span></h2>
    <p>Dans Safari, touche Partager puis « Sur l'écran d'accueil ». Ouvre ensuite toujours Lest par son icône : ce que tu notes ici, dans le navigateur, n'y apparaît pas.</p>
    ${has ? `<button class="k-popb" data-tx>Copier mes données d'ici</button><p class="k-popn">Enregistre le fichier, puis, dans l'appli ouverte par l'icône : Réglages, « Restaurer ».</p>` : ""}
    <button class="k-popl" data-pno>${has ? "Plus tard" : "J'ai compris"}</button></div>`;
  document.body.append(o);
  requestAnimationFrame(() => o.classList.add("on"));
  o.addEventListener("click", e => {
    if (e.target.closest("[data-tx]")) return bkExport();
    if (e.target.closest("[data-pno]") || e.target === o) { o.classList.remove("on"); setTimeout(() => o.remove(), 300); }
  });
  return true;
}
// gros pop-up à la 1re ouverture de chaque mode (clé nouvelle = réaffiché une fois pour tout le monde)
function impPop(m) {
  if (tabPop()) return;
  const K = "rep.imppop." + m;
  try { if (localStorage.getItem(K)) return; } catch { return; }
  if ((localStorage.getItem(MKEY) || "perf") !== m || document.querySelector(".csheet, .k-pop, dialog[open]")) return;
  try { localStorage.setItem(K, "1"); } catch { }
  const perf = m === "perf", o = document.createElement("div");
  o.className = "k-pop" + (perf ? " lt" : "");
  o.innerHTML = `<div class="k-popc" role="dialog" aria-modal="true" aria-labelledby="kpt">
    <span class="k-popi"><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20V9"/><path d="M7 14l5-5 5 5"/><path d="M5 4h14"/></svg></span>
    <small class="k-popt">Nouveau</small>
    <h2 id="kpt">Tu viens d'une<br>autre appli<span>?</span></h2>
    <p>${perf ? "Ramène tes anciennes séances (Hevy, Strong, notes…) en quelques captures d'écran. Rien à retaper." : "Ramène ton journal FatSecret ou MyFitnessPal et tes pesées en quelques captures d'écran. Rien à retaper."}</p>
    <div class="k-pops"><span><b>1</b>Tes captures</span><i></i><span><b>2</b>Ton IA</span><i></i><span><b>3</b>Tu valides</span></div>
    <button class="k-popb" data-pgo>Importer mes données</button>
    <button class="k-popl" data-pno>Plus tard</button>
    <p class="k-popn">Toujours possible ensuite depuis ${perf ? "les Réglages" : "Objectifs"}.</p></div>`;
  document.body.append(o);
  requestAnimationFrame(() => o.classList.add("on"));
  const close = go => { o.classList.remove("on"); setTimeout(() => o.remove(), 300); if (go) setTimeout(() => openImport(m), 150); };
  o.addEventListener("click", e => { if (e.target.closest("[data-pgo]")) close(true); else if (e.target.closest("[data-pno]") || e.target === o) close(false); });
}
// côté Perfs : bouton « Depuis une autre appli » des Réglages (tools/design/reglages_perfs.js)
window.repImport = openImport;

/* ---------- hors ligne : les bases sont mises en cache en fond, sans gêner l'ouverture ---------- */
let warmed = false;
function warm() {
  if (warmed || !navigator.serviceWorker?.controller || navigator.connection?.saveData) return;
  // rien à télécharger tant que la partie Calories n'a jamais servi
  if (localStorage.getItem(MKEY) !== "cal" && !localStorage.getItem("rep.cal.v1")) return;
  warmed = true;
  for (const f of ["aliments", "complements", "produits"]) fetch(`${BASE}data/${f}.json?v=${f === "produits" ? PV : V}`).catch(() => { warmed = false; });
}
navigator.serviceWorker?.addEventListener("controllerchange", () => setTimeout(warm, 4000));

/* ---------- démarrage ---------- */
const start = localStorage.getItem(MKEY) === "cal" ? "cal" : "perf";
setMode(start, false);
requestAnimationFrame(placeMk);
setTimeout(placeMk, 300);
})();
