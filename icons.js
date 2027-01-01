// Skill icons, made by Gemby for this site. One picture each in the icons folder, named after the skill.
const SKILL_ICON=['Infinity','Advanced Blessing','Holy Magic Shell','Bless','Magic Guard','Heal','Holy Fountain','Nimble Feet','Night Lord','Bahamut','Angel Ray','Genesis','MP potion'];
const skillIcon=n=>SKILL_ICON.includes(n)?`<img src="icons/${n.toLowerCase().replace(/ /g,'-')}.webp" alt="" width="176" height="176">`:`<span class="fsl" aria-hidden="true">${n[0]}</span>`;
// Companion art, one folder per set. To try another set: cut it with tools/cut_icons.py and put its folder name here.
const COMP_ART='gemby-1';
const mateIcon=n=>`<img class="ci" src="icons/comp/${COMP_ART}/${n.toLowerCase().replace(/[^a-z]+/g,'-')}.webp" alt="" width="288" height="288" loading="lazy">`;
