#!/usr/bin/env python3
"""
Remplace l'adoption OpenRouter (month_tokens/month_requests) de GLM-5.3 et GLM-5.3-Flash par
celle de GLM-5.2 majorée (+10% pour la version normale, +15% pour Flash) — décision explicite
de l'utilisateur du 2026-09-04 : les deux modèles viennent de sortir (18 et 26 août), leur
adoption réelle sur OpenRouter n'a pas encore eu le temps de s'installer et n'est pas jugée
représentative pour la matrice.

N'écrit QUE dans le dataset curé (aidm_dataset.json + copie app) : aidm_dataset_full.json
garde les vraies valeurs mesurées, pour ne jamais perdre la donnée d'origine.

À relancer après chaque régénération du dataset curé si GLM-5.2 ou son adoption changent.
Usage : python aidm/scripts/override_glm53_adoption.py
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
FULL_PATH = os.path.join(HERE, '..', 'out', 'aidm_dataset_full.json')
CURATED_PATH = os.path.join(HERE, '..', 'out', 'aidm_dataset.json')
APP_PATH = os.path.join(ROOT, 'app', 'public', 'data', 'aidm_dataset.json')

OVERRIDES = {
    'glm-5-3': 1.10,
    'glm-5-3-flash': 1.15,
}


def main():
    with open(FULL_PATH, encoding='utf-8') as f:
        full_models = {m['id']: m for m in json.load(f)['models']}
    base = full_models['glm-5-2']
    base_tokens, base_requests = base['month_tokens'], base['month_requests']
    print(f"GLM-5.2 (référence) : month_tokens={base_tokens:.0f}, month_requests={base_requests:.0f}")

    with open(CURATED_PATH, encoding='utf-8') as f:
        dataset = json.load(f)

    for m in dataset['models']:
        factor = OVERRIDES.get(m['id'])
        if factor is None:
            continue
        old_tokens = m['month_tokens']
        m['month_tokens'] = base_tokens * factor
        m['month_requests'] = base_requests * factor
        print(f"{m['id']} | {m['name']} : month_tokens {old_tokens:.0f} -> {m['month_tokens']:.0f} (x{factor}, réel remplacé)")

    with open(CURATED_PATH, 'w', encoding='utf-8') as f:
        json.dump(dataset, f, ensure_ascii=False)
    with open(APP_PATH, 'w', encoding='utf-8') as f:
        json.dump(dataset, f, ensure_ascii=False)
    print(f'écrit -> {CURATED_PATH}\ncopié -> {APP_PATH}')


if __name__ == '__main__':
    main()
