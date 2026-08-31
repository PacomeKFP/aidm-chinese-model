#!/usr/bin/env python3
"""
Rafraîchit hf_downloads_all_time / hf_downloads_30d / hf_likes / hf_snapshot_date dans
03_adoption_modeles_open.csv (racine du dépôt), pour chaque ligne qui a un hf_repo renseigné.
Ne touche à aucune autre colonne (modelscope_downloads, ollama_pulls... restent tels quels,
pas de source automatisée pour ceux-là ici).

API publique Hugging Face, sans authentification (cf. recherche de méthodologie du 2026-08-28) :
GET /api/models/{repo}?expand[]=downloadsAllTime&expand[]=downloads&expand[]=likes

Usage : python aidm/scripts/refresh_hf_downloads.py
"""
import csv
import datetime as dt
import json
import os
import time
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
CSV_PATH = os.path.join(HERE, '..', '..', '03_adoption_modeles_open.csv')


def fetch(repo):
    url = (
        f"https://huggingface.co/api/models/{repo}"
        "?expand%5B%5D=downloadsAllTime&expand%5B%5D=downloads&expand%5B%5D=likes"
    )
    req = urllib.request.Request(url, headers={"User-Agent": "aidm-refresh/1.0"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read())


def main():
    with open(CSV_PATH, encoding='utf-8-sig', newline='') as f:
        reader = csv.DictReader(f)
        fieldnames = reader.fieldnames
        rows = list(reader)

    today = dt.date.today().isoformat()
    updated, failed = 0, []
    for r in rows:
        repo = (r.get('hf_repo') or '').strip()
        if not repo:
            continue
        try:
            data = fetch(repo)
        except urllib.error.HTTPError as e:
            failed.append((repo, f'HTTP {e.code}'))
            continue
        except Exception as e:  # noqa: BLE001
            failed.append((repo, str(e)))
            continue
        r['hf_downloads_all_time'] = data.get('downloadsAllTime', r['hf_downloads_all_time'])
        r['hf_downloads_30d'] = data.get('downloads', r['hf_downloads_30d'])
        r['hf_likes'] = data.get('likes', r['hf_likes'])
        r['hf_snapshot_date'] = today
        updated += 1
        time.sleep(0.15)  # courtoisie, pas de rate limit connu mais pas de raison de marteler

    with open(CSV_PATH, 'w', encoding='utf-8-sig', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    print(f'{updated} ligne(s) mise(s) à jour, snapshot {today}')
    if failed:
        print(f'{len(failed)} échec(s) :')
        for repo, err in failed:
            print(f'  {repo}: {err}')


if __name__ == '__main__':
    main()
