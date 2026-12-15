# NOVEXA — Programme d'intégration NVIDIA global

- Date de cadrage : 15 décembre 2026
- Dépôt : a95143b-a17y/novexa_v1
- Branche : docs/nvidia-skills-catalog-audit
- Statut : cadrage et préparation documentaire autorisés ; intégrations logicielles, infrastructure et production soumises à audits et tests dédiés.
- Références internes : NVIDIA_SKILLS_INVENTORY.md ; NVIDIA_TAO_AUDIT_ROBOTS_VISION_VIDEO.md

## 1. Décision de programme

NOVEXA adopte NVIDIA comme écosystème technologique potentiel pour les traitements IA nécessitant calcul accéléré, vision, vidéo, modèles spécialisés, simulation et déploiement GPU.

L'objectif est de conserver l'ensemble du catalogue NVIDIA identifié (136 compétences au dernier inventaire) et d'intégrer progressivement toutes les briques qui présentent une valeur démontrée pour NOVEXA.

Cette décision ne signifie pas :
- installer automatiquement toutes les compétences ou tous les SDK ;
- déployer des services GPU inutilisés ;
- télécharger tous les modèles et jeux de données ;
- ajouter des dépendances matérielles à l'application web sans justification ;
- activer une surveillance caméra des élèves ;
- remplacer les composants existants sans benchmark ni plan de retour arrière.

## 2. Architecture cible par domaines

| Domaine NVIDIA | Rôle potentiel dans NOVEXA | Priorité indicative | Condition d'intégration |
|---|---|---|---|
| NVIDIA Agent Skills / Core | Instructions spécialisées pour Codex et documentation technique | P0 | Lire chaque SKILL.md, dépendances, licence et compatibilité |
| TAO Toolkit | Adaptation, évaluation et déploiement de modèles de vision | P1/P2 | Cas d'usage, données autorisées, GPU et licences |
| CUDA | Calcul accéléré pour traitements compatibles | P2 | GPU compatible, versions pilotes/runtime, mesure de bénéfice |
| TensorRT | Optimisation et inférence de modèles sur GPU NVIDIA | P2 | Modèle exportable, benchmark qualité/latence, serveur GPU |
| Triton Inference Server | Service d'inférence multi-modèles | P2 | Charge réelle, observabilité, sécurité, coût et autoscaling |
| NVIDIA NIM | Microservices d'inférence packagés | P2 | Modèle/licence, quotas, coûts, disponibilité et sécurité |
| NeMo | Modèles génératifs, adaptation et pipelines de données/évaluation | P2 | Gouvernance des données, GPU, benchmark et politique de modèle |
| Riva | Voix, reconnaissance/synthèse vocale selon langues et modèles | P2 | Benchmark multilingue, latence, droits de voix et protection des mineurs |
| DeepStream | Pipelines vidéo et analyse de flux | P3 | Seulement si un traitement vidéo continu est justifié ; pas de surveillance par défaut |
| Omniverse / OpenUSD | Scènes 3D, assets, simulation et pipelines de contenu | P2 | Besoin 3D confirmé, licences et compatibilité du pipeline graphique |
| Isaac Sim / Isaac | Simulation et robotique physique | P3 | Uniquement si NOVEXA développe des robots physiques ou une simulation robotique |
| Jetson / JetPack | Exécution embarquée sur appareils NVIDIA | P3 | Matériel Jetson réel et besoin edge identifié |
| RAPIDS / cuDF | Analytique de données accélérée GPU | P3 | Volumes et benchmarks justifiant le GPU par rapport à CPU/SQL |
| DOCA / BlueField / ConnectX | Offload réseau, stockage, sécurité et data center | P4 | Matériel BlueField/ConnectX compatible et architecture adaptée |
| HyperFrames / HeyGen / Higgsfield | Vidéo, avatar parlant et composition de contenus | Interopérabilité | Outils complémentaires, pas des composants NVIDIA ; contrats et coûts distincts |

Les priorités sont des hypothèses de planification, non une validation technique ou commerciale.

## 3. Architecture fonctionnelle NOVEXA

### 3.1 NOVEXA AI Orchestrator
- Registre des capacités et modèles disponibles.
- Routage par matière, niveau, langue, tâche, latence, coût et qualité.
- Sélection d'un modèle local, d'un service NVIDIA ou d'un fournisseur externe selon les contraintes.
- Fallback, quotas, limites de coût, timeouts, reprises et circuit breaker.
- Évaluation continue et versionnement des modèles.
- Pas de dépendance à un seul fournisseur.

### 3.2 NOVEXA Vision & Document Intelligence
- OCR et extraction de texte.
- Analyse de figures, schémas, tableaux et images pédagogiques.
- Détection et ancrage spatial d'éléments.
- Embeddings et recherche sémantique dans les médias.
- Contrôles de qualité, provenance et droits des documents.
- Traitement à la demande ; aucune collecte caméra permanente.

### 3.3 NOVEXA Video Studio
- Indexation et recherche dans les cours vidéo.
- Transcription, sous-titres, segmentation et chapitrage.
- Création de scènes et supports pédagogiques.
- Génération d'avatar parlant via fournisseur approprié.
- Composition et export via HyperFrames ou pipeline équivalent.
- Contrôle qualité, coût, stockage, droits et suppression.

### 3.4 NOVEXA 3D & Robot Studio
- Bibliothèque de personnages/robots avec identité visuelle cohérente.
- Modèles 3D, rigs, expressions, gestes et animation.
- Pipeline de création d'assets et scènes.
- Simulation uniquement si un besoin physique/robotique est confirmé.
- Les compétences TAO de perception ne sont pas assimilées à un moteur de rig ou d'animation de personnage.

### 3.5 NOVEXA Voice
- TTS et ASR selon langue, qualité, latence et coût.
- Prononciation des noms, formules, langues et contenus scolaires.
- Choix de voix et droits d'utilisation.
- Consentement et protection contre l'imitation non autorisée d'une voix.
- Alternative texte systématiquement disponible.

### 3.6 NOVEXA ModelOps
- Registre modèles, versions, poids, licences et cartes modèles.
- Tests de sécurité, qualité, biais et robustesse.
- Benchmarks reproductibles.
- Déploiement progressif, canary, rollback.
- Monitoring coûts/latence/disponibilité et retrait d'un modèle défectueux.

## 4. Règles d'intégration des compétences NVIDIA

Pour chaque compétence du catalogue :
1. Confirmer le nom et la provenance dans le catalogue officiel.
2. Lire l'intégralité du SKILL.md.
3. Lire les références internes explicitement requises.
4. Identifier les scripts et commandes, et les effets de bord possibles.
5. Établir OS, CPU, GPU, VRAM, pilotes, CUDA, Docker, réseau et stockage requis.
6. Identifier les secrets, tokens, comptes et permissions nécessaires.
7. Vérifier séparément les licences du skill, du code, des modèles, des poids, des datasets et des conteneurs.
8. Définir le cas d'usage NOVEXA, le propriétaire technique et les critères de succès.
9. Classer : installer dans Codex / conserver en bibliothèque / tester sur banc GPU / matériel indisponible / non pertinent / interdit.
10. Préparer un test non destructif, une mesure de coût et un rollback.

Ne pas installer un skill dans `.agents/skills/` tant que ses instructions et dépendances n'ont pas été examinées. Ne pas exécuter des scripts issus d'un skill sans lecture et revue préalable.

## 5. Règles de sécurité, confidentialité et mineurs

- Minimisation des données, chiffrement, contrôle d'accès et rétention limitée.
- Aucun contenu de conversation ou donnée scolaire personnelle envoyé à un service externe sans base appropriée, information et contrôle des accès.
- Jeux de test synthétiques ou autorisés par défaut.
- Pas de reconnaissance faciale, d'inférence d'émotions, de suivi du regard ou de surveillance continue des élèves par défaut.
- Les signaux techniques d'une évaluation ne sont jamais une preuve certaine de fraude ; décision et recours avec contrôle humain.
- Pas de décision disciplinaire ou de sanction automatique sur la seule sortie d'un modèle.
- Alternatives accessibles aux fonctions vocales, vidéo et caméra.
- Secrets uniquement dans un gestionnaire adapté, jamais dans le dépôt Git.

## 6. Déploiement par étapes

### Phase A — Inventaire et audit
- Confirmer les 136 compétences et leurs descriptions.
- Lire tous les SKILL.md pertinents et auditer les autres catégories.
- Construire une matrice de compatibilité Codex et prérequis.
- Relever les licences, références, scripts et dépendances.

### Phase B — Préparation Codex
- Créer un dossier de compétences projet `.agents/skills/` uniquement pour les skills approuvés.
- Garder l'inventaire complet dans `docs/nvidia/`.
- Ajouter des règles de sécurité et d'approbation avant exécution.
- Vérifier que Codex détecte les skills lorsqu'il ouvre le dépôt ; le dépôt seul ne prouve pas une installation dans un runtime Codex distant.

### Phase C — Prototypes hors production
- Prototype recherche d'images/vidéos avec embeddings.
- Prototype OCR et compréhension de documents.
- Prototype inférence GPU d'un modèle visuel.
- Prototype voix/vidéo si les benchmarks et licences sont acceptables.
- Mesurer qualité, latence, coût et comportement multilingue.

### Phase D — Intégration applicative
- Concevoir des API internes derrière une interface fournisseur neutre.
- Authentification service-à-service, quotas, validation des entrées, limites de taille.
- Jobs asynchrones et files d'attente pour traitements lourds.
- Stockage sécurisé des artefacts et suppression contrôlée.
- Tests, observabilité, rate limits, retries et rollback.

### Phase E — Production
- Seulement après tests, revue de sécurité, validation des coûts et autorisation distincte.
- Aucun changement automatique de Neon Production, Stripe LIVE ou Vercel Production dans le cadre du présent cadrage.

## 7. Contraintes actuelles connues

- NOVEXA est une application web Next.js avec Vercel et Neon ; cela ne fournit pas automatiquement un GPU NVIDIA.
- Les compétences TAO/DOCA ne sont pas des services hébergés automatiquement par Codex.
- Les compétences NVIDIA Core, TAO et DOCA de l'inventaire doivent être auditées sur leurs fichiers sources et versions officielles.
- DOCA est à conserver en réserve tant qu'aucun BlueField/ConnectX n'est identifié.
- Les modèles locaux et les conteneurs peuvent nécessiter des ressources, licences, identifiants NGC/Hugging Face et coûts.
- Le runtime Codex n'est pas directement pilotable depuis les outils GitHub disponibles dans cette conversation ; des fichiers de projet peuvent être préparés sur GitHub, mais cela ne confirme pas une installation ou un chargement effectif dans Codex.

## 8. Livrables attendus

1. Inventaire consolidé NVIDIA.
2. Audit micro des 136 compétences, avec preuves de lecture et niveau de confiance.
3. Matrice compatibilité / prérequis / licences / coûts.
4. Liste approuvée des skills à placer dans `.agents/skills/`.
5. Architecture NVIDIA de NOVEXA et diagrammes de flux.
6. Spécifications des services Vision, Video, Voice, 3D, ModelOps et AI Orchestrator.
7. Prototypes isolés et rapports de benchmark.
8. Plan d'intégration applicative, tests et rollback.
9. Registre des éléments non applicables et des dépendances matérielles.

## 9. État de ce livrable

Ce document formalise la décision d'intégration globale. Il ne signifie pas que les domaines NVIDIA listés sont installés, testés ou opérationnels. Les audits et prototypes doivent produire des preuves avant toute intégration au produit.
