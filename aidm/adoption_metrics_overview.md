# Vue d'ensemble des métriques d'adoption

## Déjà dans l'app (OpenRouter, `src/lib/metrics.ts`)
- Portée : par modèle
- 10 métriques : share_avg, share_total, share_last, share_max, growth, tokens_total, tokens_avg, month_tokens, month_requests, or_requests

## Téléchargements poids ouverts (`03_adoption_modeles_open.csv`)
- Portée : par modèle (à poids ouverts seulement)
- 5 métriques : hf_downloads_all_time, hf_downloads_30d, hf_likes, modelscope_downloads, ollama_pulls
- 65 modèles couverts

## Plateformes chinoises (`02_stats_usage_plateformes.csv`)
- Portée : par plateforme (pas directement par modèle ni par éditeur)
- 49 points de mesure, 9 types de plateforme :
  - Fournisseur MaaS (13)
  - Agregateur + infra (12)
  - Plateforme editeur (9)
  - Hub de modeles + API-Inference (3)
  - Agregateur multi-editeurs (3)
  - Fournisseur MaaS (operateur) (3)
  - Marche (2)
  - Marche national (2)
  - Agregateur occidental (benchmark) (2)

## Revendications d'éditeur (`03b_adoption_revendications_editeurs.csv`)
- Portée : par éditeur (jamais par modèle)
- 135 points de mesure, 86 libellés de métrique distincts, regroupés ici :

### Audience (utilisateurs, développeurs, abonnés) (60 points)
  - Abonnes
  - Appareils connectes
  - Clients entreprise
  - Clients entreprise et developpeurs
  - Clients, revenus
  - DAU
  - ... et 21 autres libellés

### Volume d'usage (tokens, appels API) (29 points)
  - Appels de tokens
  - Baisse de consommation de tokens
  - Classement en consommation de tokens payants
  - Consommation de tokens
  - Cout unitaire par token
  - Croissance du volume d appels
  - ... et 13 autres libellés

### Business (CA, financement, valorisation) (28 points)
  - ARR
  - ARR modeles et services applicatifs
  - CA FY2025
  - CA produits IA annualise
  - CA theorique quotidien
  - Capex IA
  - ... et 17 autres libellés

### Autre / non catégorisé (14 points)
  - Capacite de service
  - Cartes de calcul domestiques
  - Chiffres d usage
  - Chiffres d usage a la sortie
  - Courses cumulees
  - Hausse tarifaire annoncee
  - ... et 7 autres libellés

### Notoriété / classement tiers (4 points)
  - Etoiles
  - Part des grands acteurs internet chinois
  - Rang par scenario agent
  - Rang tendance Hugging Face

