# Feuille de route NOVEXA

Mise à jour : 5 décembre 2026. Une case cochée signifie que du code ou une structure existe ; elle ne prouve pas que le parcours complet est opérationnel.

## Phase 0 — Socle et synchronisation

- [x] Application Next.js / TypeScript initialisée.
- [x] Dépôt GitHub et branche de développement.
- [x] Pull Request n°1 ouverte en brouillon ; contrôles CI et aperçu Vercel réussis sur le commit audité.
- [ ] Confirmer que le projet Replit « Novexa Data Navigator » est relié au dépôt GitHub et à la bonne branche.
- [ ] Établir une seule source de vérité entre Replit, GitHub et Vercel.

## Phase 1 — Identité, données et fichiers

- [x] Better Auth intégré dans le code.
- [x] Schéma applicatif présent sur la branche Neon Preview.
- [x] Tables de profils, préférences, documents et facturation présentes sur Preview.
- [ ] Tester inscription, connexion, déconnexion, vérification d'adresse, récupération de mot de passe et sessions de bout en bout.
- [ ] Configurer un expéditeur e-mail vérifié et valider les courriels.
- [ ] Configurer un Blob Store privé et tester les autorisations de fichiers.
- [ ] Tester les rôles, les relations parent-apprenant et les contrôles d'accès.
- [ ] Préparer et tester séparément les migrations Production après sauvegarde ; la branche Production ne contient actuellement que les quatre tables Better Auth.

## Phase 2 — Cœur pédagogique

- [x] Tableau de bord apprenant initial.
- [x] Consultation de cours publiés et progression par leçon.
- [x] Premier quiz à choix unique avec correction côté serveur.
- [x] Espace enseignant initial pour cours et évaluations.
- [ ] Questions à formats multiples, réponses libres et barèmes partiels.
- [ ] Examens blancs chronométrés, notation et rapports.
- [ ] Planning adaptatif, modifiable et synchronisé.
- [ ] Espaces parent, enseignant et établissement complets.
- [ ] Tests fonctionnels et permissions sur toutes les opérations de données.

## Phase 3 — Catalogue éducatif national et mondial

- [x] Modèle des juridictions, systèmes éducatifs, niveaux ISCED, domaines ISCED-F, matières et parcours.
- [x] Neuf niveaux ISCED et registre initial de sources françaises.
- [ ] Importer et vérifier les programmes français par niveau, voie, matière, spécialité et année d'application.
- [ ] Vérifier les droits de réutilisation et la provenance de chaque source.
- [ ] Étendre le catalogue aux juridictions et systèmes éducatifs mondiaux.
- [ ] Afficher la couverture réelle, la dernière vérification et les éléments manquants par pays.
- [ ] Ne fusionner des matières que lorsque leur identité est démontrée à 100 %.
- [ ] Garder les pays incomplets ouverts et clairement signalés.

État de départ constaté sur Preview : une juridiction (France), un système éducatif, neuf niveaux, six autorités et neuf sources ; aucun programme, version, nœud ou matière importé.

## Phase 4 — IA, robots et vidéos

- [x] Première console d'agents consultatifs et infrastructure ATLAS.
- [ ] Configurer le fournisseur IA, les modèles, quotas, limites de dépenses et journaux.
- [ ] Finaliser NOVA comme assistant central expressif.
- [ ] Construire un robot professeur par matière.
- [ ] Garantir une égalité stricte de qualité, d'importance, de capacités et de visibilité entre tous les robots enseignants ; seules de petites différences individuelles sont autorisées.
- [ ] Construire le robot collector et le robot récupérateur/partageur.
- [ ] Ajouter les contenus pédagogiques vérifiés, l'évaluation de qualité et les protections contre les réponses inventées.
- [ ] Configurer ATLAS avec validation humaine obligatoire avant toute PR ou publication.
- [ ] Livrer le flux vidéo HeyGen avec stockage privé, sous-titres et contrôles de coût.

## Phase 5 — Intégrations et collaboration

- [ ] Étudier les API officielles et les autorisations disponibles pour Pronote et les ENT.
- [ ] Ne jamais demander ni réutiliser les mots de passe d'autres services scolaires.
- [ ] Ajouter les connecteurs documentés et autorisés.
- [ ] Terminer les espaces établissements, classes et groupes.

## Phase 6 — Abonnements et lancement

- [x] Supprimer la formule gratuite du parcours tarifaire.
- [x] Conserver deux formules payantes : 7 € TTC/mois et 10 € TTC/mois.
- [x] Créer les deux produits/prix correspondants dans Stripe TEST.
- [x] Créer un webhook Preview Stripe TEST pour les événements de cycle de vie des abonnements.
- [ ] Configurer et vérifier la clé secrète Stripe TEST dans Vercel Preview.
- [ ] Effectuer des tests de bout en bout Checkout, webhooks, renouvellement, annulation et portail client.
- [ ] Créer le produit/prix de l'option IA à 1 € TTC/mois après validation de la configuration fiscale.
- [ ] Ajouter la sélection de l'option IA au Checkout et son état dans la base de données.
- [ ] Vérifier les factures, la TVA et les obligations applicables avec une entité adulte légalement habilitée.
- [ ] Réaliser les audits de sécurité, confidentialité, accessibilité et protection des mineurs.
- [ ] Tester sauvegarde/restauration, charge, incidents et export/suppression des données.
- [ ] Préparer un lancement restreint avant toute ouverture générale.

## Ordre de travail recommandé

1. Confirmer la synchronisation Replit ↔ GitHub et figer la branche de référence.
2. Terminer l'authentification et les tests sur la base Preview.
3. Configurer e-mail et stockage privé.
4. Finaliser l'intégration Stripe TEST et l'option IA à 1 €.
5. Compléter le pilote France et la collecte officielle des programmes.
6. Construire les robots enseignants à égalité et les robots spécialisés NOVA/collector/partageur.
7. Faire passer les tests fonctionnels, sécurité et accessibilité.
8. Ne préparer la Production qu'après sauvegarde, migration validée et validation légale par une personne adulte ou une entité autorisée.

Aucune ouverture publique ni facturation réelle ne doit être déclenchée tant que ces contrôles ne sont pas terminés.
