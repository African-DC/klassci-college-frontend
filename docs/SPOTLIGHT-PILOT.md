# Spotlight 360 — recette et préparation du pilote (#587)

État au lot 54, 5 décembre 2026. Document de préparation, pas une autorisation de mise en production.

## Périmètre MVP

- Navigation, annuaires, aperçu, actions, favoris, intentions et compteurs : droits existants et session tenant, sans mutation directe.
- Enseignants : affectations autorisées ; familles : enfants liés ou élève lui-même.
- Documents : reçus par référence (caisse autorisée ou famille liée), bulletins publiés et raccourcis des certificats/attestations, accès contextuel aux documents administratifs. Aucune indexation du contenu PDF complet. Archives historiques, autres fournisseurs et recherche de contenu restent hors du périmètre livré ; ne pas prétendre qu'ils sont indexés.
- Assistant : interpréteur déterministe en français, sans LLM externe, sans SQL libre. L'IA générative reste conditionnée à la preuve de besoin pilote.
- Application mobile native : après stabilisation du contrat, hors activation de cette PR.

## Preuves disponibles

| Contrôle | Preuve | État |
|---|---|---|
| CI backend | run 47464997145, 2397 réussis, 3 ignorés | Vert sur fd16cf6 |
| CI frontend | SHA 7503b6b, 11 workflows distincts | Vert |
| Intégration deux tenants | run 47466200914, 21 E2E | Vert |
| HTTP | même run, 2100 requêtes réussies, 20 clients, trois passages | 4/7 stables sous 200 ms |
| Nouvelle optimisation | backend 660093249e0ff2dd65864913157f4792b7eace09 | Nouvelle CI requise |

Les vingt clients HTTP utilisent un seul compte synthétique : ce n'est pas une preuve de capacité pour vingt identités réelles. Le P95 agrégé ne remplace pas le contrôle de chaque passage. Les phases de timing sont réservées à APP_ENV=test.

## Portes de validation avant fusion et activation

- [ ] CI complète aux SHA finaux des deux PR, tests MySQL, sécurité, permissions, hygiène et release feeds.
- [ ] Revue indépendante des deux PR par un reviewer habilité ; aucune auto-approbation.
- [ ] Répéter les sept scénarios HTTP à 20 clients, sans retirer de passage ; chaque P95 <= 200 ms. Conserver les rapports de charge et expliquer tout dépassement.
- [ ] Mesurer rappel Top 3 >= 95 % et matricules exacts top 1 sur un corpus identifié, accents, inversions, homonymes, refus RBAC, catégories et archives. Les tests fonctionnels existants ne prouvent pas à eux seuls le rappel global.
- [ ] Mesurer le résultat distant visible <= 700 ms sous profil réseau convenu, menu local < 100 ms, réponse JSON <= 20 Ko ; simuler une connexion mobile faible.
- [ ] Vérifier logs, traces, stockage navigateur, révocation et changement d'identité, sans noms de mineurs, texte de requête ni token dans la télémétrie.
- [ ] Vérifier migrations et sauvegardes par tenant, état du backend, accès aux portails et documents.
- [ ] Définir un contrôle d'activation runtime par tenant, désactivé par défaut et administrable avec audit. Le build-arg NEXT_PUBLIC_SPOTLIGHT_REMOTE_SEARCH est actuellement global : ne pas l'utiliser seul pour activer un pilote sélectif.
- [ ] Confirmer la liste des établissements volontaires (1–2) et les utilisateurs pilotes (5–10). Aucun tenant réel sélectionné à ce stade.

## Recette utilisateur à préparer

Pour chaque utilisateur, exécuter les tâches correspondant à ses droits : trouver un élève par matricule et nom approché, consulter l'aperçu, ouvrir le document autorisé sans génération automatique, sélectionner une classe pour les présences, retrouver une priorité réelle. Tester aussi une demande ambiguë et un accès retiré. Enseignant : classe affectée, appel et notes ; parent/élève : enfant lié ou dossier propre, bulletin/reçu autorisé. Tester les mêmes tâches sur ordinateur et mobile.

Relever seulement un identifiant de tâche, le rôle fonctionnel, résultat réussi/échoué, nombre d'interactions, durée et motif non nominatif. Objectif 90 % de réussite sur les utilisateurs pilotes, 2–3 interactions pour les tâches courantes. Aucun nom réel ni document dans le rapport.

## Séquence d'activation et retour arrière

Après revue et portes de validation : squash backend vers develop, vérifier migration et contrat, puis frontend vers develop. Réépingler la recette intégrée sur develop après fusion backend. Recette staging sur données synthétiques, vérifier flag par tenant, tester rollback, puis autorisation explicite de pilote. Activer uniquement les établissements approuvés et suivre métriques anonymisées.

Arrêt immédiat en cas de fuite inter-tenant, accès non autorisé, erreur systématique ou incident de délivrance ; désactiver le flag du tenant et vérifier que le menu local reste utilisable. Si le contrôle runtime n'existe pas encore, garder le build distant désactivé ; un rebuild global n'est pas un rollback tenant. Ne pas procéder à une activation réelle dans ce lot.

## Décisions encore ouvertes

Le statut documentaire MVP pourra être validé sur ses critères de métadonnées et navigation après revue de la recette, sans assimiler ce statut à un index documentaire complet. Le besoin d'IA générative et la sélection des écoles restent à établir. Le pilote et les objectifs de performance ne sont pas validés par la seule CI verte.

## Lot 55 — fondation de la capacité tenant

Backend 48c22c51a0486ecd17ca14eddaff8f773ea90a94 ajoute `school_settings.spotlight_remote_enabled` (migration 0094, false par défaut) et `GET /auth/me/spotlight` (authentifié, no-store). Une seule fixture synthétique est activée pour vérifier la lecture séparée des deux tenants. Les endpoints de recherche et l'interface ne consomment pas encore ce flag ; le contrôle runtime, sa mutation administrative auditée et le refus serveur restent des portes bloquantes du pilote. Aucun établissement réel activé.

## Lot 56 — contrôle serveur

Backend c9e7152a1551d5138933b5ba8b506983bcbb1bd5 : dépendance commune authentifiée sur 13 routes Spotlight (admin, enseignant, parent, élève, y compris reçu PDF dédié). Lecture fraîche du flag tenant ; pas de cache partagé ; 403 si désactivé, absent ou ambigu. Les routes métier ordinaires ne sont pas concernées. Deux tenants de recette activés, troisième par défaut désactivé ; tests des appels directs et du changement d'en-tête. Il reste à brancher l'interface et l'administration auditée, et à valider la CI. Aucun tenant réel activé.

## Lot 57 — raccordement des palettes

Le build-arg false reste un coupe-circuit global. Quand true, les palettes admin, enseignant et famille interrogent la capacité à l'ouverture, puis toutes les 30 s et au focus/reconnexion. Les lectures distantes exigent une réponse booléenne true explicite ; les données distantes disparaissent pendant les vérifications et en cas d'erreur, les raccourcis locaux restent utilisables. Clé de requête par tenant, compte, rôle et ouverture, signal d'annulation, aucun stockage persistant. La désactivation backend bloque immédiatement les nouvelles requêtes, l'interface détecte le changement lors de sa prochaine vérification ; les requêtes déjà terminées ne peuvent pas être rétroactivement effacées. Recette des quatre portails sur le troisième tenant fictif désactivé. CI et mutation administrative auditée encore nécessaires.

## Lot 58 — gestion administrative

API GET/PATCH `/super-admin/tenants/{slug}/spotlight` : permission dédiée, session JWT du tenant plateforme configuré, cible non système, booléens stricts, état attendu et motif obligatoires. Mise à jour sous verrou de la ligne de configuration et audit obligatoire dans la même transaction (acteur plateforme identifié sans réutiliser son ID comme ID utilisateur du tenant cible). Conflit si état modifié, aucune écriture sur demande identique, rollback si audit échoue. Interface sur la fiche tenant, confirmation explicite, aucun changement sur un tenant réel dans ce lot. CI et revue du contexte plateforme, recette réelle de mutation et audit nécessaires avant activation.

## Lot 59 — recette transactionnelle sur MySQL

`python scripts/spotlight-pilot-recipe.py` est réservé au runner GitHub Actions, APP_ENV=test, API loopback et URL de base synthétique attendue. Le tenant A sert aussi de plateforme pour cette fixture ; B possède un opérateur doté du droit pour tester le refus hors plateforme ; C est la cible. Le script exerce les endpoints réels après les tests Playwright, vérifie les deux écritures d’audit en SQL, puis force un échec d’insertion d’audit par trigger temporaire dans C pour vérifier le rollback. Le trigger est supprimé en finally. La cible termine désactivée, A/B inchangés. Cette recette ne valide pas le paramétrage de la plateforme réelle, qui devra être vérifié en staging avant le pilote. Aucun changement de seuil ni d’activation réelle.

La mesure de pertinence ajoute un corpus fixe de 24 requêtes positives et 6 contrôles négatifs inter-tenant sur les deux tenants activés, avec artefact JSON, hit@3 >=95 %, top1 matricule 100 % et taille <=20 Ko. Les cas sont pré-définis à partir des fixtures, sans optimisation postérieure des requêtes. C’est une mesure synthétique de non-régression, pas une estimation représentative de la pertinence en production. Le corpus pilote élargi demeure requis. Le bootstrap et le générateur d’environnement versionnés ciblent `local` ; vérifier la valeur effective de LOCAL_TENANT_ID avant tout déploiement.

Lot 60 : correction de la fixture opérateur HTTP (example.com au lieu de example.test, rejet 422 avant activation, run 47525681153). Le scénario d’audit et la pertinence n’ont pas encore été exécutés jusqu’au bout. Aucun changement métier.
