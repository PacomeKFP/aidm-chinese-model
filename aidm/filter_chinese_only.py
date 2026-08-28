#!/usr/bin/env python3
"""
Restreint aidm_dataset.json aux seuls modèles d'éditeurs chinois : la plateforme ne
couvre plus que ce périmètre, décision utilisateur. À lancer en dernier, après
build_data.py et build_adoption_signals.py.

Les agrégats globaux OpenRouter (weekly_total, month_grand_total, provider_weekly) sont
volontairement laissés intacts : ils servent de référence de marché total pour calculer
la part des modèles chinois, pas seulement leur part entre eux.
"""
import json, os, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DATASET_OUT = os.path.join(HERE, 'out', 'aidm_dataset.json')
DATASET_APP = os.path.join(ROOT, 'app', 'public', 'data', 'aidm_dataset.json')

CN_CREATORS = {
    'AI9Stars', 'Alibaba', 'Celeris', 'China Mobile', 'DeepSeek', 'InclusionAI', 'Kimi',
    'KwaiKAT', 'LongCat', 'MiniMax', 'Nanbeige', 'Nex AGI', 'OpenBMB', 'Sapiens AI',
    'StepFun', 'Tencent', 'Xiaomi', 'Z AI',
}


def main():
    with open(DATASET_OUT, encoding='utf-8') as f:
        dataset = json.load(f)

    before = len(dataset['models'])
    dataset['models'] = [m for m in dataset['models'] if m.get('creator') in CN_CREATORS]
    after = len(dataset['models'])

    with open(DATASET_OUT, 'w', encoding='utf-8') as f:
        json.dump(dataset, f, ensure_ascii=False)
    shutil.copyfile(DATASET_OUT, DATASET_APP)

    print(f'modeles : {before} -> {after} (perimetre chinois uniquement)')
    print(f'dataset ecrit -> {DATASET_OUT}')
    print(f'copie app -> {DATASET_APP}')


if __name__ == '__main__':
    main()
