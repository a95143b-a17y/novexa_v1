# Déploiement et configuration — NOVEXA V1

Dernière vérification : 5 décembre 2026. Les valeurs sensibles ne doivent jamais être copiées dans le dépôt, les journaux ou une conversation.

## 1. Environnements constatés

### Vercel

- Projet : `novexa-v1` (Next.js).
- La dernière version auditée est un déploiement Preview réussi de la branche `feat/france-curriculum-catalog`.
- Le projet indique `live: false` et le dernier déploiement audité n'a pas de cible Production.
- La protection SSO est activée pour les déploiements concernés.
- Des variables Preview sont enregistrées pour `DATABASE_URL`, `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`, `STRIPE_PRICE_LEVEL_2`, `STRIPE_PRICE_LEVEL_3` et `STRIPE_WEBHOOK_SECRET`. Les valeurs sensibles sont masquées et n'ont pas été lues.

Ne pas considérer un déploiement Preview comme une mise en production.

### Neon

Le projet `NOVEXA` possède deux branches inspectées :

- `novexa-preview-auth` : schéma applicatif complet présent, 34 tables.
- `production` : quatre tables Better Auth uniquement (`user`, `session`, `account`, `verification`).

La base Preview contient notamment profils, cours, progression, évaluations, documents, abonnements, événements de facturation et structure du catalogue. La Production ne contient pas encore ce schéma métier. Ne pas pointer l'application Production vers la base Preview et ne pas appliquer les migrations Production sans sauvegarde et validation.

## 2. Variables d'environnement

| Service | Variables | État observé |
|---|---|---|
| URL publique | `NEXT_PUBLIC_APP_URL` | Présente en Preview |
| PostgreSQL | `DATABASE_URL` | Présente en Preview ; valeur masquée |
| Better Auth | `BETTER_AUTH_URL`, `BETTER_AUTH_SECRET` | Présentes en Preview ; secret masqué |
| Stripe TEST | `STRIPE_PRICE_LEVEL_2`, `STRIPE_PRICE_LEVEL_3`, `STRIPE_WEBHOOK_SECRET` | Présentes en Preview |
| Stripe TEST | `STRIPE_SECRET_KEY` | Non observée dans l'inventaire Preview consulté ; à confirmer/configurer |
| E-mail | `RESEND_API_KEY`, `EMAIL_FROM` | Non observées dans l'inventaire Preview consulté |
| Stockage privé | `BLOB_READ_WRITE_TOKEN` | Non observée dans l'inventaire Preview consulté |
| IA | `OPENAI_API_KEY`, `OPENAI_MODEL` | Non observées dans l'inventaire Preview consulté |
| GitHub App ATLAS | `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_INSTALLATION_ID` | Non observées dans l'inventaire Preview consulté |
| Veille planifiée | `CRON_SECRET` | Non observée dans l'inventaire Preview consulté |
| Vidéos | `HEYGEN_API_KEY` | Non observée dans l'inventaire Preview consulté |
| Option IA | `STRIPE_PRICE_AI_ADDON` | À créer après validation fiscale et configuration du produit |

Les valeurs secrètes sont à saisir directement dans Vercel. Ne jamais utiliser un préfixe `NEXT_PUBLIC_` pour une clé privée.

## 3. PostgreSQL et migrations

La branche `novexa-preview-auth` contient déjà les tables applicatives attendues par la version de développement. Les comptages consultés sont : 1 juridiction (France), 1 système éducatif, 9 niveaux ISCED, 6 autorités, 9 sources et zéro programme/version/nœud/matière importé. Les droits de réutilisation des sources restent inconnus.

La branche `production` ne contient que les quatre tables Better Auth. Elle n'est donc pas prête à recevoir le trafic de l'application complète.

Avant toute migration Production :

1. Vérifier la branche et l'environnement ciblés.
2. Effectuer une sauvegarde et confirmer la possibilité de restauration.
3. Tester toutes les migrations dans une branche/base temporaire ou Preview.
4. Vérifier les relations, index, contraintes et parcours applicatifs.
5. Obtenir une validation explicite avant application sur Production.
6. Consigner le commit, les migrations appliquées et le résultat des tests.

Ne jamais exécuter une migration destructive de manière autonome.

## 4. Stripe

Le compte Stripe accessible pendant l'audit est en mode TEST uniquement.

- Deux produits récurrents mensuels sont présents : 7 € TTC et 10 € TTC.
- Les deux prix sont en EUR et leur comportement fiscal est inclusif.
- Un endpoint webhook Preview actif écoute `customer.subscription.created`, `customer.subscription.updated` et `customer.subscription.deleted`.
- Le code vérifie la signature, déduplique les événements et synchronise les abonnements de base.
- L'option IA à 1 € n'a pas encore de produit/prix ni de parcours Checkout.
- La clé secrète Stripe TEST dans Vercel Preview reste à confirmer.
- Aucun paiement LIVE n'a été activé.

Le code doit rester limité à Stripe TEST. Ne jamais remplacer la clé de test par une clé LIVE pour ce projet. Toute facturation réelle nécessite une entité légalement habilitée et une validation par un adulte responsable.

Avant de créer le produit de l'option IA, confirmer le régime de collecte de TVA et la configuration fiscale applicable. Ne pas deviner le code fiscal du produit.

## 5. E-mail, documents et IA

- E-mail : configurer Resend, vérifier le domaine expéditeur, puis tester confirmation d'adresse et récupération de mot de passe.
- Documents : connecter un Blob Store privé, puis vérifier les autorisations d'import, téléchargement et suppression pour chaque utilisateur.
- IA : configurer un fournisseur, des limites de dépenses, des quotas, des journaux sans données sensibles et des tests de qualité.
- ATLAS : utiliser une GitHub App avec permissions minimales et garder la validation humaine avant toute proposition ou publication.
- Vidéos : HeyGen n'est pas encore intégré ; ne pas afficher cette fonction comme opérationnelle.

## 6. Replit et synchronisation GitHub

Le projet Replit « Novexa Data Navigator » est trouvé, mais l'agent Replit a retourné un état « paused » sans compte rendu après la demande de mise à jour. La liaison de ce projet au dépôt GitHub `a95143b-a17y/novexa_v1` n'est pas confirmée. Avant de modifier le code depuis plusieurs environnements, confirmer le dépôt, la branche et le sens de synchronisation pour éviter les divergences.

## 7. Protection et mise en production

Aucune ouverture publique ne doit précéder les tests d'authentification, des rôles, de confidentialité, des fichiers privés, des paiements de test, des sauvegardes/restaurations, de sécurité et d'accessibilité.

Pour les comptes de mineurs, limiter les données collectées, définir les finalités et durées de conservation, protéger les relations parent-apprenant et prévoir les mécanismes d'exercice des droits. Les paiements LIVE et les obligations commerciales/fiscales doivent être pris en charge par une personne adulte et une entité légalement autorisée.
