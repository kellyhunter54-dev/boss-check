// The to do list. Claude reads this file when Kelly says to check the to do list.
// Each one: what, then what is known or still needed. When something is finished, move it to the last group with the date.
const TODO=[
 ['Working on now',[
  ['Infinity at the end','In the Phoenix video the hits stayed as strong as with Infinity for about 1.5 seconds after its icon was gone. Seen once, so it is not counted. A second video with Infinity running out would show if it is real.'],
  ['Artifact descriptions','All 35 you own are read, Dec 31. Still cut off: the last words of Peach Tree Herb Pouch and of Mummydog’s Bandages. The 5 you do not own stay from the wiki: Chalice, Lit Lamp, Ancient Text Piece, Cursed Doll and Reindeer’s Spear.'],
  ['Hexagon Necklace','It really reaches 3 stacks, seen in your video, and it does not start with one. Still needed: the second each stack comes, and if they add up or multiply. Any fight of 70 seconds with it on shows both.'],
  ['Your MP potion','How it grows is solved, see the Math page. In the boss video yours filled you up completely every time, so it gives at least about 11,600, which is stage 16 or higher. Still needed from your main: its stage, its level and what you have the auto setting on.'],
  ['What the companion copies','It keeps the stats and buffs from the moment you summon it, debuffs too. Seen in the video: yours ran out and its hits did not drop, and casting Bless again did not make them go up. Counted: nothing you cast after the summon reaches it, unless the skill says companions. Not tested: if allied players (Bless, Holy Magic Shell, Advanced Blessing, Heal) includes it. One short video would show it: summon with no buffs, then cast Bless.'],
  ['Companion attack rate','72% at level 4 is read. Levels 1, 2, 3 and 5 and up are still needed, for every job.'],
  ['Attacks a second','Looks like exactly 1 a second without Attack Speed. Bishop gave 1.00, the Night Lord companion 1.00 with your Attack Speed, and Blaze Wizard about 0.98. Needs the level 30 and the other accounts to prove it.'],
  ['The extra 1.5 in Gemby’s sheet','Something multiplies the damage by 1.5, but it is not your attack rate. Needs the DPS number the sheet was worked back from.']]],
 ['Next',[
  ['HP left at the top of the page','It comes from a quick average and says 47.8% for Master Red Nirg. Playing the whole fight, like Live fight, Cubes and Combinations do, says 50.2%. Your real fight ended at 47%. Both should be the same number.'],
  ['Live cube help','Tested with your one reroll picture and made-up rolls. Still needed: a real cubing session.'],
  ['Breakthrough stages','Groups, times and speeds of 36-13 and 36-14 are in, from your runs on Jan 1 (35.8 and 37.0 seconds). Still needed: your breakthrough preset (scan it), the skills of its companion, and which mob is the Elderwraith and which the Nightshadow.'],
  ['DPS page','The first version is in: every buff on a timeline, hold or auto for each skill, and a button that finds the best timing. Click a skill to see its damage, the buffs behind it and what other moments would give. Next: test one of its plans in a real fight.'],
  ['Gear sim','Working. It gets better with every artifact line and companion skill you add.'],
  ['Bahamut','Counted as hitting with the buffs you have at that moment, not the ones from its cast. To see it: cast it with every buff on and watch if its hits drop after they run out. Also count its hits: 7 is used now, one every 4 seconds, the first one 4 seconds after the cast.'],
  ['All companion skills','Read them from one video that goes through each companion.'],
  ['World Boss test run','Prediction in Chapter Boss gear with the Night Lord: 134Qa in 60 seconds, 176Qa in 90, 255Qa in 120. Needs the real damage and how long a run lasts.'],
  ['Time limit of each boss','Elite Scarlet Phoenix and Master Red Nirg are both 70 seconds. The rest use 60 until you type them.'],
  ['Triumph Feather','Its 45% chance while awake fits the video, but only 8 of them were counted.']]],
 ['Small numbers that are off',[
  ['Defense on Shamaness Marble','Its line is 7%, but the site counts it as 7 flat. It only matters if you equip it.'],
  ['Attack Speed in the Chapter Boss preset','The game shows 89.3%, the site 89.4%. Everything else on that screen matches. It costs one attack in about 1,900, so it can wait. The town number with that preset on would help.'],
  ['Invincible','The game always gives 1 INT less than the math says. The site takes 1 off, but why is not known.']]],
 ['Not seen in the game yet',[
  ['Hero Power','Main stat at stages 3, 6, 7 and 9.'],
  ['Hero’s Journey','Chapters 42 to 50.'],
  ['Artifact lines','The amounts shown in italics on the Math page.'],
  ['Artifact Resonance','The top level below 24 stars.']]],
 ['Later',[
  ['Gear presets made by hand',''],
  ['Wind Archer','Fix what is off, and add its skills.'],
  ['Skills of the other classes','Their damage still uses half basic attacks, half skills.'],
  ['Skills page','Heal and Divine Protection still show old text.']]],
 ['Done',[['Cube calculator','Jan 2: the chances of lines 1, 2 and 3 match the game, and bonus potential uses the same ones. A cube that ranks up rolls a fresh set at the new rank.'],['Second boss test','Jan 1: Master Red Nirg on full auto, 70 seconds. The site says 48.4% HP left with your new potential, the real fight ended at 47%. Every cooldown on screen was where the site has it.'],['How long casts take','Dec 31: timed in your full auto video. A buff takes about 0.42 seconds and Angel Ray, Bahamut and Genesis about 0.6 each, with your Attack Speed. The game casts in the order of your skill bar.'],['The missing 1.187','Dec 31: solved, and the number is gone. Infinity grows by 1.8% a second at your skill level, not 1%, and your Attack buffs multiply with the Attack in your Stat Info, and your Silver Pendant has a 14% Boss Monster Damage line the site did not have. It was never the Defense of the boss.'],['MP in a fight','Dec 31: you drop under 35% before each potion and lose 24% Final Damage for a few seconds. Counted.'],['Ring of Cycles','Dec 31: it also gives Basic Attack Damage, 72% with your Critical Rate.'],['Silver Pendant','Dec 31: every stack lasts 5 seconds on its own, read in the game. About 1.1 stacks on average in a fight, and the Phoenix video shows 1.2.'],['Night Lord skills','Dec 31: read from the game and in the damage.']]]
];
