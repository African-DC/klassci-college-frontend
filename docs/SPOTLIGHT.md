# Spotlight — activation progressive

La palette des pages est locale. La recherche des dossiers appelle POST /admin/search (lecture seule, corps JSON)
uniquement quand NEXT_PUBLIC_SPOTLIGHT_REMOTE_SEARCH=true au build Next.js.
Le Dockerfile accepte le même build-arg, false par défaut. Ce n'est pas un flag
runtime ni un flag par tenant : reconstruire l'image pour changer sa valeur.

Avant activation pilote : déployer le backend compatible, vérifier les permissions
et l'isolation, les plans EXPLAIN MySQL et la charge, et vérifier que les corps JSON de cette route ne sont pas conservés dans les
traces, logs ou outils de monitoring (noms de mineurs). Le POST évite leur présence
dans les URL d'accès. Le cache est cloisonné par tenant, compte, rôle et permissions.
Ne pas activer globalement avant cette recette. Un échec distant ne masque pas
les pages locales. La recherche est bornée, annulable, sans persistance volontaire
et le cache de recherche inactif est immédiatement éligible à la collecte.

Cinq catégories, quatre résultats maximum par catégorie (20 au total). Les inscriptions
sont limitées à l’année courante du serveur. Les enseignants et parents utilisent
les index de la migration backend 0092 ; déployer les migrations sur tous les tenants
avant activation. Le rappel des noms composés et accents dépend de la collation
MySQL pour ces deux catégories et doit être vérifié sur les données de recette.

Sur smartphone, la barre de recherche reste visible sur une deuxième ligne de la
Navbar ; la palette occupe le viewport dynamique et seule la liste défile.
Les tests Playwright vérifient ouverture, navigation, fermeture et débordement
aux largeurs 320, 375 et 1440 px. La recherche distante reste désactivée au build
standard : ces tests valident le parcours local, pas le backend distant.

Quick Preview : sélectionner un dossier déclenche un POST /admin/search/preview
(type/id uniquement, lecture seule), recontrôlé par le backend. Les champs sont
minimaux, sans contacts, notes, photos ni finances. Retour conserve la recherche.
Une réponse non correspondante, refusée ou obsolète ne montre aucune donnée.

Quick Actions : raccourcis locaux filtrés par permissions, aucun POST métier.
Depuis un aperçu confirmé : formulaire inscription prérempli, présences de la
classe sélectionnée (validée dans la liste autorisée), onglet paiements de
l'inscription. Le serveur des workflows existants reste seul décisionnaire.

Le cache des permissions est désormais indexé par tenant, compte et rôle.
Le préfixe d’invalidation auth/permissions reste inchangé. Les requêtes liées
à une session utilisent son jeton explicite, sont annulables et ne réutilisent
pas les droits d’une autre identité. Une erreur de session ferme les accès.

Personnalisation V1 : jusqu’à huit favoris et cinq raccourcis récents dans
sessionStorage (onglet courant, survit au rechargement). Seuls les identifiants
du catalogue statique des pages et actions sont enregistrés ; aucune recherche,
aucun dossier ni identifiant d’élève. Les droits sont revérifiés à la lecture
et à l’ouverture. Pas de synchronisation entre appareils. Effacement explicite
des récents et retrait des favoris depuis Personnaliser Spotlight.

Intentions V1 : grammaire française fermée, sans IA ni mutation. Les demandes
élèves/EDT/présences/notes à saisir/impayés + classe complète proposent les
classes retournées par la recherche autorisée ; l'utilisateur choisit la
classe, jamais le premier résultat automatiquement. Les intentions locales
« notes à saisir » et « absents aujourd'hui » ouvrent les vues filtrées ; le
jour des absences est calculé en Africa/Abidjan. Le point des impayés ouvre
la vue par catégorie et exige payments:read:all. Les intentions avec classe
nécessitent le flag distant. Aucun texte d'intention n'est enregistré.

Les intentions de classe envoient types: ["class"] au moteur pour éviter les
lectures inutiles des autres catégories. Le cache inclut ce périmètre. Les
tests de hook couvrent le flag, le debounce et l’annulation. Les tests E2E
locaux vérifient les filtres réellement affichés pour absences et notes.

Recette intégrée dédiée : Spotlight Integration E2E conserve la CI standard
avec backend develop et ajoute un job sur la branche Spotlight, backend #577
épinglé à bcc2d91f4fbe8b6f51ea71542b28161b5180fa4b. Deux bases MySQL fictives, mêmes IDs et données différentes,
vérifient recherche, aperçu, refus du portail élève, isolation malgré en-tête
contradictoire et parcours mobile jusqu'à l'onglet élèves d'une classe.
Le workflow de recette n'active pas le flag dans les images de production.
Après fusion backend, remplacer la référence temporaire par develop et
rendre cette recette permanente dans la CI, sans restriction à la branche.

L’intention « notes à saisir » affiche désormais le filtre sélectionné même
avant le choix de la classe. Les compteurs restent indéterminés (—) tant
qu’une classe autorisée n’est pas sélectionnée ; aucune évaluation chargée.

Benchmark HTTP intégré : 20 000 élèves synthétiques supplémentaires, cinq
scénarios, cinq vagues de vingt requêtes simultanées par scénario (500 mesures
hors échauffement). Les vingt clients partagent un compte administrateur de
recette ; ce n’est pas un test de vingt identités distinctes. Mesures p50/p95/p99,
débit, taille des réponses, erreurs et pertinence du premier résultat.
Le rapport JSON spotlight-http-benchmark est publié dans la CI. Le seuil p95
200 ms est un objectif observé, pas encore une barrière de latence en CI ;
les erreurs HTTP et de pertinence font échouer le test. Garde stricte localhost,
base de recette uniquement et nettoyage des données fictives. Pas de test
réseau mobile ni de capacité de production déduite de ce runner.

La recette HTTP de référence (run 47114971018) a réussi 500/500 requêtes ;
P95 en ms : matricule 161,78, faute 303,60, préfixe 298,04, classe 149,26,
toutes catégories 364,74. La recette est réépinglée au backend e0c5ae273978c278a9293ce46e2eeb8e05a83897
pour vérifier la résolution groupée des permissions avec les mêmes scénarios.
Ne pas confondre la référence mesurée et les gains attendus.

Suggestions V1 : groupe « À portée de main » sur la recherche vide, après les
favoris et récents. Quatre parcours statiques, filtrés selon les permissions
et ordonnés selon le module courant. Aucun compteur, aucune affirmation de
tâche réelle, aucune requête additionnelle, aucun cache de tableau de bord ou
de notifications. Les droits sont revérifiés à la sélection. V2 : agrégats
métier réels uniquement avec cache cloisonné et fraîcheur contrôlée.

V2 inscriptions : une lecture GET /admin/search/suggestions uniquement sur
palette ouverte et vide, flag distant actif et double droit lecture/validation.
Clé tenant/compte/rôle, token explicite, annulation, cache évacué à la fermeture,
rafraîchissement toutes les 60 s tant que la palette reste ouverte. Le nombre
concerne les prospects et en_validation actifs de l’année courante, pas les
seuls dossiers prêts à valider. Null/erreur/chargement : raccourci sans chiffre.
Recette intégrée épinglée à c99e01f913b16f431088ccef927d5e7c856c9b25 : deux tenants, 1 et 0 dossier actif,
refus élève et affichage du chiffre. Aucune autre catégorie dynamique.

Lot 20 : compteur dynamique validé dans la recette 47123522651 (deux tenants,
refus élève et affichage). Le test mobile a échoué car le nouveau dossier
apparaît légitimement dans deux groupes. Le test sélectionne désormais la fiche
élève par son libellé exact incluant le matricule, et vérifie les deux résultats.
Nouvelle référence backend 38ae85de81b6ca733987d61afd5f508829a1c909 : migration d’index composée et chemin
élève préfixe borné. Rejouer les mêmes 500 mesures HTTP avant conclusion.

Lot 21 : GET /attendance/history est désormais implémenté côté backend,
avec filtres date de séance, classe, statut et pagination. Exclut les examens
et élèves archivés. Le frontend affiche la date de pointage, distingue erreur
et absence de résultat, et cloisonne le cache infini par tenant/compte/rôle.
Recette intégrée : 1 absence fictive contre 0, refus élève et ligne réelle
après intention. Sélecteur aperçu élève par valeur stable student-910001.
Pin BE b55fb68cb79c83d05c18fdb39f33539c709c85b3. P95 SQL préfixe à 20k : 20,67 → 4,50 ms ; HTTP à retester.

Lot 22 : 5/5 E2E intégrés et 500/500 HTTP sur run 47127725883. P95 préfixe
423,91 → 243,44 ms, autres scénarios 233,53/371,78/339,29/321,42 ms.
Aucun scénario ≤ 200 ms sur ce runner. Compteur absences dans le même GET,
sans requête frontend supplémentaire quand le compteur inscriptions est actif.
Double droit attendance:read + admin:students:read pour historique global,
intention absents aujourd’hui et compteur ; enseignant ordinaire refusé.
Clé de cache des agrégats avec scopes, masquage lors de révocation, zéro confirmé
vs null inconnu. Les absences sont des enregistrements de classe (pas des
élèves uniques), même périmètre que l’historique du jour Abidjan. Le compteur
ne garantit pas que tous les appels ont été réalisés. Pin BE e8d2a75cbc66dd0a26c9f699c485246b1ec01094.

Lot 24 : compteur pending_evaluation_count dans le même GET suggestions,
réservé aux droits grades:read + grades:write + admin:students:read. Compte
une fois chaque évaluation de l’année courante ayant une note pending ou
retake_allowed d’un élève actif. Les zéros d’absence définitifs et les notes
saisies ne sont pas en attente. Le filtre À saisir existant est plus large et
nécessite le choix d’une classe ; le compteur décrit explicitement son périmètre.
Recette 2/0 sur deux tenants, statuts pending/retake/absent/entered, refus
enseignant/élève, clé de cache avec scope et révocation testée. Pin c8d61f5aa03b0234238242fe1ab76f27ef1cb0b5.
Dernière mesure HTTP précédente : préfixe 165,59 ms (objectif atteint),
matricule 162,70 ; faute 252,04 ; classe 233,89 ; toutes catégories 219,81 ms.

Lot 25 : compteur financier unpaid_fee_line_count dans le même GET, sous
payments:read et payments:read:all. Lignes de frais pending/partial des
inscriptions non clôturées de l’année courante, selon le seau impayes du point
par catégorie. Ce ne sont ni des élèves uniques, ni des montants, ni des
échéances dépassées. Null si année inconnue ou droits absents ; aucun accès
financier en cache après révocation. Recette A=2/B=0 avec statuts payés, exonérés
et en nature exclus. Pin backend 2ee3786fe056341c017a78f1dab70e04ed3c76de.

Lot 26 : la recette 47213596100 valide 6/6 E2E et 500/500 requêtes HTTP.
P95 (ms) : matricule 169,88 ; faute 288,26 ; préfixe 299,36 ; classe 144,15 ;
toutes catégories 360,86. Deux scénarios sur cinq atteignent la cible.
Le backend 35242b7641150db81c0afd631f06a5f00aa6ecf5 (9/9 workflows, 2364 tests réussis, 3 ignorés)
ne diffère du pin précédent que par le format d’un test. La recette est
réépinglée sur ce SHA exact. Le benchmark conserve les cinq séries historiques
et ajoute deux séries de 100 requêtes : recherche globale avec résultat élève
et inscription réels de la fixture, puis GET suggestions avec les quatre
compteurs (1/1/2/2). Cela distingue le coût des agrégats de celui de la recherche.
700 mesures au total, même concurrence et garde localhost. Le seuil de latence
reste observationnel ; erreurs HTTP, classement et compteurs incorrects bloquent
la recette. Ne pas interpréter une CI verte comme une validation du P95.

Lot 27 : le lot 26 a validé 12/12 exécutions frontend, 6/6 E2E intégrés
et 700/700 requêtes HTTP (47216742621). Compteur financier validé.
P95 : 162,20 / 285,64 / 271,77 / 142,19 / 219,34 / 315,74 / 302,45 ms.
La nouvelle référence backend 63cf1476b07deb9837b17455f0928f92ea7e5712 remplace le chargement des quatre
profils métier pendant l'authentification JWT par une projection minimale
fraîche du compte actif, sans changement des permissions ni du chemin PAT.
Rejouer les sept mêmes scénarios, sans modifier les seuils ni les fixtures.
La CI backend et le gain HTTP restent à vérifier.

Lot 28 : lot 27, 6/6 E2E et 700/700 HTTP, P95 94,23 / 105,55 / 307,59 /
78,67 / 161,51 / 349,80 / 121,11 ms (47222877843). Cinq scénarios sur sept
sous 200 ms. CI frontend : 11 workflows distincts réussis, un doublon hygiène
annulé ; CI backend : test de révocation bloqué par le simulateur SQL.
Pin backend a7560cdcfa4a9c5f1d3d71865c92b373c684d2ad : simulateur adapté sans affaiblir la révocation,
réutilisation des noms normalisés au classement et construction différée de
la requête fuzzy ; mêmes scores, limites et droits. Rejouer les sept scénarios.

Lot 29 : lot 28 validé (2378 tests backend réussis, 3 ignorés, 20 workflows
distincts réussis, 6/6 E2E, 700/700 HTTP). P95 97,35 / 107,89 / 196,41 /
76,32 / 146,41 / 154,00 / 134,71 ms (47227701894) : 7/7 sous 200 ms sur ce
runner, à confirmer avant pilote. Portail enseignant V1 : catalogue local
partagé avec TeacherNav, cinq parcours existants, recherche accents et mots
métier, déclencheur visible mobile et bureau, clavier facultatif, session
enseignant valide exigée, état effacé à la fermeture ou au changement
d’identité. Aucun appel à /admin/search, aucune donnée élève ni persistance.
Les pages métier conservent leurs contrôles serveur. La recherche de classes
et d’évaluations affectées nécessite une recette séparée ; V1 n’est pas la
validation complète du chantier enseignant.

Lot 30 : lot 29, 10/11 workflows distincts frontend réussis, release feed
à régénérer ; 6/6 E2E, 700/700 HTTP (47234224971), P95 préfixe 218,48 ms,
6/7 objectifs. La performance redevient en validation. Recherche distante
enseignant sous le flag de build existant, POST /teacher/search, JWT explicite,
cache tenant/compte et annulation, résultats masqués pendant le debounce,
les erreurs et le chargement. Classes et évaluations personnelles de l'année
courante, quatre par catégorie, aucun appel admin. Navigation vers les listes
personnelles filtrées par ID, sans créer de chemin de saisie non vérifié.
Pin backend 24522372403476c38915569bc062cac7b70217cc. La recherche des élèves et cours reste à traiter.

Lot 31 : lot 30 frontend 12/12 exécutions réussies, 7/7 E2E intégrés,
700/700 HTTP (47242746380), P95 150,62 / 169,07 / 298,10 / 112,38 /
219,62 / 235,34 / 207,61 ms : 3/7 sous 200 ms. CI backend bloquée par
l'ordre des imports, tests non exécutés. Pin 2c7cfe3ae6fdc3d034001f31adc14479ff6ba5ad corrige les imports
et ajoute les élèves validés des classes affectées et cours personnels.
Quatre groupes de résultats, maximum 16, contrat validé ; les élèves ouvrent
la classe personnelle et les cours l'emploi du temps, aucun identifiant élève
dans l'URL. Recette intégrée avec créneaux synthétiques et élève prospect
exclu, élève validé visible dans son seul établissement. Quick Preview détaillé
et actions métier dédiées non encore livrés. Nouvelle CI à valider.

Lot 31 complément : Ruff lint réussi, formatage de deux fichiers refusé
(run 47347405022). Pin 69d35f13e829d0df41a6b96fd8e08db6e86f2133 après correction de formatage ; aucune
modification des prédicats métier. Nouvelle validation requise.

Lot 32 : lot 31 frontend 11/11 workflows distincts réussis (un doublon
hygiène annulé), 8/8 E2E, 700/700 HTTP (47347932676). P95 95,72 / 103,19 /
269,70 / 66,79 / 129,30 / 139,66 / 312,17 ms : 5/7 objectifs.
Backend lint OK, un fichier à reformater (47347865922). Pin e558b7af22fba8d46dc43b8d919c380471e56473
avec expressions simplifiées, sans changer les prédicats. Mode aperçu
explicite pour les quatre types de dossiers, projection déjà autorisée,
aucun nouvel appel ou stockage ; aperçu masqué immédiatement au changement
recherche/session/fermeture. Actions de navigation centralisées et typées
vers les listes personnelles ; aucune écriture ni identifiant élève dans URL.
Tests unitaires des routes et E2E mobile de l'aperçu. Les suggestions
personnalisées dynamiques et la stabilisation P95 restent à traiter.

Lot 33 : lot 32 vert (12/12 frontend, 10/10 backend, 2379 tests backend,
3 ignorés, 9/9 E2E, 700/700 HTTP). P95 119,55 / 144,07 / 299,62 / 93,60 /
177,79 / 416,35 / 150,94 ms (47352645628), 5/7 objectifs. Pin 0dc5bb066c48e1b4b276d67467f9d36beb32cb71 :
suggestions enseignant à l'ouverture et requête vide, compteurs frais par
permissions, année et affectations. Masquer les valeurs nulles/0, les
résultats pendant recherche, erreur ou chargement ; pas de persistance.
Navigation vers les écrans personnels existants. Cours planifiés aujourd'hui
(ne tient pas compte des exceptions de calendrier), classes du jour sans
appel enregistré (pas un indicateur d'appel partiel), évaluations avec notes
pending/retake_allowed datées au plus tard aujourd'hui. Tests inter-tenant
et navigation ; pas de changement des sept scénarios HTTP administratifs.

Lot 34 : ajout du filtre des événements récurrents bloquants aux suggestions
enseignants (backend bde93ca77bb9e6689e152dd282ed33e7800d1568) ; pas de calendrier daté disponible dans
ScheduleEvent. Démarrage parents/élèves V1 : palette locale strictement
réservée au rôle et session, routes existantes, reset identité et fermeture,
aucune recherche distante ni persistance. Le parent passe toujours par le
sélecteur d'enfants déjà autorisé avant notes, frais, bulletins ou documents.
Tests unitaires de séparation des rôles et E2E élève mobile ; recette parent
réelle et recherche personnelle distante restent à réaliser. CI lot 33 encore
en cours au lancement du lot 34, ne pas la déclarer validée prématurément.

Lot 35 : lot 34 validé (11/11 workflows frontend et 9/9 backend distincts,
2379 tests backend, 3 ignorés, 10/10 E2E, 700/700 HTTP). P95 95,69 / 206,68 /
94,25 / 79,22 / 151,85 / 145,87 / 211,09 ms (47361710948), 5/7 objectifs.
Pin 55a31553199e7dc32f0b3ce87c19b7a258a5f584 : recherche familiale distante sous flag, bornée au compte et
tenant. Parent : enfants liés, sélection ouvre la liste personnelle filtrée.
Élève : titre/matière des évaluations personnelles et métadonnées de bulletins
publiés, ouverture des listes existantes, sans valeur/rang/montant/URL PDF.
Debounce, annulation, validation du contrat, pas de persistance. SQL et recette
parent réel + deux tenants, sans accès administratif. Les aperçus contextuels
et liens ciblés vers les évaluations/bulletins restent à développer.

Lot 35 complément : pin b8ec502fcdd8c1d4a58b4a05c806684d6bfd83b7 après correction des imports Ruff.

Lot 36 : backend lot 35 8/9 workflows distincts, lint/imports corrigés mais
Ruff format refusait family_spotlight_repository.py (47367669397).
Pin 6de47b1a1cb36470904fb636a1d086260ebf45d1, simplification de la projection enfant et alias bulletin(s).
Aperçu familial facultatif fondé uniquement sur les projections déjà
retournées, pas de requête supplémentaire, effacement sur changement de
requête/session ou fermeture. L'action bulletin filtre la liste personnelle
par ID ; aucune récupération PDF déclenchée ni contournement de retenue.
L'évaluation ouvre encore Mes notes : l'ID évaluation diffère de l'ID note,
et le contrat de l'écran doit être aligné avant ciblage. Tests E2E parent
mobile et filtre bulletin arbitraire, tests unitaires routes. CI à confirmer.

Lot 36 complément : le lint passe, Ruff format refuse toujours le fichier
(run 47368545636). Signature élève de 101 caractères repliée ; la CI backend
conserve le contrôle bloquant et imprime le diff en cas d'échec. Pin fca739de6031aa92ebfc51bb7cda57ee7bc6a7c9.

Lot 37 : audit du contrat réel GET /student/grades : items avec evaluation
imbriquée, identifiant de note distinct de l'identifiant d'évaluation. Le
contrat UI antérieur attendait un agrégat non fourni (moyennes et rang).
Validation du contrat réel, groupes par matière sans moyenne inventée,
barème /20 vérifié sur la contrainte Grade, sélection de l'évaluation dans
les seules notes personnelles déjà chargées, aucun appel par identifiant
arbitraire. Tests unitaires des IDs distincts et valeurs nulles, E2E du
résultat exact et de l'ID arbitraire. Backend inchangé au pin fca739d ;
formatage/typage et migrations verts, tests complets encore en cours au
moment de l'audit. Suggestions familles non traitées dans ce lot.

Lot 38 : lot 37 backend 2379 réussis, 1 échec fixture TeacherProfile.user_id,
3 ignorés (47369144337). Pin 7d5b68f4946ffea68387fb10bcad17ffc4cc0e55 : fixture corrigée ; suggestions familles
par rôle, année courante, identité et tenant. Parent : enfants absents du jour,
bulletins publiés. Élève : cours du jour hors événements récurrents bloquants,
évaluations à partir d'aujourd'hui avec ligne de note personnelle, bulletins
publiés. Les compteurs ne promettent pas un téléchargement de bulletin et
n'affichent pas de montant ni de note. Requête uniquement à l'ouverture sans
texte, annulation via clé et signal, valeurs nulles/0 masquées, pas de stockage.
Actions vers les pages existantes ; pas de date d'échéance financière déduite.
Recette inter-tenant et visibilité des priorités en E2E. CI à confirmer.

Lot 38 complément : pin d20a22ce8ee9414cb0ce26e6015af0815466cf15 après correction du lint d'import
(47370784439) et du format des signatures ; périmètre métier inchangé.

Lot 39 : lot 38 11/11 workflows frontend distincts, 15/15 E2E, 700/700 HTTP
(47371245456), P95 151,49 / 294,94 / 164,23 / 111,34 / 225,91 / 403,56 /
197,71 ms : 4/7 objectifs. Backend Ruff seul échec (47371139068), correction
des signatures selon diff réel. Pin 6d63ad4f44e79e956c488912d6ca84c558553396. Première tranche documentaire :
bulletins publiés des enfants liés et raccourcis certificat/attestation pour
inscription courante validée ; aucune lecture de sceau/PDF, aucune promesse
de délivrance, navigation via les écrans parent existants. Maximum 12 résultats
parent, toujours 8 élève. Tests SQL, contrat/actions et E2E sans PDF automatique.
Reçus, recherche documentaire administrative et index de contenu restent à traiter.

Lot 39 complément : pin 72b4cf1928cfa87086d54a447239b923c2ae211a, correction exacte des deux différences Ruff
(47373290447), aucun changement des règles métier.

Lot 40 : lot 39 entièrement vert (9/9 backend, 11/11 frontend, 2380 tests,
3 ignorés, 16/16 E2E, 700/700 HTTP), P95 126,56 / 331,12 / 136,95 /
92,02 / 180,79 / 373,25 / 153,81 ms (47373733371), 5/7 objectifs.
Pin a447b8b9b7975ea5af0ba162c123285c45976e7a. Reçus administratifs : requête explicite « reçu <référence> »
ou REC-…, type receipt, fournisseur indépendant des recherches ordinaires.
Aperçu référence/date/statut uniquement ; caisse personnelle sauf permission
payments:read:all, vérification serveur à chaque aperçu. Navigation vers le
journal existant, pas de PDF automatique ni ouverture directe du paiement.
Les routes historiques détail/PDF doivent réappliquer le scope de caisse
avant d'ajouter un parcours ciblé. Reçus familles et autres documents
administratifs non traités. Tests SQL et recette inter-tenant ajoutés.

Lot 40 complément : pin 51169ccec6bafe9b2df896557d1908ad151b2da3, correction exacte du formatage du test
(47378184398), contrôles inchangés.

Lot 41 : lot 40 entièrement vert (9/9 backend, 11/11 frontend, 2382 tests,
3 ignorés, 17/17 E2E, 700/700 HTTP). P95 91,40 / 222,64 / 100,63 / 74,52 /
142,06 / 261,69 / 130,90 ms (47378657830), 5/7 objectifs. Pin 7608cefcf1509a735714d7b0896af640f5a78319.
Détail et PDF paiement réappliquent cashier_scope dans la sélection SQL,
no-store. Route ciblée /admin/payments/[paymentId] : aperçu frais revalidé
par l'API Spotlight, aucun contenu PDF avant action explicite, téléchargement
avec jeton de la session et signal d'annulation, pas de lien arbitraire ni
mise en cache de document. Cache Spotlight inclut le droit global de caisse.
Tests E2E navigation et ID arbitraire ; CI complète à confirmer. Historiques
par inscription et reçus familles restent à auditer séparément.

Lot 42 : lot 41 vert 9/9 backend, 11/11 frontend, 2388 tests, 3 ignorés,
17/17 E2E, 700/700 HTTP. P95 92,38 / 292,36 / 98,27 / 71,57 / 152,93 /
391,43 / 123,53 ms (47384663414), 5/7 objectifs. Pin e6b99f0110fe28bf1435ef1ca482e00263192649.
Reçus familles : référence ou « reçus », fiche personnelle ciblée, POST de
métadonnées réautorisé par lien parent/élève et inscription en vigueur, JWT,
no-store, annulation et cache par identité. Pas de PDF administratif ni
montant ; contactez la caisse pour la pièce officielle. Reçus historiques,
orphelins et annulés hors périmètre. E2E deux tenants avec IDs superposés.
Historique par inscription et états de frais admin restent à auditer.

Lot 43 : lot 42 poussé e6b99f0 / 4b8da63. Backend 8/9 (I001 dans 3 fichiers,
47412843144), frontend 9/11. Recette 47413089854 bloquée au seed par
AcademicYear.name VARCHAR(20) ; nom de fixture ramené à 2097-2098.
E2E général 47413089708 bloqué par /health 500 : get_logger de la télémétrie
FastAPI 0.162.0 incompatible avec OpenTelemetry API 1.46.0, là où le lot 41
utilisait 1.45.3. Pin backend 3ecb462f5db2aeabbe3494118e36e5269e5080eb ; E2E général reste sur develop
et contraint la même version à l'installation. Pas de suppression de test,
ni de contournement du health check. Nouvelle CI requise.

Lot 43 complément : pin f0d46d304e5d839bc528041773a0cbe7400d8556, correctif exact du diff Ruff (47422131096).
Installation OpenTelemetry 1.45.3 et lint réussis ; recette à confirmer.

Lot 44 : lot 43 entièrement vert (9/9 backend, 11/11 frontend, 2388 tests,
3 ignorés, 18/18 E2E, 700/700 HTTP). P95 108,17 / 279,88 / 114,89 / 83,28 /
155,21 / 165,89 / 296,06 ms (47422527115), 5/7 objectifs. Pin ac100bc77f388730c3cbd26d7ec08894848e7983.
Téléchargement familial POST avec identifiant dans le corps, même reçu A4,
notes internes masquées par le backend, SQL propriétaire avant chargement.
Composant ReceiptDownload partagé avec admin, jeton explicite, annulation,
MIME PDF vérifié, pas de téléchargement automatique. Tests API PDF réels,
refus des reçus orphelins, parcours navigateur et contrôle d'accès avant rendu.
Nouvelle CI requise ; indexation de contenu et autres archives non traitées.

Lot 45 : lot 44 entièrement vert, 9/9 backend et 11/11 frontend distincts,
2388 tests réussis, 3 ignorés, 18/18 E2E, 700/700 HTTP. P95 95,46 / 111,03 /
105,17 / 76,71 / 303,27 / 156,32 / 125,51 ms (47434350255), 6/7 objectifs.
Pin 56a3b54e7b0c88deb8bcf0b25732ede830a959f5. Annuaire strict multi-fournisseurs pour les requêtes chiffrées :
UNION ALL des candidats bornés, permissions fraîches, mêmes limites,
ordre des types et pertinence ; classe traitée séparément. Aucune modification
sur les cas textuels, le seuil RapidFuzz, le benchmark ou la cible 200 ms.
Nouvelle recette requise. Recherche documentaire : PDF familles validés ;
indexation des contenus et archives historiques non achevées.

Lot 46 : lot 45 frontend 11/11 distincts, 18/18 E2E, 700/700 HTTP ; backend
8/9 (F821 import patch, 47450163021). P95 262,31 / 154,81 / 144,76 / 111,71 /
458,10 / 198,19 / 433,97 ms (47450229886), 4/7 objectifs. Régression aussi
sur parcours inchangés ; pas de conclusion causale. Pin f5e174669f00e1fe9e86556cd53deaaf94035713, import corrigé
et équivalence MySQL aux trois volumes. Benchmark HTTP : trois passages de
100 requêtes par scénario, 20 clients concurrents, ordre tournant, mesures
P95 par passage et agrégées (300/scénario), aucun passage écarté ; contrôle
/health de 20 requêtes par passage, diagnostic indépendant, jamais soustrait
aux temps HTTP. 2100 requêtes métier + 60 contrôles. Erreurs bloquantes,
cible 200 ms inchangée ; conformité stable seulement si les trois passages
respectent la cible. Les mesures restent CI, pas une garantie production.
L'epic #587 exclut le contenu PDF complet de l'index MVP ; archives et autres
fournisseurs documentaires restent à évaluer séparément.

Lot 47 : lot 46 entièrement vert (9/9 BE, 11/11 FE, 2390 tests, 3 ignorés,
18/18 E2E, 2100/2100 HTTP et 60/60 health). P95 globaux 101,48 / 111,37 /
206,12 / 85,22 / 292,28 / 304,38 / 134,39 ms, 4/7 objectifs globaux,
3/7 stables sur les trois passages (47457136484). Health 19,20 à 31,72 ms.
Pin b98ff8a5e0a8c872fd1c2908b56e6200c0a1763a : instrumentation opt-in APP_ENV=test uniquement, durées par phase
permissions, annuaires/classes/fournisseurs, compteurs et handler total.
Benchmark exige un en-tête valide, agrège p50/p95 par phase et passage,
calcule le résidu hors handler pour diagnostic (auth, middleware, transport,
sérialisation et scheduling ; pas une mesure pure d'authentification).
Aucun nom, identifiant, texte de recherche, SQL, token ou résultat exporté.
Pas de changement des seuils ni du parcours de production. CI à confirmer.

Lot 48 : lot 47 vert (9/9 BE, 11/11 FE, 2391 tests, 3 ignorés, 18 E2E,
2100/2100 HTTP, 60/60 health). P95 globaux 85,06 / 96,93 / 90,29 / 283,50 /
306,85 / 340,29 / 297,24 ms (47460042328), 3/7 stables. P95 handler 22,87 /
36,39 / 24,01 / 13,47 / 57,92 / 238,38 / 64,73 ms ; classe hors handler
272,73 ms. Pin e32a86302aa582a41b23dec5a1ee9a6b51aa679a. Permissions filtrées par slugs en SQL, sans cache.
Événements récurrents de l'année courante : requête explicite, maximum 4,
aperçu créneau/récurrence/périmètre/blocage, permission timetable:read,
route fixe /admin/timetable (pas de sélection directe ni mutation).
Recherches ordinaires : ne déclencher le remote que pour les annuaires autorisés.
E2E deux tenants, mêmes IDs, aperçu et navigation. PDF complet hors index MVP
selon epic #587 ; assistant IA et pilote restent à faire. CI à confirmer.

Lot 49 : assistant de recherche conversationnel local, sans LLM externe.
Interprète uniquement des phrases françaises complètes sur élèves d'une classe,
emploi du temps, présences, absents du jour, notes à saisir et impayés.
Réutilise le contrat d'intentions existant, les permissions et la sélection
de classe autorisée. Aucune URL générée, mutation ou SQL libre ; question
ambiguë/non reconnue : recherche ordinaire. Pas de transmission externe ni
historique de questions. Tests Vitest du langage, refus d'ambiguïtés et
permissions. Ce prototype déterministe ne constitue pas un assistant IA
génératif ; la preuve de besoin pilote demeure nécessaire selon epic #587.
La recette intégrée reste épinglée à e32a863 ; 58f8f17 ne change que les imports.

Lot 50 : recette navigateur mobile de l’assistant déterministe : question sur les absences, refus d’une classe ambiguë, résolution via le fournisseur classe autorisé, navigation vers l’onglet élèves. Recette épinglée au backend 58f8f17 (CI verte). Validation frontend et benchmark à confirmer ; aucun changement des seuils ni activation.

Lot 51 : lot 50 entièrement vert (11 workflows FE, 9 BE, 2395 tests backend, 20 E2E, 2100 HTTP et 60 health). 4/7 scénarios P95 stables ≤ 200 ms. Épinglage de l’optimisation backend 9f860a6 qui mutualise la lecture de l’année courante pour les compteurs autorisés ; phase academic_year acceptée dans le benchmark. Aucun changement de seuil, de corpus ou de contrôle de résultat. Nouvelle recette nécessaire.

Lot 52 : lot 51 FE 11/11, 20 E2E, 2100 HTTP et 60 health ; BE 8/9 (format Ruff, tests non exécutés). P95 suggestions 127,92 ms contre 374,75 ms, trois passages sous 200 ms ; 3/7 scénarios stables au total. Pin fd16cf6 après correctif exact du formatage. Recherche documentaire administrative : action contextuelle depuis l’aperçu élève autorisé, exige lecture élève et les deux droits documentaires, ouvre l’onglet Documents existant via une valeur de tab autorisée. Pas de PDF automatique, pas de contournement des contrôles de délivrance, aucun index de contenu. Tests unitaires des droits et E2E mobile ajoutés. Les autres documents et archives restent à examiner ; CI à confirmer.

Lot 53 : lot 52 backend 9/9, 2397 tests (3 ignorés), recette intégrée 21/21 E2E, 2100/2100 HTTP et 60/60 health (47465452365). P95 globaux 105,72 / 128,00 / 109,32 / 82,40 / 153,18 / 385,11 / 125,78 ms ; 3/7 stables, suggestions stables à nouveau. Audit de la fiche élève : chaque carte officielle suit son propre droit (certificat, fréquentation, demande de dossier). Le raccourci est désormais disponible avec au moins un droit documentaire et lecture élève ; aucun état de retenue demandé sans droit certificat, état inconnu explicite. La requête de retenue utilise la session active, cache par établissement/compte/rôle/élève, annulation, no-store et préfixe d'invalidation conservé. Tests UI et changement de tenant ajoutés. Aucun PDF automatique, aucune modification des contrôles serveur ni des seuils. CI à confirmer.

Lot 54 : lot 53 entièrement vert, 11/11 frontend, 9/9 backend, 2397 tests backend (3 ignorés), 21/21 E2E et 2100/2100 HTTP (47466200914). P95 globaux 75,43 / 85,64 / 241,57 / 57,99 / 301,55 / 310,30 / 90,91 ms, 4/7 stables. Pin fba2a5fc95f5c25e134fa10f9380b610ddc6da74 : branche classe jointe au lot strict des annuaires uniquement si autorisée et demandée, ordre SQL et LIMIT 4 conservés. Une lecture SQL au lieu de deux pour ce parcours ; phase directories couvre désormais aussi les classes groupées. Aucun seuil ou corpus modifié. Gain à mesurer. Voir SPOTLIGHT-PILOT.md pour les critères et les prérequis du pilote, notamment le flag tenant runtime encore absent.

Lot 54 complément : pin 660093249e0ff2dd65864913157f4792b7eace09 après application des deux changements de formatage Ruff aux assertions de test (47499597852). Aucun changement métier ; CI complète requise.

Lot 55 : lot 54 tests backend 2398 réussis, 3 ignorés, 21 E2E, 2100/2100 HTTP (47499801820). P95 79,55 / 303,34 / 113,75 / 67,74 / 295,79 / 345,10 / 104,02 ms ; 3/7 stables. Pin 48c22c51a0486ecd17ca14eddaff8f773ea90a94 : migration 0094, capacité Spotlight tenant authentifiée, défaut false. Recette ajoutée avec A=true (fixture seulement), B=false (défaut migration), admin et élève, refus anonyme. Aucun raccordement frontend opérationnel ni contrôle serveur des recherches ajouté à ce stade. Flag global et seuils inchangés, aucun déploiement.

Lot 56 : lot 55 vert 11/11 FE, 9/9 BE, 2404 tests (3 ignorés), 22 E2E, 2100 HTTP (47500465079). P95 92,16 / 227,82 / 200,86 / 68,79 / 233,82 / 294,76 / 111,11 ms ; 3/7 stables. Backend c9e7152a1551d5138933b5ba8b506983bcbb1bd5 impose la capacité tenant fraîche sur les 13 routes distantes de Spotlight, avec refus 403 avant fournisseur et droits existants conservés. Deux tenants fictifs activés pour conserver les scénarios d'isolation, troisième migré et désactivé par défaut pour tester les 13 refus directs, les routes ordinaires et en-tête contradictoire. Raccordement frontend et mutation administrative restent à faire ; CI à confirmer.

Lot 57 : lot 56 vert 11/11 FE, 9/9 BE, 2421 tests (3 ignorés), 23 E2E, 2100 HTTP (47513907487). P95 136,48 / 326,38 / 149,50 / 256,29 / 194,59 / 198,97 / 167,00 ms ; 3/7 stables. Le flag de build reste le coupe-circuit global ; chaque palette ouverte doit aussi obtenir un true strict de GET /auth/me/spotlight. Clé tenant/compte/rôle, token explicite, AbortSignal, no-store, cache inactif évacué, contrôle toutes les 30 s et au focus/reconnexion. Etat inconnu, chargement, erreur ou false masquent les dossiers, compteurs et aperçus ; navigation locale conservée. Tests hook et E2E des quatre portails en tenant désactivé. Backend inchangé, administration auditée reste à implémenter.

Lot 58 : lot 57 11/11 FE, 9/9 BE, 27 E2E et 2100 HTTP, mixte P95 155,22 ms stable, 3/7 stables au total (47515806034). Pin b48a8a928d78b970f9af1a7f696b601f3c722ede : permission plateforme dédiée (migration 0095), GET/PATCH avec état attendu, motif, verrou et audit transactionnel. Carte de gestion dans la fiche tenant SuperAdmin, confirmation explicite et accès par permission. CI à confirmer ; aucun tenant réel activé.

Lot 58 complément : pin 57b024b189097d0fa46ba8b20b482cabc573812e après correction C408 Ruff du test transactionnel, sans changement métier ; validation CI nécessaire. Le contrôle du motif UI utilise les codes caractères, comme le backend.

Lot 59 : lot 58 vert 11/11 FE, 9/9 BE, 2430 tests (3 ignorés), 27 E2E, 2100 HTTP (47520367141). P95 153,88 / 181,09 / 182,86 / 277,75 / 240,10 / 243,04 / 187,43 ms ; 3/7 stables. Recette HTTP/MySQL indépendante des tests navigateur : comptes opérateurs synthétiques dans les tenants A et B, A configuré plateforme en CI, C désactivé. Vérifie refus sans permission et hors plateforme, activation, recherche, conflit, idempotence, désactivation, journal persistant et rollback après échec forcé de l’audit. Rejouée après les E2E pour éviter toute interférence, avant benchmark. CI à confirmer ; aucun établissement réel ni changement backend.

Lot 59 complément : corpus fixe de pertinence (24 cas positifs sur deux tenants, matricules exacts, noms, inversion, accent, préfixe, faute compatible avec les ancres, classes/alias, reçu, événement). Mesure hit@3, top1 matricules, taille JSON et refus croisés, rapport JSON conservé. Seuil hit@3 >=95 %, matricules exacts 100 %, réponse <=20 Ko, zéro fuite. Ce corpus synthétique contrôlé ne démontre pas la pertinence sur des données réelles, des homonymes nombreux ou des fautes hors ancres. La recette pilote reste requise. Configuration du dépôt : bootstrap_superadmin.py et deploy/linux/gen-env.sh utilisent local comme tenant plateforme ; la configuration effective du serveur n’a pas été vérifiée.

Lot 60 : 47525681153 a passé 27/27 E2E puis échoué au premier login de l’opérateur fictif (422), avant mutation et mesure de pertinence. LoginRequest.email utilise EmailStr ; remplacement du domaine réservé .test par example.com, domaine de documentation accepté par la validation syntaxique. Diagnostics limités aux codes et champs de validation, sans corps ni tokens. Nouvelle CI requise, pas de relâchement de validation.

Lot 60 complément : revue documentaire MVP consignée dans SPOTLIGHT-PILOT.md avec preuves backend 2214e9d et 27 E2E réussis, limitations des fixtures et des fournisseurs explicites. Validation technique limitée aux métadonnées et navigation (pas de texte PDF, pièces jointes ou archives complètes ; pas de fournisseur de certificats élève). Analyse du dernier benchmark complet : P95 handler classe 21,29 ms, mixte 67,68 ms, hors handler respectivement 132,54 et 194,11 ms. Instrumenter auth/flag avant modification des contrôles ou pools ; aucun seuil abaissé. Nouvelle CI de recette encore nécessaire.

Lot 61 : 47531622709 vert 11/11 FE, 9/9 BE, 27 E2E, recette transactionnelle MySQL réussie (activation/désactivation/RBAC/conflit/audit/rollback), pertinence 24/24 Top3, 4/4 matricules Top1, 6/6 négatifs, max 187 octets sur corpus fixe. 2100 HTTP ; P95 80,68 / 98,81 / 311,07 / 321,18 / 158,89 / 394,22 / 115,03 ms ; 3/7 stables. Pin a86405c0a8cfda9bdedc3b9b4b073e8a2c912d77 : Server-Timing test-only exige auth + tenant_gate pour chaque requête réussie ; résidu hors phases mesurées calculé par requête avant agrégation. Pas de changement de seuil ni d'autorisation.

Lot 62 : 47532652392 vert 27 E2E, recette MySQL et corpus 24/24 Top3, 4/4 Top1, 6/6 négatifs, 2100 HTTP. BE 47532573833 : 2432 réussis, 3 ignorés, 1 échec assertion obsolète d'ordre des phases ; pin 69fb91bd66bf96923ce00f2fb3c758a41feb7a02 corrige uniquement ce test. P95 HTTP 306,02 / 165,18 / 328,54 / 110,98 / 447,23 / 410,43 / 169,28 ms, 3/7 stables. Auth P95 41,94–95,44 ms et flag 12,97–35,55 ms ; résidu préfixe 265,75 ms. Pas de preuve de cause unique. Nouvelle recette Chromium mobile 375×820, 150 ms latence, 1,6 Mbps descente / 0,75 Mbps montée, 10 mesures locales et 10 distantes après ouverture et préchauffage ; input→option visible + deux RAF, requête HTTP fraîche vérifiée. Rapport numérique sans PII, objectifs 100/700 ms, échecs de seuil signalés sans prétendre qu'ils passent. Pas de changement d'autorisations, de pool ni de seuil.

Lot 63 : lot 62 vert 11/11 FE, 9/9 BE, 2433 tests (3 ignorés), 27 E2E + recette mobile réussie (47535070981). Mobile P95 local 31,2 ms, distant 445,6 ms, 10 mesures chacun, profil 150 ms, 1,6/0,75 Mbps ; palette préchauffée. MySQL/audit et pertinence 24/24 Top3, 4/4 Top1, 6/6 négatifs toujours verts. 2100 HTTP, P95 258,32 / 116,06 / 227,26 / 85,75 / 292,82 / 246,45 / 123,70 ms, 3/7 stables. Config backend par défaut 10 pool + 20 overflow. Expérience CI séquentielle 10+20 puis 20+10, même plafond de 30 par pool, redémarrage API et même corpus/charge 2100 HTTP chaque profil, rapports séparés. Pas de changement production. L'ordre non contrebalancé et l'état MySQL potentiellement plus chaud du second profil interdisent une conclusion causale ferme. Répéter en ordre inverse avant recommandation ; les seuils restent inchangés.

Lot 64 : 47535825620 vert 11/11 FE, 9/9 BE, 27 E2E + mobile (32,5/444,1 ms), recette transactionnelle et corpus 24/24 Top3, 4/4 Top1, 6/6 négatifs. Comparaison AB 4200/4200 HTTP : baseline P95 210,40 / 115,72 / 212,68 / 86,30 / 311,46 / 314,18 / 123,53 ; candidat 157,25 / 200,17 / 105,14 / 80,26 / 248,56 / 254,54 / 117,07 ms ; 3/7 stables dans les deux. Auth tous fournisseurs 239,78→48,29 ms. Candidat 6/7 P95 agrégés améliorés mais faute et stabilité non résolues. Réplication BA publiée : redémarrage frais de l'API avant chaque profil, même plafond 30, même corpus et seuils ; ordre vérifié dans le rapport, absence de rapport fait échouer la synthèse ; compteurs globaux MySQL Connections, Threads_connected, Threads_created, Aborted_connects avant/après la charge (incluent sondes/activité hors benchmark). Pas de changement de production, aucune conclusion causale ferme ; validation multi-tenant nécessaire.

### Concurrent tenant isolation (CI)

The paired workflow exercises 300 concurrent requests across two enabled synthetic tenants and a disabled tenant, checking exact local Top1, foreign matricule absence and explicit 403. See `docs/SPOTLIGHT-PILOT.md` lot 65 for limitations and pool budget. No production pool change.
