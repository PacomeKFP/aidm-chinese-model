#!/usr/bin/env python3
"""
Audit de cohérence des nouvelles sources d'adoption (fichiers 00 à 03b, racine du projet).

Lecture seule : ne modifie aucune donnée, ne touche pas au dataset. Produit un rapport
markdown listant doublons, champs vides ou mal formés, et surtout les incohérences de
nom d'éditeur entre les fichiers et le référentiel `creator` de aidm_dataset.json, qui
sont ce qui bloquerait une jointure automatique.

Sortie : aidm/audit_new_sources.md
"""
import csv, json, os, re
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HERE = os.path.dirname(os.path.abspath(__file__))

FILES = {
    '00': '00_perimetre_89_modeles.csv',
    '01': '01_plateformes_chinoises.csv',
    '02': '02_stats_usage_plateformes.csv',
    '02b': '02b_sources_stats_urls.csv',
    '03': '03_adoption_modeles_open.csv',
    '03b': '03b_adoption_revendications_editeurs.csv',
}

PERIOD = r'\d{4}(-\d{2}(-\d{2})?)?(-(T[1-4]|S[1-2]))?'
DATE_RE = re.compile(f'^{PERIOD}(/{PERIOD})?$|^—$')


def rows(key):
    with open(os.path.join(ROOT, FILES[key]), encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))


def dataset_creators():
    path = os.path.join(HERE, 'out', 'aidm_dataset.json')
    with open(path, encoding='utf-8') as f:
        d = json.load(f)
    return sorted({m['creator'] for m in d['models'] if m.get('creator')})


def is_number(s):
    if s is None or s.strip() == '':
        return True  # champ vide = information manquante, pas une erreur de format
    try:
        float(s)
        return True
    except ValueError:
        return False


def is_date(s):
    if s is None or s.strip() == '':
        return True
    return bool(DATE_RE.match(s.strip()))


def check_duplicates(out, key, r, field):
    vals = [x[field] for x in r if x.get(field)]
    dupes = sorted(v for v, c in Counter(vals).items() if c > 1)
    if dupes:
        out.append(f'- ⚠️ doublons sur `{field}` ({len(dupes)}) : {", ".join(dupes)}')
    else:
        out.append(f'- ✅ pas de doublon sur `{field}`')


def check_numeric_fields(out, r, fields):
    for field in fields:
        bad = [x for x in r if not is_number(x.get(field, ''))]
        if bad:
            out.append(f'- ⚠️ `{field}` : {len(bad)} valeur(s) non numérique(s), ex. {bad[0][field]!r}')
        else:
            out.append(f'- ✅ `{field}` : toutes les valeurs renseignées sont numériques')


def check_date_fields(out, r, fields):
    for field in fields:
        bad = [x for x in r if not is_date(x.get(field, ''))]
        if bad:
            out.append(f'- ⚠️ `{field}` : {len(bad)} date(s) de format inattendu, ex. {bad[0][field]!r}')
        else:
            out.append(f'- ✅ `{field}` : dates bien formées')


def check_enum_field(out, r, field, allowed):
    vals = {x.get(field, '').strip() for x in r}
    unknown = vals - allowed
    if unknown:
        out.append(f'- ⚠️ `{field}` : valeurs hors énumération attendue {sorted(allowed)} : {sorted(unknown)}')
    else:
        out.append(f'- ✅ `{field}` : toutes les valeurs sont dans {sorted(allowed)}')


def check_creator_names(out, r, field, canonical, label):
    used = sorted({x[field] for x in r if x.get(field)})
    unknown = [c for c in used if c not in canonical]
    out.append(f'- {label} : {len(used)} valeurs distinctes, {len(unknown)} absentes du référentiel dataset')
    for u in unknown:
        out.append(f'  - `{u}`')


def main():
    canonical = set(dataset_creators())
    out = []
    out.append('# Audit de cohérence des nouvelles sources')
    out.append('')
    out.append(f'Référentiel : {len(canonical)} creators distincts dans `aidm_dataset.json`.')
    out.append('')

    out.append('## 00_perimetre_89_modeles.csv')
    r00 = rows('00')
    check_duplicates(out, '00', r00, 'slug')
    check_date_fields(out, r00, ['release_date'])
    check_numeric_fields(out, r00, [
        'eval_artificial_analysis_intelligence_index', 'eval_artificial_analysis_coding_index',
        'eval_artificial_analysis_agentic_index', 'price_price_1m_input_tokens',
        'price_price_1m_output_tokens', 'price_price_1m_blended_3_to_1',
        'perf_median_output_tokens_per_second',
    ])
    check_creator_names(out, r00, 'creator_name', canonical, 'Noms de creator')
    out.append('')

    out.append('## 01_plateformes_chinoises.csv')
    r01 = rows('01')
    check_duplicates(out, '01', r01, 'id')
    check_date_fields(out, r01, ['annee_creation'])
    out.append('')

    out.append('## 02_stats_usage_plateformes.csv')
    r02 = rows('02')
    check_duplicates(out, '02', r02, 'id')
    check_date_fields(out, r02, ['date_reference'])
    check_numeric_fields(out, r02, ['valeur'])
    check_enum_field(out, r02, 'fiabilite', {'Haute', 'Moyenne', 'Faible'})
    plateformes_02 = sorted({x['plateforme'] for x in r02 if x.get('plateforme')})
    noms_01 = {x['nom'] for x in r01}
    hors_01 = [p for p in plateformes_02 if p not in noms_01]
    out.append(f'- plateformes citées dans 02 mais absentes de 01.nom ({len(hors_01)}/{len(plateformes_02)}) :')
    for p in hors_01:
        out.append(f'  - `{p}`')
    units = sorted({x['unite'] for x in r02 if x.get('unite')})
    out.append(f'- unités distinctes utilisées pour `valeur` ({len(units)}) : {units}')
    out.append('')

    out.append('## 02b_sources_stats_urls.csv')
    r02b = rows('02b')
    check_duplicates(out, '02b', r02b, 'id')
    check_date_fields(out, r02b, ['date_releve'])
    out.append('')

    out.append('## 03_adoption_modeles_open.csv')
    r03 = rows('03')
    check_duplicates(out, '03', r03, 'model_name')
    check_date_fields(out, r03, ['release_date', 'hf_snapshot_date'])
    check_numeric_fields(out, r03, [
        'hf_downloads_all_time', 'hf_downloads_30d', 'hf_likes', 'modelscope_downloads', 'ollama_pulls',
    ])
    check_enum_field(out, r03, 'confidence', {'Haute', 'Moyenne', 'Faible'})
    check_creator_names(out, r03, 'creator', canonical, 'Noms de creator')
    noms_00 = {x['name'] for x in r00}
    hors_00 = sorted(m for m in {x['model_name'] for x in r03} if m not in noms_00)
    out.append(f'- modèles cités dans 03 mais absents de 00.name ({len(hors_00)}/{len(r03)}) : {hors_00}')
    out.append('')

    out.append('## 03b_adoption_revendications_editeurs.csv')
    r03b = rows('03b')
    check_duplicates(out, '03b', r03b, 'id')
    check_date_fields(out, r03b, ['date_reference'])
    check_enum_field(out, r03b, 'fiabilite', {'Haute', 'Moyenne', 'Faible', '—'})
    check_creator_names(out, r03b, 'editeur', canonical, 'Noms de creator (editeur)')
    out.append('')

    with open(os.path.join(HERE, 'audit_new_sources.md'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(out) + '\n')
    print('OK: aidm/audit_new_sources.md written,', len(out), 'lines')


if __name__ == '__main__':
    main()
