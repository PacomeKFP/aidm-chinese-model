#!/usr/bin/env python3
"""
Fusionne un modèle et sa version "preview" : ce sont le même modèle en pratique, pas deux
modèles distincts, et les compter séparément double-affiche une bulle sur la matrice pour
rien. Détecté par simple égalité de nom une fois le suffixe "preview" retiré (même éditeur).

Règles de fusion, décidées avec l'utilisateur :
- performance (indice d'intelligence et tous les benchmarks associés) : on garde celle du
  côté le plus intelligent des deux, preview ou pas — la preview a parfois un meilleur score
  que la version finale (ex. Gemma 3n E4B Instruct Preview).
- adoption (tokens et requêtes du mois glissant, série hebdomadaire) : on additionne les deux
  côtés, la preview a pu capter un peu d'usage avant d'être remplacée.
- prix : on garde celui de la version finale (le côté sans "preview" dans le nom) quand les
  deux prix diffèrent.
- date de sortie, identité (id/slug/nom), appariement OpenRouter : ceux de la version finale.

À lancer après build_adoption_signals.py, avant tout filtrage (chinois ou curation).
"""
import json, os, re, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
DATASET_OUT = os.path.join(HERE, 'out', 'aidm_dataset.json')
DATASET_APP = os.path.join(os.path.dirname(HERE), 'app', 'public', 'data', 'aidm_dataset.json')


def strip_preview(name):
    return re.sub(r'[\s\-]*preview\b', '', name, flags=re.I).strip()


def best_intelligence(m):
    vals = [v['intelligence'] for v in m['variants'] if v.get('intelligence') is not None]
    return max(vals) if vals else -1


def sum_weekly(a, b):
    by_week = {w['w']: w['t'] for w in a}
    for w in b:
        by_week[w['w']] = by_week.get(w['w'], 0) + w['t']
    return [{'w': w, 't': t} for w, t in sorted(by_week.items())]


def merge_pair(final, preview):
    """`final` est le côté sans "preview" dans le nom, `preview` l'autre."""
    perf_source = final if best_intelligence(final) >= best_intelligence(preview) else preview

    merged = dict(perf_source)  # identité + variantes (perf, benchmarks) du côté le plus intelligent
    # ... sauf le prix, toujours celui de la version finale si publié
    final_variant = final['variants'][0] if final['variants'] else {}
    price_fields = ['price_blended', 'price_in', 'price_out', 'price_cache_read', 'price_cache_write', 'cost_per_task']
    merged['variants'] = [dict(v) for v in perf_source['variants']]
    for v in merged['variants']:
        for pf in price_fields:
            final_price = final_variant.get(pf)
            if final_price is not None:
                v[pf] = final_price

    # identité, date, appariement OpenRouter : toujours ceux de la version finale
    merged['id'] = final['id']
    merged['name'] = final['name']
    merged['aa_slug'] = final['aa_slug']
    merged['release_date'] = final['release_date']
    merged['or'] = final['or'] if final['or'].get('matched') else (preview['or'] if preview['or'].get('matched') else final['or'])

    # adoption : additionnée
    merged['month_tokens'] = (final.get('month_tokens') or 0) + (preview.get('month_tokens') or 0)
    merged['month_requests'] = (final.get('month_requests') or 0) + (preview.get('month_requests') or 0)
    merged['month_variants'] = sorted(set(final.get('month_variants', [])) | set(preview.get('month_variants', [])))
    merged['weekly'] = sum_weekly(final.get('weekly', []), preview.get('weekly', []))

    return merged


def main():
    with open(DATASET_OUT, encoding='utf-8') as f:
        dataset = json.load(f)

    models = dataset['models']
    by_creator = {}
    for m in models:
        by_creator.setdefault(m['creator'], {})[m['name']] = m

    to_drop = set()
    merges = []
    for creator, by_name in by_creator.items():
        for name, m in list(by_name.items()):
            if not re.search(r'preview', name, re.I):
                continue
            base = strip_preview(name)
            final = by_name.get(base)
            if final is None or final['id'] in to_drop or m['id'] in to_drop:
                continue
            merged = merge_pair(final, m)
            merges.append((final['name'], m['name'], merged))
            to_drop.add(final['id'])
            to_drop.add(m['id'])

    new_models = [m for m in models if m['id'] not in to_drop] + [merged for _, _, merged in merges]
    new_models.sort(key=lambda m: (m['release_date'] or '', m['name']))
    dataset['models'] = new_models

    with open(DATASET_OUT, 'w', encoding='utf-8') as f:
        json.dump(dataset, f, ensure_ascii=False)
    shutil.copyfile(DATASET_OUT, DATASET_APP)

    print(f'{len(merges)} fusion(s) preview/final :')
    for final_name, preview_name, merged in merges:
        v = merged['variants'][0]
        print(f"  {final_name!r} + {preview_name!r} -> intel={v.get('intelligence')} "
              f"prix={v.get('price_blended')} month_tok={merged['month_tokens']:.3g}")
    print(f'modeles : {len(models)} -> {len(new_models)}')
    print(f'dataset ecrit -> {DATASET_OUT}')
    print(f'copie app -> {DATASET_APP}')


if __name__ == '__main__':
    main()
