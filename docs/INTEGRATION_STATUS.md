# NOVEXA — état des intégrations externes

Dernière vérification : 15 décembre 2026. Ce document décrit uniquement les connexions et états effectivement observés. Une connexion de compte ne signifie pas qu'une intégration applicative est installée.

## Source de vérité

- **GitHub** : dépôt canonique `a95143b-a17y/novexa_v1`.
- **Branche d'intégration existante** : `integration/catalogue-billing-reconciliation`, commit audité `57546d6f6da3042705f094936e6f655120e9fe12`.
- **Nouvelle branche de travail** : `feat/revision-sheets-community`, créée depuis le commit d'intégration.
- Ne pas développer des copies concurrentes du même produit dans plusieurs constructeurs. Toute contribution secondaire doit être rapatriée et revue dans le dépôt canonique.

## Répartition des responsabilités

| Service | Rôle prévu pour NOVEXA | État observé |
| --- | --- | --- |
| GitHub | Code source, historique, branches, revues et CI | Connecté ; PR d'intégration n°4 ouverte ; nouvelle branche de fonctionnalités créée |
| Vercel | Hébergement Next.js et aperçus Preview | Projet `novexa-v1` connecté ; dernier déploiement Preview `READY` ; aucun environnement Production actif |
| Neon | PostgreSQL, branches Preview/Production et données métier | Projet `NOVEXA` connecté ; branches `production` et `novexa-preview-auth` prêtes ; migrations métier présentes sur Preview uniquement |
| Stripe | Abonnements Avancé/Expert et option AI MIX | Compte accessible en mode TEST uniquement ; aucun paiement LIVE |
| Resend | E-mails de vérification, récupération, notifications et messages transactionnels | Compte connecté ; aucun domaine d'envoi ni webhook trouvé ; aucun e-mail de production ne doit être envoyé |
| Replit | Environnement secondaire de prototypage et d'édition | Aucun projet NOVEXA retourné par la liste des applications accessibles ; synchronisation du dépôt et de la branche non vérifiée |
| Railway | Exécution de tâches de fond durables, workers et traitements asynchrones si nécessaire | Compte connecté, mais aucun projet/workspace retourné ; aucune infrastructure créée |
| Base44 | Prototype isolé ou expérimentation d'agents/écrans | Aucune application existante retournée ; ne pas créer une seconde application canonique |
| HeyGen | Vidéos pédagogiques, avatar narrateur et présentations de robots | Compte connecté, formule Free ; quota vidéo restant observé à 0/3, quota Video Agent 3/3 et un quota de création de digital twin. Aucun média généré |
| Higgsfield | Création des visuels de marque, robots, animations et médias promotionnels | Compte connecté ; aucun média généré ni coût engagé dans cette étape |

## Architecture cible

1. GitHub conserve le code source et les migrations.
2. Vercel sert l'application Next.js et les déploiements Preview.
3. Neon héberge PostgreSQL ; chaque changement de schéma est d'abord vérifié sur Preview.
4. Stripe gère uniquement les abonnements, en mode TEST tant que les obligations juridiques, fiscales et techniques ne sont pas validées.
5. Resend gère les e-mails transactionnels après vérification d'un domaine, configuration DNS et ajout des secrets côté serveur.
6. Railway peut héberger un worker durable pour les générations de fiches, tâches de collecte, reprises sur erreur et modération asynchrone. Son usage dépend d'un projet explicite et d'un budget validé ; il ne remplace pas Vercel.
7. Replit peut servir d'environnement de travail secondaire seulement après confirmation de l'application exacte, du dépôt GitHub et de la branche synchronisée.
8. Base44 reste facultatif pour un prototype distinct ; il ne doit pas devenir une seconde base de données ou une seconde version officielle de NOVEXA.
9. HeyGen et Higgsfield fournissent des médias exportables ; ils ne sont pas des moteurs d'exécution des robots pédagogiques.

## Fiches de révision et NOVEXA COMMUNITY

La migration `0010_revision_sheets_community.sql` ajoute, sur le papier, les structures suivantes :
- tâches de génération idempotentes, état de reprise et instantanés de sources/préférences ;
- fiches rattachées à un apprenant, un cours, une leçon et éventuellement une tentative d'évaluation ;
- provenance IA/humaine, statut de vérification, version et chemin de PDF privé ;
- publications privées, restreintes ou publiques, en attente de modération par défaut ;
- commentaires, réactions, favoris, signalements et abonnements aux créateurs.

La migration est enregistrée dans GitHub mais **n'a pas été appliquée à Neon**. Les API, les workers, le rendu PDF, les contrôles de visibilité et les interfaces correspondantes restent à construire et à tester.

## Conditions d'activation

- Ne jamais afficher de secrets ni lire des valeurs d'environnement sensibles pendant un audit.
- Ne pas lancer de migration sur la branche Neon Production.
- Ne pas activer Stripe LIVE.
- Ne pas envoyer de vrais e-mails tant que le domaine Resend n'est pas vérifié et que les modèles ne sont pas validés.
- Ne pas créer de projet Railway ou Base44 payant sans validation du périmètre et des coûts.
- Ne pas générer de vidéos, avatars ou lots d'images payants sans brief média et validation du coût.
- Les données d'élèves mineurs doivent rester privées par défaut ; la communauté doit utiliser un pseudonyme et un dispositif de signalement/modération.
- Une fiche générée par IA doit être marquée comme assistée par IA et vérifiée contre les documents pédagogiques réellement fournis.
