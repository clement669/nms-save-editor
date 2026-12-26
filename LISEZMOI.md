# Éditeur de sauvegarde pour No Man's Sky (essai 0.2.1)

**English:** double-click `EditeurSauvegardeNMS.exe` to open your latest save. Keep the `donnees` folder next to it, and close the game before saving. A backup is made before every save. To change the language, use the list at the bottom of the menu. Full guide: https://github.com/clement669/nms-save-editor

Pour la version Steam sur Windows. Double-clique sur `EditeurSauvegardeNMS.exe` : la partie la plus récente s'ouvre.

- Garde le dossier `donnees` à côté de l'application : il contient les icônes et les modèles 3D.
- Ferme le jeu avant d'enregistrer. L'éditeur refuse d'écrire si le jeu est ouvert.
- Une copie de sécurité est faite avant chaque enregistrement, dans `Documents\Éditeur de sauvegarde NMS\Copies de sécurité`. L'écran « Copies de sécurité » permet de la restaurer.
- « Construire un multi-outil » ajoute un outil dans une place libre, ou change l'apparence d'un outil possédé. Pour les modèles classique, atlantide, sentinelle et royal, l'aperçu n'est qu'un exemple : le jeu calcule la forme à partir du numéro d'apparence.
- Dans chaque équipement, « Optimiser » garde ce que tu as, passe les modules au meilleur rang et les place au mieux. « Overdrive » installe tout ce qui peut l'être et met les caractéristiques au maximum.
- « Modifier l'apparence », sur la page d'un vaisseau ou d'un multi-outil, change ses pièces sans toucher au reste.
- « Envoyer vers… », ou un glisser vers le menu, déplace un objet ou un module dans un autre inventaire qui l'accepte.
- La langue se change dans les paramètres, en haut à droite.
- « Frégates » règle le nom, les statistiques et les traits de ta flotte, et peut y ajouter une frégate.

Le moteur de lecture et d'écriture vient de [NMSE](https://github.com/vectorcmdr/NMSE), par vectorcmdr, sous licence AGPL v3 (dossier `moteur`, fichiers repris sans changement, sauf `Config/AppConfig.cs` et `Models/JsonParser.cs`). L'éditeur suit la même licence : voir `LICENSE`.

Le dossier `paquets/donnees` regroupe en trois fichiers .zip les images et les modèles.

Fabriquer l'application : `dotnet publish -c Release -r win-x64`.

La fenêtre utilise WebView2 (Microsoft), redistribué sous sa licence :

```
Copyright (C) Microsoft Corporation. All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

   * Redistributions of source code must retain the above copyright
notice, this list of conditions and the following disclaimer.
   * Redistributions in binary form must reproduce the above
copyright notice, this list of conditions and the following disclaimer
in the documentation and/or other materials provided with the
distribution.
   * The name of Microsoft Corporation, or the names of its contributors 
may not be used to endorse or promote products derived from this
software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```
