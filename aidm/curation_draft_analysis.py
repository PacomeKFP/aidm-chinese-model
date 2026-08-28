#!/usr/bin/env python3
"""
Brouillon d'analyse pour la curation (voir CURATION_PLAN.md) : premier tri appliquant les
critères déjà validés (seuil de signal, plafond génération/éditeur, score de priorité
provisoire), pour obtenir une liste de départ à corriger à l'œil. Pas le script final du
pipeline : celui-ci est jetable, juste pour produire un rapport lisible.
"""
import json, math, re
from collections import defaultdict

HERE = __import__('os').path.dirname(__import__('os').path.abspath(__file__))
with open(HERE + '/out/aidm_dataset.json', encoding='utf-8') as f:
    DS = json.load(f)

BENCH_FIELDS = ['intelligence', 'agentic', 'coding', 'math', 'gpqa', 'hle', 'aime25', 'mmlu_pro',
                'livecodebench', 'scicode', 'tau2', 'ifbench', 'terminalbench']
PRICE_FIELDS = ['price_blended', 'price_in', 'price_out', 'price_cache_read', 'price_cache_write', 'cost_per_task']


def best_variant(m):
    """Variante avec le meilleur indice d'intelligence publié, sinon la première."""
    vs = [v for v in m['variants'] if v.get('intelligence') is not None]
    if vs:
        return max(vs, key=lambda v: v['intelligence'])
    return m['variants'][0]


def generation_key(name):
    """Heuristique : accumule les mots jusqu'au premier qui contient un chiffre (inclus),
    tout ce qui suit (taille, variante, date) est ignoré pour le regroupement en génération."""
    toks = name.split()
    out = []
    for t in toks:
        out.append(t)
        if re.search(r'\d', t):
            break
    return ' '.join(out)


# --------------------------------------------------------------- étape 1 : seuil de signal
def has_signal(m):
    v = best_variant(m)
    has_perf = any(v.get(k) is not None for k in ('intelligence', 'agentic', 'coding'))
    has_adopt = (m.get('month_tokens') or 0) > 0 or (m.get('month_requests') or 0) > 0 \
        or bool(m.get('weekly'))
    return has_perf and has_adopt


candidates = [m for m in DS['models'] if has_signal(m)]
print(f"apres seuil de signal : {len(candidates)} / {len(DS['models'])}")

# ------------------------------------------------------- réputation labo (sur tout l'historique)
editor_model_count = defaultdict(int)
editor_adoption = defaultdict(float)
for m in DS['models']:
    editor_model_count[m['creator']] += 1
    editor_adoption[m['creator']] += m.get('month_tokens') or 0

max_count = max(editor_model_count.values())
max_adopt = max(editor_adoption.values()) or 1


def lab_reputation_bonus(creator):
    count_score = editor_model_count[creator] / max_count
    adopt_score = editor_adoption[creator] / max_adopt
    return 3 * (0.5 * count_score + 0.5 * adopt_score)  # 0..3


# --------------------------------------------------------------------- richesse de données
def richness_bonus(m):
    v = best_variant(m)
    filled = sum(1 for k in BENCH_FIELDS + PRICE_FIELDS if v.get(k) is not None)
    total = len(BENCH_FIELDS) + len(PRICE_FIELDS)
    return 2 * (filled / total)  # 0..2


# --------------------------------------------------------- score de base (perf + adoption log)
def base_score(m):
    v = best_variant(m)
    intelligence = v.get('intelligence') or 0
    month_tokens = m.get('month_tokens') or 0
    adoption_component = math.log10(month_tokens + 1) * 1.6  # secondaire, poids volontairement faible
    return intelligence + adoption_component


# ------------------------------------------------------------------------ étoile double vue
def price_of(m):
    v = best_variant(m)
    return v.get('price_blended')


def compute_dual_star(pool):
    priced = [m for m in pool if price_of(m) is not None]
    adopted = [m for m in pool if (m.get('month_tokens') or 0) > 0]
    if not priced or not adopted:
        return set()
    top_adopt = {m['id'] for m in sorted(adopted, key=lambda m: -(m.get('month_tokens') or 0))[:max(1, len(adopted) // 3)]}
    top_cheap = {m['id'] for m in sorted(priced, key=lambda m: price_of(m))[:max(1, len(priced) // 3)]}
    return top_adopt & top_cheap


def score(m, dual_stars):
    s = base_score(m) + lab_reputation_bonus(m['creator']) + richness_bonus(m)
    if m['id'] in dual_stars:
        s += 5
    return s


dual_stars = compute_dual_star(candidates)
scored = [(score(m, dual_stars), m) for m in candidates]
scored.sort(key=lambda x: -x[0])

# --------------------------------------------------- étape 3 : plafond génération puis éditeur
GEN_CAP, EDITOR_CAP = 4, 8


def cap_by_generation_and_editor(scored_models):
    by_editor = defaultdict(list)
    for s, m in scored_models:
        by_editor[m['creator']].append((s, m))

    kept = []
    for editor, items in by_editor.items():
        by_gen = defaultdict(list)
        for s, m in items:
            by_gen[generation_key(m['name'])].append((s, m))
        after_gen_cap = []
        for gen, gitems in by_gen.items():
            gitems.sort(key=lambda x: -x[0])
            after_gen_cap.extend(gitems[:GEN_CAP])
        after_gen_cap.sort(key=lambda x: -x[0])
        kept.extend(after_gen_cap[:EDITOR_CAP])
    kept.sort(key=lambda x: -x[0])
    return kept


kept = cap_by_generation_and_editor(scored)
print(f"apres plafond generation/editeur : {len(kept)}")

# ---------------------------------------------------------------- rapport lisible, CN vs monde
def report(country_code_test, label):
    rows = [(s, m) for s, m in kept if country_code_test(m)]
    print(f"\n=== {label} : {len(rows)} modeles ===")
    for s, m in rows:
        v = best_variant(m)
        star = ' [double-vue]' if m['id'] in dual_stars else ''
        print(f"  {s:6.1f}  {m['name']:32s} {m['creator']:14s} intel={v.get('intelligence')}"
              f"  month_tok={m.get('month_tokens') or 0:.3g}  prix={v.get('price_blended')}{star}")


report(lambda m: m.get('country_code') == 'CN', 'CHINE')
report(lambda m: m.get('country_code') != 'CN', 'RESTE DU MONDE')
