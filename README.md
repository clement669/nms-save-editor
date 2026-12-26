<img src="icone/icone.svg" width="96" alt="">

# Starwright

**Save Editor for No Man's Sky**

**English** | [Français](README.fr.md)

A graphical save editor for No Man's Sky. Equip your ship in one click, build a new one in 3D, find any item, save, play.

![Building a ship, with its 3D preview](docs/build.png)

**[Download the latest version](https://github.com/clement669/nms-save-editor/releases/latest)** (Windows, Steam version of the game, free, no installer)

**Compatible with the latest version of No Man's Sky** (7.16, *Holiday Expeditions 2026*), on Steam.

*Available in English, French, German, Spanish, Portuguese, Italian, Dutch, Polish, Russian, Japanese, Korean and Chinese.*

## What it does

- **Equips for you.** One click picks the technologies, their best modules and a good layout, for a ship or a multi-tool.
- **Improves what you have.** *Optimize* keeps your technologies, upgrades their modules and rearranges them. *Overdrive* installs everything that fits and maxes out the stats.
- **Builds ships and multi-tools**, piece by piece, with a 3D preview. A new ship joins your collection, or you receive its parts. Exotics and living ships too.
- **Builds corvettes in 3D.** Place, move, rotate, paint and remove parts, without buying anything or filling up your inventory. Start from your own corvette or a brand-new one: the editor shows where each part attaches, and its modules install themselves. Bars show live what each part adds, and the view can go full screen. You can furnish the inside too: windows, stairs, furniture and cargo racks, in a view without the ceiling, one floor at a time.
- **Changes names, classes and stats** of your ships, multi-tools and freighter.
- **Runs your whole fleet.** Frigates (type, stats, traits, repairs, new ones, unique ones), squadron pilots, freighter model and captain. Delete the ships and multi-tools you no longer want.
- **Sets your currencies and your standing**: units, nanites, quicksilver, and every alien race, guild and the outlaws. The local standing of each system you've visited can be set too: it's what a station asks for before accepting you as its director.
- **Teaches you what you're missing.** Technologies, blueprints, refining and cooking recipes, alien words and portal glyphs, one at a time or all together.
- **Takes you places.** Jump straight to any system with its portal address, rename your bases, tidy up your teleporter list, or trigger a space battle.
- **Looks after your companions and settlements**: name, mood, personality and size of your creatures, eggs made ready to hatch, stats and features of your settlements.
- **Moves your journey along.** Milestones, missions, discoveries and every other counter the game keeps, with the rank each one gives you.
- **Gets stuck missions moving.** If a mission waits for something you can no longer do, such as learning new words when you know them all, you can skip that step.
- **Unlocks the rewards you missed**: past expeditions, Twitch drops, quicksilver shop.
- **Dresses your character.** Race, ready-made outfits, every part, pattern and color, plus your title. A 3D preview shows the result live.
- **Finds your items.** Search every inventory at once, then drag one item, or a whole selection, from one to another.
- **Tidies your inventories.** The game's sorts and more: rarity, quantity, use. Stacks of the same item are merged.
- **Suggests names** for your ships, multi-tools, frigates and freighter, using the game's own words.
- **Copies equipment** from one ship or multi-tool to another, with the same bonuses.
- **Gives you a home page of your own.** Pin the pages, ships and actions you use most, with your icons and colors, and get a few tips about your save.
- **Opens and supercharges slots**, one at a time or all together.
- **Opens your latest save by itself**, and lets you switch to another.
- **Lets you go back.** Every save is backed up first, and you can restore it from the backups page: the round shield button at the top, next to the save selector.
- **Offers its own updates**, and installs them only when you say yes.

![A ship's technologies after Overdrive](docs/equipment.png)

## Getting started

1. Download `Starwright.zip` from the [latest release](https://github.com/clement669/nms-save-editor/releases/latest) and unzip it into a folder of your own, such as Documents.
2. Close the game, or go back to its title screen, then open `EditeurSauvegardeNMS.exe`. Your latest save opens.
3. Change what you like, then click *Save*. A summary shows you everything before it is written.
4. Load that save in the game and enjoy!

Keep the `donnees` folder next to the application: it holds the icons and the 3D models.

## Is it safe?

**Windows may show a warning the first time.** The tool isn't signed, because a signing certificate costs money every year. If you downloaded it from this page, choose *More info*, then *Run anyway*. If you'd rather check first, all the code is here, and GitHub builds the file you download directly from it.

- **Your save is copied before every change**, into `Documents\Éditeur de sauvegarde NMS\Copies de sécurité`.
- **It won't save while the game is running**, unless you allow it. The switch appears at the top of the window when the game is open, then shrinks to a small badge once turned on. Use it from the title screen only: if you are in the middle of playing, the game will wipe out your changes.
- **It never overwrites a save the game has changed in the meantime.**
- **It checks its own work.** The new save is read back before it replaces the old one.
- **Nothing from your game is sent anywhere.** It only goes online to check GitHub for updates.
- **To remove it**, delete its folder. Your backups stay in Documents until you delete them.

## Good to know

- It works with the Steam version on Windows. For another platform, use NMSE, below.
- Rewards are unlocked in the save you edit, not in your other ones.
- Only mission steps that wait for a count can be skipped. The others stay locked, so you don't miss an item or an event.
- Raising milestones may make the game unlock the matching Steam achievements, and those can't be undone.
- The difficulty settings aren't in the editor yet. NMSE handles them.
- A corvette must keep its required parts (cockpit, habitation, access, landing gear, reactor, engine and weapon) and hold together as one piece. The editor tells you what's missing before saving. A corvette can only be deleted in the game.
- The save doesn't always say what a ship looks like, so some have no 3D preview until you tell the editor which parts they have.
- It follows the language of Windows. You can pick another one in the settings, at the top right. The translations haven't been proofread by native speakers yet, so corrections are welcome.
- The tool is young. If something looks wrong, [tell me here](https://github.com/clement669/nms-save-editor/issues).

## You may also like

**[Startuner](https://github.com/clement669/nms-mod-config-menu)** (first called NMS Mod Config Menu), my other No Man's Sky tool: a settings menu for your mods. Change a value, flip a switch, save, play. The "Startuner" button in the left menu opens it directly, and it has the same button to come back here.

## Thank you, NMSE

This editor runs on the open source engine of **[NMSE (No Man's Save Editor)](https://github.com/vectorcmdr/NMSE)**, by **vectorcmdr**. Reading and writing No Man's Sky saves correctly is the hard part, and that work is theirs. A huge thank you for making it and for sharing it. My version simply adds a few features and an interface that I personally find nicer to use.

> **A note for vectorcmdr:** if anything here is useful to you, feel free to draw on it, or to use the code in NMSE and maintain it there, if you ever wish to. I'm perfectly fine with that, and it would be my pleasure. Just in case, comments starting with `NMSE:` in the source explain how the pieces fit together, beginning with `Partie.cs`.

## Licence

© 2026 Clément Gagnot. The editor is under the [AGPL v3](LICENSE), like NMSE. NMSE's author states that the parts of NMSE reverse engineered from the game are not covered by that licence; I left out the ones I could identify.

---

Unofficial project, not affiliated with Hello Games. No Man's Sky, its icons and its models belong to Hello Games. Fonts: Red Hat Display and Red Hat Text, under the SIL Open Font License. 3D: three.js, under the MIT licence. Icons: Tabler Icons, under the MIT licence.
