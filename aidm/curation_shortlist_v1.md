# Curation, deuxième jet (v2)

Méthode : `curation_draft_analysis.py` applique les critères déjà validés (seuil de signal,
plafond 4/génération puis 8/éditeur, score = intelligence + petit bonus adoption + bonus
double-vue + bonus réputation labo + bonus richesse de données). Ça réduit 451 modèles à
192 après le seuil de signal, puis 116 après les plafonds (49 Chine, 67 monde). Les listes
ci-dessous sont ce pool passé au filtre humain, sans chercher d'équilibre Chine/Occident —
juste la meilleure représentation par éditeur, en coupant les vrais quasi-doublons.

Par rapport au v1 : liste occidentale complétée de deux valeurs sûres et reconnues
(Sonnet 4.6, Opus 4.8), liste chinoise nettement élargie (18 → 30), en redonnant de la
profondeur aux labos déjà présents plutôt qu'en cherchant de nouveaux éditeurs (les
éditeurs absents du v1 le restent : pas de signal exploitable pour eux sur la période).

Le détail complet des 116 candidats (avec score, intelligence, adoption, prix) est dans
la sortie du script, à relancer avec `python3 curation_draft_analysis.py` depuis `aidm/`.

---

## Chine, proposition (29 modèles)

| Modèle | Éditeur | Pourquoi |
|---|---|---|
| Kimi K3 | Kimi | Meilleur score global, tête de gamme actuelle |
| Kimi K2.6 | Kimi | Beaucoup plus adopté que K3, contraste fraîcheur/usage réel |
| Kimi K2.7 Code | Kimi | Variante spécialisée code |
| Kimi K2.5 | Kimi | Palier précédent, encore utilisé |
| Kimi K2 Thinking | Kimi | Variante raisonnement de la ligne K2, historiquement marquante |
| GLM-5.2 | Z AI | Tête de gamme Z AI |
| GLM-5.1 | Z AI | Palier intermédiaire |
| GLM-5 | Z AI | Version de base de la génération 5 |
| GLM-4.7 | Z AI | Génération précédente, encore significative |
| DeepSeek V4 Pro | DeepSeek | Tête de gamme DeepSeek |
| DeepSeek V4 Flash | DeepSeek | Très adopté et très bon marché (étoile double-vue) |
| DeepSeek V3.2 | DeepSeek | Toujours largement utilisé, bon marché (étoile double-vue) |
| DeepSeek V3.1 Terminus | DeepSeek | Palier V3.1 stabilisé |
| DeepSeek R1 | DeepSeek | Le modèle qui a lancé DeepSeek à l'international, valeur sûre et reconnue |
| MiniMax-M3 | MiniMax | Tête de gamme MiniMax |
| MiniMax-M2.7 | MiniMax | Palier économique de la même génération |
| MiniMax-M2.5 | MiniMax | Palier encore antérieur, toujours adopté |
| Qwen3.7 Max | Alibaba | Tête de gamme Qwen actuelle |
| Qwen3.6 Plus | Alibaba | Palier économique |
| Qwen3.6 Max Preview | Alibaba | Palier haut de gamme de la génération précédente |
| Qwen3.6 27B | Alibaba | Palier compact de la même génération, gardé sur demande |
| Hy3 | Tencent | Seul représentant solide de Tencent, bon marché et adopté |
| MiMo-V2.5 | Xiaomi | Tête de gamme Xiaomi, bon marché et adopté (étoile double-vue) |
| MiMo-V2.5-Pro | Xiaomi | Palier supérieur de la même génération |
| Step 3.7 Flash | StepFun | Meilleur représentant StepFun disponible |
| Ling-3.0-flash | InclusionAI | Meilleur représentant InclusionAI (étoile double-vue) |
| Nex-N2-Pro | Nex AGI | Seul représentant Nex AGI avec un signal exploitable |
| KAT Coder Pro V2 | KwaiKAT | Seul représentant KwaiKAT avec un signal exploitable |
| LongCat 2.0 | LongCat | Seul représentant LongCat avec un signal exploitable |

**Toujours absents** faute de signal exploitable sur la période : Nanbeige, OpenBMB,
Sapiens AI, China Mobile, Celeris, AI9Stars. Je peux revérifier sur une fenêtre de dates
plus large si vous voulez leur donner une chance.

---

## Reste du monde, proposition (13 modèles)

| Modèle | Éditeur | Pourquoi |
|---|---|---|
| Claude Opus 5 | Anthropic | Tête de gamme Anthropic |
| Claude Opus 4.8 | Anthropic | Palier précédent, encore très adopté, nom reconnu |
| Claude Sonnet 5 | Anthropic | Palier équilibré, beaucoup moins cher que Opus |
| Claude Sonnet 4.6 | Anthropic | Palier précédent, très adopté, nom reconnu |
| GPT-5.6 Sol | OpenAI | Tête de gamme OpenAI |
| GPT-5.6 Luna | OpenAI | Palier très bon marché, contraste utile avec Sol |
| Gemini 3.5 Flash | Google | Meilleur équilibre perf/adoption chez Google |
| Grok 4.5 | SpaceXAI (xAI) | Tête de gamme xAI |
| Muse Spark 1.1 | Meta | Meilleur score Meta actuel |
| Llama 4 Maverick | Meta | Nom très reconnu, poids ouverts, pertinent malgré un score plus faible |
| Mistral Medium 3.5 | Mistral | Seul représentant européen substantiel |
| Nemotron 3 Ultra | NVIDIA | Très large adoption, poids ouverts |
| Nemotron 3 Super | NVIDIA | Palier efficace, bon marché (étoile double-vue) |

**Coupés volontairement**, malgré un signal technique suffisant, car trop confidentiels
pour un public non spécialiste : IBM Granite, Liquid AI (LFM2/2.5), Nous Research
(Hermes 3), Reka Flash 3, Upstage Solar Pro 3, Microsoft Phi-4, Perplexity (Sonar...),
Amazon Nova 2.0 Lite, Arcee AI Trinity, Inception Mercury 2, MBZUAI K2 Think, Thinking
Machines Inkling, Cohere (Command A, North Mini Code — à rediscuter si vous voulez un
représentant Cohere malgré tout).

---

## Questions pour la suite

1. Kimi K2.7 Code : on le garde (spécialisation code) ou on le retire (redondant) ?
2. Cohere : un représentant malgré la confidentialité relative de la marque, ou non ?
3. Une fois ces deux listes validées, elles deviennent le contenu des listes manuelles
   "toujours inclure" de l'étape 5 — ou bien on préfère les laisser émerger seules du
   score une fois les poids ajustés, et garder ces listes-ci comme simple repère de
   calibrage ?
