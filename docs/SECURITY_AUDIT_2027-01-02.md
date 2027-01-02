# NOVEXA — audit de préparation multi-plateforme
Date : 2027-01-02
Périmètre : GitHub, Vercel, Neon, Base44, NVIDIA
Stripe : volontairement exclu de cette phase, sans modification.

## Décisions de sécurité
- Ne pas fusionner automatiquement les branches de fonctionnalités existantes.
- Ne pas appliquer de migration au Neon principal avant validation du modèle de données et de la compatibilité avec l'authentification.
- Ne pas basculer le projet Vercel en production avant validation de l'environnement, des secrets, des URL d'authentification et des parcours de compte.
- Ne pas considérer les services NVIDIA comme connectés tant qu'une intégration authentifiée n'a pas été vérifiée.
- Conserver les changements isolés et réversibles.

## Constat GitHub
- Dépôt de référence : a95143b-a17y/novexa_v1.
- La branche main contient un schéma d'authentification Better Auth avec création de profil et rôles applicatifs.
- La branche feat/auth-completion-dec-2026 est en avance de 146 commits sur main. Elle contient un ensemble large de fonctionnalités, migrations SQL, routes API, abonnements et webhooks. Ce volume impose une revue complète avant toute fusion.
- Une branche isolée feat/novexa-profile-security-2027-01 a été créée pour les travaux de sécurité de cette phase.

## Constat Neon
- Projet de référence : dry-recipe-01247622.
- La branche par défaut est production.
- Les tables actuellement visibles sur cette branche sont account, session, user et verification.
- Aucun snapshot n'était présent lors de l'audit initial.
- Une branche isolée novexa-security-review-2027-01 a été créée depuis production sans compute et sans migration.
- Le schéma de données pédagogique/profils décrit dans le code n'est pas encore présent sur la branche principale Neon observée. Ne pas exécuter les migrations avant revue des dépendances et plan de sauvegarde.

## Constat Vercel
- Projet novexa-v1 relié au dépôt a95143b-a17y/novexa_v1.
- Le projet est configuré en Next.js et n'était pas marqué live au moment de l'audit.
- Les variables d'environnement observées concernent les environnements Preview et certaines branches. Aucune variable de production n'a été confirmée par l'inventaire non déchiffré.
- Plusieurs configurations Preview de branches existent. Vérifier la cohérence des URL, secrets et base de données par branche avant tout déploiement.
- Ne jamais afficher ni exporter les valeurs de secrets dans les journaux d'audit.

## Constat Base44
- Application NOVEXA existante : 6b2c367195b1f275083271b6.
- Les fonctions de messagerie et communauté utilisent des contrôles d'accès serveur avec service-role.
- L'écran de validation des enseignants avait un contrôle d'administration côté interface, mais la lecture et la modification des comptes étaient directement déclenchées par le client.
- Correction réalisée : lecture et validation des enseignants déplacées dans des fonctions serveur protégées par requireUser et une vérification explicite du rôle admin. Les identifiants sont validés et seules les données de validation enseignant sont modifiées.
- Vérification exécutée : npm run lint et npm run build réussis. Avertissement non bloquant : base Browserslist caniuse-lite ancienne.
- Un checkpoint Base44 a été créé après cette correction.

## NVIDIA
- Aucun connecteur NVIDIA direct n'a été confirmé dans l'environnement de travail.
- NVIDIA NIM, NeMo, TAO, Triton, TensorRT et DOCA restent des intégrations à concevoir et valider séparément selon les usages (inférence, entraînement, serving, optimisation, réseau).
- Ne pas déclarer ces composants opérationnels ni déployer de dépendances NVIDIA avant validation du matériel, des licences, des endpoints et des coûts.

## Conditions préalables à une mise en production
1. Établir le modèle de rôles canonique et le mapping Base44 / Better Auth / Neon.
2. Examiner toutes les migrations SQL et leur ordre d'application.
3. Définir les politiques d'accès et les tests multi-comptes, y compris les comptes mineurs.
4. Vérifier les URL d'origine, cookies, sessions, OAuth, email et réinitialisation de mot de passe.
5. Exécuter les tests automatisés et les tests de parcours sur Preview isolé.
6. Valider les variables de production sans exposer leurs valeurs.
7. Réaliser une revue humaine avant fusion, changement de branche Neon ou déploiement public.

## Hors périmètre
- Aucun changement Stripe.
- Aucune migration sur Neon production.
- Aucune modification de secrets Vercel.
- Aucun déploiement public.
- Aucune activation de service NVIDIA.
