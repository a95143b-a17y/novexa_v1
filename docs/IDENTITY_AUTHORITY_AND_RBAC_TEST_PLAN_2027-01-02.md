# NOVEXA — autorité des identités et plan de tests RBAC
Date : 2 janvier 2027
Branche de travail : feat/novexa-profile-security-2027-01

## 1. Source d'autorité par plateforme

### Base44 (application pilote)
- Identité et session : Base44 Auth / entité système `User`.
- Rôle technique de plateforme : `User.role` (`admin` ou `user`). Seul `admin` autorise les opérations d'administration Base44.
- Profil fonctionnel : `ProfilUtilisateur.profil`. Il décrit l'usage choisi par la personne, et ne doit jamais accorder de privilège.
- Habilitation enseignant : `User.enseignant_verifie`, booléen contrôlé par une opération serveur exigeant `User.role === "admin"`.
- Les profils `etablissement` et `universite` ne donnent pas automatiquement des droits de gestion d'établissement ; ceux-ci nécessitent une relation d'établissement vérifiée, qui n'est pas encore implémentée comme source d'autorité commune.

### Next.js / Better Auth (socle distinct)
- Identité et session : Better Auth.
- Rôle de compte : champ `user.role` validé parmi `learner`, `parent`, `teacher`, `institution_admin`, `platform_admin`.
- Le champ Better Auth `role` est `input: false` : il ne doit pas être défini par le formulaire public.
- Attribution et modification des rôles : uniquement par opérations serveur d'administration, avec journalisation ; le rôle `platform_admin` est exclu de l'endpoint de modification ordinaire.
- La table `profiles` est une projection métier de l'identité Better Auth, pas une deuxième autorité indépendante.

### Neon
- Neon héberge la base de données du socle Better Auth/Next.js.
- La branche de production observée ne contient actuellement que les tables Better Auth `user`, `session`, `account`, `verification`.
- Les tables NOVEXA `profiles`, `institutions`, `institution_memberships`, `guardian_links` et les tables pédagogiques ne sont pas présentes sur la branche examinée.
- Les migrations restent non appliquées. Il faut d'abord définir les politiques RLS, la stratégie de synchronisation et le rollback.

### Règle de convergence
Aucune synchronisation Base44 ↔ Better Auth ne doit être réalisée sur la seule égalité d'adresse e-mail. Une liaison future exigera une preuve de contrôle des deux comptes, un identifiant de liaison immuable, un journal d'audit et une procédure de révocation. Jusqu'à cette implémentation, les identités et rôles des deux plateformes restent indépendants.

## 2. Séparation profil / rôle / habilitation

| Donnée | Exemple | Autorité |
|---|---|---|
| Profil fonctionnel | élève, étudiant, parent, enseignant, créateur, établissement, université, professionnel | Préférence utilisateur, modifiable sous contrôle de propriété |
| Rôle de compte Base44 | user / admin | Base44 Auth et administration de l'application |
| Rôle de compte Better Auth | learner / parent / teacher / institution_admin / platform_admin | Better Auth, attribution serveur contrôlée |
| Habilitation enseignant Base44 | enseignant_verifie | Admin Base44 après validation |
| Habilitation enseignant Next | validation à définir explicitement | À implémenter ; ne pas déduire du seul profil |
| Appartenance institutionnelle | membership actif et vérifié | Table de rattachement à implémenter |
| Lien parent-apprenant | lien vérifié et actif | Table guardian_links à implémenter |

Le profil `createur` n'est pas encore un rôle de sécurité dédié. Il ne donne donc pas de permission de publication ou d'administration ; une habilitation de création/publication devra être spécifiée séparément.

## 3. Politique de permissions ajoutée sur la branche GitHub

Nouveau module : `src/lib/role-policy.ts`.

- Les enseignants ont besoin de `teacherVerified === true` pour `assessment:author` et `classroom:manage`.
- Les parents ont besoin d'un lien parent-apprenant vérifié et actif pour `guardian:read:linked`.
- Les administrateurs d'établissement doivent avoir une appartenance active à l'établissement cible pour gérer ses classes, ses apprenants ou son établissement.
- Les administrateurs de plateforme conservent les permissions globales.
- Le module indique explicitement qu'il ne remplace ni l'authentification, ni les contrôles de propriété, ni les vérifications de tenant côté serveur, ni les politiques RLS.

Le module est une politique réutilisable en préparation. Il n'est pas encore branché dans toutes les routes API : les routes existantes doivent être migrées une par une après validation et tests. Ne pas considérer le simple ajout de ce module comme une sécurisation complète de Next.js.

## 4. Tests de politique ajoutés

Fichier : `tests/roles.test.ts`.
Commande : `npm run test:rbac` (Node.js 22+ avec prise en charge du retrait de types TypeScript).

Cas couverts :
1. Un apprenant accède à l'apprentissage, mais pas à l'administration ni à la gestion de classe.
2. Un enseignant non validé ne peut pas créer d'évaluations ni gérer une classe ; un enseignant validé le peut.
3. Un parent sans lien vérifié ne peut pas lire les données d'un apprenant lié.
4. Un administrateur d'établissement ne peut pas gérer un autre établissement.
5. Un administrateur plateforme conserve les permissions globales.

**État des tests :** fichiers de test et script ajoutés, mais la commande `npm run test:rbac` n'a pas encore été exécutée dans un runner du dépôt. Ne pas annoncer ces tests comme réussis avant leur exécution. Le build Base44 ne teste pas le code GitHub/Next.js.

## 5. Modifications Base44 réalisées le 2 janvier 2027

- Retrait de `administrateur` des valeurs de profil proposées par le schéma `ProfilUtilisateur`. Les anciens enregistrements restent des données historiques ; le rôle administrateur reste séparé dans `User.role`.
- Normalisation cohérente des e-mails dans `progressionGroupe`, y compris dans le chemin de secours de recherche des utilisateurs et lors de la mise en correspondance avec les résultats.
- Les restrictions d'accès de la fonction restent : administrateur Base44, propriétaire du groupe ou enseignant rattaché.
- `npm run lint && npm run build` sur Base44 : réussite. Avertissement non bloquant sur la fraîcheur de `caniuse-lite`.

## 6. Prochaines étapes avant toute migration ou convergence

1. Exécuter `npm run test:rbac` et `npm run typecheck` sur la branche.
2. Brancher les contrôles de politique dans les routes serveur Next.js, sans se fier à des attributs fournis par le client.
3. Définir les données de validation enseignant, d'appartenance institutionnelle et de lien parent-apprenant dans un modèle cohérent.
4. Concevoir les politiques RLS pour toutes les tables métier.
5. Tester chaque rôle sur des comptes dédiés dans une branche isolée.
6. Planifier la liaison d'identités Base44/Better Auth avec consentement et preuve de contrôle des comptes.
7. N'appliquer aucune migration sur production, ne pas fusionner de branche et ne pas déployer tant que ces tests ne sont pas validés.

Stripe reste explicitement hors périmètre.
