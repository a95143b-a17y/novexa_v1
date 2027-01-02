# NOVEXA — alignement des rôles et permissions
Date : 2 janvier 2027
Périmètre : audit de conception et recommandations, sans migration ni fusion.

## 1. Constat inter-plateformes

Les trois couches actuellement observées n'utilisent pas le même vocabulaire de rôles :

| Couche | Rôles / attributs observés | Usage |
|---|---|---|
| Base44 | `admin`, `user` | Rôle technique de l'application Base44 |
| Base44 `ProfilUtilisateur.profil` | `eleve`, `etudiant`, `parent`, `enseignant`, `createur`, `etablissement`, `universite`, `professionnel` | Type de profil déclaré par l'utilisateur ; ne doit pas accorder à lui seul des privilèges |
| Base44 `User.enseignant_verifie` | booléen | Autorisation métier distincte, modifiable uniquement par un admin via les règles de champ |
| GitHub / Next.js / Better Auth | `learner`, `parent`, `teacher`, `institution_admin`, `platform_admin` | Rôles de compte et contrôles de l'application Next.js |
| Neon production | tables `account`, `session`, `user`, `verification` uniquement | Schéma Better Auth actuellement visible ; les tables métier de la migration NOVEXA ne sont pas présentes sur cette branche |

**Conclusion :** Base44, Next.js/Better Auth et Neon ne sont pas encore un système d'identité unifié. Ne pas convertir automatiquement `admin` en `platform_admin`, ni `enseignant` en `teacher`. Le profil décrit un usage ; le rôle attribue des permissions ; la validation enseignant est une habilitation métier supplémentaire.

## 2. Modèle cible proposé

Conserver trois concepts indépendants :

1. **Rôle de compte** : privilèges de sécurité attribués par une autorité de confiance, jamais choisis dans le formulaire de profil.
2. **Profil utilisateur** : préférences et catégorie d'usage (élève, parent, enseignant, établissement, etc.).
3. **Habilitations** : validations et liens vérifiés (enseignant validé, rattachement à un établissement, lien parent-enfant).

### Correspondance contrôlée

| Rôle cible | Capacités de principe | Attribution |
|---|---|---|
| `learner` | Apprentissage, évaluations et progression personnelle | Par défaut |
| `parent` | Profil personnel et consultation des apprenants liés après vérification | Attribution contrôlée + lien validé |
| `teacher` | Création/gestion de cours et classes selon rattachement | Après validation de l'enseignant |
| `institution_admin` | Gestion de son établissement et de ses membres | Attribution par un admin autorisé |
| `platform_admin` | Administration globale | Attribution hors libre-service, procédure renforcée |

Le profil `enseignant` ne confère pas automatiquement le rôle `teacher`. La validation `enseignant_verifie` est une condition d'habilitation. Les rôles d'établissement et d'université doivent être reliés à une institution vérifiée et à des permissions limitées à cette institution.

## 3. Contrôles déjà observés dans Base44

- Les server functions utilisent `requireUser` et vérifient explicitement `context.user.role === "admin"` avant d'accéder au service role dans les fonctions d'administration des enseignants.
- Le champ `User.enseignant_verifie` possède une règle de mise à jour réservée au rôle `admin`.
- `ProfilUtilisateur` est lisible/modifiable par son propriétaire et par l'admin ; la création est propriétaire.
- `Groupe` limite la lecture au propriétaire, aux membres, aux enseignants et aux admins ; les mises à jour/suppressions sont limitées au propriétaire et à l'admin.
- `Conversation`, `Message`, `Discussion` et `ReponseDiscussion` ont des règles RLS restrictives. Les opérations métier qui les utilisent passent par des fonctions serveur utilisant le service role ; elles doivent donc rester strictement contrôlées par authentification, appartenance et habilitation côté serveur.
- Correction appliquée le 2 janvier 2027 dans `src/lib/etablissement-fns.js` : normalisation trim/lowercase des adresses utilisées pour vérifier l'appartenance des enseignants et des membres d'un groupe. Cela évite les refus dus à des différences de casse ou espaces, sans élargir les rôles autorisés.

## 4. Incohérences et blocages à traiter avant convergence

1. **Vocabulaire de rôles divergent** : Base44 `admin/user` et Better Auth `learner/parent/teacher/institution_admin/platform_admin` ne sont pas interchangeables.
2. **Neon non migré** : la branche de production observée ne contient pas `profiles`, `institutions`, `institution_memberships`, `guardian_links` ni les tables pédagogiques de `0001_initial.sql`. La migration `0002_auth_profile_links.sql` dépend de `profiles` et des tables Better Auth.
3. **RLS PostgreSQL** : la migration initiale signale elle-même que des politiques RLS et des contrôles institutionnels doivent être ajoutés avant usage réel. Ne pas activer les tables métier sans ce travail.
4. **Rôle administrateur** : les rôles `platform_admin` doivent être attribués par une procédure contrôlée et auditable, jamais par un champ modifiable par l'utilisateur.
5. **Habilitation enseignant** : la validation doit être cohérente entre Base44 et la future couche Better Auth ; ne pas synchroniser automatiquement tant que l'identité commune et la source d'autorité ne sont pas définies.

## 5. Ordre d'implémentation recommandé

1. Valider le vocabulaire canonique des rôles et les règles de délégation.
2. Définir la source d'autorité de chaque donnée : rôle de compte, profil, validation enseignant, appartenance institutionnelle, lien parent-enfant.
3. Définir un identifiant d'utilisateur stable et un mécanisme de liaison entre les comptes Base44 et Better Auth ; aucune liaison par simple correspondance d'email non vérifiée.
4. Ajouter et tester les contrôles serveur sur chaque action sensible, avec tests positifs et négatifs par rôle.
5. Concevoir les politiques RLS PostgreSQL pour chaque table métier, puis les tester sur une branche Neon isolée.
6. Seulement après validation, préparer une migration contrôlée et une stratégie de retour arrière.
7. Étudier ensuite la convergence Base44 / Next.js / Neon. Aucune fusion ou bascule de production dans cette étape.

## 6. Tests d'acceptation obligatoires

- Visiteur anonyme : refus des fonctions privées.
- Utilisateur standard : accès à son profil et à ses données propres, refus des fonctions d'administration.
- Profil `enseignant` non validé : refus des fonctions réservées aux enseignants validés.
- Enseignant validé : accès limité aux cours/classes qui lui sont rattachés.
- Admin institutionnel : accès limité à son établissement.
- Admin plateforme : actions globales selon permissions explicites et journalisation.
- Utilisateur d'un autre établissement : aucun accès aux données d'une institution non liée.
- Parent : accès uniquement aux apprenants liés et vérifiés.
- Toute tentative de modifier son propre rôle ou ses habilitations depuis le client est refusée.

## 7. Périmètre de cette livraison

Cette note documente le modèle et les blocages. Elle ne modifie ni les schémas SQL, ni les politiques RLS, ni les rôles des utilisateurs, ni les données. Elle ne déclenche aucun déploiement. Stripe reste hors périmètre.
