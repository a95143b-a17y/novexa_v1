# NOVEXA — Socle runtime NVIDIA

## Statut
Première fondation applicative isolée, en attente de revue et de tests. Elle ne constitue pas encore une intégration NVIDIA active en production.

## Ce qui est ajouté
- Configuration serveur dédiée à NVIDIA.
- Activation explicite via `NVIDIA_ENABLED=true`.
- Adaptateur minimal compatible avec l'API Chat Completions de NVIDIA NIM.
- Validation des messages et paramètres.
- Timeout de 30 secondes.
- Absence de transmission des secrets au navigateur.
- Erreurs amont assainies : le corps d'erreur du fournisseur n'est pas renvoyé au client.
- Exemple de variables d'environnement sans secret.

## Activation contrôlée
L'activation exige simultanément :
1. `NVIDIA_ENABLED=true`.
2. `NVIDIA_API_KEY` configurée dans le gestionnaire de secrets serveur.
3. `NVIDIA_NIM_MODEL` défini à partir d'un modèle réellement autorisé dans le compte et compatible avec l'API.
4. `NVIDIA_NIM_BASE_URL` HTTPS valide (ou HTTP localhost uniquement pour un développement local).

Par défaut, le service est désactivé. Aucun appel réseau NVIDIA n'est effectué par le simple chargement du module.

## Limites
- Aucun endpoint public n'est ajouté dans cette première étape.
- Aucun cours, devoir, évaluation, donnée d'élève ou contenu de conversation n'est envoyé automatiquement à NVIDIA.
- Aucun choix automatique de modèle n'est activé.
- Aucun package NVIDIA, CUDA, TensorRT, TAO, Triton, NIM local, NeMo, Riva, DeepStream, Omniverse, Isaac ou DOCA n'est installé.
- Les fonctionnalités vision, embeddings, vidéo, voix et 3D restent à construire après audit et tests.
- La compatibilité TypeScript/build doit être vérifiée par CI ou environnement de développement avant fusion.

## Prochaines étapes
1. Faire relire et tester le socle par CI.
2. Ajouter une authentification/autorisation explicite avant tout endpoint d'inférence.
3. Définir les quotas, limites de coût et journalisation minimale.
4. Tester avec un compte NVIDIA et un modèle approuvé, sur des données synthétiques.
5. Construire séparément les adaptateurs Vision/Embeddings/Video/Voice/TAO selon les résultats.
