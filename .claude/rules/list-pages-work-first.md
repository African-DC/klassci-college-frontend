# Rule: Pages de liste, la liste d'abord

## Quand s'active

Quand je crée ou redesigne une page qui affiche des enregistrements (paiements, élèves, inscriptions, notes) avec un résumé ou des filtres.

## Règles mesurables

1. La première ligne de données est entièrement visible sans défilement à 1366 × 768 et à 360 × 800.
2. Un résumé (totaux, financeurs, récapitulatif) n'est jamais au-dessus de la liste. Il s'ouvre dans une feuille, et chacune de ses lignes filtre la liste. Seule exception : un bandeau de quatre chiffres clés compact (une ligne au bureau, deux colonnes au téléphone), qui doit laisser la première ligne visible (règle 1).
3. Sur téléphone, au plus quatre commandes de liste (recherche, statut, filtres, bascules) entre le titre et la première ligne. Les actions d'en-tête se comptent à part.
4. Cibles tactiles d'au moins 44 px sur téléphone (`h-11`).
5. Une requête en échec n'est jamais affichée comme une liste vide : un message et « Réessayer ».
6. Les filtres vivent dans l'adresse (`useFiltresUrl`) : rechargement, retour arrière et lien partagé gardent l'écran.
7. Un élément collant (en-tête de tableau, barre) ne cache jamais le focus : `scroll-mt-*` sur les lignes.
8. Chaque restriction active a sa puce retirable. Une année ou un périmètre autre que le défaut se voit sur la page, jamais seulement dans la feuille.

## Pourquoi

Sur le journal des paiements, vingt financeurs empilés au-dessus de la liste la rendaient inaccessible. La caissière ou la comptable veut une ligne, pas un tableau de bord. Une panne lue comme « aucun résultat » fait conclure à une caisse vide. Un filtre invisible fausse des totaux qu'on croit justes.

Le test de Mme Diallo (`ux-target-user-reality.md`) s'applique : papier en main, peut-elle trouver le versement sans formation, en un geste ?

## Sources

- Divulgation progressive : https://www.nngroup.com/articles/progressive-disclosure/
- Onglets et sections : https://design-system.service.gov.uk/components/tabs/
- Filtres de liste : https://baymard.com/blog/ecommerce-filter-ui
- Focus non masqué (WCAG 2.2) : https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html

## Ajouter une page au contrôle CI

1. Ajouter une entrée dans `PAGES` de `e2e/list-pages-work-first.spec.ts` : chemin, nom, sélecteur de la première ligne (bureau et téléphone), barre d'outils (`data-toolbar`).
2. Marquer les lignes avec `data-testid` et fixer les réponses de l'API avec `page.route` (jamais la base de démonstration).
3. Le job `e2e` de `.github/workflows/e2e.yml` lance `pnpm test:e2e` sur chaque pull request vers `develop`, `staging` et `main`. Rien à ajouter au workflow. Le contrôle doit être vert avant fusion.

## Voir aussi

- `redesign-premium.md` : un résumé persona-first, filtres en puces.
- `premium-design-system.md` : `PageHero` et sa variante `compact`.
