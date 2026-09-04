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
    matched, missing = [], []
    for m in dataset['models']:
        val = idx.get(norm(m['name']))
        if val is None:
            missing.append((m['id'], m['name'], m['creator']))
            continue
        for v in m['variants']:
            v['aib_enterprise'] = val
        matched.append(m['id'])
    return matched, missing


def main():
    csv_path = sys.argv[1]
    idx = load_csv_index(csv_path)
    print(f'{len(idx)} lignes dans le CSV AIB Enterprise Index')

    for label, path in [('full', FULL_PATH), ('curated', CURATED_PATH)]:
        with open(path, encoding='utf-8') as f:
            dataset = json.load(f)
        matched, missing = inject(dataset, idx)
        with open(path, 'w', encoding='utf-8') as f:
            json.dump(dataset, f, ensure_ascii=False)
        print(f'[{label}] {len(matched)} modèle(s) apparié(s), {len(missing)} sans index')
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
