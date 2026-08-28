#!/usr/bin/env python3
"""
Extrait le tableau complet des modèles depuis une page HTML Artificial Analysis
sauvegardée (voir `aidm/scripts/capture_snapshot.py`, ou un "Enregistrer sous..."
manuel de https://artificialanalysis.ai/).

La page est un Next.js server-rendered : les props (dont la liste des ~600+ modèles,
avec index intelligence/agentic/coding, prix, contexte, licence, etc.) sont livrées
en streaming via des balises <script>self.__next_f.push([1,"..."])</script>. Le
contenu de chaque chunk est une chaîne JSON échappée deux fois (une fois pour le
protocole RSC, une fois parce que la valeur elle-même encode un objet JSON en tant
que chaîne) : il faut donc décoder les échappements \\" à deux reprises avant
d'obtenir un texte JSON parsable normalement.

Usage :
    python aidm/scripts/extract_aa_html.py aidm/raw/capture_2026-08-28/artificialanalysis.ai.html \
        aidm/raw/capture_2026-08-28/aa_models_full.json

Sortie : un fichier JSON, liste de dicts (un par variante de modèle x effort de
raisonnement), avec entre autres : slug, name, releaseDate, modelCreatorName,
intelligenceIndex, agenticIndex, codingIndex, price1mInputTokens, price1mOutputTokens,
openrouterApiId, contextWindowTokens, isOpenWeights, ...

Ce champ `openrouterApiId` correspond souvent directement au `slug` du catalogue
OpenRouter, ce qui permet un rapprochement plus direct que l'ancien pipeline
(aa_models.csv, qui n'avait pas ce champ et devait deviner l'appariement par nom).
"""
import argparse
import json
import re
import sys


def _unescape_once(text: str) -> str:
    """Une passe de décodage des échappements JSON/JS (\\", \\n, \\uXXXX, ...)."""
    return text.encode("utf-8", "surrogatepass").decode("unicode_escape", errors="ignore")


def _extract_json_array(text: str, start: int) -> str:
    """Depuis `start` (juste après le '[' d'ouverture, non inclus), retourne le texte
    du tableau JSON jusqu'au ']' correspondant, en tenant compte des chaînes et des
    échappements pour ne pas se faire piéger par des crochets à l'intérieur d'une
    chaîne."""
    depth = 1  # on a déjà consommé le '[' d'ouverture
    in_str = False
    esc = False
    i = start
    while i < len(text):
        c = text[i]
        if in_str:
            if esc:
                esc = False
            elif c == "\\":
                esc = True
            elif c == '"':
                in_str = False
        else:
            if c == '"':
                in_str = True
            elif c == "[":
                depth += 1
            elif c == "]":
                depth -= 1
                if depth == 0:
                    return text[start - 1 : i + 1]
        i += 1
    raise ValueError("Tableau JSON non terminé (crochet fermant introuvable)")


def extract_aa_models(html: str) -> list[dict]:
    """Parse la page HTML Artificial Analysis et retourne la liste complète des
    modèles (avec toutes leurs variantes d'effort de raisonnement)."""
    chunks = re.findall(r'self\.__next_f\.push\(\[(\d+),(.*?)\]\)</script>', html, re.S)
    if not chunks:
        raise ValueError(
            "Aucun payload self.__next_f.push(...) trouvé : ce n'est peut-être pas "
            "une page artificialanalysis.ai sauvegardée correctement (vérifier que "
            "la page a bien fini de charger avant l'enregistrement)."
        )

    full = ""
    for slot_id, raw in chunks:
        if slot_id != "1":
            continue
        try:
            full += json.loads(raw)
        except json.JSONDecodeError:
            full += raw

    # Le nombre de passes d'échappement supplémentaires nécessaires varie selon la
    # façon dont le HTML a été produit (source réseau brute vs. `page.content()`
    # après hydratation, export "page complète" d'un navigateur, etc.) : on essaie
    # 0, 1 puis 2 passes. On repère la liste voulue en cherchant directement le
    # champ `"intelligenceIndex":` (le nom de la clé qui porte le tableau, lui,
    # a changé au moins une fois entre deux captures : "models" vs "initialData")
    # puis en remontant jusqu'au `[` qui ouvre le tableau d'objets englobant.
    best_models: list[dict] = []
    candidate = full
    for _pass in range(3):
        if _pass > 0:
            candidate = _unescape_once(candidate)

        seen_starts = set()
        for m in re.finditer(r'"intelligenceIndex":', candidate):
            arr_open = candidate.rfind('[{', 0, m.start())
            if arr_open == -1 or arr_open in seen_starts:
                continue
            seen_starts.add(arr_open)
            try:
                arr_text = _extract_json_array(candidate, arr_open + 1)
                models = json.loads(arr_text)
            except (ValueError, json.JSONDecodeError):
                continue
            # La liste avec les indices de performance a beaucoup plus de champs
            # par entrée que d'éventuelles listes annexes (ex. classements ELO
            # image-only) : on garde la plus riche.
            if models and "intelligenceIndex" in models[0] and len(models) > len(best_models):
                best_models = models

    if not best_models:
        raise ValueError(
            "Impossible de trouver la liste de modèles avec les indices de "
            "performance (champ 'intelligenceIndex' absent), même après "
            "plusieurs niveaux de décodage. La page a peut-être changé de format."
        )
    return best_models


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("html_path", help="Page HTML Artificial Analysis sauvegardée")
    parser.add_argument("out_path", help="Fichier JSON de sortie")
    args = parser.parse_args()

    with open(args.html_path, encoding="utf-8", errors="ignore") as f:
        html = f.read()

    models = extract_aa_models(html)
    with open(args.out_path, "w", encoding="utf-8") as f:
        json.dump(models, f, ensure_ascii=False)

    print(f"{len(models)} modèles (variantes incluses) extraits -> {args.out_path}")


if __name__ == "__main__":
    main()
