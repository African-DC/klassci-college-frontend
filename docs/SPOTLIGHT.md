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
