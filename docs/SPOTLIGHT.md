# Spotlight — activation progressive

La palette des pages est locale. La recherche des dossiers appelle GET /admin/search
uniquement quand NEXT_PUBLIC_SPOTLIGHT_REMOTE_SEARCH=true au build Next.js.
Le Dockerfile accepte le même build-arg, false par défaut. Ce n'est pas un flag
runtime ni un flag par tenant : reconstruire l'image pour changer sa valeur.

Avant activation pilote : déployer le backend compatible, vérifier les permissions
et l'isolation, les plans EXPLAIN MySQL et la charge, et supprimer les paramètres
de recherche des access logs, traces et outils de monitoring (noms de mineurs).
Ne pas activer globalement avant cette recette. Un échec distant ne masque pas
les pages locales. La recherche est bornée, annulable, sans persistance volontaire
et le cache de recherche inactif est immédiatement éligible à la collecte.
