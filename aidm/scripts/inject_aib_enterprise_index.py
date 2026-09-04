#!/usr/bin/env python3
"""
Injecte l'AIB Enterprise Index (indice propriétaire, fourni par un CSV externe — pas produit
par le pipeline AIDM) dans les datasets déjà générés, par appariement sur le nom du modèle.
N'ajoute qu'un seul champ (`aib_enterprise` sur chaque variante), ne touche à rien d'autre.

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

# Estimations manuelles, pour les modèles absents du CSV source mais dont une majorité des
# composantes de la formule ont pu être retrouvées ailleurs (poids : GDPval 20.5%, τ³-Banking
# 20.5%, Terminal-Bench v2.1 2.5%, SciCode 2.5%, AA-LCR 15%, Omniscience index 15%, HLE 8%,
# GPQA Diamond 8%, CritPt 8%). Appliquées par id (pas par nom, pour éviter toute ambiguïté),
# APRÈS l'appariement CSV — n'écrasent jamais une valeur déjà trouvée dans le CSV source.
MANUAL_ESTIMATES = {
    # DeepSeek V3.2 (Reasoning), sortie 2025-12-01 : 8 composantes sur 9 retrouvées (tout sauf
    # τ³-Banking, 20.5% du poids). Somme pondérée sur les 79.5% disponibles = 22.06,
    # renormalisée sur 100% (en supposant τ³-Banking dans la même tendance que le reste) =
    # 22.06 / 0.795 ≈ 27.75. Estimation, pas une valeur mesurée — confirmé avec l'utilisateur
    # le 2026-09-04 avant application.
    'deepseek-v3-2': 27.75,
}


def norm(s):
    return re.sub(r'[^a-z0-9]+', '', (s or '').lower())


def load_csv_index(csv_path):
    idx = {}
    with open(csv_path, encoding='utf-8-sig') as f:
        reader = csv.DictReader(f, delimiter=';')
        for row in reader:
            if not row.get('modele'):
                break
            idx[norm(row['modele'])] = float(row['aib_enterprise_index'].replace(',', '.'))
    return idx


def inject(dataset, idx):
    matched, missing, estimated = [], [], []
    for m in dataset['models']:
        val = idx.get(norm(m['name']))
        source = 'csv'
        if val is None and m['id'] in MANUAL_ESTIMATES:
            val = MANUAL_ESTIMATES[m['id']]
            source = 'estimate'
        if val is None:
            missing.append((m['id'], m['name'], m['creator']))
            continue
        for v in m['variants']:
            v['aib_enterprise'] = val
        matched.append(m['id'])
        if source == 'estimate':
            estimated.append((m['id'], m['name']))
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
            for mid, name in estimated:
                print(f'    {mid} | {name} | {MANUAL_ESTIMATES[mid]}')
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
