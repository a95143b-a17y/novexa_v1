# État réel d'implémentation NOVEXA

Dernière vérification des services : 5 décembre 2026. Ce document distingue le code présent, les services connectés et les parcours effectivement validés. Un déploiement réussi ne prouve pas qu'une fonction métier fonctionne de bout en bout.

## 1. Code et dépôt

- Application Next.js 16, React 19 et TypeScript.
- Pages publiques : accueil, inscription, connexion, abonnements et catalogue pédagogique.
- Interface responsive et personnalisation de l'apparence avec plus de 50 réglages.
- Better Auth auto-hébergé dans l'application, avec tables `user`, `session`, `account` et `verification`.
- Espaces apprenant et enseignant initiaux, cours, progression par leçon et premier quiz à choix unique.
- Console d'administration et première infrastructure d'agents consultatifs/ATLAS.
- Modèle de données du catalogue international, sources institutionnelles françaises et niveaux ISCED.
- Routes Stripe de Checkout, portail client et webhook en mode TEST uniquement.
- Routes de gestion des préférences et de documents privés.

Dépôt : `a95143b-a17y/novexa_v1`.
Branche de travail : `feat/france-curriculum-catalog`.
PR n°1 : ouverte en brouillon, non fusionnée dans `main`.
Commit audité : `198c323c72881d82b26f35f92c1caf62ef50642f`.
Les contrôles GitHub Actions et le contrôle Vercel du commit audité sont terminés avec succès.

## 2. Replit

Le projet Replit « Novexa Data Navigator » est présent dans le compte. Une demande de reprise et d'amélioration a été envoyée à son agent, mais son état de retour est « paused » avec une réponse vide. Aucune synchronisation de ce projet avec le dépôt GitHub ci-dessus n'a pu être confirmée et aucun nouveau commit Replit n'a été vérifié. Ne pas considérer Replit comme la source de vérité tant que le lien GitHub et la branche synchronisée ne sont pas confirmés.

## 3. Vercel

- Projet Next.js `novexa-v1` trouvé.
- Le dernier déploiement audité est `READY` et provient de la branche `feat/france-curriculum-catalog`.
- Il s'agit d'un déploiement Preview : `target` est nul et le projet indique `live: false`.
- La protection SSO est activée pour les déploiements concernés.
- Des variables Preview sont présentes pour l'origine de l'application, Better Auth, PostgreSQL et les deux Price IDs Stripe. Les valeurs sensibles n'ont pas été lues.
- Aucune mise en production ni activation de domaine public n'a été effectuée pendant cet audit.

URL de l'aperçu audité : https://novexa-v1-j6mr5i393-a95143b-3867.vercel.app

## 4. Neon / PostgreSQL

Projet Neon : `NOVEXA`.

Deux branches ont été inspectées :

- `novexa-preview-auth` : 34 tables applicatives et d'authentification.
- `production` : seulement les quatre tables Better Auth `user`, `session`, `account` et `verification`. Le schéma métier complet n'y est pas présent.

Comptages en lecture seule sur `novexa-preview-auth` :

| Donnée | Nombre |
|---|---:|
| Juridictions | 1 |
| Systèmes éducatifs | 1 |
| Niveaux ISCED | 9 |
| Autorités | 6 |
| Sources institutionnelles | 9 |
| Programmes (curricula) | 0 |
| Versions de programmes | 0 |
| Nœuds pédagogiques | 0 |
| Matières importées | 0 |
| Abonnements | 0 |
| Événements de facturation | 0 |

La seule juridiction recensée est la France. Les neuf sources sont des références institutionnelles ; leurs droits de réutilisation sont encore indiqués comme inconnus. Leur référencement ne signifie pas que les programmes ont été importés ou validés. Le catalogue mondial n'est donc pas constitué.

Les tables applicatives sont présentes sur la branche Preview, mais la branche Production n'a pas reçu le schéma métier. Aucune migration Production n'a été exécutée.

## 5. Stripe

Le compte Stripe disponible dans cette connexion est en mode TEST (`livemode=false`).

Éléments vérifiés :

- Produit et prix récurrent mensuel de 7 € TTC : présents en mode test.
- Produit et prix récurrent mensuel de 10 € TTC : présents en mode test.
- Les deux prix sont en EUR, mensuels et avec comportement fiscal inclusif.
- Un webhook Preview est actif et écoute `customer.subscription.created`, `customer.subscription.updated` et `customer.subscription.deleted`.
- Le code vérifie la signature du webhook, enregistre les événements de manière idempotente et synchronise les abonnements associés à un utilisateur.

Limites :

- Aucun prix de 1 € pour l'option IA n'existe encore.
- Le code de Checkout n'accepte actuellement que les deux formules de base `level_2` et `level_3`.
- Les parcours Checkout, renouvellement, annulation et portail client n'ont pas été validés de bout en bout par un paiement de test dans cette vérification.
- La variable Preview `STRIPE_SECRET_KEY` n'apparaissait pas dans l'inventaire consulté ; sa configuration côté Vercel reste à confirmer.
- Aucun compte ou paiement en mode LIVE n'a été activé.

Aucun paiement réel ne doit être activé avant qu'une personne adulte et une entité légalement autorisée puissent prendre en charge l'activité, la fiscalité et les obligations associées.

## 6. Fonctions encore incomplètes

- Option IA à 1 €/mois : produit/prix Stripe, sélection au Checkout, stockage de l'option et droits d'accès à développer.
- Robots enseignants : système complet par matière à construire. Tous doivent conserver la même importance, la même qualité et les mêmes capacités, avec seulement des variations individuelles mineures.
- Robot NOVA expressif, robot collector et robot récupérateur/partageur : fonctionnalités et comportements complets à livrer.
- Catalogue français détaillé puis couverture mondiale : collecte, versionnage, droits de réutilisation et validation humaine encore nécessaires.
- E-mail transactionnel : Resend et expéditeur vérifié non présents dans l'inventaire Preview consulté.
- Stockage privé : Blob Store et `BLOB_READ_WRITE_TOKEN` à configurer et tester.
- IA : `OPENAI_API_KEY`, plafonds de coûts, quotas et évaluations à configurer.
- ATLAS/GitHub : GitHub App et permissions à configurer avant toute automatisation de PR.
- Vidéos HeyGen : intégration non livrée.
- Parcours parent, établissement, examens blancs, planning avancé et intégrations ENT/Pronote : incomplets ou non validés.

## 7. Garde-fous

- Ne jamais afficher ni journaliser des secrets.
- Ne pas fusionner automatiquement les propositions ATLAS.
- Ne pas exécuter de migration destructive ou de migration Production sans sauvegarde, test Preview et validation explicite.
- Ne pas activer les paiements LIVE ni présenter des fonctions non livrées comme disponibles.
- Protéger les données des mineurs, les documents privés et les rôles d'administration.
- Ne pas inventer de programmes nationaux : une donnée incomplète doit rester marquée comme telle.
