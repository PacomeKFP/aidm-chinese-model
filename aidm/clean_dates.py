#!/usr/bin/env python3
"""
Nettoie les dates au format libre dans 01, 02, 03b (relevées par l'audit).

Principe : jamais d'interprétation ajoutée. Pour chaque valeur, on extrait une date ou
une période ISO-triable (YYYY, YYYY-MM, YYYY-MM-DD, YYYY-T#/YYYY-S# pour un trimestre ou
semestre, A/B pour un intervalle), et on déplace la valeur d'origine telle quelle dans la
colonne de commentaire existante du fichier, pour ne rien perdre. Un ambition min : rendre
la colonne triable, pas reformuler le contexte.
"""
import csv, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# (fichier, id, colonne date) -> valeur nettoyée. La valeur d'origine part dans le commentaire.
OVERRIDES = {
    ('01_plateformes_chinoises.csv', 'AGG03', 'annee_creation'): '2011',
    ('01_plateformes_chinoises.csv', 'AGG04', 'annee_creation'): '2022-11',
    ('01_plateformes_chinoises.csv', 'AGG05', 'annee_creation'): '2023-12-31',
    ('01_plateformes_chinoises.csv', 'AGG06', 'annee_creation'): '2023-05/2023-06',
    ('01_plateformes_chinoises.csv', 'AGG07', 'annee_creation'): '2023',
    ('01_plateformes_chinoises.csv', 'AGG08', 'annee_creation'): '2023/2024',
    ('01_plateformes_chinoises.csv', 'AGG09', 'annee_creation'): '2023',
    ('01_plateformes_chinoises.csv', 'AGG10', 'annee_creation'): '2023',
    # AGG11 '—' : convention "non trouvé" déjà utilisée ailleurs dans les fichiers, on n'y touche pas.

    ('02_stats_usage_plateformes.csv', 'US06', 'date_reference'): '2025',
    ('02_stats_usage_plateformes.csv', 'US12', 'date_reference'): '2025',
    ('02_stats_usage_plateformes.csv', 'US13', 'date_reference'): '2025-S2',
    ('02_stats_usage_plateformes.csv', 'US27', 'date_reference'): '2025-T3',
    ('02_stats_usage_plateformes.csv', 'US28', 'date_reference'): '2025-S1',
    ('02_stats_usage_plateformes.csv', 'US31', 'date_reference'): '2025-S1',
    ('02_stats_usage_plateformes.csv', 'US35', 'date_reference'): '2026-T1',
    ('02_stats_usage_plateformes.csv', 'US40', 'date_reference'): '2025',
    ('02_stats_usage_plateformes.csv', 'US44', 'date_reference'): '2025',
    ('02_stats_usage_plateformes.csv', 'US48', 'date_reference'): '2026-03-16/2026-03-22',

    ('03b_adoption_revendications_editeurs.csv', 'UC004', 'date_reference'): '2026-02',
    ('03b_adoption_revendications_editeurs.csv', 'UC006', 'date_reference'): '2026-01',
    ('03b_adoption_revendications_editeurs.csv', 'UC009', 'date_reference'): '2026-03',
    ('03b_adoption_revendications_editeurs.csv', 'UC010', 'date_reference'): '2026-T4',
    ('03b_adoption_revendications_editeurs.csv', 'UC015', 'date_reference'): '2025-S2',
    ('03b_adoption_revendications_editeurs.csv', 'UC030', 'date_reference'): '2026-07-27/2026-08-02',
    ('03b_adoption_revendications_editeurs.csv', 'UC040', 'date_reference'): '2026-06',
    ('03b_adoption_revendications_editeurs.csv', 'UC052', 'date_reference'): '2025-S2',
    ('03b_adoption_revendications_editeurs.csv', 'UC057', 'date_reference'): '2025',
    ('03b_adoption_revendications_editeurs.csv', 'UC070', 'date_reference'): '2025-09',
    ('03b_adoption_revendications_editeurs.csv', 'UC071', 'date_reference'): '2025-09-30',
    ('03b_adoption_revendications_editeurs.csv', 'UC072', 'date_reference'): '2025-09-30/2025-12-31',
    ('03b_adoption_revendications_editeurs.csv', 'UC076', 'date_reference'): '2025-09/2025-12',
    ('03b_adoption_revendications_editeurs.csv', 'UC084', 'date_reference'): '2026-04-28',
    ('03b_adoption_revendications_editeurs.csv', 'UC109', 'date_reference'): '2026-06',
    ('03b_adoption_revendications_editeurs.csv', 'UC110', 'date_reference'): '2026-06',
    ('03b_adoption_revendications_editeurs.csv', 'UC133', 'date_reference'): '2026-02',

    # forme "YYYY T#" (espace), à uniformiser sur la même convention "YYYY-T#" que le reste
    ('03b_adoption_revendications_editeurs.csv', 'UC051', 'date_reference'): '2026-T1',
    ('03b_adoption_revendications_editeurs.csv', 'UC056', 'date_reference'): '2026-T1',
    ('03b_adoption_revendications_editeurs.csv', 'UC067', 'date_reference'): '2026-T1',
    ('03b_adoption_revendications_editeurs.csv', 'UC083', 'date_reference'): '2026-T1',
    ('03b_adoption_revendications_editeurs.csv', 'UC087', 'date_reference'): '2026-T1',
    ('03b_adoption_revendications_editeurs.csv', 'UC092', 'date_reference'): '2026-T1',
    ('03b_adoption_revendications_editeurs.csv', 'UC093', 'date_reference'): '2026-T1',
    ('03b_adoption_revendications_editeurs.csv', 'UC094', 'date_reference'): '2026-T1',
    ('03b_adoption_revendications_editeurs.csv', 'UC113', 'date_reference'): '2026-T1',
    ('03b_adoption_revendications_editeurs.csv', 'UC114', 'date_reference'): '2026-T1',
    ('03b_adoption_revendications_editeurs.csv', 'UC115', 'date_reference'): '2026-T1',
    ('03b_adoption_revendications_editeurs.csv', 'UC128', 'date_reference'): '2026-T1',
    ('03b_adoption_revendications_editeurs.csv', 'UC132', 'date_reference'): '2026-T1',
}

# colonne de commentaire à utiliser pour chaque fichier
NOTE_COL = {
    '01_plateformes_chinoises.csv': 'notes',
    '02_stats_usage_plateformes.csv': 'commentaire',
    '03b_adoption_revendications_editeurs.csv': 'commentaire',
}


def clean(name):
    path = os.path.join(ROOT, name)
    note_col = NOTE_COL[name]
    file_overrides = {rid: (col, val) for (fname, rid, col), val in OVERRIDES.items() if fname == name}

    with open(path, encoding='utf-8-sig', newline='') as f:
        reader = csv.DictReader(f)
        fieldnames = reader.fieldnames
        rows = list(reader)

    id_col = fieldnames[0]
    changed = 0
    for row in rows:
        override = file_overrides.get(row[id_col])
        if not override:
            continue
        col, clean_value = override
        if row[col] == clean_value:
            continue  # déjà nettoyé, ne pas ré-ajouter la note (script relançable sans danger)
        original, row[col] = row[col], clean_value
        note = row.get(note_col, '')
        addition = f"date d'origine : {original}"
        row[note_col] = f'{note} | {addition}' if note else addition
        changed += 1

    with open(path, 'w', encoding='utf-8-sig', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    print(f'{name}: {changed} date(s) nettoyee(s)')


if __name__ == '__main__':
    for name in NOTE_COL:
        clean(name)
