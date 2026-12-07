---
title: Making Things with Astrid
description: A step-by-step tutorial for building your approved character on the Astrid website, plus how to make abilities and request items.
sidebar:
  order: 2
---

Astrid is the server's combat bot. She runs battles and holds your characters, their abilities, and their items.

Astrid comes in two halves:

- **The website**, [Astrid](https://project-astrid-production.up.railway.app/), is where things are made. You make and edit characters there, look through the ability library, build new abilities, and request gear.
- **Discord** is where fights happen. The battle panel, `/act`, `/skill`, `/item`, and the other fight commands all stay in Discord.

This page is a full walkthrough. It takes you from an approved character sheet to a working character inside Astrid, one step at a time, and explains every word as it comes up. Keep your approved sheet open in one tab and the Astrid website in another. You will copy from the sheet as you go.

If you have not submitted a character yet, start with [Templates](../../rules/templates/) and get your sheet approved first. Come back here after that.

## Words to know first

You will see these words on your sheet and in Astrid's commands. Here is what each one means.

### The six stats

Every character has six stats. They are numbers that say what your character can do in a battle. Your character does not know these numbers in the story. They are only for us, the players.

- **HP** is health. It is how much damage your character can take before they start to Flicker. At 0 HP a Gem Poofs and an Organic Collapses.
- **ATK** is physical strength. It is added to the damage of every weapon hit and every physical move. Weapons add to it.
- **DEF** is how well your character soaks physical hits. Every physical hit against them is cut by DEF divided by 4. Armor adds to it.
- **SPD** is quickness. It sets who acts first in a round, and every 4 SPD makes your character a little harder to hit.
- **INT** is how fast your character learns and notices things. Every magic hit against them is cut by INT divided by 4. INT never grows with level.
- **MAG** is how strong your character's magic is. It is added to the damage of SPELLs and sets how hard they are to resist.

### Gem-Type profile

A **Gem-Type profile** is the base version of a Gem's type: its starting stats and its built-in powers. Astrid already knows every profile. When you make a Gem, you only pick the type, and Astrid fills in the base stats and powers for you. You can read every profile in [Gem-Types](../../gem-types/).

### Modifier

A **modifier** is the Era or essence your Gem was made from. It is on your sheet as the Era. It changes the starting stats a little and gives your Gem a Special, a small extra power. Every Gem has exactly one. Astrid applies it for you when you pick it during creation. See [Modifiers](../../rules/modifiers/).

### Cut Quality

**Cut Quality** is how well your Gem was made: Standard, Perfect, or Defective. Most Gems are Standard, which changes nothing. Perfect and Defective change stats. Cut Quality is separate from the modifier and stacks on top of it. Only staff can set it in Astrid, so there is a step for that below.

### SP and the Star Gauge

**SP** is what moves cost to use in battle. SP is not stored on one character. Your whole party shares one SP pool.

The **Star Gauge** is a meter with 10 marks, also shared by your side. It fills as the battle goes on: at the start of rounds, on critical hits, on dodges, and when someone Defends. Every time it fills up, your party gains 5 SP. The pool can hold at most 9 SP.

### Powers, spells, moves, and SKILLs

These words sound alike, so here is the difference:

- **Powers and abilities** are the general words for what your character can do. They are listed on your sheet under Powers & Abilities.
- **Spells** are uses of a Gem's built-in powers. If your Gem-Type has a power, its spells come with the profile. Astrid already has them. You use them with `/act` in battle.
- **Custom abilities** are powers you build yourself in the Astrid website's Builder. If your approved sheet has a power that is not part of the Gem-Type profile, you build it there, and staff review it.
- **SKILLs** are things your character learned, like Swordsmanship or Acrobatics. They are not powers from the gemstone. Staff record them for you, and you use them with `/skill` in battle. See [SKILLs](../../rules/skills/).

### Level and EXP

New characters start at **Level 1** with **0 EXP**, even if they are very old in the story. Winning battles earns EXP, and EXP raises the level. Astrid tracks both for you.

## Step 1: Log in

Open [Astrid](https://project-astrid-production.up.railway.app/) and press **Log in with Discord** in the top right corner. Discord asks you to let Astrid see your name and picture. Say yes. You come back to the website with your Discord picture in the corner.

Your characters belong to the Discord account you log in with, so use the same account you play on.

## Step 2: Make the character

Go to **Characters**, then press **Create a character**. The page has two tabs, **Gem** and **Organic**. Pick the one your sheet is.

### If your character is a Gem

Fill in:

- **Name**: copy the Name from your sheet.
- **Gem-Type**: pick the Gem Type from your sheet. This one pick sets the base stats and the built-in powers. A picture of the gemstone shows up when you pick, so you can check it is the right one. Some types are listed more than once, like Peridot (Era 0), Peridot (Era 1), and Peridot (Era 2A). Pick the one that matches your sheet.
- **Modifier**: pick the Era from your sheet. Pick **None** only if your sheet says Standard. Astrid applies the stat changes and the Special for you.
- **Driving emotion**: only Era 2A Gems need this. It is the emotion that drives your Gem. If your sheet does not name one, pick the emotion that fits them best. You only get to choose it once, so pick well.

Press **Create Gem**. Astrid builds the stats from the Gem-Type profile plus the modifier, the same math shown on your sheet.

### If your character is an Organic

Organics have no Gem-Type profile, so you type the stats in yourself. Fill in the **Name** and the six stats, **HP**, **ATK**, **DEF**, **SPD**, **INT**, and **MAG**, copied from your sheet. The page shows an average adult human as a guide.

HP can be at most 20 plus twice the DEF. If your sheet's numbers are higher than the website allows, ask staff. They can set the numbers for you from the character's page.

Press **Create Organic**.

### Check the character sheet

After you create the character, the website opens their sheet. You can always find it again under **Characters**, then **My characters**.

Compare every number on the sheet to your approved sheet, one by one. Two things can make a number look wrong at this point, and both are normal:

1. **Cut Quality is not added yet.** Every new character starts with a Standard cut. If your sheet says Perfect or Defective, the numbers will not match until staff set it in Step 3.
2. **Level is not added yet.** New characters start at Level 1. Staff set a different level only if your approved sheet says so.

If the numbers are off by a little in several places, the wrong modifier was probably picked. You cannot change the numbers yourself. Ask staff to fix it, or delete the character with the **Delete** button on its sheet and make it again.

### Add the flavor

Press **Edit** on the sheet. This page holds the parts that are yours to change at any time: nicknames, an About section, likes, dislikes, height in centimeters (copy it from Natural Height on your sheet), and battle flavor lines. Flavor lines are short lines your character might say in a fight, one per line. Press **Save flavor** when you are done.

The numbers are not on this page. They stay as approved.

## Step 3: Ask staff for the parts only they can add

Some parts of your sheet can only be added by staff. Send staff a message with your character's name and ask for these, as needed:

- **Cut Quality.** If your sheet says Perfect or Defective, staff set it on the character's page. Perfect Gem adds +2 HP, +1 ATK, and +1 MAG. Perfect Polish, for Metals, adds +2 HP, +1 ATK, and +1 DEF. Defective takes 1 off two stats, which are named on your sheet. Standard needs nothing.
- **SKILLs.** For each learned SKILL and Expertise on your sheet, staff run `/setskill` in Discord. After that, your SKILLs show in the Skills part of your character sheet.
- **Signature Ability.** If your Gem-Type has a Signature Ability with more than one version, staff set which one your character has.
- **Level.** Only if your approved sheet says your character starts above Level 1.

When staff say they are done, open the sheet again. Now every number should match your approved sheet.

## Step 4: Give them their powers

Your sheet lists Powers & Abilities. They reach Astrid in two ways.

### Powers that come with the Gem-Type

If a power on your sheet comes from your Gem-Type profile, it is already in Astrid. You do not need to make it. The **Abilities** part of your character sheet lists these, and each one has a tag:

- **In fights** means Astrid runs it in battle. In a fight, `/act` and the Act button list it.
- **Roleplay only** means Astrid knows about it but cannot run it in a fight yet. You can still use it in the story, and whoever runs the battle can handle it by hand.

The same goes for your modifier's Special.

### Powers you make yourself

If your approved sheet has a power that is not part of the Gem-Type profile, you build it in the **Builder**. Open **Builder** from the top menu. Make one build for each such power.

First pick what it is:

- **Ability** for a power. Abilities carry spells.
- **Skill** for something your character learned. Skills carry moves.

Then fill in:

- **Name**: copy the power's name from your sheet.
- **Parent Ability**: only if the power grows out of another one. Leave it on None otherwise.
- **Rating**, **Type**, and **Class**: copy them from your sheet. The Rating runs from Limited (1) to Perfect (6).
- **Origin**: where the power comes from. This is optional.
- **Description**: what the power does, in plain words.
- **Passives**: anything the power does on its own, without being used. Give each one a name, what it does, and when it happens, like "When you are hit" or "At the start of your turn".
- **Spells**: each use of the power that costs SP. Give each one a name, a type, its SP cost, the Expertise it needs, and what it does. Copy the SP cost from your sheet. If your sheet has no cost written, use this guide: 1 SP is a small effect, 2 to 3 is useful, 4 to 5 is a strong group effect, and 6 or more is the most powerful. Costs run from 0 to 9. Tick **Passive** for a spell that costs no SP.
- **Weaknesses**: what the power cannot do, what stops it, or what it costs the user.

You will see boxes for an **Effect string** and **Cast rules**. These are optional. The effect string is what lets Astrid run a spell by herself in a fight. Under the box, the page reads back in plain words what the string will do. If you leave it empty, the spell is text only, and staff can add the effect string when they review it.

Press **Submit for staff review**. The next page shows your build in the submission format, ready to paste into Discord. Your build enters the ability library only after staff approve it. Once it is approved, staff link it to your character, and it shows up on your character sheet.

## Step 5: Give them their gear and items

Your sheet can list up to two weapons, one armor, and two accessories. All gear reaches Astrid through requests, because staff check each piece. Consumables, like potions and snacks, go through the same requests.

### Requesting gear

Open **Items** from the top menu. The **Item catalog** lists every finished item, sorted by kind. To ask for one, go to **Request gear**. It has two parts:

- **Pick from the catalog**: choose your character and the item, then press **Request this item**. Use this when the item you want is already in the catalog.
- **Build a custom item**: choose your character and the type of item, then fill in the name, a short abbreviated name, and the description from your sheet. Fill in the numbers the item has, like an ATK bonus for a weapon or a DEF bonus for armor. You can leave the rest empty. Press **Submit the request**.

Send one request per piece on your sheet.

A starting weapon, one your character already has when their sheet is approved, can give at most +4 ATK, or +6 for United Frontier-born Gems and S.T.O.R.M. members. Tick **This is a character's starting weapon** and pick who holds it, and the website checks the limit for you.

For consumables, fill in what the item does: healing dice, SP restored, a status it cures, or a short stat boost. Healing dice usually come in three sizes: 2d4 (small), 2d8 (standard), and 4d8 (rare).

Staff review every request. Your requests and their answers are under **My requests**. An approved item goes straight into your character's inventory. A denied one comes back with a note saying why.

### Wearing gear

Open your character's sheet. Items you own show in the **Items** part. Under **Equipment**, pick a slot next to an item and press **Equip**. The slots are weapon, second weapon, armor, and two accessory slots. To take a piece off, press its **Unequip** button.

Weapons set how your character hits and how much damage a FIGHT does. Armor and accessories add their listed bonuses to your stats.

### Carrying limits

Each character can only carry so much: Organics hold 5 item units and Gems hold 10. Stacks count toward the limit. A bag accessory adds more room, and Pearls and characters with the Hammerspace passive have no limit.

In battle, `/item` or the Item button uses a consumable. Each character can use one item per round, and items do not cost SP.

## Step 6: Check everything works

Before your first battle, open your character sheet and go through this list with your approved sheet next to it:

1. Every stat matches your sheet.
2. Your SKILLs are in the Skills part.
3. Your powers are in the Abilities part, including any custom ones staff approved.
4. Your gear is equipped and your items are listed.
5. If you can, join a test battle or ask staff to start one, and press the Act button to see your full move list.

The **Compare** button puts two characters side by side, which helps if you want to check one against another.

If something is missing, it is almost always one of these:

- A staff step from Step 3 is not done yet.
- A custom ability or item request is still waiting for staff review. Check **My requests** for items.
- An approved custom ability has not been linked to your character yet. Ask staff.

## Making more things later

Once your character is set up, the same pages cover everything else:

- **New powers** your character learns later: the **Builder**, same as Step 4.
- **New gear and consumables**: **Request gear**, same as Step 5.
- **Story details** like likes, height, or flavor lines: the **Edit** page.

Staff make the rest. Ask staff if you need one of these:

- **Enemies** and **encounters** for battles, which staff build on the website and start in Discord with `/startencounter`.
- **Fusions**, with `/createfusion` in Discord. A fusion can have its own move on top of the moves it borrows from its parts. See [Fusion](../../rules/fusion/).
- **Custom damage types**, with `/adddamagetype`, for moves that need their own math.

## Quick tips

- The website's **Guides** page lists where everything lives. Type `/help` in Discord for the short list of fight commands.
- Most lists on the website have a search box. Start typing a name to find it fast.
- Your character pages work on a phone too, so you can check your sheet during a fight.
- When in doubt about a custom ability, submit it anyway. Staff review is there for anything you are unsure about, and they can help fix the cost or the effect.
