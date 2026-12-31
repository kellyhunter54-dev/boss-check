// The to do list. Claude reads this file when Kelly says to check the to do list.
// Each one: what, then what is known or still needed. When something is finished, move it to the last group with the date.
const TODO=[
 ['Working on now',[
  ['Night Lord companion','Add its damage and buffs to the boss math. Measured alone on Elite Scarlet Phoenix, with Chapter Boss gear and your buffs on: one attack every 0.51 seconds (the same as yours), 5 hits each, about 280T a hit at first and 335T after 13 seconds, because its Final Damage keeps going up. About 4.6Qa a second in total, and two thirds of that is basic attacks. Its attacks do not add Silver Pendant stacks. A summon lasts 30 seconds, plus Companion Duration from shoes and 20% from Arwen’s Glass Shoes, and the button then takes 90 seconds. It fights with 72% of your Attack at level 4, read in the game, and its skill hits in the video land within about 10% of that. Still needed: its 7th skill, which may be the growing Final Damage, and the rate at other levels.'],
  ['Attacks a second','Looks like exactly 1 a second without Attack Speed. Bishop gave 1.00, the Night Lord companion 1.00 with your Attack Speed, and Blaze Wizard about 0.98. Needs the level 30 and the other accounts to prove it.'],
  ['Basic attacks hit harder than the math','Big Bang and the companion’s basic attacks both hit about 1.2 times harder than expected in the boss videos, while Triumph Feather and the companion’s skills do not. Adding 48% Basic Attack Damage from Ring of Cycles would explain it, since that text pops up in the fight. Needs a picture of the ring’s effect.'],
  ['The extra 1.5 in Gemby’s sheet','Something multiplies the damage by 1.5, but it is not your attack rate. Needs the DPS number the sheet was worked back from.']]],
 ['Next',[
  ['When to cast Angel Ray and Bahamut','Work out if casting right away beats holding them for the companion or a buff, and if holding loses a cast.'],
  ['Genesis','Worth it only if the cast takes less than about 1.7 seconds. Needs its cast time from a video.'],
  ['All companion skills','Read them from one video that goes through each companion.'],
  ['World Boss test run','Prediction in Chapter Boss gear, without the companion: 99Qa in 60 seconds, 150Qa in 90, 207Qa in 120. Needs the real damage and how long a run lasts.'],
  ['Time limit of each boss','Only Elite Scarlet Phoenix is known, at 69 seconds. The rest use 60 until you type them.'],
  ['Triumph Feather','It is a third of your damage. The 45% chance, and it counting as Skill Damage, are still guesses.']]],
 ['Small numbers that are off',[
  ['Attack Speed in the Chapter Boss preset','The game shows 89.3%, the site 89.4%. Everything else on that screen matches. It costs one attack in about 1,900, so it can wait. The town number with that preset on would help.'],
  ['Invincible','The game always gives 1 INT less than the math says. The site takes 1 off, but why is not known.']]],
 ['Not seen in the game yet',[
  ['Hero Power','Main stat at stages 3, 6, 7 and 9.'],
  ['Hero’s Journey','Chapters 42 to 50.'],
  ['Artifact lines','The amounts shown in italics on the Math page.'],
  ['Artifact Resonance','The top level below 24 stars.']]],
 ['Later',[
  ['Chapter 36 breakthrough stages','Add them to the boss math.'],
  ['Cube calculator',''],
  ['Gear presets made by hand',''],
  ['Wind Archer','Fix what is off, and add its skills.'],
  ['Skills of the other classes','Their damage still uses half basic attacks, half skills.'],
  ['Skills page','Heal and Divine Protection still show old text.']]],
 ['Done',[]]
];
