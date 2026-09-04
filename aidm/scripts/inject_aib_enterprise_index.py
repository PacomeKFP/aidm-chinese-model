#!/usr/bin/env python3
"""
Calcule et injecte l'AIB Enterprise Index (indice propriétaire, méthodologie fournie
séparément — pas produite par le pipeline AIDM) dans les datasets déjà générés, par
appariement sur le nom du modèle. N'ajoute qu'un seul champ (`aib_enterprise` sur chaque
variante), ne touche à rien d'autre.

Calculé ICI à partir des composantes brutes (pas d'un score déjà agrégé dans le CSV source) :
ça permet de rejouer tout le calcul d'un coup si la pondération change, y compris pour
l'estimation manuelle de DeepSeek V3.2 (MANUAL_COMPONENTS ci-dessous).

Usage : python aidm/scripts/inject_aib_enterprise_index.py <chemin_csv>
Écrit : aidm/out/aidm_dataset_full.json, aidm/out/aidm_dataset.json, app/public/data/aidm_dataset.json
"""
import csv
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
FULL_PATH = os.path.join(HERE, '..', 'out', 'aidm_dataset_full.json')
CURATED_PATH = os.path.join(HERE, '..', 'out', 'aidm_dataset.json')
APP_PATH = os.path.join(ROOT, 'app', 'public', 'data', 'aidm_dataset.json')

# Pondération de la formule (somme = 100%). Mise à jour le 2026-09-04 à la demande de
# l'utilisateur : Omniscience (index officiel) mis à 0, son poids initial (15%) réparti en
# deux parts égales entre les deux sous-benchmarks Omniscience (7.5% chacun, étaient à 0%).
# Tout le reste inchangé par rapport à la pondération d'origine.
WEIGHTS = {
    'gdpval': 0.205,     # GDPval-AA v2 (Agentique)
    'tau3': 0.205,       # τ³-Banking (Agentique)
    'tb': 0.025,         # Terminal-Bench v2.1 (Coding)
    'scicode': 0.025,    # SciCode (Coding)
    'lcr': 0.15,         # AA-LCR (Général)
    'omni_idx': 0.0,     # Omniscience, index officiel (Général) — mis à 0
    'omni_acc': 0.075,   # Omniscience, accuracy (Général)
    'omni_nh': 0.075,    # Omniscience, non-hallucination (Général)
    'hle': 0.08,         # HLE (Raisonnement)
    'gpqa': 0.08,        # GPQA Diamond (Raisonnement)
    'critpt': 0.08,      # CritPt (Raisonnement)
}
assert abs(sum(WEIGHTS.values()) - 1.0) < 1e-9, 'les poids doivent sommer à 100%'

# Composantes brutes récupérées manuellement pour des modèles absents du CSV source (voir
# conversation du 2026-09-04), utilisées uniquement si le modèle n'a pas de ligne dans le CSV.
# Composante manquante = None -> exclue et le poids restant renormalisé à 100% (voir
# compute_index) ; jamais une valeur inventée.
MANUAL_COMPONENTS = {
    # DeepSeek V3.2 (Reasoning), sortie 2025-12-01 : 8 composantes sur 9 connues (τ³-Banking
    # manquante). Un vrai indice mesuré aurait aussi une composante τ³-Banking ; ici on
    # renormalise sur les 79.5% de poids restants — c'est une estimation, pas une valeur
    # mesurée.
    'deepseek-v3-2': {
        'gdpval': 18.39, 'tau3': None, 'tb': 46.82, 'scicode': 38.89, 'lcr': 70.67,
        'omni_idx': -22.4833333333333, 'omni_acc': 32.97, 'omni_nh': 17.28,
        'hle': 24.56, 'gpqa': 84.04, 'critpt': 2.86,
    },
}


def norm(s):
    return re.sub(r'[^a-z0-9]+', '', (s or '').lower())


def compute_index(components):
    """Moyenne pondérée des composantes disponibles, renormalisée sur leur poids total (donc
    sans effet quand tout est disponible, puisque WEIGHTS somme déjà à 100%)."""
    available = {k: v for k, v in components.items() if v is not None}
    weight = sum(WEIGHTS[k] for k in available)
    if weight <= 0:
        return None
    return sum(WEIGHTS[k] * v for k, v in available.items()) / weight


def load_csv_index(csv_path):
    idx = {}
    with open(csv_path, encoding='utf-8-sig') as f:
        reader = csv.DictReader(f, delimiter=';')
        for row in reader:
            if not row.get('modele'):
                break
            components = {k: float(row[k].replace(',', '.')) for k in WEIGHTS}
            idx[norm(row['modele'])] = compute_index(components)
    return idx


def inject(dataset, idx):
    matched, missing, estimated = [], [], []
    for m in dataset['models']:
        val = idx.get(norm(m['name']))
        source = 'csv'
        if val is None and m['id'] in MANUAL_COMPONENTS:
            val = compute_index(MANUAL_COMPONENTS[m['id']])
            source = 'estimate'
        if val is None:
            missing.append((m['id'], m['name'], m['creator']))
            continue
        for v in m['variants']:
            v['aib_enterprise'] = val
        matched.append(m['id'])
        if source == 'estimate':
            estimated.append((m['id'], m['name'], val))
    return matched, missing, estimated


def main():
    csv_path = sys.argv[1]
    idx = load_csv_index(csv_path)
    print(f'{len(idx)} lignes dans le CSV AIB Enterprise Index')

    for label, path in [('full', FULL_PATH), ('curated', CURATED_PATH)]:
        with open(path, encoding='utf-8') as f:
            dataset = json.load(f)
        matched, missing, estimated = inject(dataset, idx)
        with open(path, 'w', encoding='utf-8') as f:
            json.dump(dataset, f, ensure_ascii=False)
        print(f'[{label}] {len(matched)} modèle(s) apparié(s) ({len(estimated)} estimé(s)), {len(missing)} sans index')
        if estimated:
            print('  Estimations manuelles appliquées :')
            for mid, name, val in estimated:
                print(f'    {mid} | {name} | {val:.2f}')
        if label == 'curated' and missing:
            print('  Modèles du panel curé SANS AIB Enterprise Index :')
            for mid, name, creator in missing:
                print(f'    {mid} | {name} | {creator}')

    with open(CURATED_PATH, encoding='utf-8') as f:
        curated = f.read()
    with open(APP_PATH, 'w', encoding='utf-8') as f:
        f.write(curated)
    print(f'copié -> {APP_PATH}')


if __name__ == '__main__':
    main()
