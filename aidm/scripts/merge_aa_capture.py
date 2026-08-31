#!/usr/bin/env python3
"""
Fusionne une capture Artificial Analysis fraîche (aa_models_full.json, extrait via
extract_aa_html.py) dans aidm/raw/aa_models.csv, en conservant les lignes anciennes dont
la clé n'est pas retrouvée dans la nouvelle capture (modèle potentiellement délisté par AA).

Correspondance JSON (camelCase) -> colonne CSV établie et vérifiée le 2026-08-28 (valeurs
recoupées avec les lignes déjà connues du CSV), réutilisée telle quelle ici :
- price_price_1m_blended_3_to_1 <- price1mBlended0To3To1 (75% input / 25% output, vérifié)
- cost_cost_per_task_total_cost <- intelligenceIndexCostPerTask.cost.total (nested)
- cost_total_cost <- intelligenceIndexCostTotal
- eval_mmlu_pro, eval_aime, eval_aime_25, eval_livecodebench, eval_math_500,
  eval_artificial_analysis_math_index : aucun champ JSON équivalent (benchmarks retirés du
  pipeline AA actuel) -> laissés vides pour les nouvelles lignes.
- creator_country, reasoning_model : colonnes déjà vides sur tout le CSV existant -> laissées
  vides (convention conservée).

Usage : python aidm/scripts/merge_aa_capture.py aidm/raw/capture_2026-08-31/aa_models_full.json
"""
import csv
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
CSV_PATH = os.path.join(HERE, '..', 'raw', 'aa_models.csv')

FIELDS = [
    'id', 'name', 'slug', 'release_date', 'creator_id', 'creator_name', 'creator_slug',
    'creator_country', 'reasoning_model', 'cost_cost_per_task_total_cost', 'cost_total_cost',
    'eval_aime', 'eval_aime_25', 'eval_artificial_analysis_agentic_index',
    'eval_artificial_analysis_coding_index', 'eval_artificial_analysis_intelligence_index',
    'eval_artificial_analysis_math_index', 'eval_gpqa', 'eval_hle', 'eval_ifbench', 'eval_lcr',
    'eval_livecodebench', 'eval_math_500', 'eval_mmlu_pro', 'eval_scicode', 'eval_tau2',
    'eval_tau_banking', 'eval_terminalbench_hard', 'eval_terminalbench_v2_1',
    'median_output_tokens_per_second', 'median_time_to_first_answer_token',
    'median_time_to_first_token_seconds', 'perf_median_end_to_end_response_time_seconds',
    'perf_median_output_tokens_per_second', 'perf_median_time_to_first_answer_token_seconds',
    'perf_median_time_to_first_token_seconds', 'price_price_1m_blended_3_to_1',
    'price_price_1m_cache_hit_tokens', 'price_price_1m_cache_write_tokens',
    'price_price_1m_input_tokens', 'price_price_1m_output_tokens',
]


def norm_key(name, release_date, creator):
    return re.sub(r'[^a-z0-9]', '', (name or '').lower()), release_date or '', re.sub(r'[^a-z0-9]', '', (creator or '').lower())


def clean_name(n):
    return re.sub(r'\s*\([^)]*\)\s*$', '', n or '').strip()


def to_row(m):
    cpt = (m.get('intelligenceIndexCostPerTask') or {}).get('cost') or {}
    return {
        'id': m.get('id'), 'name': m.get('name'), 'slug': m.get('slug'),
        'release_date': m.get('releaseDate'), 'creator_id': m.get('modelCreatorId'),
        'creator_name': m.get('modelCreatorName'), 'creator_slug': m.get('modelCreatorSlug'),
        'creator_country': '', 'reasoning_model': '',
        'cost_cost_per_task_total_cost': cpt.get('total'),
        'cost_total_cost': m.get('intelligenceIndexCostTotal'),
        'eval_aime': '', 'eval_aime_25': '',
        'eval_artificial_analysis_agentic_index': m.get('agenticIndex'),
        'eval_artificial_analysis_coding_index': m.get('codingIndex'),
        'eval_artificial_analysis_intelligence_index': m.get('intelligenceIndex'),
        'eval_artificial_analysis_math_index': '',
        'eval_gpqa': m.get('gpqa'), 'eval_hle': m.get('hle'), 'eval_ifbench': m.get('ifbench'),
        'eval_lcr': m.get('lcr'), 'eval_livecodebench': '', 'eval_math_500': '',
        'eval_mmlu_pro': '', 'eval_scicode': m.get('scicode'), 'eval_tau2': m.get('tau2'),
        'eval_tau_banking': m.get('tauBanking'),
        'eval_terminalbench_hard': m.get('terminalbenchHard'),
        'eval_terminalbench_v2_1': m.get('terminalbenchV21'),
        'median_output_tokens_per_second': m.get('medianOutputTokensPerSecond'),
        'median_time_to_first_answer_token': m.get('medianTimeToFirstAnswerTokenSeconds'),
        'median_time_to_first_token_seconds': m.get('medianTimeToFirstTokenSeconds'),
        'perf_median_end_to_end_response_time_seconds': m.get('medianEndToEndResponseTimeSeconds'),
        'perf_median_output_tokens_per_second': m.get('medianOutputTokensPerSecond'),
        'perf_median_time_to_first_answer_token_seconds': m.get('medianTimeToFirstAnswerTokenSeconds'),
        'perf_median_time_to_first_token_seconds': m.get('medianTimeToFirstTokenSeconds'),
        'price_price_1m_blended_3_to_1': m.get('price1mBlended0To3To1'),
        'price_price_1m_cache_hit_tokens': m.get('cacheHitPrice'),
        'price_price_1m_cache_write_tokens': m.get('cacheWritePrice'),
        'price_price_1m_input_tokens': m.get('price1mInputTokens'),
        'price_price_1m_output_tokens': m.get('price1mOutputTokens'),
    }


def main():
    json_path = sys.argv[1]
    with open(json_path, encoding='utf-8') as f:
        new_models = json.load(f)

    with open(CSV_PATH, encoding='utf-8', newline='') as f:
        old_rows = list(csv.DictReader(f))
    old_by_slug = {r['slug']: r for r in old_rows if r.get('slug')}
    old_by_key = {norm_key(r['name'], r['release_date'], r['creator_name']): r for r in old_rows}

    # index par slug ET par clé (nom nettoyé, date, créateur) pour repérer les lignes
    # dont AA a changé le slug entre deux captures (déjà observé le 2026-08-28).
    merged_by_slug, merged_by_key = {}, {}
    added, updated = 0, 0
    for m in new_models:
        row = to_row(m)
        slug = row['slug']
        key = norm_key(clean_name(row['name']), row['release_date'], row['creator_name'])
        if slug in old_by_slug or key in old_by_key:
            updated += 1
        else:
            added += 1
        if slug:
            merged_by_slug[slug] = row
        merged_by_key[key] = row

    kept_old = 0
    for r in old_rows:
        slug = r.get('slug')
        key = norm_key(r.get('name'), r.get('release_date'), r.get('creator_name'))
        if (slug and slug in merged_by_slug) or key in merged_by_key:
            continue  # déjà couvert par une ligne de la nouvelle capture
        if slug:
            merged_by_slug[slug] = r
        else:
            merged_by_key[key] = r
        kept_old += 1

    # dédoublonne : une ligne peut être indexée à la fois par slug et par clé si elle a un slug
    seen_ids = set()
    out_rows = []
    for row in list(merged_by_slug.values()) + list(merged_by_key.values()):
        rid = row.get('id') or row.get('slug') or norm_key(row.get('name'), row.get('release_date'), row.get('creator_name'))
        if rid in seen_ids:
            continue
        seen_ids.add(rid)
        out_rows.append(row)
    with open(CSV_PATH, 'w', encoding='utf-8', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=FIELDS)
        writer.writeheader()
        for r in out_rows:
            writer.writerow({k: r.get(k, '') for k in FIELDS})

    print(f'{len(old_rows)} -> {len(out_rows)} lignes ({added} ajoutées, {updated} mises à jour, {kept_old} anciennes conservées telles quelles)')


if __name__ == '__main__':
    main()
