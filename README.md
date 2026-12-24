# No Man's Sky Save Editor

**English** | [Français](README.fr.md)

A graphical save editor for No Man's Sky (Steam, Windows). **Early version, in French only for now.** More languages are planned.

**[Download the latest version](https://github.com/clement669/nms-save-editor/releases/latest)**

## Built on NMSE

This editor runs on the open source engine of **[NMSE (No Man's Save Editor)](https://github.com/vectorcmdr/NMSE)**, by **vectorcmdr**. Reading and writing No Man's Sky saves correctly is the hard part, and that work is theirs. A huge thank you for making it and for sharing it.

My version simply adds a few features and an interface that I personally find nicer to use. NMSE covers far more: every platform, bases, settlements, companions, milestones and so on. If you need any of that, go and get it.

**vectorcmdr, if you're reading this:** help yourself. Take ideas, take the code, put it straight into NMSE if you like it, and maintain it there if you want to. I'd be delighted, and there's no obligation at all. I left comments starting with `NMSE:` in the source to show where things plug in. The best place to start is `Partie.cs`.

## What it does

- Equips a ship or a multi-tool as well as possible, in one click.
- Builds a ship or a multi-tool, with a 3D preview.
- Changes the names, classes and stats of ships, tools, freighter and frigates.
- Adds, moves and finds items across all your inventories.

## Getting started

1. Download `Editeur-de-sauvegarde-NMS.zip` from the [latest release](https://github.com/clement669/nms-save-editor/releases/latest).
2. Unzip it into a folder of your own, such as Documents.
3. Close the game, then open `EditeurSauvegardeNMS.exe`.

Later versions are offered inside the editor and install only when you say yes.

## Your saves

The editor makes a backup before every save, and refuses to write while the game is running. The backups screen lets you go back. Nothing from your game is sent anywhere.

## Also by me

**[NMS Mod Config Menu](https://github.com/clement669/nms-mod-config-menu)**, a settings menu for your No Man's Sky mods: change a value, save, play.

## Licence

The editor is under the [AGPL v3](LICENSE), like NMSE. NMSE's author states that the parts of NMSE reverse engineered from the game are not covered by that licence; I left out the ones I could identify.

No Man's Sky, its icons and its models belong to Hello Games. This project is not affiliated with Hello Games.
