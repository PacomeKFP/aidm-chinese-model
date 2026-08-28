#!/usr/bin/env python3
"""
AIDM Models, pipeline de construction du dataset unifié.

Sources (toutes extraites du HAR openrouter.ai + export Artificial Analysis) :
  raw/aa_models.csv                       -> Artificial Analysis : 595 modèles, index intelligence/coding/agentic, prix, perf
  raw/rankings_benchmarks.json            -> crosswalk officiel OpenRouter <-> Artificial Analysis (aa_name -> permaslug)
  raw/catalog_models.json                 -> catalogue OpenRouter (864 modèles) : permaslug, auteur, dates, contexte, endpoints
  raw/rankings_model-rankings-chart.json   -> 52 semaines de tokens par modèle (top 9 / semaine + "Others")
  raw/rankings_models_view-month.json     -> 446 modèles, détail par date & variante sur ~1 mois glissant
  raw/rankings_modality-chart_...json     -> parts de marché hebdo par auteur (52 semaines)
  raw/rankings_performance.json           -> latence / throughput / nb de requêtes par modèle
  openrouter_market_share_weekly.json     -> agrégat éditeur fourni par l'utilisateur (référence)

Sortie : ../app/public/data/aidm_dataset.json  (+ copie dans out/)
"""
import json, re, os, csv, math, unicodedata
from collections import defaultdict
from datetime import datetime, timedelta

RAW = os.path.join(os.path.dirname(__file__), 'raw')
OUT = os.path.join(os.path.dirname(__file__), 'out')
os.makedirs(OUT, exist_ok=True)

def load(name):
    with open(os.path.join(RAW, name), encoding='utf-8') as f:
        return json.load(f)

# ---------------------------------------------------------------- 1. AA models
EFFORT_TOKENS = ['xhigh', 'high', 'medium', 'low', 'max', 'minimal', 'none', 'thinking', 'nonthinking', 'non-thinking']

def norm(s):
    if s is None:
        return ''
    s = unicodedata.normalize('NFKD', str(s)).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '', s.lower())

def parse_effort(name, slug):
    """Extrait l'effort de raisonnement depuis le nom AA, et le slug de base."""
    effort = None
    m = re.search(r'\(([^)]*)\)\s*$', name or '')
    if m:
        inner = m.group(1).lower()
        for tok in ['max effort', 'xhigh effort', 'high effort', 'medium effort', 'low effort',
                    'minimal effort', 'max', 'xhigh', 'high', 'medium', 'low', 'minimal']:
            if re.search(r'(^|[,\s])' + re.escape(tok) + r'($|[,\s])', inner):
                effort = tok.replace(' effort', '')
                break
        if effort is None:
            if 'non-reasoning' in inner or 'no reasoning' in inner:
                effort = 'none'
            elif 'reasoning' in inner or 'thinking' in inner:
                effort = 'reasoning'
    # slug de base : on retire un suffixe d'effort explicite
    base = slug
    for tok in ['-xhigh', '-high', '-medium', '-low', '-max', '-minimal', '-none',
                '-thinking', '-nonthinking', '-non-thinking', '-reasoning', '-noreasoning']:
        if base.endswith(tok):
            base = base[: -len(tok)]
            if effort is None:
                effort = tok[1:]
            break
    return base, effort

EFFORT_RANK = {'max': 6, 'xhigh': 5, 'high': 4, 'reasoning': 4, 'medium': 3,
               'low': 2, 'minimal': 1, 'none': 0, 'nonthinking': 0, None: 3}

def read_aa():
    rows = []
    with open(os.path.join(RAW, 'aa_models.csv'), encoding='utf-8') as f:
        for r in csv.DictReader(f):
            def fnum(k):
                v = r.get(k, '')
                if v in (None, '', 'NA'):
                    return None
                try:
                    return float(v)
                except ValueError:
                    return None
            base, effort = parse_effort(r['name'], r['slug'])
            rows.append({
                'aa_id': r['id'], 'aa_name': r['name'], 'aa_slug': r['slug'],
                'base_slug': base, 'effort': effort,
                'release_date': (r.get('release_date') or None),
                'creator': r.get('creator_name') or None,
                'creator_slug': r.get('creator_slug') or None,
                'creator_country': r.get('creator_country') or None,
                'reasoning_model': (r.get('reasoning_model') or '').strip().lower() in ('true', '1', 'yes'),
                'intelligence': fnum('eval_artificial_analysis_intelligence_index'),
                'agentic': fnum('eval_artificial_analysis_agentic_index'),
                'coding': fnum('eval_artificial_analysis_coding_index'),
                'math': fnum('eval_artificial_analysis_math_index'),
                'gpqa': fnum('eval_gpqa'), 'hle': fnum('eval_hle'),
                'aime25': fnum('eval_aime_25'), 'mmlu_pro': fnum('eval_mmlu_pro'),
                'livecodebench': fnum('eval_livecodebench'), 'scicode': fnum('eval_scicode'),
                'tau2': fnum('eval_tau2'), 'ifbench': fnum('eval_ifbench'),
                'terminalbench': fnum('eval_terminalbench_v2_1') or fnum('eval_terminalbench_hard'),
                'price_blended': fnum('price_price_1m_blended_3_to_1'),
                'price_in': fnum('price_price_1m_input_tokens'),
                'price_out': fnum('price_price_1m_output_tokens'),
                'price_cache_read': fnum('price_price_1m_cache_hit_tokens'),
                'price_cache_write': fnum('price_price_1m_cache_write_tokens'),
                'cost_per_task': fnum('cost_cost_per_task_total_cost') or fnum('cost_total_cost'),
                'tps': fnum('perf_median_output_tokens_per_second') or fnum('median_output_tokens_per_second'),
                'ttft': fnum('perf_median_time_to_first_answer_token_seconds') or fnum('median_time_to_first_answer_token'),
            })
    return rows

aa_rows = read_aa()

# ------------------------------------------------- 2. crosswalk AA -> OpenRouter
bench = load('rankings_benchmarks.json')['data']
xwalk_by_name = {}   # norm(aa_name) -> permaslug
for key in ('intelligence', 'coding', 'agentic'):
    for r in bench['aaData'].get(key, []):
        ps = r.get('permaslug') or r.get('uid')
        if ps:
            xwalk_by_name.setdefault(norm(r.get('aa_name')), ps)
or_bench_slug = {}   # permaslug -> openrouter_slug (canonique)
for key in ('intelligence', 'coding', 'agentic'):
    for r in bench['aaData'].get(key, []):
        ps = r.get('permaslug') or r.get('uid')
        s = r.get('openrouter_slug') or r.get('heuristic_openrouter_slug')
        if ps and s:
            or_bench_slug.setdefault(ps, s)

# scores DesignArena (bonus) : moyenne par permaslug sur toutes les catégories
da_scores = defaultdict(list)
for cat, lst in bench.get('daData', {}).items():
    for r in lst:
        ps = r.get('permaslug')
        if ps and r.get('score') is not None:
            da_scores[ps].append(float(r['score']))
da_avg = {k: sum(v) / len(v) for k, v in da_scores.items()}

weighted_price = bench.get('weightedInputPrices', {})
cost_per_req = bench.get('costPerRequest', {})

# -------------------------------------------------------- 3. catalogue OpenRouter
catalog = load('catalog_models.json')['data']
cat_by_permaslug, cat_by_slug = {}, {}
for m in catalog:
    ep = m.get('endpoint') or {}
    prov = ep.get('provider_display_name') or ep.get('provider_name')
    entry = {
        'or_slug': m.get('slug'), 'or_permaslug': m.get('permaslug'),
        'or_name': m.get('short_name') or m.get('name'),
        'or_author': m.get('author_display_name') or m.get('author'),
        'or_author_slug': m.get('author'),
        'or_created_at': (m.get('created_at') or '')[:10] or None,
        'or_context': m.get('context_length'),
        'or_supports_reasoning': bool(m.get('supports_reasoning')),
        'or_input_modalities': m.get('input_modalities') or [],
        'or_provider_count': None, 'or_top_provider': prov,
        'or_description': (m.get('description') or '')[:400],
    }
    if entry['or_permaslug']:
        cat_by_permaslug.setdefault(entry['or_permaslug'], entry)
    if entry['or_slug']:
        cat_by_slug.setdefault(entry['or_slug'], entry)

perf = load('rankings_performance.json')['data']
perf_by_permaslug = {}
for p in perf:
    perf_by_permaslug[p['slug']] = {
        'or_request_count': p.get('request_count'),
        'or_p50_latency': p.get('p50_latency'),
        'or_p50_throughput': p.get('p50_throughput'),
        'or_provider_count': p.get('provider_count'),
    }

# ------------------------------------ 4. séries hebdo de tokens (52 semaines)
chart = load('rankings_model-rankings-chart.json')['data']['data']
weeks = [w['x'] for w in chart]
weekly_total = {}
weekly_model = defaultdict(dict)     # permaslug -> {week: tokens}
for w in chart:
    tot = sum(v for v in w['ys'].values())
    weekly_total[w['x']] = tot
    for k, v in w['ys'].items():
        if k == 'Others':
            continue
        base = k.split(':')[0]        # on fusionne :free / :nitro / etc.
        weekly_model[base][w['x']] = weekly_model[base].get(w['x'], 0) + v

# séries hebdo par éditeur (modality-chart marketShareData)
mod = load('rankings_modality-chart_routeSegment-text.json')['data']

# ------------------- 5. détail mensuel par modèle (446 modèles, toutes variantes)
monthly = load('rankings_models_view-month.json')['data']
month_dates = sorted({r['date'][:10] for r in monthly})
month_tokens = defaultdict(float)          # permaslug -> tokens (prompt+completion)
month_requests = defaultdict(float)
month_variants = defaultdict(set)
month_daily = defaultdict(lambda: defaultdict(float))
for r in monthly:
    ps = r['model_permaslug']
    t = (r.get('total_prompt_tokens') or 0) + (r.get('total_completion_tokens') or 0)
    month_tokens[ps] += t
    month_requests[ps] += r.get('count') or 0
    month_variants[ps].add(r.get('variant'))
    month_daily[ps][r['date'][:10]] += t
month_grand_total = sum(month_tokens.values())


# --------------------------------------- pays / zone géographique par créateur
CREATOR_GEO = {
    'AI21 Labs': ('IL', 'Israël', 'Autre'), 'AI9Stars': ('CN', 'Chine', 'Chine'),
    'Alibaba': ('CN', 'Chine', 'Chine'), 'Allen Institute for AI': ('US', 'États-Unis', 'États-Unis'),
    'Amazon': ('US', 'États-Unis', 'États-Unis'), 'Anthropic': ('US', 'États-Unis', 'États-Unis'),
    'Arcee AI': ('US', 'États-Unis', 'États-Unis'), 'Baidu': ('CN', 'Chine', 'Chine'),
    'ByteDance Seed': ('CN', 'Chine', 'Chine'), 'Celeris': ('US', 'États-Unis', 'États-Unis'),
    'China Mobile': ('CN', 'Chine', 'Chine'), 'Cohere': ('CA', 'Canada', 'Autre'),
    'Databricks': ('US', 'États-Unis', 'États-Unis'), 'Deep Cogito': ('US', 'États-Unis', 'États-Unis'),
    'DeepSeek': ('CN', 'Chine', 'Chine'), 'Google': ('US', 'États-Unis', 'États-Unis'),
    'IBM': ('US', 'États-Unis', 'États-Unis'), 'Inception': ('US', 'États-Unis', 'États-Unis'),
    'InclusionAI': ('CN', 'Chine', 'Chine'), 'Kimi': ('CN', 'Chine', 'Chine'),
    'Korea Telecom': ('KR', 'Corée du Sud', 'Autre'), 'KwaiKAT': ('CN', 'Chine', 'Chine'),
    'LG AI Research': ('KR', 'Corée du Sud', 'Autre'), 'Liquid AI': ('US', 'États-Unis', 'États-Unis'),
    'LongCat': ('CN', 'Chine', 'Chine'), 'MBZUAI Institute of Foundation Models': ('AE', 'Émirats arabes unis', 'Autre'),
    'Meta': ('US', 'États-Unis', 'États-Unis'), 'Microsoft': ('US', 'États-Unis', 'États-Unis'),
    'MiniMax': ('CN', 'Chine', 'Chine'), 'Mistral': ('FR', 'France', 'Europe'),
    'Motif Technologies': ('KR', 'Corée du Sud', 'Autre'), 'Multiverse Computing': ('ES', 'Espagne', 'Europe'),
    'NVIDIA': ('US', 'États-Unis', 'États-Unis'), 'Nanbeige': ('CN', 'Chine', 'Chine'),
    'Naver': ('KR', 'Corée du Sud', 'Autre'), 'Nex AGI': ('CN', 'Chine', 'Chine'),
    'Nous Research': ('US', 'États-Unis', 'États-Unis'), 'OpenAI': ('US', 'États-Unis', 'États-Unis'),
    'OpenBMB': ('CN', 'Chine', 'Chine'), 'OpenChat': ('CN', 'Chine', 'Chine'),
    'Perplexity': ('US', 'États-Unis', 'États-Unis'), 'Prime Intellect': ('US', 'États-Unis', 'États-Unis'),
    'Reka AI': ('US', 'États-Unis', 'États-Unis'), 'Sapiens AI': ('US', 'États-Unis', 'États-Unis'),
    'Sarvam': ('IN', 'Inde', 'Autre'), 'ServiceNow': ('US', 'États-Unis', 'États-Unis'),
    'Snowflake': ('US', 'États-Unis', 'États-Unis'), 'SpaceXAI': ('US', 'États-Unis', 'États-Unis'),
    'StepFun': ('CN', 'Chine', 'Chine'), 'Swiss AI Initiative': ('CH', 'Suisse', 'Europe'),
    'TII UAE': ('AE', 'Émirats arabes unis', 'Autre'), 'Tencent': ('CN', 'Chine', 'Chine'),
    'Thinking Machines': ('US', 'États-Unis', 'États-Unis'), 'Trillion Labs': ('KR', 'Corée du Sud', 'Autre'),
    'Upstage': ('KR', 'Corée du Sud', 'Autre'), 'Xiaomi': ('CN', 'Chine', 'Chine'),
    'Z AI': ('CN', 'Chine', 'Chine'),
}

# ---------------------------------------------- 6. agrégation AA par modèle de base
def clean_name(n):
    return re.sub(r'\s*\([^)]*\)\s*$', '', n or '').strip()

# regroupement : même nom affiché + même date de sortie + même créateur
# => les lignes "(Reasoning, Max Effort)" / "(Non-reasoning)" du même modèle fusionnent
groups = defaultdict(list)
for r in aa_rows:
    groups[(norm(clean_name(r['aa_name'])), r['release_date'] or '', norm(r['creator']))].append(r)

def best_variant(vs):
    return max(vs, key=lambda v: (v['intelligence'] if v['intelligence'] is not None else -1,
                                  EFFORT_RANK.get(v['effort'], 3)))

# index de recherche du catalogue OR par nom / slug normalisés (toutes les entrées)
cat_norm = defaultdict(list)
for m in catalog:
    e = cat_by_permaslug.get(m.get('permaslug')) or cat_by_slug.get(m.get('slug'))
    if not e:
        continue
    nm = re.sub(r'\s*\((free|beta|preview|alpha|nitro|floor)\)\s*$', '', m.get('short_name') or m.get('name') or '',
                flags=re.I)
    for key in {norm(nm), norm((m.get('slug') or '').split('/')[-1]),
                norm(re.sub(r'-(it|instruct|chat)$', '', (m.get('slug') or '').split('/')[-1]))}:
        if key and e not in cat_norm[key]:
            cat_norm[key].append(e)

AUTHOR_ALIAS = {
    'spacexai': 'xai', 'xai': 'xai', 'alibaba': 'qwen', 'qwen': 'qwen', 'kimi': 'moonshotai',
    'moonshotai': 'moonshotai', 'zai': 'zai', 'z': 'zai', 'meta': 'meta', 'metallama': 'meta',
    'google': 'google', 'openai': 'openai', 'anthropic': 'anthropic', 'deepseek': 'deepseek',
    'xiaomi': 'xiaomi', 'minimax': 'minimax', 'tencent': 'tencent', 'stepfun': 'stepfun',
    'nvidia': 'nvidia', 'mistral': 'mistral', 'inclusionai': 'inclusionai', 'cohere': 'cohere',
    'thinkingmachines': 'thinkingmachines', 'lgairesearch': 'lg', 'liquidai': 'liquid',
}

def author_key(s):
    n = norm(s)
    return AUTHOR_ALIAS.get(n, n)

def same_author(a, b):
    ka, kb = author_key(a), author_key(b)
    if not ka or not kb:
        return False
    return ka == kb or ka.startswith(kb[:4]) or kb.startswith(ka[:4])

def strip_date(ps):
    return re.sub(r'-(20\d{6}|\d{4})$', '', ps or '')

def permaslug_date(ps):
    m = re.search(r'-(20\d{6})$', ps or '')
    if not m:
        return None
    try:
        return datetime.strptime(m.group(1), '%Y%m%d')
    except ValueError:
        return None

def date_gap(ps, release_date):
    d1, d2 = permaslug_date(ps), None
    try:
        d2 = datetime.strptime(release_date, '%Y-%m-%d') if release_date else None
    except (ValueError, TypeError):
        d2 = None
    if not d1 or not d2:
        return 9999
    return abs((d1 - d2).days)

def or_candidates(variants, creator, release_date):
    """Liste ordonnée de candidats OpenRouter : [(entry, permaslug, méthode, confiance)]."""
    ordered = sorted(variants, key=lambda v: -EFFORT_RANK.get(v['effort'], 3))
    out, seen_ps = [], set()

    def push(entry, ps, method, conf):
        if not ps or ps in seen_ps:
            return
        seen_ps.add(ps)
        out.append((entry, ps, method, conf))

    # a) crosswalk officiel OpenRouter <-> AA (le plus fiable)
    for v in ordered:
        ps = xwalk_by_name.get(norm(v['aa_name']))
        if ps:
            push(cat_by_permaslug.get(ps) or cat_by_slug.get(or_bench_slug.get(ps, '')),
                 ps, 'crosswalk_openrouter', 0)
    # b) nom affiché exact, puis slugs AA ; départage par proximité de date
    keys, seen = [], set()
    k = norm(clean_name(ordered[0]['aa_name']))
    if k:
        seen.add(k); keys.append(('name_match', k, 1))
    for v in ordered:
        for kk in (norm(v['base_slug']), norm(v['aa_slug'])):
            if kk and kk not in seen:
                seen.add(kk); keys.append(('slug_match', kk, 2))
    for method, k, conf in keys:
        cands = cat_norm.get(k) or []
        same = [c for c in cands if same_author(creator, c['or_author'])]
        pool = same or (cands if len(cands) == 1 else [])
        for c in sorted(pool, key=lambda c: date_gap(c['or_permaslug'], release_date)):
            push(c, c['or_permaslug'], method + ('_author' if same else ''), conf)
    return out

# familles de permaslugs (un modèle OR peut exister en plusieurs révisions datées)
permaslug_family = defaultdict(list)
for ps in set(list(weekly_model.keys()) + list(month_tokens.keys()) + list(cat_by_permaslug.keys())):
    permaslug_family[strip_date(ps)].append(ps)

# --- passe 1 : appariement glouton (1 permaslug OpenRouter = 1 modèle AA au maximum)
resolved = {}
for gk, variants in groups.items():
    bv = best_variant(variants)
    resolved[gk] = {'bv': bv, 'variants': variants,
                    'cands': or_candidates(variants, bv['creator'], bv['release_date']),
                    'cat': None, 'permaslug': None, 'method': None}

order = sorted(resolved.keys(),
               key=lambda gk: (resolved[gk]['cands'][0][3] if resolved[gk]['cands'] else 9,
                               date_gap(resolved[gk]['cands'][0][1], resolved[gk]['bv']['release_date'])
                               if resolved[gk]['cands'] else 9999))
claimed = set()
for gk in order:
    R = resolved[gk]
    for entry, ps, method, conf in R['cands']:
        if ps in claimed:
            continue
        R['cat'], R['permaslug'], R['method'] = entry, ps, method
        claimed.add(ps)
        break
    else:
        if R['cands']:
            R['method'] = 'ambigu_deja_attribue'

_ids = {}
def gid(bv):
    k = bv['base_slug']
    if k in _ids:
        k = f"{k}@{bv['release_date'] or len(_ids)}"
    _ids[k] = 1
    return k

models = []
for gk, R in resolved.items():
    variants, bv = R['variants'], R['bv']
    cat, permaslug, method = R['cat'], R['permaslug'], R['method']
    or_slug = (cat or {}).get('or_slug') or or_bench_slug.get(permaslug or '')

    # famille : le permaslug primaire + les révisions non revendiquées par un autre modèle AA
    fam = set()
    if permaslug:
        fam.add(permaslug)
        for ps in permaslug_family.get(strip_date(permaslug), []):
            if ps not in claimed or ps == permaslug:
                fam.add(ps)

    # série hebdo consolidée
    series = defaultdict(float)
    for ps in fam:
        for wk, tk in weekly_model.get(ps, {}).items():
            series[wk] += tk
    weekly = [{'w': wk, 't': series[wk]} for wk in weeks if wk in series]

    m_tokens = sum(month_tokens.get(ps, 0) for ps in fam)
    m_requests = sum(month_requests.get(ps, 0) for ps in fam)

    perf_or = {}
    for ps in fam:
        if ps in perf_by_permaslug:
            perf_or = perf_by_permaslug[ps]
            break

    da = None
    for ps in fam:
        if ps in da_avg:
            da = round(da_avg[ps], 2)
            break

    models.append({
        'id': gid(bv),
        'name': clean_name(bv['aa_name']),
        'aa_slug': bv['base_slug'],
        'creator': bv['creator'],
        'creator_slug': bv['creator_slug'],
        'country_code': CREATOR_GEO.get(bv['creator'], (None, None, None))[0],
        'country': CREATOR_GEO.get(bv['creator'], (None, None, None))[1],
        'geo': CREATOR_GEO.get(bv['creator'], (None, None, 'Autre'))[2],
        'release_date': bv['release_date'],
        'reasoning': bv['reasoning_model'],
        'variants': [{
            'aa_name': v['aa_name'], 'aa_slug': v['aa_slug'], 'effort': v['effort'] or 'default',
            'mode': ('non-reasoning' if re.search(r'non.?reasoning', v['aa_name'], re.I)
                     else ('reasoning' if re.search(r'reasoning|thinking', v['aa_name'], re.I) else 'default')),
            'label': (re.search(r'\(([^)]*)\)\s*$', v['aa_name']).group(1) if re.search(r'\(([^)]*)\)\s*$', v['aa_name']) else 'standard'),
            'intelligence': v['intelligence'], 'agentic': v['agentic'], 'coding': v['coding'],
            'math': v['math'], 'gpqa': v['gpqa'], 'hle': v['hle'], 'aime25': v['aime25'],
            'mmlu_pro': v['mmlu_pro'], 'livecodebench': v['livecodebench'], 'scicode': v['scicode'],
            'tau2': v['tau2'], 'ifbench': v['ifbench'], 'terminalbench': v['terminalbench'],
            'price_blended': v['price_blended'], 'price_in': v['price_in'], 'price_out': v['price_out'],
            'price_cache_read': v['price_cache_read'], 'price_cache_write': v['price_cache_write'],
            'cost_per_task': v['cost_per_task'], 'tps': v['tps'], 'ttft': v['ttft'],
        } for v in sorted(variants, key=lambda v: -EFFORT_RANK.get(v['effort'], 3))],
        'or': {
            'matched': bool(fam),
            'match_method': method,
            'slug': or_slug,
            'permaslug': permaslug,
            'family': sorted(fam),
            'name': (cat or {}).get('or_name'),
            'author': (cat or {}).get('or_author'),
            'created_at': (cat or {}).get('or_created_at'),
            'context': (cat or {}).get('or_context'),
            'weighted_input_price': weighted_price.get(permaslug),
            'cost_per_request': cost_per_req.get(permaslug),
            'design_arena': da,
            **perf_or,
        },
        'weekly': weekly,
        'month_tokens': m_tokens,
        'month_requests': m_requests,
        'month_variants': sorted({v for ps in fam for v in month_variants.get(ps, set())}),
    })

for m in models:
    m['variants'].sort(key=lambda v: -(v['intelligence'] if v['intelligence'] is not None else -1))
models.sort(key=lambda m: (m['release_date'] or '', m['name']))

dataset = {
    'meta': {
        'generated_at': datetime.utcnow().isoformat(timespec='seconds') + 'Z',
        'aa_models_rows': len(aa_rows),
        'base_models': len(models),
        'matched_openrouter': sum(1 for m in models if m['or']['matched']),
        'with_weekly_series': sum(1 for m in models if m['weekly']),
        'with_month_tokens': sum(1 for m in models if m['month_tokens'] > 0),
        'or_data_last_week': weeks[-1],
        'or_month_window': [month_dates[0], month_dates[-1]],
        'sources': {
            'performance': 'Artificial Analysis, index Intelligence / Agentic / Coding (export aa_models.csv)',
            'adoption': 'OpenRouter, tokens traités (prompt et complétion), classements hebdomadaires et détail mensuel (HAR openrouter.ai/rankings)',
            'crosswalk': 'OpenRouter /api/frontend/v1/rankings/benchmarks (mapping officiel du nom Artificial Analysis vers le permaslug OpenRouter)',
        },
        'caveats': [
            "Le classement hebdomadaire OpenRouter ne détaille que les 9 premiers modèles par semaine ; les autres sont agrégés dans « Others ». Un modèle sans série hebdomadaire a donc une part inférieure à environ 2 % sur les semaines concernées.",
            "Le détail mensuel (fenêtre glissante) couvre 446 modèles et sert de repli pour les modèles hors top hebdomadaire.",
            "OpenRouter ne représente qu'une fraction du marché (agrégateur d'API) : la part de tokens y est un proxy d'adoption développeur, pas une part de marché absolue.",
            "Les volumes d'utilisateurs revendiqués par fournisseur ne sont pas encore intégrés (cf. TODO_provider_volumes.md).",
        ],
    },
    'weeks': weeks,
    'weekly_total': weekly_total,
    'month_dates': month_dates,
    'month_grand_total': month_grand_total,
    'provider_weekly': mod.get('marketShareData', []),
    'task_spend': load('rankings_task-spend.json')['data'],
    'models': models,
}

with open(os.path.join(OUT, 'aidm_dataset.json'), 'w', encoding='utf-8') as f:
    json.dump(dataset, f, ensure_ascii=False, separators=(',', ':'))

print(json.dumps(dataset['meta'], indent=2, ensure_ascii=False))

# ---------------------------------------------------------------- diagnostics
recent = [m for m in models if (m['release_date'] or '') >= '2026-02-01']
print('\n--- modèles publiés depuis 2026-02-01 :', len(recent))
print('    mappés OpenRouter :', sum(1 for m in recent if m['or']['matched']))
print('    avec série hebdo  :', sum(1 for m in recent if m['weekly']))
print('    avec tokens mois  :', sum(1 for m in recent if m['month_tokens'] > 0))
print('    index agentique   :', sum(1 for m in recent if m['variants'][0]['agentic'] is not None))
print('\nTop 25 par tokens sur le mois glissant :')
for m in sorted(recent, key=lambda m: -m['month_tokens'])[:25]:
    print(f"  {m['month_tokens']/1e9:10.1f} Gtok  {m['name'][:38]:38s} {str(m['release_date']):10s} "
          f"I={m['variants'][0]['intelligence']} A={m['variants'][0]['agentic']} [{m['or']['match_method']}]")
print('\nNon mappés (top 20 par intelligence) :')
for m in sorted([m for m in recent if not m['or']['matched']],
                key=lambda m: -(m['variants'][0]['intelligence'] or 0))[:20]:
    print(f"  {m['name'][:45]:45s} {m['creator']}")
