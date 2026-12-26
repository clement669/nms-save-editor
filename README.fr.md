<img src="icone/icone.svg" width="96" alt="">

# Starwright

**Éditeur de sauvegarde pour No Man's Sky**

[English](README.md) | **Français**

Un éditeur de sauvegarde graphique pour No Man's Sky. Équipe ton vaisseau en un clic, construis-en un nouveau en 3D, retrouve n'importe quel objet, enregistre, joue.

![La construction d'un vaisseau, avec son aperçu 3D](docs/construire.png)

**[Télécharger la dernière version](https://github.com/clement669/nms-save-editor/releases/latest)** (Windows, version Steam du jeu, gratuit, sans installateur)

**Compatible avec la dernière version de No Man's Sky** (7.16, *Holiday Expeditions 2026*), sur Steam.

*Disponible en français, anglais, allemand, espagnol, portugais, italien, néerlandais, polonais, russe, japonais, coréen et chinois.*

## Ce qu'il fait

- **Il équipe à ta place.** Un clic choisit les technologies, leurs meilleurs modules et une bonne disposition, pour un vaisseau ou un multi-outil.
- **Il améliore ce que tu as.** « Optimiser » garde tes technologies, passe leurs modules au meilleur rang et les replace. « Overdrive » installe tout ce qui peut l'être et met les statistiques au maximum.
- **Il construit des vaisseaux et des multi-outils**, pièce par pièce, avec un aperçu 3D. Le nouveau vaisseau rejoint ta collection, ou tu reçois ses pièces. Exotiques et vaisseaux vivants compris.
- **Il construit des corvettes en 3D.** Pose, déplace, tourne, peins et retire les pièces, sans rien acheter ni remplir ton inventaire. Pars de ta corvette ou d'une toute neuve : l'éditeur montre où chaque pièce s'accroche, et ses modules s'installent tout seuls. Des curseurs montrent en direct ce que chaque pièce apporte, et la vue passe en plein écran. L'intérieur s'aménage aussi : fenêtres, escaliers, meubles et porte-bagages, dans une vue sans plafond, étage par étage.
- **Il change les noms, les classes et les statistiques** de tes vaisseaux, de tes multi-outils et de ton cargo.
- **Il gère toute ta flotte.** Frégates (type, statistiques, traits, réparations, nouvelles, uniques), pilotes de l'escadron, modèle et capitaine du cargo. Supprime les vaisseaux et les multi-outils dont tu ne veux plus.
- **Il règle tes monnaies et ta réputation** : unités, nanites, vif-argent, et chaque peuple, chaque guilde et les hors-la-loi. La réputation locale de chaque système visité se règle aussi : c’est elle que demande une station pour t’accepter comme directeur.
- **Il t'apprend ce qui te manque.** Technologies, plans, recettes de raffinage et de cuisine, mots extraterrestres et glyphes des portails, un par un ou d'un coup.
- **Il t'emmène ailleurs.** Va directement dans n'importe quel système avec son adresse de portail, renomme tes bases, fais le tri dans tes téléporteurs, ou provoque un combat spatial.
- **Il s'occupe de tes compagnons et de tes colonies** : nom, humeur, caractère et taille de tes créatures, œufs prêts à éclore, statistiques et particularités de tes colonies.
- **Il fait avancer ton voyage.** Étapes, missions, découvertes et tous les autres compteurs du jeu, avec le palier que chacun te donne.
- **Il débloque les missions coincées.** Si une mission attend quelque chose que tu ne peux plus faire, comme apprendre des mots alors que tu les connais tous, tu peux passer cette étape.
- **Il débloque les récompenses manquées** : expéditions passées, diffusions Twitch, boutique vif-argent.
- **Il habille ton personnage.** Peuple, tenues toutes prêtes, chaque pièce, motif et couleur, et aussi ton titre. Un aperçu 3D montre le résultat en direct.
- **Il retrouve tes objets.** Cherche dans tous les inventaires à la fois, puis glisse un objet, ou tout un groupe, de l'un à l'autre.
- **Il range tes inventaires.** Les tris du jeu, et d'autres : rareté, quantité, utilité. Les piles d'un même objet sont réunies.
- **Il propose des noms** pour tes vaisseaux, multi-outils, frégates et ton cargo, avec les mots du jeu.
- **Il copie un équipement** d'un vaisseau ou d'un multi-outil à un autre, avec les mêmes bonus.
- **Il t'offre un accueil à ton goût.** Épingle les pages, les vaisseaux et les actions dont tu te sers le plus, avec tes icônes et tes couleurs, et reçois quelques conseils sur ta partie.
- **Il ouvre et surcharge les emplacements**, un par un ou tous ensemble.
- **Il ouvre tout seul ta dernière sauvegarde**, et te laisse en choisir une autre.
- **Il permet de revenir en arrière.** Chaque enregistrement est précédé d'une copie, que tu peux restaurer depuis la page Copies de sécurité : le bouton rond avec un bouclier, en haut, à côté du choix de la sauvegarde.
- **Il propose ses mises à jour**, et ne les installe qu'avec ton accord.

![Les technologies d'un vaisseau après Overdrive](docs/equipement.png)

## Pour commencer

1. Télécharge `Starwright.zip` depuis la [dernière version](https://github.com/clement669/nms-save-editor/releases/latest) et décompresse-le dans un dossier à toi, comme Documents.
2. Ferme le jeu, ou reviens à son écran titre, puis ouvre `EditeurSauvegardeNMS.exe`. Ta dernière sauvegarde s'ouvre.
3. Change ce que tu veux, puis clique sur Enregistrer. Un résumé te montre tout avant l'écriture.
4. Charge cette sauvegarde dans le jeu et profite !

Garde le dossier `donnees` à côté de l'application : il contient les icônes et les modèles 3D.

## Est-ce sans risque ?

**Windows peut afficher un avertissement la première fois.** L'outil n'est pas signé, car un certificat de signature se paie chaque année. Si tu l'as téléchargé depuis cette page, choisis *Informations complémentaires*, puis *Exécuter quand même*. Si tu préfères vérifier d'abord, tout le code est ici, et c'est GitHub qui en tire directement le fichier que tu télécharges.

- **Ta sauvegarde est copiée avant chaque changement**, dans `Documents\Éditeur de sauvegarde NMS\Copies de sécurité`.
- **Il n'enregistre rien pendant que le jeu tourne**, sauf si tu l'autorises. L'interrupteur apparaît en haut de la fenêtre quand le jeu est ouvert, puis se réduit à une pastille une fois activé. Sers-t'en seulement depuis l'écran titre : si tu es en train de jouer, le jeu effacera tes changements.
- **Il n'écrase jamais une sauvegarde que le jeu a modifiée entre-temps.**
- **Il vérifie son propre travail.** La nouvelle sauvegarde est relue avant de remplacer l'ancienne.
- **Rien de ta partie n'est envoyé.** Il ne va sur Internet que pour chercher ses mises à jour sur GitHub.
- **Pour le supprimer**, efface son dossier. Tes copies de sécurité restent dans Documents tant que tu ne les effaces pas.

## Bon à savoir

- Il fonctionne avec la version Steam, sur Windows. Pour une autre plateforme, utilise NMSE, plus bas.
- Les récompenses sont débloquées dans la partie que tu modifies, pas dans les autres.
- Seules se passent les étapes de mission qui attendent un compte. Les autres restent verrouillées, pour ne pas te faire manquer un objet ou un événement.
- Augmenter les étapes peut amener le jeu à débloquer les succès Steam correspondants, et c'est définitif.
- Les réglages de difficulté ne sont pas encore dans l'éditeur. NMSE gère la difficulté.
- Une corvette doit garder ses pièces obligatoires (cockpit, habitacle, accès, train d'atterrissage, réacteur, moteur et arme) et tenir d'un seul bloc. L'éditeur te dit ce qui manque avant d'enregistrer. Une corvette ne se supprime que dans le jeu.
- La sauvegarde ne dit pas toujours à quoi ressemble un vaisseau : certains n'ont pas d'aperçu 3D tant que tu n'as pas indiqué leurs pièces à l'éditeur.
- Il suit la langue de Windows. Tu peux en choisir une autre dans les paramètres, en haut à droite. Les traductions n'ont pas encore été relues par des personnes dont c'est la langue : les corrections sont les bienvenues.
- L'outil est jeune. Si quelque chose te semble faux, [dis-le ici](https://github.com/clement669/nms-save-editor/issues).

## Tu aimeras peut-être aussi

**[Startuner](https://github.com/clement669/nms-mod-config-menu/blob/main/README.fr.md)** (d'abord nommé NMS Mod Config Menu), mon autre outil pour No Man's Sky : un menu de réglages pour tes mods. Change une valeur, bascule un interrupteur, enregistre, joue. Le bouton « Startuner », dans le menu de gauche, l'ouvre directement ; il a le même bouton pour revenir ici.

## Merci à NMSE

Cet éditeur s'appuie sur le moteur open source de **[NMSE (No Man's Save Editor)](https://github.com/vectorcmdr/NMSE)**, de **vectorcmdr**. Lire et écrire correctement les sauvegardes de No Man's Sky, c'est le plus difficile, et ce travail est le sien. Un immense merci pour l'avoir fait, et pour l'avoir partagé. Ma version ajoute simplement des fonctionnalités et une interface graphique plus agréable selon moi.

> **Un mot pour vectorcmdr :** si quelque chose ici t'est utile, libre à toi de t'en inspirer, ou d'utiliser le code dans NMSE et de l'y maintenir, si un jour tu le souhaites. Je suis parfaitement d'accord, et ce serait avec grand plaisir. Au cas où, des commentaires qui commencent par `NMSE:` expliquent dans le code comment les morceaux s'assemblent, à partir de `Partie.cs`.

## Licence

© 2026 Clément Gagnot. L'éditeur est sous licence [AGPL v3](LICENSE), comme NMSE. L'auteur de NMSE précise que les parties de NMSE tirées du jeu par rétro-ingénierie ne sont pas couvertes par cette licence ; j'ai laissé de côté celles que j'ai pu identifier.

---

Projet non officiel, sans lien avec Hello Games. No Man's Sky, ses icônes et ses modèles appartiennent à Hello Games. Polices : Red Hat Display et Red Hat Text, sous licence SIL Open Font License. 3D : three.js, sous licence MIT. Icônes : Tabler Icons, sous licence MIT.
