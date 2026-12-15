# NOVEXA — Audit micro ciblé NVIDIA TAO (robots, vision et vidéo)

- Date : 15 décembre 2026
- Dépôt : `a95143b-a17y/novexa_v1`
- Branche documentaire : `docs/nvidia-skills-catalog-audit`
- Périmètre : sélection prioritaire du catalogue NVIDIA TAO ; lecture des instructions `SKILL.md` disponibles pour les compétences listées ci-dessous.
- Statut : audit documentaire préliminaire. Aucun modèle, conteneur, SDK ou service n'a été installé ou exécuté.

## 1. Conclusion exécutive

**TAO est pertinent pour certaines briques de perception et d'analyse multimodale de NOVEXA, mais ne constitue pas un moteur complet de robots enseignants.**

Il peut contribuer à :
- analyser des images et des vidéos ;
- extraire des représentations visuelles et faire de la recherche sémantique ;
- préparer des annotations visuelles et des jeux de données ;
- reconnaître des actions dans des séquences vidéo ;
- effectuer OCR, détection, segmentation, estimation de pose ou profondeur, selon le modèle ;
- entraîner, évaluer et exporter des modèles de vision vers des environnements GPU.

Il ne fournit pas, à lui seul :
- un personnage 3D complet avec squelette/rig et animation expressive ;
- une voix, une conversation pédagogique ou une synchronisation labiale complète ;
- un moteur d'animation temps réel prêt à intégrer dans le navigateur ;
- un système autonome de tutorat pédagogique ;
- une garantie d'identification fiable d'une personne, d'une intention ou d'une fraude.

**Architecture recommandée :** TAO pour la perception et certains modèles visuels spécialisés ; HeyGen pour avatar parlant/voix selon les besoins ; HyperFrames pour composition et animation graphique vidéo ; Higgsfield pour certaines scènes visuelles ; NOVEXA conserve l'orchestration, la pédagogie, les profils, les droits, la modération et l'expérience produit.

## 2. Compétences examinées

Les fichiers `SKILL.md` suivants ont été consultés dans le catalogue installé. Les références secondaires (schémas, recettes, images de conteneur, scripts) restent à auditer avant toute exécution.

| Skill | Fonction documentée | Pertinence NOVEXA | Classement provisoire |
|---|---|---|---|
| `tao-setup` | Préparation de session TAO, découverte des compétences, vérification des prérequis et conventions d'identifiants | Gouvernance et préparation de workflows TAO, pas une fonctionnalité produit | P1 — à conserver avec le banc TAO |
| `tao-launch-workflow` | Porte obligatoire avant toute action avec effets : plateforme, secrets, données, image, préflight, revue et suivi | Important pour empêcher des lancements GPU improvisés | P1 — à conserver avec le banc TAO |
| `tao-artifacts` | Contrats et schémas des bundles, jobs, résultats et statuts | Utile pour une orchestration reproductible si NOVEXA héberge réellement des jobs TAO | P2 — réserve d'architecture |
| `tao-data-io` | Préparation des données, stockage, transfert et vérification de leur accessibilité dans le conteneur | Utile uniquement si NOVEXA lance des traitements sur une infrastructure GPU/TAO | P2 — réserve d'infrastructure |
| `tao-finetune-cosmos-embed` | Embeddings vidéo-texte, recherche vidéo, similarité, déduplication et adaptation LoRA | Recherche dans les vidéos pédagogiques, indexation sémantique et déduplication de médias | P1 — candidat à prototype |
| `tao-finetune-video-clip` | InternVideo2-CLIP : recherche vidéo-texte, classification zéro-shot, embeddings, adaptation et export | Indexation et recherche dans les cours vidéo ; pas un avatar parlant | P1 — candidat à prototype |
| `tao-generate-image-embeddings` | Embeddings d'images avec CLIP/SigLIP ou checkpoint TAO | Recherche d'illustrations, déduplication et indexation de bibliothèques visuelles | P1 — candidat à prototype |
| `tao-generate-image-grounding` | Extraction d'expressions et ancrage de mots/phrases vers des boîtes dans l'image avec un VLM | Annotation de schémas, figures et supports pédagogiques ; dépend d'un endpoint VLM et d'un environnement GPU/container | P2 — prototype ciblé |
| `tao-train-action-recognition` | Classification d'actions temporelles à partir de vidéos (RGB, flux optique ou multi-flux) | Analyse de gestes/événements dans une vidéo ; pertinence limitée pour les robots enseignants 2D/3D | P3 — cas d'usage à justifier |
| `tao-train-centerpose` | Estimation de points-clés et pose 6-DoF d'objets | Robotique/vision spatiale spécialisée ; pas un rig de personnage humain prêt à animer | P3 — réserve |
| `tao-train-grounding-dino` | Détection d'objets à vocabulaire ouvert guidée par texte | Localiser des objets ou éléments dans des images pédagogiques avec des requêtes textuelles | P2 — prototype ciblé |
| `tao-train-ocrnet` | Reconnaissance de texte dans des régions d'image recadrées | OCR spécialisé ; à comparer à des OCR/documents plus adaptés aux pages complètes, tableaux et formules | P2 — benchmark avant choix |

## 3. Ce que cela signifie pour les robots NOVEXA

### 3.1 Robot enseignant parlant

Le robot enseignant réaliste et expressif a besoin de plusieurs couches distinctes :
1. **Identité visuelle** : modèle/illustration du personnage, design constant, vêtements et accessoires.
2. **Animation du personnage** : rig, mouvements, expressions faciales, gestes, transitions et contrôle temporel.
3. **Parole** : texte pédagogique, voix, prononciation et synchronisation labiale.
4. **Intelligence pédagogique** : explication, adaptation au niveau, questions, correction et suivi.
5. **Perception facultative** : analyse d'une image ou d'une vidéo fournie par l'apprenant, dans un cadre explicite et proportionné.

Les compétences TAO auditées portent principalement sur la cinquième couche et sur la préparation de données/modèles. Elles ne remplacent pas les couches 1 à 4.

### 3.2 Usage de TAO possible

- Détecter ou localiser des objets dans une image de cours.
- Générer des annotations structurées pour constituer un dataset visuel.
- Produire des embeddings pour retrouver des médias pédagogiques similaires.
- Indexer des vidéos par leur contenu et retrouver les passages pertinents.
- Étudier une reconnaissance d'actions seulement si NOVEXA développe un cas d'usage vidéo réel et validé.

### 3.3 Limites à respecter

- Une boîte de détection ou un score de modèle n'est pas une preuve d'identité.
- Une classification d'action ne permet pas de déduire avec certitude l'intention ou la compréhension d'un élève.
- Les modèles visuels peuvent se tromper selon l'éclairage, l'angle, la qualité, les langues, les biais des données et les domaines d'entraînement.
- Ne pas transformer ces compétences en surveillance permanente des élèves.
- Pour toute fonction caméra concernant des mineurs : nécessité, proportionnalité, information claire, base légale appropriée, minimisation, durée de conservation limitée, alternative accessible et contrôle humain doivent être étudiés avant conception.

## 4. Prérequis techniques relevés

Les compétences TAO consultées indiquent fréquemment :
- Docker et NVIDIA Container Toolkit ;
- GPU NVIDIA compatible et pilotes/CUDA adaptés à l'image épinglée ;
- images de conteneur TAO précises, dépendantes de la compétence ;
- Python 3.10+ et bibliothèques spécifiques pour certains outils de préparation/validation ;
- accès NGC pour certaines images et parfois Hugging Face pour des poids pré-entraînés ;
- données préparées dans des formats déterminés, chemins visibles depuis le conteneur et espace de stockage persistant ;
- secrets fournis via variables d'environnement ou mécanismes de secrets, jamais intégrés aux fichiers du dépôt.

Le simple fait qu'un skill soit lisible par Codex ne signifie pas que le poste ou le serveur de NOVEXA possède ces prérequis. Le navigateur iPhone de l'utilisateur ne constitue pas une machine d'entraînement GPU.

## 5. Intégration proposée par priorité

### P1 — Prototype de valeur produit
1. `tao-finetune-cosmos-embed` : indexation/recherche vidéo.
2. `tao-finetune-video-clip` : alternative à benchmarker pour la recherche vidéo.
3. `tao-generate-image-embeddings` : recherche et déduplication d'images.

Ne pas retenir les deux modèles vidéo automatiquement : mesurer qualité, latence, coût GPU, licence des poids, contraintes de déploiement et performances sur des contenus éducatifs multilingues.

### P2 — Besoins ciblés
4. `tao-generate-image-grounding` : annotations de figures et d'illustrations.
5. `tao-train-grounding-dino` : détection guidée par texte.
6. `tao-train-ocrnet` : OCR sur régions recadrées, à comparer avec des solutions OCR documentaires complètes.
7. `tao-artifacts`, `tao-data-io`, `tao-launch-workflow` : seulement si un service GPU TAO est réellement opéré.

### P3 — Réserve
8. `tao-train-action-recognition` : cas d'usage explicite requis.
9. `tao-train-centerpose` : cas d'usage robotique/pose d'objet requis.

## 6. Garde-fous d'exécution et de sécurité

Les instructions TAO définissent une porte de contrôle avant les lancements et imposent une revue des plateformes, images, données, accès et ressources. NOVEXA doit reprendre ces principes :
- aucun entraînement, téléchargement lourd, conteneur ou déploiement sans revue préalable et autorisation explicite ;
- aucun secret dans GitHub, les logs, les specs ou les réponses ;
- images et dépendances épinglées et contrôlées ;
- dataset et droits d'utilisation vérifiés ;
- tests sur petit échantillon avant toute montée en charge ;
- métriques de validation indépendantes et seuils d'acceptation ;
- suivi des coûts, quotas, GPU, stockage et durée ;
- journalisation technique minimale, sans collecte inutile de données personnelles ;
- arrêt, reprise et suppression des artefacts documentés.

## 7. Plan de tests non destructifs

Avant toute installation ou exécution :
1. Vérifier la source officielle et le commit/version du skill.
2. Lire les références déclarées par le skill : `skill_info.yaml`, schémas, recettes, modèles et licences.
3. Vérifier les licences des poids, datasets, images de conteneur et dépendances séparément.
4. Vérifier les prérequis GPU/VRAM, pilotes, CUDA, Docker, réseau et stockage.
5. Construire un mini jeu de données non personnel et autorisé.
6. Faire un test d'inférence/embeddings sur quelques éléments, sans entraînement initial.
7. Mesurer qualité, latence, coût, taux d'erreur et comportement multilingue.
8. Comparer à une solution plus simple et moins coûteuse.
9. Documenter les résultats et le rollback avant tout branchement à l'application.

## 8. État d'avancement

| Élément | État |
|---|---|
| Inventaire de 136 compétences dans la documentation | Réalisé précédemment |
| Lecture ciblée des instructions TAO ci-dessus | Réalisée au niveau documentaire |
| Audit exhaustif des 82 compétences TAO | Non réalisé |
| Lecture de toutes les références et scripts des compétences sélectionnées | Non réalisée |
| Vérification des licences des modèles/datasets/poids | À faire |
| Test GPU et benchmark NOVEXA | Non réalisé |
| Installation des skills dans le dépôt Codex `.agents/skills/` | Non réalisée |
| Installation ou exécution de TAO sur une machine GPU | Non réalisée |
| Intégration produit NOVEXA | Non réalisée |

## 9. Décision

Conserver le catalogue TAO complet dans la bibliothèque technique. Préparer progressivement un sous-ensemble P1/P2 dans le dépôt Codex après contrôle des sources, dépendances, licences et fichiers de support. Ne pas installer ni exécuter les 82 compétences TAO en bloc. Ne pas installer DOCA pour l'architecture web actuelle sans matériel BlueField/ConnectX identifié.

**Prochaine étape technique :** audit micro des références et dépendances de Cosmos-Embed, Video-CLIP et embeddings image, puis création d'un premier prototype de recherche sémantique sur un dataset éducatif fictif ou autorisé.
