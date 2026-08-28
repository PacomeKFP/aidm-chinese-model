#!/usr/bin/env python3
"""
AIDM, capture automatisée des sources brutes (Artificial Analysis + OpenRouter).

Remplace la capture manuelle (Enregistrer sous... / export HAR depuis les DevTools) par
un script Playwright reproductible. Écrit dans un dossier `aidm/raw/capture_<date>/` :

  artificialanalysis.ai.html   page complète du comparatif de modèles Artificial Analysis
                                (mêmes données qu'un "Enregistrer sous > Page web complète")
  openrouter.ai.har            capture réseau complète de la page /rankings, pour audit
                                / débogage si un endpoint a changé
  catalog_models.json          OpenRouter /api/frontend/v1/catalog/models
  all-providers.json           OpenRouter /api/frontend/v1/all-providers
  rankings_models_view-week.json    OpenRouter /api/frontend/v1/rankings/models?view=week
  rankings_models_view-month.json   OpenRouter /api/frontend/v1/rankings/models?view=month
  rankings_model-rankings-chart.json OpenRouter /api/frontend/v1/rankings/model-rankings-chart
  rankings_benchmarks.json          OpenRouter /api/frontend/v1/rankings/benchmarks (crosswalk AA<->OR)
  rankings_performance.json         OpenRouter /api/frontend/v1/rankings/performance
  rankings_modality-chart_routeSegment-text.json  OpenRouter .../modality-chart?routeSegment=text
  rankings_task-spend.json          OpenRouter /api/frontend/v1/rankings/task-spend
  rankings_natural-language_tag-English.json      OpenRouter .../natural-language?tag=English

Les noms de fichiers JSON reprennent exactement la convention déjà utilisée dans
`aidm/raw/` pour que `build_data.py` puisse les consommer directement (copier/écraser
les fichiers dans `aidm/raw/` une fois la capture vérifiée).

Pourquoi des appels API directs plutôt que du clic UI : les sections de la page
openrouter.ai/rankings (benchmarks, performance, market share, ...) chargent leurs
données via des endpoints JSON internes publics (pas d'auth requise, vérifié le
2026-08-28). Appeler ces endpoints directement via le contexte du navigateur (qui
porte les cookies/quel que soit le rideau anti-bot déjà passé par la navigation
initiale) est beaucoup plus robuste qu'un enchaînement de clics qui casse au moindre
changement d'UI. Le HAR complet reste capturé en parallèle comme filet de sécurité :
si un endpoint change de forme, on peut toujours le retrouver dans le HAR.

Pour Artificial Analysis, la page est un Next.js server-rendered : toutes les données
(indices intelligence/agentic/coding, prix, etc. pour ~600+ modèles) sont déjà
embarquées dans le HTML initial (payload RSC `self.__next_f.push(...)`), donc un
simple `page.content()` après chargement suffit ; pas besoin d'attendre/cliquer.
Voir `aidm/scripts/extract_aa_html.py` pour l'extraction de ce payload en JSON.

Prérequis :
    pip install playwright
    playwright install chromium

Usage :
    python aidm/scripts/capture_snapshot.py
    python aidm/scripts/capture_snapshot.py --out-dir aidm/raw/capture_test --headless false
"""
import argparse
import datetime as dt
import json
import os
import sys

OR_ORIGIN = "https://openrouter.ai"
OR_ENDPOINTS = {
    "catalog_models.json": "/api/frontend/v1/catalog/models",
    "all-providers.json": "/api/frontend/v1/all-providers",
    "rankings_models_view-week.json": "/api/frontend/v1/rankings/models?view=week",
    "rankings_models_view-month.json": "/api/frontend/v1/rankings/models?view=month",
    "rankings_model-rankings-chart.json": "/api/frontend/v1/rankings/model-rankings-chart",
    "rankings_benchmarks.json": "/api/frontend/v1/rankings/benchmarks",
    "rankings_performance.json": "/api/frontend/v1/rankings/performance",
    "rankings_modality-chart_routeSegment-text.json": "/api/frontend/v1/rankings/modality-chart?routeSegment=text",
    "rankings_task-spend.json": "/api/frontend/v1/rankings/task-spend",
    "rankings_natural-language_tag-English.json": "/api/frontend/v1/rankings/natural-language?tag=English",
}
AA_URL = "https://artificialanalysis.ai/leaderboards/models"
OR_RANKINGS_URL = "https://openrouter.ai/rankings"

# Seuil de sanité pour la capture Artificial Analysis : sur le leaderboard complet
# (~600 modèles), le texte "intelligenceIndex" apparaît plusieurs milliers de fois
# dans le HTML (payload RSC). La page d'accueil "/" ou une page pas encore
# complètement chargée n'en contiennent qu'une petite fraction (dizaines) : si on
# tombe sous ce seuil, la capture est probablement incomplète ou sur la mauvaise
# URL, mieux vaut le savoir tout de suite que de livrer un HTML tronqué.
AA_MIN_INTELLIGENCE_INDEX_OCCURRENCES = 1000


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument(
        "--out-dir",
        default=None,
        help="Dossier de sortie (défaut : aidm/raw/capture_<AAAA-MM-JJ>)",
    )
    parser.add_argument("--headless", default="true", choices=["true", "false"])
    parser.add_argument(
        "--skip-aa", action="store_true", help="Ne pas capturer Artificial Analysis"
    )
    parser.add_argument(
        "--skip-or", action="store_true", help="Ne pas capturer OpenRouter"
    )
    args = parser.parse_args()

    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        print(
            "Playwright n'est pas installé. Lancer :\n"
            "  pip install playwright\n"
            "  playwright install chromium",
            file=sys.stderr,
        )
        sys.exit(1)

    out_dir = args.out_dir or os.path.join(
        os.path.dirname(__file__), "..", "raw", f"capture_{dt.date.today().isoformat()}"
    )
    out_dir = os.path.abspath(out_dir)
    os.makedirs(out_dir, exist_ok=True)
    print(f"Dossier de sortie : {out_dir}")

    headless = args.headless == "true"

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=headless)

        if not args.skip_aa:
            capture_artificial_analysis(browser, out_dir)

        if not args.skip_or:
            capture_openrouter(browser, out_dir)

        browser.close()

    print("\nCapture terminée. Vérifier le contenu avant de copier vers aidm/raw/ :")
    for name in sorted(os.listdir(out_dir)):
        size = os.path.getsize(os.path.join(out_dir, name))
        print(f"  {size:>10,} o  {name}")


def capture_artificial_analysis(browser, out_dir):
    print("\n--- Artificial Analysis ---")
    page = browser.new_page()
    page.goto(AA_URL, wait_until="networkidle", timeout=60_000)
    # Laisse le temps au streaming RSC de finir d'arriver après le networkidle initial.
    page.wait_for_timeout(2_000)
    html = page.content()
    count = html.count("intelligenceIndex")
    if count < AA_MIN_INTELLIGENCE_INDEX_OCCURRENCES:
        print(
            f"  ATTENTION : seulement {count} occurrences de 'intelligenceIndex' "
            f"(attendu >= {AA_MIN_INTELLIGENCE_INDEX_OCCURRENCES}). La page est "
            "probablement incomplète (URL déplacée, mur de connexion, changement "
            "de site) - sauvegarde quand même pour inspection manuelle."
        )
    out_path = os.path.join(out_dir, "artificialanalysis.ai.html")
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(html)
    print(f"  HTML sauvegardé ({len(html):,} caractères, {count} occurrences 'intelligenceIndex') -> {out_path}")
    page.close()


def capture_openrouter(browser, out_dir):
    print("\n--- OpenRouter ---")
    har_path = os.path.join(out_dir, "openrouter.ai.har")
    context = browser.new_context(record_har_path=har_path, record_har_content="embed")

    page = context.new_page()
    # Navigation initiale : établit les cookies / passe l'éventuel challenge anti-bot,
    # et alimente le HAR avec les mêmes requêtes qu'une visite normale.
    page.goto(OR_RANKINGS_URL, wait_until="networkidle", timeout=60_000)
    page.wait_for_timeout(1_500)

    # Appels directs aux endpoints JSON connus (voir docstring du module) : plus robuste
    # qu'un enchaînement de clics sur les onglets de la page.
    for filename, endpoint in OR_ENDPOINTS.items():
        url = OR_ORIGIN + endpoint
        try:
            resp = page.request.get(url, headers={"accept": "application/json"})
            status = resp.status
            body = resp.text()
        except Exception as e:  # noqa: BLE001 - on veut continuer même si un endpoint échoue
            print(f"  ECHEC {endpoint} : {e}")
            continue

        if status != 200:
            print(f"  {status} {endpoint} (ignoré, pas sauvegardé)")
            continue

        out_path = os.path.join(out_dir, filename)
        with open(out_path, "w", encoding="utf-8") as f:
            f.write(body)
        # Vérifie que c'est bien du JSON exploitable avant de crier victoire.
        try:
            json.loads(body)
            ok = "ok"
        except json.JSONDecodeError:
            ok = "ATTENTION : pas du JSON valide, à vérifier"
        print(f"  {status} {endpoint} -> {filename} ({len(body):,} o) [{ok}]")

    page.close()
    context.close()  # nécessaire pour que le fichier HAR soit finalisé sur disque
    print(f"  HAR complet sauvegardé -> {har_path}")


if __name__ == "__main__":
    main()
