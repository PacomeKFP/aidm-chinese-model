# TODO : volumes d'utilisateurs revendiqués par fournisseur (V2)

> Statut : **non intégré en V1**, décision du 7 août 2026.
> Ce document décrit précisément la tâche restante et **comment la brancher** sur le travail déjà
> réalisé, de manière à ce que l'intégration soit purement mécanique le jour où la recherche sera faite.
> À mettre à jour à chaque avancée.

## 1. Pourquoi ce volet

L'axe « maturité » de l'AI Decision Matrix repose aujourd'hui uniquement sur la **part de tokens
OpenRouter**. C'est un proxy d'adoption **développeur** : il mesure ce qui passe par un agrégateur
d'API, pas l'adoption grand public ni l'usage direct chez le fournisseur (API first party, applications
grand public, intégrations entreprise).

Un modèle comme Gemini 3.6 Flash ou GPT-5.6 peut être massivement utilisé via l'API directe de son
éditeur tout en pesant peu sur OpenRouter. Le volume d'utilisateurs revendiqué par le fournisseur
corrige ce biais, au prix d'une limite assumée : **ce volume porte sur l'ensemble des modèles du
fournisseur**, pas sur un modèle en particulier. C'est donc un indicateur au niveau **éditeur**, à
utiliser comme composante de maturité, jamais comme mesure de l'adoption d'un modèle donné.

## 2. Données à collecter

Une ligne par **éditeur**, le champ `creator` du dataset. Voir la section 4 pour la liste exacte.

| Champ | Type | Description | Exemple |
|---|---|---|---|
| `creator` | string | Doit correspondre **exactement** à `models[].creator` du dataset | `"OpenAI"` |
| `metric` | enum | `wau`, `mau`, `dau`, `developers`, `paying_seats`, `api_customers` | `"wau"` |
| `value` | number | Valeur brute, en unités et non en millions | `800000000` |
| `as_of` | date ISO | Date à laquelle le chiffre a été annoncé ou mesuré | `"2026-06-12"` |
| `source_url` | string | URL de la source primaire | `"https://openai.com/..."` |
| `source_type` | enum | `official_blog`, `earnings_call`, `press_interview`, `sec_filing`, `third_party_estimate` | `"earnings_call"` |
| `scope` | enum | `all_products`, `chat_app_only`, `api_only`, `enterprise_only` | `"all_products"` |
| `confidence` | enum | `high` (chiffre officiel daté), `medium` (déclaration presse), `low` (estimation tierce) | `"high"` |
| `note` | string | Précisions, périmètre, réserves | `"inclut les utilisateurs gratuits"` |

**Règles de collecte**

1. **Source primaire uniquement** pour `confidence: high` : communiqué, blog officiel, transcript
   d'earnings call, dépôt réglementaire. Un article de presse qui cite un chiffre officiel est
   `medium` s'il n'y a pas de lien vers la source.
2. **Ne jamais mélanger les métriques** dans une même comparaison : un WAU et un MAU ne sont pas
   comparables. Renseigner ce que le fournisseur publie réellement, la normalisation se fait en aval,
   voir la section 5.
3. **Daté obligatoirement.** Un chiffre sans date est inutilisable : le marché double en quelques mois.
4. **Éditeurs chinois.** Beaucoup ne publient rien d'exploitable en anglais. Chercher les rapports
   trimestriels d'Alibaba, Tencent, Xiaomi et Baidu, tous cotés, ainsi que les communiqués en chinois.
   Pour DeepSeek, MiniMax, Moonshot (Kimi), Z.AI et StepFun, il n'existe souvent que des estimations
   tierces : `confidence: low`, à signaler dans l'interface.
5. **Pas d'invention, pas d'interpolation.** Un éditeur sans donnée reste sans donnée : l'app doit le
   traiter explicitement, voir la section 6, et non le mettre à zéro.

## 3. Livrable attendu

Un fichier `app/public/data/provider_volumes.json` :

```json
{
  "meta": {
    "generated_at": "2026-__-__T__:__:__Z",
    "collected_by": "",
    "method": "recherche web sur sources primaires, cf. TODO_provider_volumes.md",
    "caveat": "Les volumes portent sur l'ensemble des produits et modèles du fournisseur, jamais sur un modèle isolé."
  },
  "providers": [
    {
      "creator": "OpenAI",
      "metric": "wau",
      "value": 0,
      "as_of": "2026-01-01",
      "source_url": "",
      "source_type": "official_blog",
      "scope": "all_products",
      "confidence": "high",
      "note": ""
    }
  ]
}
```

## 4. Éditeurs à couvrir

Périmètre de 6 mois arrêté au 27 juillet 2026.

Priorité 1, poids significatif sur OpenRouter ou notoriété entreprise :

`OpenAI`, `Anthropic`, `Google`, `DeepSeek`, `Alibaba`, `Kimi` (Moonshot AI), `Z AI`, `MiniMax`,
`Xiaomi`, `Tencent`, `StepFun`, `SpaceXAI` (xAI), `Meta`, `NVIDIA`, `Mistral`

Priorité 2, présents dans le dataset mais volumes rarement publiés :

`InclusionAI`, `Microsoft`, `Amazon`, `Cohere`, `IBM`, `Baidu`, `ByteDance Seed`, `China Mobile`,
`LG AI Research`, `Naver`, `Upstage`, `Liquid AI`, `Thinking Machines`, `Motif Technologies`,
`Sarvam`, `TII UAE`, `Trillion Labs`, `Arcee AI`, `Nex AGI`, `AI9Stars`, `KwaiKAT`, `LongCat`,
`Nanbeige`, `OpenBMB`, `Multiverse Computing`, `Sapiens AI`, `Celeris`, `Inception`

> La liste vivante est produite par `build_data.py` : ce sont les valeurs distinctes de
> `models[].creator`. Pour la regénérer :
> `python3 -c "import json;d=json.load(open('app/public/data/aidm_dataset.json'));print(sorted({m['creator'] for m in d['models']}))"`

## 5. Normalisation, déjà spécifiée et à implémenter

Les métriques hétérogènes doivent être ramenées à une échelle unique **sans les faire passer pour
équivalentes**. Approche retenue :

1. **Regrouper par métrique** : les `wau` entre eux, les `mau` entre eux, et ainsi de suite.
2. **Rang percentile intra métrique**, donnant un score de 0 à 100. On compare des `wau` à des `wau`,
   jamais un `wau` à un `mau`.
3. **Facteur de confiance** appliqué au score : 1,0 pour `high`, 0,85 pour `medium`, 0,6 pour `low`,
   afin que les chiffres fragiles ne dominent pas le classement.
4. Le résultat est un `providerReach` compris entre 0 et 100 par éditeur, avec l'origine du chiffre
   affichée au survol.

## 6. Points d'intégration dans le code existant

Tout est déjà structuré pour recevoir cette dimension. Les modifications sont localisées.

### 6.1 `aidm/build_data.py`
1. Charger `provider_volumes.json` s'il existe.
2. Ajouter au dataset un bloc racine `provider_volumes`, copie du fichier. Pas de fusion dans
   `models[]` : la jointure se fait côté app par `creator`.
3. Ajouter dans `meta.sources` une clé `provider_reach`.
4. Retirer le caveat « Les volumes d'utilisateurs revendiqués par fournisseur ne sont pas encore intégrés ».

### 6.2 `app/src/lib/types.ts`
```ts
export interface ProviderVolume {
  creator: string; metric: 'wau'|'mau'|'dau'|'developers'|'paying_seats'|'api_customers'
  value: number; as_of: string; source_url: string
  source_type: string; scope: string; confidence: 'high'|'medium'|'low'; note: string
}
// Dataset : ajouter provider_volumes?: { meta: ..., providers: ProviderVolume[] }
// AdoptionMetric : ajouter 'provider_reach' et 'blend_tokens_reach'
// Config : ajouter reachWeight: number, de 0 à 100, part du reach dans l'axe maturité
```

### 6.3 `app/src/lib/metrics.ts`
1. Nouvelle fonction `buildProviderReach(ds)` renvoyant `Map<creator, {score: number, src: ProviderVolume}>`
   et implémentant la section 5.
2. Dans `ADOPTION_LABELS`, deux entrées : `provider_reach` intitulée « Portée revendiquée de l'éditeur »
   avec l'unité `score`, et `blend_tokens_reach` intitulée « Mixte, part de tokens combinée à la portée
   éditeur », même unité.
3. Dans `adoption()`, deux branches :
   ```ts
   case 'provider_reach': {
     const r = reach.get(m.creator)
     return r ? { value: r.score, source: 'provider' } : { value: null, source: 'none' }
   }
   case 'blend_tokens_reach': {
     // tokens normalisés en log et reach combinés selon cfg.reachWeight
   }
   ```
4. Étendre le type `adoptSource` avec `'provider'`.

### 6.4 `app/src/components/Sidebar.tsx`
1. Dans l'`optgroup` de l'axe adoption, ajouter un groupe « Portée éditeur, déclaratif » avec les deux
   nouvelles métriques.
2. Quand `adoptionMetric` vaut `blend_tokens_reach`, afficher un `Slider` « Poids de la portée éditeur »
   lié à `cfg.reachWeight`.

### 6.5 `app/src/components/Drawer.tsx` et `Matrix.tsx` (tooltip)
1. Nouvelle section « Portée de l'éditeur » : métrique, valeur, date, périmètre, niveau de confiance,
   lien source cliquable.
2. Marquer visuellement les scores `confidence: low`, avec le même traitement que les index estimés :
   cerclage en pointillés et tag « est. ».

### 6.6 `app/src/components/Coverage.tsx`
1. Nouveau bucket « Portée éditeur indisponible » listant les modèles dont le `creator` n'a pas de
   chiffre, avec le compte par éditeur.
2. Ajouter le caveat de périmètre, à savoir que le volume porte sur tous les modèles du fournisseur,
   dans la liste des réserves.

### 6.7 `app/src/components/Table.tsx`
1. Colonne « Portée éditeur ».
2. Champs correspondants dans `toCsv` : `portee_editeur`, `portee_metrique`, `portee_date`,
   `portee_confiance`, `portee_source`.

## 7. Critères de fin de tâche

- [ ] `provider_volumes.json` renseigné pour **toute la priorité 1**, soit 15 éditeurs, ou explicitement
      marqué « aucune donnée publique » avec la recherche documentée.
- [ ] Chaque entrée a une `source_url` qui répond et une `as_of` datée.
- [ ] `build_data.py` regénéré et caveat V1 retiré.
- [ ] Les deux nouvelles métriques d'adoption sélectionnables et fonctionnelles dans l'app.
- [ ] Le drawer affiche la source cliquable et le niveau de confiance.
- [ ] L'onglet Couverture liste les éditeurs sans donnée.
- [ ] L'export CSV contient les colonnes de portée.
- [ ] Un paragraphe de méthode ajouté au README, expliquant que la portée est un indicateur
      **éditeur** et non **modèle**.

## 8. Journal

| Date | Avancement |
|---|---|
| 2026-08-07 | Rédaction de la spécification. Volet écarté de la V1 sur décision utilisateur. Points d'intégration identifiés et figés. |
