#!/usr/bin/env python3
"""
Enrichit aidm/out/aidm_dataset.json (et sa copie app/public/data/) avec les signaux
d'adoption des nouvelles sources, sous la clé `adoption_signals`. À lancer après
build_data.py.

Deux échelles gardées séparées, pas mélangées :
  - model_signals   : signal individuel, rattaché à un modèle précis
                       (téléchargements HF / ModelScope / Ollama, source 03).
  - creator_signals : signal collectif, à l'échelle de l'éditeur entier
                       (audience et volume d'usage revendiqués, source 03b).
                       Ce script expose la donnée telle quelle ; c'est l'app qui décide
                       comment la partager entre les modèles de l'éditeur (cf. metrics.ts).

Le volet "business" de 03b (CA, ARR, valorisation, financement) est écarté : hors sujet
pour mesurer l'adoption. Lecture seule des CSV sources, ne modifie qu'aidm_dataset.json.
"""
import csv, json, os, re, shutil
from metric_buckets import bucket_of

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HERE = os.path.dirname(os.path.abspath(__file__))
DATASET_OUT = os.path.join(HERE, 'out', 'aidm_dataset.json')
DATASET_APP = os.path.join(ROOT, 'app', 'public', 'data', 'aidm_dataset.json')

KEPT_BUCKETS = {'audience', 'usage'}

# métrique 03 -> champ source le plus proche disponible dans le fichier (pas d'URL dédiée pour ollama_pulls)
SOURCE_FIELD = {
    'hf_downloads_all_time': 'hf_url',
    'hf_downloads_30d': 'hf_url',
    'hf_likes': 'hf_url',
    'modelscope_downloads': 'modelscope_repo',
    'ollama_pulls': None,
}


def rows(name):
    with open(os.path.join(ROOT, name), encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))


def to_number(s):
    # les valeurs francaises separent les milliers par une espace (normale ou insecable)
    try:
        return float(re.sub(r'\s', '', s))
    except (ValueError, TypeError):
        return None


def build_model_signals(models):
    model_id_by_name = {m['name']: m['id'] for m in models}
    signals, unmatched = {}, []
    for row in rows('03_adoption_modeles_open.csv'):
        model_id = model_id_by_name.get(row['model_name'])
        if not model_id:
            unmatched.append(row['model_name'])
            continue
        entries = []
        for field, source_field in SOURCE_FIELD.items():
            value = to_number(row.get(field, ''))
            if value is None:
                continue
            entries.append({
                'metric': field,
                'value': value,
                'as_of': row.get('hf_snapshot_date') or None,
                'confidence': row.get('confidence'),
                'source_url': row.get(source_field) if source_field else None,
            })
        if entries:
            signals[model_id] = entries
    return signals, unmatched


def build_creator_signals():
    signals, dropped = {}, 0
    for row in rows('03b_adoption_revendications_editeurs.csv'):
        if bucket_of(row['metrique']) not in KEPT_BUCKETS:
            dropped += 1
            continue
        value = to_number(row['valeur'])
        if value is None:
            continue  # "NON TROUVE" ou texte libre : rien à chiffrer, on laisse de côté
        signals.setdefault(row['editeur'], []).append({
            'metric': row['metrique'],
            'value': value,
            'unit': row['unite'],
            'as_of': row['date_reference'],
            'confidence': row['fiabilite'],
            'source_url': row['url_source'] or None,
        })
    return signals, dropped


def main():
    with open(DATASET_OUT, encoding='utf-8') as f:
        dataset = json.load(f)

    model_signals, unmatched = build_model_signals(dataset['models'])
    creator_signals, dropped = build_creator_signals()
    dataset['adoption_signals'] = {'model_signals': model_signals, 'creator_signals': creator_signals}

    with open(DATASET_OUT, 'w', encoding='utf-8') as f:
        json.dump(dataset, f, ensure_ascii=False)
    shutil.copyfile(DATASET_OUT, DATASET_APP)

    creators_with_models = {m['creator'] for m in dataset['models']}
    covered = sorted(set(creator_signals) & creators_with_models)
    print(f'model_signals    : {len(model_signals)} modele(s), {len(unmatched)} non apparie(s) dans 03')
    print(f'creator_signals  : {len(creator_signals)} editeur(s) ({dropped} ligne(s) 03b hors audience/usage)')
    print(f'editeurs avec signal collectif ET modeles dans le dataset : {len(covered)}')
    print(f'dataset enrichi ecrit -> {DATASET_OUT}')
    print(f'copie app -> {DATASET_APP}')


if __name__ == '__main__':
    main()
