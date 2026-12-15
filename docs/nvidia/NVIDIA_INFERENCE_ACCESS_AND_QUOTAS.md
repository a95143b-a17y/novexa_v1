# NOVEXA — Contrat d'accès, quotas et gouvernance pour l'inférence NVIDIA

- Date : 15 décembre 2026
- Périmètre : exigences d'architecture avant toute route d'inférence NVIDIA.
- Référence : socle NIM de la PR #8, durcissement de la PR #10 et revue de la PR #9.
- Statut : spécification technique ; aucune route d'inférence ni migration de base de données n'est créée ici.

## 1. Décision d'architecture

Le client NIM reste une bibliothèque serveur interne. Il ne doit jamais être appelé directement par un navigateur, une application mobile ou un client non fiable.

Toute future route devra appeler une couche applicative qui applique, dans cet ordre :
1. validation de la méthode HTTP et du type de contenu ;
2. authentification de la session côté serveur ;
3. vérification de l'état du compte et de son accès au produit ;
4. autorisation selon le rôle et la ressource ;
5. contrôle du consentement et de la finalité du traitement lorsque nécessaire ;
6. quotas, limites de taille, de fréquence et de coût ;
7. validation stricte du payload ;
8. appel du fournisseur ;
9. normalisation de la réponse ;
10. journalisation minimale et métriques de consommation.

Aucune route publique ne doit pouvoir choisir librement le modèle, le fournisseur, l'URL de destination ou les paramètres techniques sensibles.

## 2. Matrice d'autorisation provisoire

Les rôles existants dans la configuration Better Auth sont : learner, parent, teacher, institution_admin et platform_admin. La présence d'un rôle ne donne pas automatiquement accès à toutes les données ou fonctionnalités.

| Rôle | Usage autorisable | Limites |
|---|---|---|
| learner | Fonction pédagogique explicitement disponible dans son compte | Uniquement ses propres contenus et ressources partagées |
| parent | Fonctions de suivi explicitement prévues et liées à un enfant autorisé | Pas d'accès implicite aux conversations privées ou données non nécessaires |
| teacher | Fonctions pédagogiques dans les classes et groupes autorisés | Pas d'accès transversal aux comptes ou établissements |
| institution_admin | Administration des ressources de son établissement | Périmètre strictement limité à son établissement |
| platform_admin | Administration technique exceptionnelle | Accès justifié, journalisé et soumis au moindre privilège |

Les droits effectifs doivent être vérifiés côté serveur et au niveau de chaque ressource. Ne jamais faire confiance à un rôle ou à un identifiant fourni dans le corps de la requête.

## 3. Quotas et maîtrise des coûts

Les plafonds chiffrés doivent être décidés après mesure des modèles, prix, limites fournisseur et besoins pédagogiques. Aucun quota arbitraire ne doit être présenté comme validé.

Le mécanisme doit prévoir :
- limite par compte et par période ;
- limite par établissement lorsque le contrat le prévoit ;
- limite de requêtes simultanées ;
- plafond de tokens d'entrée et de sortie ;
- plafond de taille de contenu ;
- budget global fournisseur et seuil d'alerte ;
- coupe-circuit global et par modèle ;
- refus contrôlé lorsque le budget ou quota est atteint ;
- protection contre les répétitions, boucles et abus ;
- compteur de consommation idempotent lorsque des retries sont possibles.

Les compteurs doivent être atomiques et cohérents entre instances. Une simple variable mémoire ou un compteur local à un processus ne constitue pas un contrôle de production.

## 4. Données et confidentialité

Les contenus d'apprentissage, devoirs, copies, conversations et fichiers d'élèves ne doivent pas être transmis par défaut à un fournisseur externe.

Avant activation :
- définir précisément les finalités et catégories de données ;
- minimiser ou pseudonymiser les données lorsque possible ;
- documenter le fournisseur, les sous-traitants, la région et les conditions de conservation ;
- vérifier les paramètres de rétention et d'entraînement du fournisseur ;
- fournir une information claire et les contrôles requis ;
- prévoir une alternative pédagogique si le fournisseur est indisponible ;
- établir une durée de conservation et une procédure de suppression ;
- traiter les données de mineurs avec des garanties adaptées ;
- ne jamais envoyer de données sensibles dans les logs applicatifs.

Aucun contenu réel d'élève ne doit être utilisé pour les premiers tests. Utiliser uniquement des données synthétiques ou autorisées.

## 5. Journalisation et observabilité

Journaliser uniquement les métadonnées nécessaires :
- identifiant de corrélation aléatoire ;
- fournisseur et identifiant de modèle configuré ;
- catégorie de fonctionnalité ;
- durée, statut, consommation estimée et code d'erreur ;
- identifiant de compte pseudonymisé si nécessaire à la facturation/limitation.

Ne pas journaliser :
- clés API, headers d'autorisation, cookies ou tokens ;
- prompts, réponses, pièces jointes ou copies d'élèves ;
- informations personnelles non nécessaires ;
- corps d'erreur bruts du fournisseur.

Prévoir des alertes sur les erreurs, dépassements de budget, volumes anormaux et désactivations du coupe-circuit.

## 6. Contrat d'erreur

Les erreurs publiques doivent être stables, courtes et non sensibles. Codes applicatifs proposés :
- AUTH_REQUIRED
- ACCESS_DENIED
- FEATURE_DISABLED
- QUOTA_EXCEEDED
- REQUEST_TOO_LARGE
- INVALID_REQUEST
- PROVIDER_UNAVAILABLE
- PROVIDER_TIMEOUT
- PROVIDER_INVALID_RESPONSE
- INTERNAL_ERROR

Ne jamais renvoyer les diagnostics bruts, la stack trace ou le corps de réponse fournisseur au client.

## 7. Critères d'acceptation avant une route d'inférence

- [ ] Session Better Auth vérifiée côté serveur.
- [ ] Autorisation par rôle et ressource vérifiée.
- [ ] Contrôle d'accès multi-tenant testé.
- [ ] Quotas atomiques et limites de coût implémentés.
- [ ] Coupe-circuit testé.
- [ ] Schémas de requête et de réponse validés.
- [ ] Aucun secret dans les réponses, logs ou bundles client.
- [ ] Données synthétiques uniquement pour les tests initiaux.
- [ ] Conditions fournisseur et traitement des données documentés.
- [ ] Tests d'abus, de concurrence, de timeout et de reprise exécutés.
- [ ] Alternative fonctionnelle en cas d'indisponibilité.

## 8. Dépendances et étapes ultérieures

Cette spécification ne suffit pas à autoriser l'activation. Les PR de mise en œuvre devront être séparées :
1. adaptateur de session et autorisation utilisant les interfaces réelles du projet ;
2. service de quotas et budget avec stockage atomique adapté ;
3. route de statut non sensible ;
4. route d'inférence limitée, uniquement après revue ;
5. tests d'intégration et tests de charge contrôlés.

Avant ces travaux, les interfaces de session, schémas de base de données, règles multi-tenant et mécanismes de facturation doivent être vérifiés dans le dépôt. Aucune migration ni donnée de production n'est modifiée par ce document.
