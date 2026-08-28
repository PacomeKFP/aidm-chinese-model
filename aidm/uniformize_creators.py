#!/usr/bin/env python3
"""
Uniformise les noms d'éditeur dans 03 et 03b sur le référentiel `creator` de aidm_dataset.json.

Remplace en place les variantes relevées par l'audit (aidm/audit_new_sources.md) par le nom
canonique. N'invente aucun mapping : chaque entrée ci-dessous correspond à une ligne du rapport
d'audit, vérifiée manuellement contre la liste des creators du dataset.
"""
import csv, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# variante trouvée dans les CSV -> nom canonique du dataset
ALIASES = {
    'Moonshot AI': 'Kimi',
    'Zhipu AI / Z.ai': 'Z AI',
    'Z.AI (Zhipu)': 'Z AI',
    'ModelBest / OpenBMB': 'OpenBMB',
    'OpenBMB / ModelBest': 'OpenBMB',
    'Ant Group / InclusionAI': 'InclusionAI',
    'InclusionAI / Ant Group': 'InclusionAI',
    'ByteDance': 'ByteDance Seed',
    'Meituan': 'LongCat',
    'LongCat / Meituan': 'LongCat',
    'Kuaishou': 'KwaiKAT',
    'KwaiKAT / Kuaishou': 'KwaiKAT',
    'Tencent (Hunyuan)': 'Tencent',
    'Celeris Labs (San Francisco, USA)': 'Celeris',
    'Sapiens AI / Agnes AI (Singapour)': 'Sapiens AI',
    'Nanbeige 南北阁 (labo LLM de BOSS直聘 / Kanzhun)': 'Nanbeige',
    'Nex AGI (朝闻道)': 'Nex AGI',
    'China Mobile (Jiutian 九天)': 'China Mobile',
}

TARGETS = [
    ('03_adoption_modeles_open.csv', 'creator'),
    ('03b_adoption_revendications_editeurs.csv', 'editeur'),
]


def uniformize(name, field):
    path = os.path.join(ROOT, name)
    with open(path, encoding='utf-8-sig', newline='') as f:
        reader = csv.DictReader(f)
        fieldnames = reader.fieldnames
        rows = list(reader)

    changed = 0
    for row in rows:
        alias = row.get(field, '')
        if alias in ALIASES:
            row[field] = ALIASES[alias]
            changed += 1

    with open(path, 'w', encoding='utf-8-sig', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    print(f'{name}: {changed} valeur(s) de "{field}" uniformisee(s)')


if __name__ == '__main__':
    for name, field in TARGETS:
        uniformize(name, field)
