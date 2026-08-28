# Curation des modèles affichés, brouillon de travail (v2, avec tes retours)

But : décider, à l'échelle du pipeline (pas de l'interface), quels modèles méritent une place
sur la matrice pour une présentation, sans toucher au dataset complet qui reste la source de
vérité. Ce document est un point de départ à corriger ensemble, pas une spec figée.

Principe général : une nouvelle étape de pipeline, après `build_adoption_signals.py`, qui lit
`aidm_dataset.json` et écrit deux fichiers :
- `aidm_dataset_full.json` : le dataset complet, inchangé, gardé pour audit / retour en arrière.
- `aidm_dataset.json` (celui copié vers `app/public/data/`) : uniquement les modèles retenus.

La curation s'applique **par modèle de base**, pas par variante d'effort : un modèle qui passe
les critères garde toutes ses variantes (max/high/low...), c'est le sélecteur d'effort existant
dans l'app qui choisit laquelle afficher, comme aujourd'hui.

---

## Étape 1 — Seuil de signal minimum ✅ validé, tel que proposé

Retirer un modèle si `intelligence` ET `agentic` ET `coding` sont tous les trois `null`, **ou**
si aucune source d'adoption n'a de valeur. Rien à ajuster ici.

## Étape 2 — Fraîcheur par famille ❌ retirée, redondante

Tu as raison : le périmètre de dates ("Périmètre : date de sortie", déjà dans l'app) sert déjà
cet objectif. On ne rajoute pas un deuxième mécanisme qui ferait la même chose ailleurs. La
fraîcheur reste gérée uniquement par la fenêtre de dates choisie dans l'app, pas par la curation.

## Étape 3 — Plafond à deux niveaux, par génération puis par éditeur

Nouvelle version, suite à ton retour :

- **Par génération** : à l'intérieur d'un même éditeur, les modèles qui appartiennent à une même
  génération/série (ex. Qwen3.5, Qwen3.6, Qwen3.7, Qwen3.8, chacune une génération distincte) sont
  plafonnés à **4 modèles par génération**.
- **Par éditeur, toutes générations confondues** : un éditeur est ensuite plafonné à **8 modèles
  au total**.
- **Qui garder** : un score de priorité commun décide, voir juste en dessous. Concrètement, dans
  chaque groupe à plafonner (une génération, ou l'ensemble d'un éditeur), on trie par score
  décroissant et on garde les *N* premiers.

Question technique encore ouverte, comme avant : comment détecter une "génération" de façon
fiable à partir des noms actuels (Qwen3.5 vs Qwen3.6 vs Qwen3.8 27B vs Qwen3.8 2.4T...). Piste :
le numéro de version majeure/mineure juste après le nom de famille (`Qwen3.6`, `Qwen3.7`...), à
extraire par une petite règle plutôt que du machine learning. Je proposerai une regex précise une
fois qu'on aura validé le principe.

## Score de priorité, partagé par toutes les étapes de tri

Au lieu d'un score différent à chaque étape, un seul score, utilisé partout où il faut trancher
« qui garder en premier » (étape 3, et l'étape 4 juste après) :

1. **Performance d'abord** : l'indice d'intelligence est le critère principal, dans les deux vues.
2. **Départage par la vue active** : à indice d'intelligence égal ou très proche (écart sous un
   seuil, ex. 2 points sur l'échelle native), on préfère :
   - en vue **Adoption** : le modèle le plus adopté.
   - en vue **Prix** : *(à confirmer, ta phrase s'est arrêtée en cours de route)* — je propose,
     par symétrie avec la règle Adoption, **le modèle le moins cher**. Dis-moi si c'est bien ça,
     ou si tu voulais une autre règle pour cette vue.
3. **Bonus « double performance »** : un modèle qui se distingue à la fois en Adoption et en Prix
   (par exemple dans le tiers haut des deux classements, pas seulement l'un des deux) reçoit un
   bonus de score, pour être protégé même si un concurrent le dépasse sur un seul des deux axes.
4. **Bonus réputation du labo** : un score par éditeur, basé sur (a) le nombre de modèles publiés
   par cet éditeur dans tout l'historique du dataset (régularité), et (b) l'adoption totale de son
   catalogue (popularité). Ce score se traduit en petit bonus/malus ajouté au score individuel de
   chacun de ses modèles, pour privilégier les labos actifs et suivis plutôt qu'un éditeur qui n'a
   sorti qu'un seul modèle isolé.
5. **Bonus richesse de données** : un modèle avec beaucoup de champs renseignés (plusieurs
   benchmarks, prix input/output/cache, coût par tâche...) reçoit un petit bonus par rapport à un
   modèle qui passe l'étape 1 de justesse avec le strict minimum. Un modèle riche en données est
   plus utile en présentation, même à performance égale.

Question ouverte : les poids relatifs de 3, 4 et 5 par rapport au critère principal (1-2). Je
proposerai des valeurs de départ raisonnables une fois le principe validé, à ajuster ensuite à
l'œil sur le rendu réel.

## Étape 4 — Déduplication visuelle finale (garde-fou, sur ce qu'il reste après l'étape 3)

Après les plafonds, il peut encore rester deux modèles très proches visuellement (même hors du
même éditeur, ou dans le même éditeur mais pas détectés comme même génération).

- **Critère** : pour toute paire de modèles dont les valeurs de performance ET d'adoption (ou
  prix) sont toutes les deux à moins de *ε* % l'une de l'autre, ne garder que celui avec le
  meilleur score de priorité (le même score que l'étape 3).
- Question ouverte, toujours en suspens : sur quelle vue calculer cette proximité (Adoption,
  Prix, ou les deux à la fois) ? Vu que l'étape 3 fait déjà le plus gros du travail par génération
  et par éditeur, cette étape devient un filet de sécurité léger plutôt que le mécanisme
  principal — on peut se permettre de la calculer seulement sur la vue Adoption par défaut, et
  vérifier à l'œil si la vue Prix reste correcte une fois le résultat sous les yeux.

## Étape 5 — Listes manuelles (le dernier mot humain), inchangée

- **Toujours inclure** / **toujours exclure** : deux listes de slugs/ID dans un petit fichier à
  part (`aidm/curation_overrides.json`), pour ajuster un cas précis sans toucher au script.

---

## Ce qu'il reste à trancher avant que je code

1. Confirmer la règle de départage en vue Prix (point 2 du score de priorité ci-dessus).
2. Les valeurs numériques : plafond génération (proposé : 4), plafond éditeur (proposé : 8),
   seuil d'égalité en intelligence (proposé : 2 points), seuil de proximité visuelle *ε* pour
   l'étape 4.
3. La règle exacte pour détecter une génération à partir du nom (une fois le principe validé).
4. Les poids des bonus 3/4/5 par rapport au score de base (performance + adoption/prix).

Réagis directement sur les points ci-dessus (dans ce fichier ou en message), et j'ajuste avant
d'écrire le vrai script.
