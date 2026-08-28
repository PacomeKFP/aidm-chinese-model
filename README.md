# AI Decision Matrix des modèles de fondation

Application Vite et React qui reproduit **dynamiquement** l'AI Decision Matrix d'AI Builders Research,
appliquée non plus à des plateformes mais aux **modèles de fondation** :

1. **Axe vertical, performance** : index *Artificial Analysis*, au choix Intelligence, Agentic ou Coding.
2. **Axe horizontal, adoption** : **part de tokens traités sur OpenRouter**, proxy d'adoption développeur.
3. **Quadrants**, de gauche à droite puis de haut en bas :

   | | Adoption faible | Adoption forte |
   |---|---|---|
   | **Performance forte** | `NEXT GEN` | `BEST IN CLASS` |
   | **Performance faible** | `RISING STAR` | `SAFE BET` |

4. **Frontière d'optimalité** activable : la ligne qui relie les modèles qu'aucun autre ne dépasse à la fois
   en performance et en adoption. Tout modèle posé dessus représente un arbitrage optimal, tout modèle en
   retrait est dominé par au moins un autre.

Charte graphique AI Builders (`#004E98`, `#0075B7`, `#049DD9`, `#ABDFFF`, `#024059`, `#FE5F55`),
glass design, aucune dépendance de charting : tout est en SVG.

## Démarrage

```bash
cd app
npm install
npm run dev       # http://localhost:5173
npm run build     # dist/ statique, déployable tel quel
npm run preview
```

Le build utilise `base: './'`, donc `dist/` fonctionne depuis n'importe quel sous-chemin, y compris en
ouvrant `dist/index.html` derrière un simple serveur de fichiers.

## Structure

```
aidm/                            pipeline de données (Python, hors app)
  build_data.py                  construit le dataset unifié
  make_artifact.py               construit le tableau de bord HTML autonome
  raw/                           sources extraites du HAR et export Artificial Analysis
  out/aidm_dataset.json          sortie
  out/aidm_modeles_unifie.csv    même contenu à plat, lisible dans Excel

app/                              application Vite + React
  public/data/aidm_dataset.json  dataset consommé par l'app
  src/lib/types.ts               modèle de données et configuration
  src/lib/metrics.ts             moteur de calcul (scores, échelles, quadrants, estimateurs)
  src/components/Matrix.tsx      matrice SVG (placement des points, étiquettes, export PNG)
  src/components/Sidebar.tsx     tous les réglages
  src/components/Table.tsx       tableau triable et export CSV
  src/components/Trends.tsx      trajectoires hebdomadaires
  src/components/Coverage.tsx    audit de couverture des données
  src/components/Drawer.tsx      fiche détaillée d'un modèle
```

Pour regénérer le dataset :

```bash
cd aidm && python3 build_data.py && cp out/aidm_dataset.json ../app/public/data/
```

## Chaîne de données

### Sources

| Source | Contenu | Rôle |
|---|---|---|
| `aa_models.csv` (Artificial Analysis) | 595 mesures, index Intelligence, Agentic, Coding, Math, prix, débit, latence, benchmarks détaillés | performance |
| `catalog/models` (OpenRouter, HAR) | 864 modèles avec `permaslug`, auteur, dates, contexte, endpoints | référentiel |
| `rankings/benchmarks` (OpenRouter, HAR) | **crosswalk officiel** du nom Artificial Analysis vers le permaslug OpenRouter | appariement |
| `rankings/model-rankings-chart` (HAR) | 52 semaines de tokens par modèle (9 premiers par semaine, reste dans `Others`) | adoption, séries |
| `rankings/models?view=month` (HAR) | 446 modèles, détail par date et par variante sur environ un mois | adoption, couverture large |
| `rankings/modality-chart` (HAR) | parts hebdomadaires par éditeur, segment texte | contexte éditeur |
| `rankings/performance` (HAR) | latence p50, throughput p50, nombre de requêtes, nombre de fournisseurs | qualité de service |

### Regroupement des variantes

Artificial Analysis publie **plusieurs lignes par modèle** : `Claude Opus 5 (Adaptive Reasoning, Max
Effort)`, `Claude Opus 5 (Adaptive Reasoning, Xhigh Effort)`, `GLM-5.2 (Non-reasoning)`, et ainsi de
suite. OpenRouter n'expose qu'un slug par modèle.

Le pipeline regroupe donc par **nom affiché nettoyé, date de sortie et éditeur** : les 595 mesures
deviennent 451 modèles de base, chacun portant ses variantes. Un sélecteur global d'effort dans l'app
choisit la variante retenue pour le calcul de performance. À défaut de correspondance exacte, la
variante la plus proche en niveau d'effort est utilisée, et la fiche le signale.

### Appariement OpenRouter

Trois niveaux, dans cet ordre :

1. **`crosswalk_openrouter`** : mapping officiel exposé par OpenRouter lui-même, le plus fiable.
2. **`slug_match_author`** ou **`name_match_author`** : correspondance de slug ou de nom avec un éditeur
   compatible, départagée par la **proximité entre la date de sortie Artificial Analysis et la date
   encodée dans le permaslug**, par exemple `deepseek/deepseek-v4-flash-20260731`.
3. Non apparié : le modèle n'est pas distribué sur OpenRouter.

L'attribution est **gloutonne et exclusive** : un `permaslug` OpenRouter n'est rattaché qu'à un seul
modèle Artificial Analysis, ce qui évite le double comptage des tokens entre révisions, par exemple
`DeepSeek V4 Flash` du 24 avril contre `DeepSeek V4 Flash 0731`.

Les tokens sont **sommés sur toutes les variantes de service** d'un même modèle (`:free`, `standard`,
`thinking`, `batch`) et sur les révisions non revendiquées par un autre modèle.

Résultat sur le périmètre de 6 mois : environ **82 modèles sur 128 appariés**, dont environ 78 avec un
volume de tokens mesurable.

## Réglages disponibles

**Périmètre.** Plage de dates de sortie entièrement libre, début et fin, avec des raccourcis 3, 6 et
12 mois plus une option « tout ». La fraîcheur est calée sur la **dernière semaine de données
OpenRouter**, pas sur la date du jour, pour éviter les fenêtres partiellement vides.

**Axe performance.** Intelligence, Agentic ou Coding. Aucun score composite n'est proposé, et c'est
volontaire : l'Intelligence Index d'Artificial Analysis est **déjà** un agrégat du raisonnement, de
l'agentique, du code et des connaissances générales. Recomposer un score par dessus reviendrait à
pondérer deux fois les mêmes benchmarks. Le choix d'index est donc un choix d'angle de lecture, pas de
formule.

Sélecteur de niveau d'effort de raisonnement, et quatre stratégies pour les index non publiés :

1. *Écarter le modèle du calcul* : comportement par défaut, le modèle n'est pas positionné et apparaît
   dans l'onglet Couverture.
2. *Estimer par régression* : régression linéaire ajustée sur les modèles disposant des deux index.
   L'ajustement de l'index agentique à partir de l'index intelligence affiche un R2 d'environ 0,95 ; les
   points estimés sont cerclés en pointillés et tagués « est. ».
3. *Compter 0* : pénalisant, utile pour un scénario prudent où l'absence de mesure est un risque.
4. *Exclure explicitement* : le modèle est aussi retiré du tableau principal.

**Axe adoption.** Dix métriques : part moyenne hebdomadaire, part cumulée, part de la dernière semaine,
pic de part, momentum (variation de part entre les 4 dernières et les 4 premières semaines), tokens
cumulés, tokens moyens par semaine, tokens et requêtes sur le mois glissant, requêtes de l'endpoint
performance. Fenêtre d'observation réglable semaine par semaine sur les 52 semaines disponibles,
indépendante de la fenêtre de sortie. Repli automatique sur le détail mensuel activable.

**Échelles.** Percentile, min max, log, brut, séparément sur chaque axe.

**Quadrants.** Position des deux lignes de séparation au choix :

1. *Centré*, réglage par défaut : lignes fixes au milieu des deux axes. Le découpage reste identique
   quand vous changez de filtre ou de métrique, ce qui rend les comparaisons entre configurations
   possibles. C'est aussi le rendu le plus propre.
2. *Médiane* : chaque quadrant contient environ un quart de la sélection, mais les lignes se déplacent
   dès que vous filtrez.
3. *Moyenne* : sensible aux valeurs extrêmes.
4. *Manuel* : vous fixez les deux seuils, par exemple pour reproduire un découpage validé en comité.

**Filtres.** Recherche plein texte, zone géographique de l'éditeur, éditeurs, modèles de raisonnement
contre modèles directs, présence sur OpenRouter, prix maximum.

**Affichage.** Taille des bulles au choix parmi tokens, requêtes, prix et fenêtre de contexte. Couleur
des points par éditeur, par zone géographique ou par quadrant. Densité d'étiquettes réglable.

En mode « par éditeur », chaque point prend la **couleur dominante de la charte de son éditeur**, relevée
sur son identité de marque : terre cuite pour Anthropic, vert pour OpenAI, bleu Google, orange Xiaomi,
vert NVIDIA, violet Qwen, et ainsi de suite. La table complète se trouve dans `CREATOR_COLORS`
(`src/lib/metrics.ts`), avec un commentaire par éditeur. Un éditeur non répertorié reçoit une couleur
stable dérivée de son nom. Conséquence assumée : plusieurs éditeurs ont un bleu de marque proche, Google,
DeepSeek, Meta et Tencent notamment. Les modes « zone » et « quadrant » servent à lever cette ambiguïté
quand elle gêne.

**Documentation intégrée.** Chaque réglage porte une bulle d'aide, et chaque option de liste déroulante
affiche sa propre explication au survol, dans le pied du menu. Aucun réglage n'est laissé sans
description.

**Exports.** PNG de la matrice, CSV complet de 26 colonnes avec séparateur point virgule et BOM UTF-8
pour Excel, CSV des listes de couverture.

## Réserves méthodologiques

1. **OpenRouter n'est pas le marché.** C'est un agrégateur d'API : la part de tokens y mesure une
   adoption **développeur**, pas une part de marché absolue. Les modèles massivement consommés via
   l'API directe de leur éditeur y sont sous représentés.
2. **Le top hebdomadaire est tronqué.** OpenRouter ne détaille que les 9 modèles les plus utilisés de
   chaque semaine, le reste étant agrégé sous `Others`. L'absence de série hebdomadaire signifie donc
   « part inférieure à environ 2 % », et non « donnée manquante ». Le détail mensuel de 446 modèles
   sert de repli.
3. **L'index agentique n'est pas publié pour tous les modèles**, environ 65 sur 128 dans le périmètre
   de 6 mois. Aucune valeur n'est inventée : l'onglet Couverture liste les modèles concernés et les
   quatre stratégies de traitement sont explicites et réversibles.
4. **Les volumes d'utilisateurs revendiqués par fournisseur ne sont pas intégrés en V1.** Voir
   `TODO_provider_volumes.md`, qui contient la spécification complète et les points d'intégration.
5. **Les données sont figées** au HAR et à l'export fournis, dernière semaine le 27 juillet 2026. Il
   n'y a aucun appel réseau à l'exécution : l'app est entièrement statique et reproductible.
