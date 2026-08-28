#!/usr/bin/env python3
"""
Applique la curation (voir CURATION_PLAN.md) : restreint le dataset aux modèles retenus
pour la présentation. Version 1, manuelle : n'utilise que la liste blanche de
`curation_overrides.json` (etape 5), construite a partir de `curation_shortlist_v1.md`.
Les etapes automatiques (seuil de signal, plafond generation/editeur, score de priorite,
dedup visuelle - voir `curation_draft_analysis.py`) ne sont pas encore integrees ici : a
faire une fois leurs parametres definitivement valides.

A lancer en dernier, apres build_data.py, build_adoption_signals.py et merge_previews.py.
Ecrit deux fichiers :
- aidm_dataset_full.json : sauvegarde du dataset complet, non filtre (audit / retour arriere)
- aidm_dataset.json (+ copie app/public/data/) : uniquement les modeles retenus
"""
import json, os, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
DATASET_OUT = os.path.join(HERE, 'out', 'aidm_dataset.json')
DATASET_FULL = os.path.join(HERE, 'out', 'aidm_dataset_full.json')
DATASET_APP = os.path.join(os.path.dirname(HERE), 'app', 'public', 'data', 'aidm_dataset.json')
OVERRIDES = os.path.join(HERE, 'curation_overrides.json')


def main():
    with open(DATASET_OUT, encoding='utf-8') as f:
        dataset = json.load(f)
    with open(OVERRIDES, encoding='utf-8') as f:
        overrides = json.load(f)

    always_include = set(overrides['always_include'])
    always_exclude = set(overrides['always_exclude'])

    shutil.copyfile(DATASET_OUT, DATASET_FULL)

    before = len(dataset['models'])
    kept = [m for m in dataset['models'] if m['id'] in always_include and m['id'] not in always_exclude]
    missing = always_include - {m['id'] for m in kept}

    dataset['models'] = kept
    with open(DATASET_OUT, 'w', encoding='utf-8') as f:
        json.dump(dataset, f, ensure_ascii=False)
    shutil.copyfile(DATASET_OUT, DATASET_APP)

    print(f'modeles : {before} -> {len(kept)} (curation manuelle, {len(always_include)} attendus)')
    if missing:
        print(f'ATTENTION, {len(missing)} id(s) de always_include introuvables dans le dataset : {missing}')
    print(f'dataset complet sauvegarde -> {DATASET_FULL}')
    print(f'dataset curate ecrit -> {DATASET_OUT}')
    print(f'copie app -> {DATASET_APP}')


if __name__ == '__main__':
    main()
