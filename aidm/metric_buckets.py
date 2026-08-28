"""Catégorise les libellés de métrique en texte libre de 03b_adoption_revendications_editeurs.csv."""

BUCKETS = {
    'audience': [
        'mau', 'dau', 'wau', 'abonnes', 'utilisateur', 'telecharg', 'developpeur',
        'clients', 'appareils', 'smartphones', 'vehicules', 'comptes',
    ],
    'usage': [
        'token', 'appel', 'volume d appel', 'cout unitaire', 'trafic web', 'rang mondial',
        'classement en consommation',
    ],
    'business': [
        'ca ', 'ca_', 'arr', 'revenu', 'financement', 'valorisation', 'investissement',
        'capex', 'perte nette', 'marge', 'ventes', 'introduction en bourse', 'part de marche en revenus',
    ],
    'notoriete': [
        'etoiles', 'rang tendance', 'rang par scenario', 'part des grands acteurs',
    ],
}


def bucket_of(metric):
    m = metric.lower()
    for bucket, keywords in BUCKETS.items():
        if any(k in m for k in keywords):
            return bucket
    return 'autre'
