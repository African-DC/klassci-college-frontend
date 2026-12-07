# Spotlight 360 — recette et préparation du pilote (#587)

État au lot 60, 5 décembre 2026. Document de préparation, pas une autorisation de mise en production. Les lots historiques ci-dessous restent des traces, pas le dernier état des portes.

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
- [ ] Valider la recette transactionnelle du contrôle runtime par tenant (implémentation et tests initiaux verts au lot 58 ; recette réelle MySQL en attente). Le build-arg NEXT_PUBLIC_SPOTLIGHT_REMOTE_SEARCH reste le coupe-circuit global, pas un mécanisme d'activation sélective.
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

## Lot 60 — revue documentaire et diagnostic de latence

Validation technique du périmètre documentaire MVP, limitée aux capacités ci-dessous. Sources : backend `2214e9d`, CI 47520342764 (2430 réussis, 3 ignorés), frontend `82612a7`, E2E 47525681153 (27 réussis avant l'échec du nouveau login de recette).

| Fonction | Preuve vérifiée | Limite |
|---|---|---|
| Reçus administratifs | `tests/test_receipt_spotlight.py` : caisse propre, droit global, reçu annulé et accès PDF ; E2E recherche/aperçu isolés | Pas d'indexation du texte PDF |
| Reçus familles | `tests/test_family_spotlight.py` et E2E family receipts : enfant lié/soi-même, PDF 200 ou 404, clic explicite, no-store | Pas de notes internes de caisse |
| Bulletins publiés | `tests/test_family_spotlight.py` et `tests/routers/test_bulletin_portal_download.py` : publication et possession ; E2E student bulletin filter : identifiant arbitraire sans PDF | Pas de recherche plein texte ni de preuve E2E de téléchargement d'un bulletin publié dans cette fixture |
| Certificats/attestations parents | `tests/test_family_spotlight.py` : inscription courante validée, enfant lié et absent des résultats d'une autre famille ; E2E parent document search : pas de PDF ni de lien secret | Le raccourci ne garantit pas la délivrance ; E2E peut ne pas contenir d'inscription courante validée |
| Documents administratifs | `DocumentsTab.test.tsx` : droits séparés, état inconnu et rafraîchissement ; E2E Spotlight opens authorized student document tab : onglet mobile, aucun PDF automatique | Délivrance et retenue gérées par les flux existants |
| Retenue / dérogation | `tests/test_document_release.py` : retenue, motif obligatoire, direction et audit | Ne pas présenter un raccourci comme un document délivré |

Conclusion : recherche/navigation documentaire MVP validée techniquement pour ce périmètre ; la recette utilisateur réelle, les pièces jointes et archives hors périmètre, et la recherche intégrale PDF ne sont pas validées. Les certificats/attestations sont des raccourcis parent/administration ; ne pas prétendre qu'un fournisseur de certificats élève existe. Aucun élargissement de droits.

Dernier benchmark complet, 47520367141 : 2100 HTTP réussis. Le tableau compare les P95 agrégés des phases (ils ne s'additionnent pas, les percentiles peuvent porter sur des requêtes différentes).

| Scénario | HTTP ms | Handler ms | Hors handler ms | P95 des trois passages ms |
|---|---:|---:|---:|---|
| Préfixe fréquent | 182,86 | 38,75 | 152,23 | 180,19 / 345,11 / 166,29 |
| Classe seule | 277,75 | 21,29 | 132,54 | 329,78 / 116,47 / 140,29 |
| Tous fournisseurs | 240,10 | 76,87 | 191,91 | 235,54 / 233,65 / 430,42 |
| Mixte | 243,04 | 67,68 | 194,11 | 245,66 / 417,55 / 221,87 |

Contrôle santé : P95 31,41 / 61,40 / 47,80 ms. Hors handler inclut authentification, flag tenant, middleware, acquisition de connexion, sérialisation, transport et ordonnancement. Il n'identifie pas une cause unique. Prochaine mesure : isoler les phases auth et flag, avant toute optimisation de sécurité ou modification des pools. Ne pas supprimer les contrôles d'accès, ne pas ajuster les seuils, ne pas fusionner en se fondant sur le seul P95 agrégé. La dernière recette 47525681153 n'a pas atteint le benchmark.

## Lot 61 — preuves de recette et mesure des dépendances

Run 47531622709 (FE 1cce2e2, BE 2214e9d) : tous les workflows verts ; 27/27 E2E, scénario MySQL activation/désactivation/permission/conflit/audit/rollback réussi. Corpus fixe synthétique : 24/24 Top3, 4/4 matricules Top1, 6/6 négatifs, max 187 octets. Ne pas assimiler ce corpus étroit à la pertinence réelle ni au plafond de toutes les réponses possibles. Le tenant fictif C termine désactivé. Aucun établissement réel sélectionné. HTTP 2100/2100 ; seulement 3/7 scénarios stables ; mixte 394,22 ms, handler 49,32 ms, hors handler 357,36 ms (P95 non additifs). Backend a86405c0a8cfda9bdedc3b9b4b073e8a2c912d77 mesure auth et tenant_gate séparément en mode test explicite. Le benchmark exige ces phases et calcule le résidu hors phases mesurées par requête. Nouvelle CI requise. Les seuils, le contrôle tenant frais et RBAC restent inchangés ; revue indépendante et pilote réel bloquants.

## Lot 62 — mesure mobile et diagnostic

Run 47532652392 : 27/27 E2E, recette MySQL et pertinence inchangées, 2100 HTTP réussis. Backend 47532573833 : seul le test d'ordre Server-Timing échoue (2432 réussis, 3 ignorés), correction 69fb91bd66bf96923ce00f2fb3c758a41feb7a02 sans changement runtime. Auth P95 41,94–95,44 ms, gate 12,97–35,55 ms ; préfixe résidu hors phases mesurées 265,75 ms. L'authentification inclut acquisition éventuelle de connexion et attente ; ne pas conclure que la vérification JWT elle-même coûte ces durées. Pas de changement pool/sécurité sans preuve. Recette navigateur proposée : Chromium 375×820, réseau simulé 150 ms, 1,6 Mbps descendant/0,75 Mbps montant, 10 échantillons locaux + 10 distants après ouverture, état permission/capacité chaud, mesure dans la page depuis input jusqu'à option visible et deux frames. Mesure de frappe, pas de login ni premier chargement ; pas de CPU ralenti ni appareil réel. Rapport et objectifs 100/700 ms, non-validation si dépassement ; test fonctionnel et intégrité du corpus restent obligatoires. Pilotage réel et revue encore nécessaires.

## Lot 63 — mobile validé et expérience de pool

Run 47535070981 : FE 11/11, BE 9/9 (2433 tests, 3 ignorés), 27 E2E + test mobile réussi, P95 local 31,2 ms (<100), distant 445,6 ms (<=700), 10 mesures de chaque type, palette chaude, profil simulé uniquement. Recette MySQL et corpus fixe toujours verts. HTTP 2100/2100, 3/7 stables, mixte 246,45 ms. L'API utilise par défaut DB_POOL_SIZE=10 et DB_MAX_OVERFLOW=20 ; les 20 clients peuvent dépasser le pool persistant. Expérience strictement CI : baseline 10+20, puis redémarrage du serveur avec 20+10, même capacité max 30 par engine, même corpus 20k/20 clients/3 passages, rapports distincts. Aucun changement des paramètres réels ; comparaison exploratoire, ordre fixe, état MySQL non identique, besoin de réplication contrebalancée et budget connexions multi-tenants avant recommandation. Ne pas valider le P95 global sur un seul passage favorable.

## Lot 64 — comparaison et réplication

Run 47535825620 : 4200/4200 HTTP, 3/7 stables pour chaque pool, mobile 32,5/444,1 ms, 27 E2E + recette mobile, MySQL/audit et corpus fixe verts. P95 agrégé candidat meilleur sur 6/7 mais régression faute de frappe (115,72→200,17 ms). Mixte 314,18→254,54 ms ; tous fournisseurs 311,46→248,56 ms ; auth de ce dernier 239,78→48,29 ms. Comparaison encore exploratoire. Protocole suivant BA : API redémarrée avant les deux profils, rapports identifiés par ordre, delta global MySQL Connections et snapshots avant/après (sondes incluses, non attribution par requête), aucune modification des paramètres de production. Même plafond de 30 par engine ne signifie pas même empreinte mémoire ni même nombre de connexions persistantes sur 64 tenants ; confirmer budget serveur avant toute recommandation. Les deux PR restent en attente de revue indépendante et du seuil HTTP stable.

## Lot 65 — charge concurrente multi-tenant et décision pool

Run 47538369298 : 11/11 FE, 9/9 BE. Réplication BA, 4200 requêtes réussies. Candidat meilleur sur 4/7 P95 agrégés, mais régressions préfixe (133,40→285,27 ms), tous fournisseurs (326,62→339,82 ms) et mixte (334,68→348,89 ms). Stabilité sur tous les passages : baseline 2/7, candidat 3/7. Delta global MySQL Connections 986 vs 23, sondes incluses ; pas de causalité ni de recommandation de configuration en production.

Le registre backend est limité à 64 engines par processus, chacun avec son propre pool. Plafonds théoriques pour 64 engines : 640 connexions persistantes baseline, 1280 candidat, 1920 simultanées pool+overflow pour les deux, par processus (hors engines évincés encore utilisés, workers, maintenance et autres services). Ce ne sont pas des connexions préallouées ni des mesures réelles. Inventorier processus et tenants actifs, max_connections et marge réservée avant tout changement. Aucun paramètre de production modifié.

Nouvelle recette CI après le benchmark : 3 tenants synthétiques, deux actifs et un désactivé, 20 requêtes simultanées réparties sur cinq cas (quatre par cas), 3 passages × 5 vagues, 300 requêtes. Vérifie Top1 local avec IDs qui se recouvrent, absence du matricule étranger et refus explicite 403 du tenant désactivé. Artefact uniquement métriques/identifiants de cas, sans requête brute ni token. Échec CI si contrat ou isolation violé, P95 par cas et passage reporté sans masquer les dépassements. Petites fixtures existantes, pas de preuve de capacité multi-tenant à 20k élèves ni de pilote réel. Revue indépendante et seuil stable restent bloquants.

## Lot 66 — validation multi-tenant et diagnostic détaillé

Run 47566936656 : 11/11 FE, 9/9 BE, 27 E2E + mesure mobile 29,8/455,1 ms, recette transactionnelle et corpus 24/24 Top3, 4/4 Top1, 6/6 négatifs. Charge simultanée : 300/300, P95 agrégé 77,85 ms ; 60/60 par cas, cinq cas, chaque P95 de passage inférieur à 83 ms, aucune fuite détectée ni erreur de contrat. Petites fixtures uniquement. Benchmark 20k : baseline 2/7 stables, candidat 3/7, mixte 324,29/377,19 ms et tous fournisseurs 314,89/301,06 ms. Delta global Connections 963/22, toujours exploratoire. Aucun changement de pool en production.

Backend 50526a43b8644beb564bf711f4ed4fa618faee7e mesure trois sous-phases strictes (directory_build, directory_sql, directory_rank) en mode test opt-in. directory_sql inclut compilation/driver/attente éventuelle, pas seulement le serveur MySQL. Le benchmark exige les trois sous-phases sur les deux scénarios batch, vérifie leur cohérence avec directories et conserve les P95 par passage et par profil ; les durées sont imbriquées, non additives aux autres phases. Aucun changement de requête, filtre, RBAC ou seuil. Nouvelle CI requise ; revue indépendante, stabilité 20k et pilote réel restent ouverts.

## Lot 67 — diagnostic JWT et requêtes de queue

Run 47572905769 : 9/9 BE, 11/11 FE, mobile 31,6/444,9 ms, corpus fixe 24/24 Top3, 4/4 Top1, 6/6 négatifs, 300/300 multi-tenant P95 87,02 ms. 20k : baseline/candidat 2/7 stables chacun. Baseline mixte P95 254,30 ms, auth 177,89 ms, construction 3,99 ms, execute/fetch 29,13 ms, classement 0,11 ms ; candidat mixte 270,84 ms, auth 59,97 ms. Delta global Connections 1006/22, causalité non établie. L'optimisation de RapidFuzz n'est pas prioritaire sur ce chemin strict.

Backend f401eb2248073951b70b8566f99252ef2bb4f122 : deux mesures JWT imbriquées, checkout explicite après validation des claims (test opt-in uniquement, même session) puis lecture identité. Le checkout inclut attente/création/pre-ping et ordonnancement, pas une mesure pure de la file du pool. PAT et production inchangés. Le benchmark JWT exige les deux sous-phases et conserve le détail agrégé des 5 % de requêtes les plus lentes du même scénario/passage (5/100 et 15/300), sans requête ni identité brute ; le rapport inclut les phases de ces mêmes requêtes, pas une soustraction de percentiles. Nouvelle CI requise. Aucun gain annoncé, aucun seuil/pool/droit modifié, aucune activation réelle.

## Lot 68 — comparaison de parallélisme à budget nominal constant

Run 47577830559 : 9/9 BE, 11/11 FE, 300/300 multi-tenant P95 83,30 ms, mobile 22,1/444,7 ms, pertinence 24/24 et Top1 4/4. Deux pools 4/7 stables ; mixte 271,57/254,04 ms, global 257,81/236,06 ms, faute 210,27/223,39 ms (baseline/candidat). Dans les 15 requêtes mixtes lentes du candidat, P95 checkout 21,03, identité 193,49, flag 171,12, RBAC 160,83, SQL fournisseurs 12,28 ms. Pics dispersés, pas de causalité établie.

Nouvelle recette à 3 profils, même API, données et 20 clients : 1 worker 20+10, 2 workers 10+5 chacun, 1 worker 10+20. Plafond nominal agrégé par tenant 30, persistantes nominales 20 pour les deux premiers. 6300 requêtes mesurées au total ; 3 passages/scénario/profil, aucun passage supprimé. Marqueur PID test-only (BE 04c8019dfef0af791edc63a261cbbc6c31f4ccf6) : rapports ne gardent que comptes de requêtes triés, vérification du nombre de processus réellement sollicités et des effectifs complets ; aucun PID brut, token, requête ou identité. Comparaison séparée des pools et du parallélisme ; ordre fixe, caches/ordonnancement et distribution des connexions différents. Le plafond concerne un tenant, pas le serveur entier, notamment registre de 64 engines par processus et évictions. Le test multi-tenant 300 requêtes reste sur baseline. Aucun réglage de production, aucun seuil affaibli. Nouvelle CI et revue indépendante nécessaires.

## Lot 69 — réplication du profil deux processus

Run 47598649101 : 9/9 BE, 11/11 FE, 27 E2E, mobile 21,8/445 ms, corpus 24/24 Top3 et 4/4 Top1, 6/6 négatifs ; 6300/6300 HTTP, isolation baseline 300/300 P95 156,96 ms. Profils 1 processus 10+20 et 20+10 : chacun 4/7 stables. Deux processus 10+5 : 7/7 stables, 21/21 passages <=200 ms, 2100 requêtes réparties 1089/1011 ; P95 agrégés 69,98/73,81/70,59/58,91/101,88/104,46/84,71 ms. Mixte 250,73→104,46 ms vs 1 processus 20+10, pire passage 199,22 ms. Delta global MySQL Connections 22 pour les deux (sondes incluses). Première recette positive, marge faible sur le mixte, pas de preuve de capacité production.

Réplication CI avec le même backend immuable, ordre baseline/candidate/dual (dual en dernier), 6300 HTTP. Recette isolation sur baseline ET dual : 300 requêtes chacune, 240 réponses autorisées avec marqueur test-only, 60 refus ; vérifier que chaque tenant activé a effectivement exercé les deux processus du candidat (120 requêtes par tenant), ne conserver que les effectifs triés. Recette activation/audit/rollback déplacée après le benchmark dual ; C doit rester désactivé en fin de recette. Petites fixtures d'isolation, aucun test réel utilisateur. Les nouveaux résultats restent à confirmer. Aucun changement de production.

Avant une proposition de déploiement : Dockerfile lance un processus Uvicorn et le compose versionné ne représente pas le compose raw actif Dokploy (cf. règles deploy-dokploy). Ne pas modifier ces fichiers en pensant changer l'instance réelle. Mesurer CPU/RSS, connexions disponibles et nombre de tenants actifs/processus, y compris Celery et les autres services ; 30 connexions nominales par tenant pour les deux profils ne signifie pas un plafond serveur. Revoir les verrous, sémaphores et caches locaux à chaque processus (notamment limite d'envoi public), démarrage/arrêt, uploads, caisse, tâches, migration et retour arrière sur staging séparé avant généralisation. Revue indépendante obligatoire ; aucun déploiement ni activation dans cette epic.
