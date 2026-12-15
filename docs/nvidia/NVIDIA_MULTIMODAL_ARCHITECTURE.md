# NOVEXA — Architecture cible des capacités NVIDIA multimodales

- Date : 15 décembre 2026
- Source de cadrage : inventaire interne de 136 compétences (1 NVIDIA Core, 82 TAO, 53 DOCA).
- Référence : `NVIDIA_SKILLS_INVENTORY.md` et audit ciblé TAO.
- Statut : architecture et ordre de travail ; aucune compétence n'est installée et aucun modèle n'est téléchargé ou exécuté.

## 1. Principe

NVIDIA n'est pas un produit unique ni un moteur complet de robots enseignants. Les composants doivent être intégrés par capacité, derrière des interfaces indépendantes, et uniquement après vérification des versions, API, licences, ressources matérielles et coûts.

NOVEXA conserve :
- l'expérience utilisateur et les interfaces ;
- l'orchestration des fournisseurs ;
- la pédagogie, les profils et les droits ;
- la sécurité, la modération et la confidentialité ;
- la gestion des abonnements et quotas ;
- le stockage des contenus et métadonnées.

Les composants NVIDIA ne reçoivent que les tâches explicitement autorisées.

## 2. Matrice des domaines

| Domaine | Technologies/compétences à examiner | Usage potentiel NOVEXA | Priorité |
|---|---|---|---|
| Inférence LLM | NVIDIA NIM | Explications, génération, correction via une API serveur | P0 — socle déjà ouvert |
| Embeddings texte/image | NIM, TAO image embeddings, CLIP/SigLIP | Recherche sémantique de ressources et médias | P1 |
| Vision-language | VLM via NIM, grounding TAO | Compréhension de schémas et images pédagogiques | P1 |
| OCR/document | OCR et document understanding | Extraction de texte depuis supports fournis | P1 |
| Recherche vidéo | Cosmos-Embed, Video-CLIP | Indexation et recherche de passages vidéo | P1 |
| Analyse vidéo | TAO action recognition et autres modèles ciblés | Analyse d'événements explicitement demandés | P2 |
| Perception robotique | détection, segmentation, pose, profondeur | Perception dans des simulations ou démonstrations | P2 |
| Voix/parole | services vocaux NVIDIA à évaluer | Transcription ou synthèse si qualité/langues/coût validés | P2 |
| Entraînement et optimisation | TAO, TensorRT | Adapter et déployer certains modèles spécialisés | P2/P3 |
| Simulation 3D | Omniverse/OpenUSD/Isaac | Prototypage de scènes et robots virtuels | P3 |
| Infrastructure accélérée | Triton, Dynamo | Serving GPU à échelle mesurée | P3 |
| Réseau et DPU | DOCA, BlueField, ConnectX | Offload et réseau spécialisé | P4 — matériel requis |

Les priorités sont des priorités de recherche, pas une décision d'achat, d'installation ou de déploiement.

## 3. Architecture en couches

### Couche A — Interface fournisseur

Contrats internes indépendants :
- `TextGenerationProvider`
- `EmbeddingProvider`
- `VisionProvider`
- `DocumentExtractionProvider`
- `VideoIndexingProvider`
- `SpeechProvider`

Chaque adaptateur doit exposer un contrat de données typé, des limites, des erreurs normalisées, une politique de timeout et une métrique de coût.

### Couche B — Orchestration NOVEXA

Le routeur sélectionne une capacité uniquement selon :
- fonctionnalité demandée ;
- disponibilité et autorisation du fournisseur ;
- langue et format requis ;
- limites de coût et de latence ;
- politique de données ;
- fallback autorisé.

Le navigateur ne choisit jamais directement un endpoint fournisseur ni une clé.

### Couche C — Données et stockage

Séparer :
- fichiers originaux ;
- texte extrait ;
- embeddings ;
- index et métadonnées ;
- résultats de traitement ;
- journaux techniques.

Les données d'élèves ne sont pas réutilisées pour entraîner un modèle fournisseur. Les index doivent respecter les droits d'accès du contenu source.

### Couche D — Expérience robot enseignant

Le robot enseignant nécessite plusieurs systèmes indépendants :
1. personnage, identité visuelle et rig ;
2. animation et expressions ;
3. synthèse vocale et synchronisation labiale ;
4. dialogue et orchestration pédagogique ;
5. perception facultative, sur demande et avec information claire.

TAO peut contribuer à la perception et aux modèles visuels ; il ne remplace pas l'animation de personnage, la voix, la conversation ou la pédagogie.

## 4. Découpage en PR futures

| Lot | PR de mise en œuvre à préparer après les prérequis | Condition d'ouverture |
|---|---|---|
| Sécurité NIM | tests, hardening, accès, quotas, observabilité | CI et revue des PR #9–#11 |
| Statut fournisseur | statut non sensible et diagnostic interne | contrat d'accès validé |
| Embeddings | adaptateur, stockage et recherche vectorielle | modèle, dimensions, licence et coût confirmés |
| Vision | entrée image, limites, sortie structurée | modèle et politique de données confirmés |
| OCR | extraction et normalisation documentaire | benchmark sur pages, tableaux et langues |
| Vidéo | ingestion, découpage, indexation et recherche | modèle, stockage, coût et latence mesurés |
| Voix | transcription/synthèse et gestion de consentement | langues, qualité, rétention et coût vérifiés |
| TAO | jobs de préparation/évaluation contrôlés | audit des skills, GPU et licences |
| Triton | serving de modèles dédiés | charge mesurée et infrastructure GPU disponible |
| Omniverse/Isaac | prototype de simulation 3D | cas d'usage et matériel justifiés |
| DOCA | intégration réseau spécialisée | matériel BlueField/ConnectX disponible |

Ne pas créer de route applicative pour une capacité dont le contrat, le modèle et les conditions d'exploitation ne sont pas vérifiés.

## 5. Règles d'installation des 136 compétences

Chaque compétence doit passer une fiche d'évaluation individuelle :
- version et source officielle ;
- instructions complètes et scripts référencés ;
- dépendances et licences ;
- OS, CPU, GPU, VRAM, CUDA, Docker et réseau ;
- secrets et permissions nécessaires ;
- données entrantes et sortantes ;
- effets de bord possibles ;
- coût de stockage, calcul et fournisseur ;
- pertinence NOVEXA ;
- test non destructif et procédure de rollback.

Décision finale par compétence : installer, conserver en réserve ou exclure avec justification. Une description de catalogue ne suffit pas à autoriser l'installation.

## 6. Garde-fous pour les apprenants

- Aucune caméra ou analyse vidéo permanente.
- Aucun score de modèle utilisé seul pour conclure à l'identité, l'intention, la fraude ou la compréhension d'un élève.
- Traitement explicite, proportionné, informé et désactivable.
- Alternative sans vision/vidéo lorsque la fonction n'est pas nécessaire.
- Données synthétiques pour le développement et les tests.
- Contrôle humain pour toute décision ayant un effet sur un apprenant.

## 7. Décision et critères de sortie

Le premier lot à terminer reste le socle NIM : hardening, tests, CI, authentification, quotas et contrôle des coûts. Les capacités multimodales ne doivent être ouvertes qu'après validation du socle et audit spécifique de chaque modèle.

Ce document n'atteste aucune compatibilité, licence, performance ou disponibilité commerciale. Ces éléments devront être vérifiés au moment de chaque PR de mise en œuvre.
