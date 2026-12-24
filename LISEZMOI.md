# Éditeur de sauvegarde pour No Man's Sky (essai 0.1.6)

Pour la version Steam sur Windows. Double-clique sur `EditeurSauvegardeNMS.exe` : la partie la plus récente s'ouvre.

- Garde le dossier `donnees` à côté de l'application : il contient les icônes et les modèles 3D.
- Ferme le jeu avant d'enregistrer. L'éditeur refuse d'écrire si le jeu est ouvert.
- Une copie de sécurité est faite avant chaque enregistrement, dans `Documents\Éditeur de sauvegarde NMS\Copies de sécurité`. L'écran « Copies de sécurité » permet de la restaurer.
- « Construire un multi-outil » ajoute un outil dans une place libre, ou change l'apparence d'un outil possédé. Pour les modèles classique, atlantide, sentinelle et royal, l'aperçu n'est qu'un exemple : le jeu calcule la forme à partir du numéro d'apparence.
- « Envoyer vers… », ou un glisser vers le menu, déplace un objet ou un module dans un autre inventaire qui l'accepte.
- « Frégates » règle le nom, les statistiques et les traits de ta flotte, et peut y ajouter une frégate.

Le moteur de lecture et d'écriture vient de [NMSE](https://github.com/vectorcmdr/NMSE), par vectorcmdr, sous licence AGPL v3 (dossier `moteur`, fichiers repris sans changement, sauf `Config/AppConfig.cs`). L'éditeur suit la même licence : voir `LICENSE`.

Le dossier `paquets/donnees` regroupe en trois fichiers .zip les images et les modèles.

Fabriquer l'application : `dotnet publish -c Release -r win-x64`.
