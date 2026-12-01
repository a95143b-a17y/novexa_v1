# Préparation au déploiement — NOVEXA

Ce document décrit les prérequis à satisfaire avant d'activer l'authentification réelle. Il ne remplace ni la vérification de la base PostgreSQL ni les tests de sécurité.

## État connu lors de la création de ce document

Le projet Vercel `novexa-v1` possède un déploiement Preview compilé avec succès. La configuration Preview contrôlée contenait les variables d'URL et le secret Better Auth, mais pas `DATABASE_URL`, `RESEND_API_KEY` ni `EMAIL_FROM`.

En conséquence :
- la compilation du site ne prouve pas que PostgreSQL est accessible ;
- l'inscription et la connexion ne doivent pas être considérées comme opérationnelles ;
- l'envoi des e-mails de vérification et de réinitialisation n'est pas activable ;
- aucune migration ne doit être lancée avant l'inventaire réel du schéma Neon.

## Variables Vercel à configurer

Définir les variables séparément pour Preview et Production, selon les environnements réellement utilisés :

| Variable | Requise pour | Valeur |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | URL publique de l'application | URL HTTPS du domaine de l'environnement |
| `BETTER_AUTH_URL` | Better Auth | Même origine que l'application |
| `BETTER_AUTH_SECRET` | Sessions et signatures | Secret aléatoire robuste d'au moins 32 caractères |
| `DATABASE_URL` | PostgreSQL / Better Auth | Chaîne de connexion Neon adaptée à l'environnement |
| `RESEND_API_KEY` | E-mails transactionnels | Clé API Resend, conservée côté serveur |
| `EMAIL_FROM` | E-mails transactionnels | Adresse expéditrice vérifiée dans Resend |

Ne jamais placer de secrets dans une variable `NEXT_PUBLIC_*), dans le dépôt Git, dans un ticket ou dans une capture d'écran. Ne pas réutiliser une base de test comme base de production.

Les identifiants sociaux, Stripe, Blob et les clés de fournisseurs IA sont facultatifs tant que les fonctionnalités correspondantes ne sont pas activées.

## Ordre de migration PostgreSQL

L'ordre documenté dans le dépôt est impératif :

1. Examiner l'état actuel de la base et effectuer une sauvegarde vérifiable.
2. Appliquer `database/migrations/0001_initial.sql`.
3. Créer les tables Better Auth selon la configuration et la version réellement installée.
4. Appliquer `database/migrations/0002_auth_profile_links.sql`.
5. Appliquer ensuite, dans l'ordre numérique, les migrations `0003` à `0009`.
6. Contrôler les tables, colonnes, index, clés étrangères et contraintes après chaque étape.

Ne pas rejouer une migration déjà appliquée sans avoir vérifié son caractère idempotent et son état réel. Ne pas supprimer ni recréer des tables pour résoudre un écart de schéma.

## Contrôles avant ouverture de l'authentification

- Vérifier que l'application utilise la base prévue pour l'environnement courant.
- Vérifier la synchronisation entre les utilisateurs Better Auth et `profiles`.
- Vérifier les politiques PostgreSQL RLS sur toutes les données liées à un utilisateur.
- Vérifier les contrôles de rôles et d'appartenance aux établissements côté serveur.
- Tester inscription, vérification d'adresse, connexion, déconnexion et réinitialisation du mot de passe.
- Vérifier qu'un utilisateur ne peut pas lire ou modifier les données d'un autre utilisateur.
- Vérifier les sauvegardes et une restauration de test.
- Confirmer que les erreurs de configuration renvoient un état indisponible explicite, sans exposer de secrets.

## Règle de mise en production

Un build Vercel réussi est uniquement un contrôle de compilation. La mise en production de l'authentification exige une base inspectée, des migrations validées, les variables configurées dans le bon environnement et des tests d'accès réussis. La Pull Request doit rester non fusionnée jusqu'à validation de ces contrôles.
