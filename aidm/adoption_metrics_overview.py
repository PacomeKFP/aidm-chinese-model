#!/usr/bin/env python3
"""
Vue d'ensemble des métriques d'adoption disponibles, toutes sources confondues :
l'existant de l'app (OpenRouter, dans src/lib/metrics.ts), les plateformes chinoises (02),
les téléchargements de poids ouverts (03) et les revendications d'éditeur (03b).

03b contient ~80 libellés de métrique en texte libre : on les regroupe par mots-clés en
quelques catégories lisibles, pour servir de base à la discussion d'homogénéisation.
Lecture seule, ne modifie rien.
"""
import csv, os
from collections import Counter
from metric_buckets import bucket_of

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Sources déjà câblées dans l'app (src/lib/metrics.ts, ADOPTION_LABELS), reprises à la main :
# on n'importe pas de TypeScript ici, la liste est courte et stable.
APP_METRICS = [
    'share_avg', 'share_total', 'share_last', 'share_max', 'growth',
    'tokens_total', 'tokens_avg', 'month_tokens', 'month_requests', 'or_requests',
]

BUCKET_LABELS = {
    'audience': 'Audience (utilisateurs, développeurs, abonnés)',
    'usage': 'Volume d\'usage (tokens, appels API)',
    'business': 'Business (CA, financement, valorisation)',
    'notoriete': 'Notoriété / classement tiers',
    'autre': 'Autre / non catégorisé',
}


def rows(name):
    with open(os.path.join(ROOT, name), encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))


def main():
    out = ['# Vue d\'ensemble des métriques d\'adoption', '']

    out.append('## Déjà dans l\'app (OpenRouter, `src/lib/metrics.ts`)')
    out.append('- Portée : par modèle')
    out.append(f'- {len(APP_METRICS)} métriques : {", ".join(APP_METRICS)}')
    out.append('')

    r03 = rows('03_adoption_modeles_open.csv')
    hf_fields = ['hf_downloads_all_time', 'hf_downloads_30d', 'hf_likes', 'modelscope_downloads', 'ollama_pulls']
    out.append('## Téléchargements poids ouverts (`03_adoption_modeles_open.csv`)')
    out.append('- Portée : par modèle (à poids ouverts seulement)')
    out.append(f'- {len(hf_fields)} métriques : {", ".join(hf_fields)}')
    out.append(f'- {len(r03)} modèles couverts')
    out.append('')

    r02 = rows('02_stats_usage_plateformes.csv')
    out.append('## Plateformes chinoises (`02_stats_usage_plateformes.csv`)')
    out.append('- Portée : par plateforme (pas directement par modèle ni par éditeur)')
    types_02 = Counter(x['type'] for x in r02)
    out.append(f'- {len(r02)} points de mesure, {len(types_02)} types de plateforme :')
    for t, n in types_02.most_common():
        out.append(f'  - {t} ({n})')
    out.append('')

    r03b = rows('03b_adoption_revendications_editeurs.csv')
    out.append('## Revendications d\'éditeur (`03b_adoption_revendications_editeurs.csv`)')
    out.append('- Portée : par éditeur (jamais par modèle)')
    out.append(f'- {len(r03b)} points de mesure, {len({x["metrique"] for x in r03b})} libellés de métrique distincts, regroupés ici :')
    out.append('')
    row_buckets = [(x['metrique'], bucket_of(x['metrique'])) for x in r03b]
    grouped = Counter(bucket for _, bucket in row_buckets)
    for bucket, n in grouped.most_common():
        out.append(f'### {BUCKET_LABELS[bucket]} ({n} points)')
        examples = sorted({metric for metric, b in row_buckets if b == bucket})
        for e in examples[:6]:
            out.append(f'  - {e}')
        if len(examples) > 6:
            out.append(f'  - ... et {len(examples) - 6} autres libellés')
        out.append('')

    with open(os.path.join(ROOT, 'aidm', 'adoption_metrics_overview.md'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(out) + '\n')
    print('OK: aidm/adoption_metrics_overview.md written')


if __name__ == '__main__':
    main()
