# NOVEXA — Revue de sécurité du socle NVIDIA NIM

- Date : 15 décembre 2026
- Dépôt : `a95143b-a17y/novexa_v1`
- Branche de travail : `audit/nvidia-nim-security-review`
- Base : `feat/nvidia-foundation`
- Périmètre : revue statique de `src/lib/nvidia/config.ts`, `src/lib/nvidia/client.ts` et de la configuration associée.
- Statut : revue documentaire ; aucun test d'exécution, appel NVIDIA ou audit externe n'a été effectué.

## 1. Décision

Le socle NIM est une première fondation isolée, pas un service prêt pour la production. La présente PR consigne les contrôles à terminer avant toute exposition applicative ou activation réelle.

Aucun secret, endpoint d'inférence, accès élève, compte NVIDIA, environnement de production ou infrastructure n'est modifié par cette revue.

## 2. Contrôles déjà présents

| Contrôle | Constat statique |
|---|---|
| Activation explicite | `NVIDIA_ENABLED=true` requis |
| Secret API | Lu côté serveur depuis `NVIDIA_API_KEY` |
| Modèle | Configuration explicite via `NVIDIA_NIM_MODEL` |
| URL par défaut | Endpoint NVIDIA NIM officiel |
| Transport | HTTPS exigé, HTTP limité à localhost/127.0.0.1 |
| Entrées | Rôles, nombre de messages et tailles contrôlés |
| Paramètres | Température et nombre maximal de tokens bornés |
| Timeout | 30 secondes |
| Erreurs HTTP amont | Corps de réponse non retransmis |
| Exposition produit | Aucun endpoint public d'inférence ajouté |

Ces éléments sont observés dans le code ; ils ne constituent pas une preuve de sécurité dynamique.

## 3. Points à traiter avant activation

### SEC-NIM-01 — Destination réseau configurable

**Observation :** toute URL HTTPS syntaxiquement valide est actuellement acceptée par `NVIDIA_NIM_BASE_URL`.

**Risque à examiner :** une configuration incorrecte ou compromise pourrait envoyer la clé API à un hôte autre que le fournisseur attendu.

**Mesure attendue :**
- définir une politique de destinations autorisées ;
- conserver le endpoint NVIDIA officiel comme valeur par défaut ;
- documenter explicitement le cas des déploiements NIM privés ;
- refuser les schémas, hôtes et redirections non autorisés ;
- tester les URL invalides, les hôtes inattendus et les redirections.

**Priorité : P0 avant activation réelle.**

### SEC-NIM-02 — Isolation serveur explicite

**Observation :** les modules sont documentés comme serveur uniquement, mais ne déclarent pas explicitement une garde d'import serveur.

**Mesure attendue :**
- ajouter une protection serveur adaptée à Next.js ;
- vérifier qu'aucun composant client ne peut importer ces modules ;
- contrôler le bundle client et les sorties de build ;
- ne jamais exposer la clé, l'URL privée ou les détails internes de configuration.

**Priorité : P0 avant intégration à l'interface.**

### SEC-NIM-03 — Erreurs réseau et réponses malformées

**Observation :** les erreurs HTTP sont assainies, mais les exceptions de transport, timeouts et erreurs de décodage JSON doivent être examinés séparément.

**Mesure attendue :**
- convertir les erreurs réseau et timeout en codes d'erreur internes stables ;
- traiter les réponses JSON invalides et les structures inattendues ;
- ne pas transmettre au navigateur les corps d'erreur, traces, headers ou secrets du fournisseur ;
- distinguer proprement service désactivé, configuration absente, timeout, erreur amont et réponse invalide.

**Priorité : P0 avant exposition applicative.**

### SEC-NIM-04 — Tests automatisés

**Observation :** aucun test NVIDIA automatisé n'est fourni dans la fondation actuelle.

**Cas minimaux à couvrir :**
1. fournisseur désactivé : aucun appel réseau ;
2. configuration incomplète ;
3. clé et modèle présents avec configuration valide ;
4. URL non autorisée ;
5. liste de messages vide ou trop longue ;
6. rôle et contenu invalides ;
7. température et nombre de tokens hors limites ;
8. réponse HTTP en erreur ;
9. timeout et erreur réseau ;
10. JSON invalide ou réponse sans contenu ;
11. vérification qu'aucun secret n'apparaît dans les erreurs publiques.

Les tests doivent utiliser un transport simulé et des données synthétiques ; aucun vrai secret ni appel facturé ne doit être nécessaire.

**Priorité : P0 avant fusion du socle.**

### SEC-NIM-05 — Autorisation, quotas et coût

**Observation :** aucun endpoint d'inférence n'existe encore ; les contrôles d'accès, quotas et budgets restent donc à définir.

**Mesure attendue avant toute route :**
- authentification et autorisation côté serveur ;
- contrôle du rôle et des droits d'accès ;
- quotas par utilisateur et par période ;
- plafond de tokens et budget fournisseur ;
- limitation de débit et protection contre les appels répétés ;
- journalisation minimale sans contenu pédagogique ni secret ;
- circuit breaker et stratégie de désactivation rapide.

**Priorité : P0 avant création d'un endpoint d'inférence.**

### SEC-NIM-06 — Données pédagogiques et mineurs

Aucun contenu d'élève ne doit être transmis automatiquement à NVIDIA.

Avant tout traitement de données réelles :
- définir les données strictement nécessaires ;
- informer les utilisateurs et définir le cadre juridique applicable ;
- vérifier les conditions de conservation et de traitement du fournisseur ;
- privilégier les données synthétiques pour le développement ;
- conserver une alternative lorsque le service externe est indisponible ;
- prévoir les mécanismes de suppression et de contrôle d'accès.

**Priorité : P0 avant données réelles.**

## 4. Ordre d'exécution recommandé

| Étape | Livrable | Dépendance |
|---|---|---|
| 1 | Destination réseau et garde serveur | Socle PR #8 |
| 2 | Normalisation des erreurs et validations runtime | Étape 1 |
| 3 | Tests automatisés sans réseau réel | Étapes 1–2 |
| 4 | Autorisation, quotas et budget | Avant toute route |
| 5 | Endpoint de statut non sensible | Contrôles serveur |
| 6 | Endpoint d'inférence contrôlé | Revue et validation de toutes les étapes précédentes |
| 7 | Test NVIDIA sur données synthétiques | Compte et modèle autorisés |

## 5. Conditions de sortie de revue

La revue sera considérée comme terminée uniquement lorsque :
- les destinations réseau sont encadrées et testées ;
- l'isolation serveur est vérifiée ;
- les erreurs réseau sont normalisées ;
- les tests automatisés passent ;
- les secrets sont absents des bundles et réponses publiques ;
- les autorisations, quotas et limites de coût sont définis avant l'inférence ;
- les limites relatives aux données pédagogiques sont documentées.

## 6. État de cette PR

Cette PR est volontairement documentaire. Elle ne prétend pas corriger les points recensés et ne doit pas être interprétée comme une certification de sécurité.

- [x] Revue statique initiale du client NIM et de sa configuration.
- [x] Identification des contrôles déjà présents.
- [x] Formalisation des risques et mesures attendues.
- [ ] Correctifs de sécurité implémentés.
- [ ] Tests automatisés exécutés.
- [ ] Revue technique indépendante.
- [ ] Autorisation d'activation en production.

**Étape suivante :** une PR de durcissement du client NVIDIA NIM, séparée de cette revue, puis une PR dédiée aux tests automatisés.
