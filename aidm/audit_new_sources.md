# Audit de cohérence des nouvelles sources

Référentiel : 57 creators distincts dans `aidm_dataset.json`.

## 00_perimetre_89_modeles.csv
- ✅ pas de doublon sur `slug`
- ✅ `release_date` : dates bien formées
- ✅ `eval_artificial_analysis_intelligence_index` : toutes les valeurs renseignées sont numériques
- ✅ `eval_artificial_analysis_coding_index` : toutes les valeurs renseignées sont numériques
- ✅ `eval_artificial_analysis_agentic_index` : toutes les valeurs renseignées sont numériques
- ✅ `price_price_1m_input_tokens` : toutes les valeurs renseignées sont numériques
- ✅ `price_price_1m_output_tokens` : toutes les valeurs renseignées sont numériques
- ✅ `price_price_1m_blended_3_to_1` : toutes les valeurs renseignées sont numériques
- ✅ `perf_median_output_tokens_per_second` : toutes les valeurs renseignées sont numériques
- Noms de creator : 18 valeurs distinctes, 0 absentes du référentiel dataset

## 01_plateformes_chinoises.csv
- ✅ pas de doublon sur `id`
- ✅ `annee_creation` : dates bien formées

## 02_stats_usage_plateformes.csv
- ✅ pas de doublon sur `id`
- ✅ `date_reference` : dates bien formées
- ⚠️ `valeur` : 8 valeur(s) non numérique(s), ex. 'x8'
- ✅ `fiabilite` : toutes les valeurs sont dans ['Faible', 'Haute', 'Moyenne']
- plateformes citées dans 02 mais absentes de 01.nom (11/18) :
  - `Alibaba Cloud`
  - `Alibaba Cloud / Qwen`
  - `Alibaba Cloud Bailian`
  - `China Mobile Cloud`
  - `China Mobile MoMA`
  - `China Unicom 元景`
  - `Chine (national)`
  - `Marche MaaS Chine`
  - `ModelScope`
  - `OpenRouter (reference)`
  - `Tencent Hunyuan`
- unités distinctes utilisées pour `valeur` (22) : ['%', '% / mois', '% de tokens', '% du total mondial', 'abonnes', 'clients', 'comptes', 'developpeurs', 'entreprises', 'milliard RMB en un mois', 'milliards', 'milliards RMB', 'milliards de tokens', 'milliards de tokens / jour', 'milliers de milliards (万亿)', 'millions', 'millions RMB', 'modeles', 'multiplicateur (sur le mois)', 'rang', 'unites', 'utilisateurs']

## 02b_sources_stats_urls.csv
- ✅ pas de doublon sur `id`
- ✅ `date_releve` : dates bien formées

## 03_adoption_modeles_open.csv
- ✅ pas de doublon sur `model_name`
- ✅ `release_date` : dates bien formées
- ✅ `hf_snapshot_date` : dates bien formées
- ✅ `hf_downloads_all_time` : toutes les valeurs renseignées sont numériques
- ✅ `hf_downloads_30d` : toutes les valeurs renseignées sont numériques
- ⚠️ `hf_likes` : 1 valeur(s) non numérique(s), ex. 'non releve'
- ✅ `modelscope_downloads` : toutes les valeurs renseignées sont numériques
- ⚠️ `ollama_pulls` : 32 valeur(s) non numérique(s), ex. '1900000 (lib. qwen3-coder-next)'
- ✅ `confidence` : toutes les valeurs sont dans ['Faible', 'Haute', 'Moyenne']
- Noms de creator : 18 valeurs distinctes, 0 absentes du référentiel dataset
- modèles cités dans 03 mais absents de 00.name (25/65) : ['DeepSeek V4 Flash (non-reasoning / reasoning high / max effort)', 'DeepSeek V4 Flash 0731 (reasoning max effort)', 'DeepSeek V4 Pro (non-reasoning / reasoning high / max effort)', 'GLM 5V Turbo (reasoning)', 'GLM-4.7-Flash (reasoning + non-reasoning)', 'GLM-5 (reasoning + non-reasoning)', 'GLM-5.1 (reasoning + non-reasoning)', 'GLM-5.2 (non-reasoning + max)', 'Hy3-preview (reasoning + non-reasoning)', 'Kimi K2.5 (reasoning + non-reasoning)', 'Kimi K2.6 (reasoning + non-reasoning)', 'Kimi K3 (low + max)', 'Ling 3.0 Tiny rc2', 'MiMo-V2.5-Pro (reasoning + non-reasoning)', 'MiniCPM5-1B (reasoning + non-reasoning)', 'Qwen3.5 0.8B (reasoning + non-reasoning)', 'Qwen3.5 122B A10B (reasoning + non-reasoning)', 'Qwen3.5 27B (reasoning + non-reasoning)', 'Qwen3.5 2B (reasoning + non-reasoning)', 'Qwen3.5 35B A3B (reasoning + non-reasoning)', 'Qwen3.5 397B A17B (reasoning + non-reasoning)', 'Qwen3.5 4B (reasoning + non-reasoning)', 'Qwen3.5 9B (reasoning + non-reasoning)', 'Qwen3.6 27B (reasoning + non-reasoning)', 'Qwen3.6 35B A3B (reasoning + non-reasoning)']

## 03b_adoption_revendications_editeurs.csv
- ✅ pas de doublon sur `id`
- ✅ `date_reference` : dates bien formées
- ✅ `fiabilite` : toutes les valeurs sont dans ['Faible', 'Haute', 'Moyenne', '—']
- Noms de creator (editeur) : 18 valeurs distinctes, 0 absentes du référentiel dataset

