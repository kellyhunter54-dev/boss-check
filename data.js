// Game data. Sources are listed on the "Data and backup" page of the site.
const CLASSES = {
  Hero:['STR','DEX'],Paladin:['STR','DEX'],'Dark Knight':['STR','DEX'],'Dawn Warrior':['STR','DEX'],
  'Ice/Lightning Mage':['INT','LUK'],'Fire/Poison Mage':['INT','LUK'],Bishop:['INT','LUK'],'Blaze Wizard':['INT','LUK'],
  Bowmaster:['DEX','STR'],Marksman:['DEX','STR'],'Wind Archer':['DEX','STR'],
  'Night Lord':['LUK','DEX'],Shadower:['LUK','DEX'],'Night Walker':['LUK','DEX'],
  Buccaneer:['STR','DEX'],Corsair:['DEX','STR']
};
// key: label, unit, amount used for stat weights, group on the Character page
const STATS = {
  atk:['Attack','',0,'core'], atkPct:['Attack bonus','%',10,'core'],
  main:['Main stat','',1000,'core'], sub:['Sub stat','',1000,'core'],
  statProp:['Stat Prop. Damage','%',10,'core'],
  damage:['Damage','%',10,'dmg'], amp:['Damage Amplification','%',10,'dmg'],
  boss:['Boss Monster Damage','%',10,'dmg'], basic:['Basic Attack Damage','%',10,'dmg'],
  skill:['Skill Damage','%',10,'dmg'], final:['Final Damage','%',10,'dmg'],
  status:['Status Effect Damage','%',10,'dmg'],
  critRate:['Critical Rate','%',10,'hit'], critDmg:['Critical Damage','%',10,'hit'],
  min:['Min Damage Multiplier','%',10,'hit'], max:['Max Damage Multiplier','%',10,'hit'],
  pen:['Defense Penetration','%',10,'hit'], speed:['Attack Speed','%',10,'hit'],
  acc:['Accuracy','',10,'hit'],
  // Collected so nothing on the game's stat list is lost. They do not change boss damage.
  hp:['Max HP','',0,'body'], mp:['Max MP','',0,'body'], mpPct:['Max MP','%',0,'raw'], def:['Defense','',0,'body'], eva:['Evasion','',0,'body'],
  critRes:['Critical Resistance','%',0,'body'], takenDec:['Damage Taken Decrease','%',0,'body'], tol:['Debuff Tolerance','',0,'body'],
  normal:['Normal Monster Damage','%',0,'more'], cdPct:['Cooldown Decrease','%',0,'more'], cdSec:['Cooldown Decrease (sec)','',0,'more'],
  buffDur:['Buff Duration','%',0,'more'], compDur:['Companion Duration','%',0,'more'], targets:['Basic Attack Targets','',0,'more'], tolIgn:['Debuff Tolerance Ignore','',0,'more'],
  sl1:['1st Job Skill Level','',0,'levels'], sl2:['2nd Job Skill Level','',0,'levels'], sl3:['3rd Job Skill Level','',0,'levels'], sl4:['4th Job Skill Level','',0,'levels'], slAll:['All Skill Levels','',0,'levels'],
  str:['STR','',0,'raw'], dex:['DEX','',0,'raw'], int:['INT','',0,'raw'], luk:['LUK','',0,'raw'], mainPct:['Main Stat %','%',0,'raw'], mainLv:['Main Stat per Level','',0,'raw'], main4:['Main Stat per 4 Levels','%',0,'raw'],
  mpRec:['MP Recovery per sec','',0,'gain'], exp:['EXP Gain','%',0,'gain'], meso:['Meso Drop','%',0,'gain'], cp:['CP','',0,'gain']
};
const SLOTS = ['Hat','Top','Bottom','Gloves','Shoes','Cape','Belt','Shoulder','Ring','Ring 2','Necklace','Necklace 2','Pocket','Eye accessory','Earrings','Face accessory'];
const RARITY = ['Normal','Rare','Epic','Unique','Legendary','Mystic','Ancient'];
// Equipped Attack % at level 1, tiers T4 to T1
const WEAPONS = {Normal:[15,18,21,25],Rare:[31.3,39.1,48.9,61.1],Epic:[76.4,95.5,119.4,149.3],Unique:[194.1,252.3,328,426.4],Legendary:[554.3,720.6,936.8,1217.8],Mystic:[1619.7,2154.2,2865.1,3810.6],Ancient:[5144.3,6944.8,9375.5,12656.9],
  Eternity:[17086.8]};// Checked at levels 1 and 17 (17,906.9% worn, 4,476.7% owned).
const WEP_ROWS=['Normal','Rare','Epic','Unique','Legendary','Mystic','Ancient','Eternity'];
// Each star raises the top level by 20: 100 without stars, 200 with five.
const wepMax=n=>100+20*Math.min(5,Math.max(0,n));
// Growth in thousandths. The bands above 175 are Kelly's, checked against maxed weapons in the game.
function weaponAtk(r,t,l){const b=WEAPONS[r]?.[4-t];if(!b)return 0;const m=weaponGrow(l);return Math.floor(Math.round(b*10)*m/1000+1e-9)/10}
// What owning a weapon adds, worn or not, at level 1, tiers T4 to T1. Read in the game by Kelly. It grows with the level the same way.
const OWNED={Normal:[4.3,5.1,6.0,7.1],Rare:[8.9,11.2,14.0,17.5],Epic:[21.8,27.3,34.1,42.7],Unique:[55.5,72.1,93.7,121.8],Legendary:[138.6,180.2,234.2,304.5],Mystic:[404.9,538.6,716.3,952.7],Ancient:[1286.1,1736.2,2343.9,3164.2],Eternity:[4271.7]};
const weaponGrow=l=>l<=100?997+3*l:l<=130?596+7*l:l<=155?466+8*l:l<=176?311+9*l:l<=197?134+10*l:11*l-63;
const weaponInv=(r,t,l)=>{const b=OWNED[r]?.[4-t];return b?Math.floor(Math.round(b*10)*weaponGrow(l)/1000+1e-9)/10:0};
// Only the worn weapon gives these. Fixed per weapon, T4 to T1, read in the game by Kelly.
const WEAPON_EQUIP={Normal:{acc:[0,0,0,0],speed:[0,0,0,0]},Rare:{acc:[2,2,3,3],speed:[0,0,0,0]},Epic:{acc:[4,5,6,7],speed:[2,2,2,2]},Unique:{acc:[9,11,13,15],speed:[3,3,3,3]},Legendary:{acc:[17,19,21,23],speed:[4,4,4,4]},Mystic:{acc:[25,27,30,33],speed:[6,6,6,6]},Ancient:{acc:[40,45,50,55],speed:[8,8,8,8]},Eternity:{acc:[60],speed:[10]}};
// Companion name: [equip stat from 2nd job up, value at level 1 for 2nd, 3rd and 4th job]
const COMPANIONS = {Hero:['max',5,10,20],Paladin:['basic',2,4,8],'Dark Knight':['acc',6,12,24],'Dawn Warrior':['basic',2,4,8],
  'Ice/Lightning Mage':['normal',5,10,20],'Fire/Poison Mage':['critRate',3,6,12],Bishop:['skill',2,4,8],'Blaze Wizard':['skill',2,4,8],
  Bowmaster:['speed',5,10,20],Marksman:['status',8,16,32],'Wind Archer':['boss',5,10,20],
  'Night Lord':['boss',5,10,20],Shadower:['min',5,10,20],'Night Walker':['acc',6,12,24],Buccaneer:['mainPct',3,6,12],Corsair:['critDmg',3,6,12]};
const COMP_MAX = [100,50,30,10,18];
// Each level adds 10% of the level 1 value, or 11% for 3rd job, which doubles at its top level. Checked against 14 amounts read in the game.
// seen: amounts read in the game, as {'Name|tier':{level:amount}}
function compStat(name,tier,lvl,seen={}){const c=COMPANIONS[name],read=seen[name+'|'+tier]||{},up=l=>tier===3?l>=10?2:1+.11*(l-1):1+.1*(l-1),fit=v=>c[0]==='acc'?Math.floor(v+1e-6):Math.round(v*10)/10;
  if(!c||tier<2)return {k:'atk',v:read[lvl]||0,sure:!!read[lvl]};if(read[lvl])return {k:c[0],v:read[lvl],sure:true};
  const near=Object.keys(read).sort((a,b)=>Math.abs(a-lvl)-Math.abs(b-lvl))[0],one=near?read[near]/up(+near):c[tier-1]||0;return {k:c[0],v:fit(one*up(lvl)),sure:!!one}}
// Attack from wearing one: 60 without a job, 200 for 1st job, plus 10% of that per level. The game shows 654 at level 100 and 1,180 at level 50.
const compWorn=(t,l)=>t<2&&l?Math.floor([6,20][t]*(9+l)+1e-6):0;
// Rarity of each job group, for its colour.
const COMP_RAR=['Normal','Rare','Epic','Unique','Legendary'];
const COMP_TIERS = ['No job','1st job','2nd job','3rd job','4th job'];
const COMP_TIP = {Hero:'Good main companion for Arena.','Dark Knight':'Use when targets start evading you.','Ice/Lightning Mage':'Normal monster damage, so no help on a boss.','Fire/Poison Mage':'Great until you reach 100% Critical Rate.',Bowmaster:'Good on single target bosses.',Marksman:'Only counts while the boss is stunned.','Night Lord':'The usual boss pick.',Shadower:'Raises your lowest hits.',Paladin:'For classes that lean on basic attacks.',Bishop:'For classes that lean on skills.','Dawn Warrior':'For classes that lean on basic attacks.','Blaze Wizard':'For classes that lean on skills.','Wind Archer':'Same boss stat as Night Lord.','Night Walker':'Use when targets start evading you.',Buccaneer:'Raises your whole main stat.',Corsair:'Worth more once Critical Rate is high.'};
// Artifact: name, rarity, inventory effect, equip effect, modelled effects [stat, base value, uptime rule], note
// Values rise by 20% of the base per awakening stage.
// Breakthrough stages: the monsters with their HP in quadrillions (AA), the boss at the end, Defense and Evasion. From the monster lookup on maplestoryidle.info.
const BREAK={'36-13':{mobs:[['Crimson Stirge',16.77],['Elderwraith',23.96],['Elite Azure Ocelot',41.94],['Elite Nightshadow',23.96]],boss:'Elite Windraider',hp:179.73,def:7080,eva:333},
  '36-14':{mobs:[['Crimson Stirge',25.4],['Elderwraith',17.78],['Elite Nightshadow',25.4],['Elite Windraider',44.45]],boss:'Elite Azure Ocelot',hp:190.51,def:7100,eva:334}};
// Who comes when, read from Kelly's two runs on Jan 1, on the game's own clock: [second, which of the mobs above, how many]. Names of the white horned one (1) and the purple one (3) are a guess, the lookup has no pictures.
BREAK['36-13'].waves=[[0,1,3],[1.3,1,4],[3.5,1,3],[4.5,1,3],[5.7,3,3],[6.3,3,2],[8.5,3,2],[9,2,1],[10.5,1,3],[12.5,1,3],[14.5,3,2],[15.7,1,2],[16.5,0,3],[17.3,1,3],[18.1,3,2]];
BREAK['36-14'].waves=[[0,0,2],[1.3,0,6],[5.5,1,3],[6.7,1,3],[7.5,2,2],[8.3,1,3],[9.5,3,1],[10.3,0,3],[12.3,1,2],[13.1,0,4],[14.3,1,2],[15.5,0,4],[16.3,2,2],[17.4,0,3],[18.3,1,3]];
// The time the game showed for clearing it.
const BREAK_REAL={'36-13':35.8,'36-14':37};
// boss: when he shows up, the same in both. walk: seconds to the gate, [a mob, the boss], measured. lag: your first skill comes this long after the clock starts.
const BREAK_RUN={boss:19.5,reach:1.5,lag:.4,walk:[9,21]};
// What each artifact does, in full: every number, time, chance and limit. Read in Kelly's game on Dec 31 except ART_WIKI, which she does not own. {20|8} means 20 at 0 stars and 8 more each star. Every other amount grows by a fifth of itself each star.
const ART_WIKI=['Chalice','Lit Lamp','Ancient Text Piece','Cursed Doll',"Reindeer's Spear"];
// The description at 0 stars.
const artRaw=a=>a[3].replace(/\{([\d.]+)\|[^}]*\}/g,'$1');
const ARTIFACTS = [
['Charm of the Undead','Epic','Attack 50, Max HP 500','Attack +10% for 5 sec, every 10 sec',[['atkMul',10,'half']]],
["Pig's Ribbon",'Epic','Attack 50, Max HP 500','When attacking, 20% chance to restore 1% HP and restore 1% MP. Once every 5 sec at most',[]],
['Shamaness Marble','Epic','Attack 50, Max HP 500','Buff duration +6%',[['buffDur',6]]],
['The Contract of Darkness','Epic','Attack 50, Max HP 500','Critical Rate +8% against bosses',[['critRate',8]]],
['Rainbow-colored Snail Shell','Unique','Attack 100, Defense 70','For the first 15 sec of a battle: Critical Rate +15% and Critical Damage +20%',[['critRate',15,'first15'],['critDmg',20,'first15']]],
['Hexagon Necklace','Unique','Attack 100, Defense 70','Every 20 sec, Damage rises by 15% of what it already is, for 30 sec. Up to 3 stacks',[['hexDmg',15,'hexagon']]],
["Arwen's Glass Shoes",'Unique','Attack 100, Defense 70','Companion summon duration +20%',[['compDur',20]]],
["Mushmom's Cap",'Unique','Attack 100, Defense 70','Accuracy +5. When attacking, Damage +1% for each Accuracy above the Evasion of the target, up to +20%',[['acc',5],['mushmom',1]]],
['Clear Spring Water','Unique','Attack 100, Defense 70','Growth Dungeon only: Final Damage +10%',[]],
["Athena Pierce's Old Gloves",'Unique','Attack 100, Defense 70','Attack Speed +8%. Max Damage rises by 25% of your Attack Speed',[['speed',8],['athena',25]]],
["Zakum's Stone Piece",'Unique','Final Damage 1%','Zakum raid only: Final Damage +{20|8}%, Debuff Tolerance +{15|6}, and {20|8}% shorter HP potion cooldown',[],'Grows twice as fast as other artifacts.'],
["Horntail's Scale",'Unique','Final Damage 1%','Horntail raid only: Final Damage +{20|8}% and {20|8}% shorter HP potion cooldown. Once every {60|-6} sec it clears his Weaken, Charm, Potion Seal and Darkness',[],'Grows twice as fast as other artifacts.'],
["Pink Bean's Giant Rib",'Unique','Final Damage 1%','Pink Bean raid only: Final Damage +{20|8}%, {20|8}% shorter HP potion cooldown, and statue effects last {25|15}% longer',[],'Grows twice as fast as other artifacts. The statue part was only read at 2 stars, where it is 55%.'],
['Arkarium Statue','Unique','Final Damage 1%','Arkarium raid only: Final Damage +{20|8}% and {20|8}% shorter HP potion cooldown. Using a potion cuts the cooldown of your active skills by {20|8}%',[],'Read at 0 stars. Its growth is taken from the other raid artifacts.'],
['Chalice','Legendary','Damage 30%','When you defeat something, 2% chance for Final Damage +15% for 30 sec. Always works when it was a boss',[],'Needs a kill, so it does nothing on a lone boss.'],
['Old Music Box','Legendary','Debuff Tolerance 10','When you get a debuff, clears 1 and gives Attack +25% for 25 sec. Once every 20 sec at most',[],'Not counted: it depends on how often the boss debuffs you.'],
['Silver Pendant','Legendary','Defense Penetration 5%','When attacking, 15% chance: the target takes more damage, by 10% for 5 sec, and recovers less HP, by 5% for 30 sec. Up to 5 stacks, and each one runs out on its own',[['pendant',10]],'Counted at the average number of stacks, about 1.3 at 90% Attack Speed.'],
['Star Rock','Legendary','Defense 10%','Boss Monster Damage +50%, but you also take 20% more damage',[['boss',50]],'You also take more damage.'],
['The Book of Ancient','Legendary','Critical Rate 5%','Critical Rate +10%. Critical Damage rises by 30% of your Critical Rate',[['critRate',10],['book',30]]],
['Lunar Dew','Legendary','Damage Taken Decrease 5%','When hit, 5% chance to restore 3% HP and take no damage for 1 sec. Once every 5 sec at most',[]],
['Fire Flower','Legendary','Normal Monster Damage 15%','Final Damage +1% for each target nearby, up to 10 targets',[['final',1],['crowd',1]],'Counted for one target on a boss, and for everything close enough to be hit in a breakthrough.'],
['Soul Contract','Legendary','Skill Damage 15%','Chapter Hunt only: skill cooldown -20%',[]],
['Lit Lamp','Legendary','Boss Monster Damage 15%','World Boss only: Final Damage +20%',[['final',20,'world']]],
['Soul Pouch','Legendary','Evasion 20','Arena and World Arena only: Final Damage +20%',[]],
['Ancient Text Piece','Legendary','Max Damage Multiplier 15%','Guild Conquest only: Final Damage +20%',[]],
['Icy Soul Rock','Legendary','Critical Damage 10%','Every 2 sec, restore {1|0}% MP. At 50% MP or more: Critical Damage +20%. At 75% MP or more: twice that',[['critDmg',20]],'Counted at the lower MP bonus.'],
['Flaming Lava','Legendary','Accuracy 10','Final Damage +4% on a target with a buff that is not a barrier, +8% on one with a debuff, +60% on one with a barrier',[['lava',8]],'Counted as +8% when Silver Pendant or Peach Tree Herb Pouch keeps a debuff on the boss.'],
["Sayram's Necklace",'Legendary','Basic Attack Damage 15%','2 or more targets nearby: Normal Monster Damage +30%. Only 1: Boss Monster Damage +10%',[['boss',10],['sayram',30]]],
['Bottle of Emotion','Legendary','Min Damage Multiplier 15%','Attack +15%. Final Damage +0.5% for every 3% Attack Speed above 60%, up to +10%',[['atkMul',15],['bottle',.5]]],
['Peach Tree Herb Pouch','Legendary','Attack Speed 5%','When attacking, 20% chance that the target takes more damage, by 15% for 5 sec. Once a battle it also removes a buff from the target',[['peach',15]],'Counted by how often you attack, about 88% of a boss fight for you. The end of its description is still missing.'],
['Candle','Legendary','Damage 30%','At the start of a battle: Final Damage +8%. After 20 sec: Boss Monster Damage +30%. Both end at 40 sec',[['final',8,'first40'],['boss',30,'mid20']]],
['Alliance Badge','Legendary','Max Damage Multiplier 15%','Attack +10% for you and your allies. Stacks with other players who have it',[['atkMul',10]]],
['Horn Flute','Legendary','Boss Monster Damage 15%','While your companion is out: Final Damage +10% for both of you. Against a chapter boss yours is doubled',[['final',10,'flute'],['mateFin',10]]],
['Cursed Doll','Legendary','Accuracy 10','Accuracy +15 and Final Damage +7%. When a target dodges you, the Final Damage is gone for 5 sec and the Accuracy is tripled',[['acc',15],['final',7]]],
["Reindeer's Spear",'Legendary','Damage 30%','Attack +5% and Defense Penetration +5%. Against 1 enemy the Defense Penetration is doubled, and tripled when it is a boss',[['atkMul',5],['pen',15]]],
['Secret Map','Legendary','Final Damage 2%','Attack +5%. With 10 or more enemies: Final Damage +5%, tripled in the Growth Dungeon',[['atkMul',5],['map10',5]]],
['Ring of Cycles','Legendary','Critical Damage 10%','Every 5 sec, by your Critical Rate. Below 100%: Critical Rate +30%. From 100%: Skill Damage +40%, and Basic Attack Damage +6% for every 10% above it, up to 10 times',[['ring',30]]],
['Sealed Bottle','Legendary','Normal Monster Damage 15%','Final Damage +6%. Every kill by you or your companion: Normal Monster Damage +1% and Boss Monster Damage +2%, up to 10 times, or 30 in Chapter Breakthrough',[['final',6],['sealed',1]]],
['Shiny Watch','Legendary','Final Damage 2%','Attack +10%. Every 3 sec a companion is out, its own Final Damage +4%, up to 10 times',[['atkMul',10],['mateUp',4]]],
["Mummydog's Bandages",'Legendary','Defense 10%','Attack +12%. When you drop under 50% HP, it heals 15% HP, the Attack is gone, and you take 40% less damage for 15 sec. Then it comes back',[['atkMul',12]],'The last words of its description are still missing.']
];
// MP in a boss fight, read from Kelly's videos: a Bishop spends about 490 for every attack or cast, and a potion fills it up every 12 seconds. Below 35% Element Amplification stops, below 50% Advanced Blessing loses 4% and MP Eater its 7% Attack Speed.
const MP_USE={Bishop:490},MP_POTION=12,POTION_AT=35,MP_LOW=[35,50];
// What an MP potion gives: 250 at stage 1. Every enhance adds 5 x the stage, nine times, and a new stage adds 10% of what it had. Exact on all five amounts Kelly read at stages 7 and 8.
const POTION_ONE=250,mpPotion=(st,n=0)=>{let v=POTION_ONE;for(let i=1;i<st;i++){v+=45*i;v+=Math.round(v/10)}return v+5*st*Math.max(0,Math.min(9,n))};
// Seconds you get for a boss, read in the game. Any boss not here uses the time you type.
const LIMIT={c35:70,c36:70};
// Chapter bosses: name, HP, Evasion. Defense is 1,000 for chapters 1 to 3, then 2,000 rising 50 per chapter.
const CH_BOSS = [['Mano',3400,3],['Blue Mushmom',26350,11],['Faust',419068,20],['Stumpy',3333447,29],['Dyle',11554456,38],['King Clang',33276834,47],['Zombie Mushmom',89514684,56],['Lord Skeleton',261802165,65],['Jr. Balrog',691157717,74],['Eliza',1.69e9,83],['Pixiemom',4.03e9,92],['Snowman',9.59e9,101],['Lich',22.8e9,110],['Seruf',54.5e9,119],['Rombot',117e9,128],['Timer',242e9,137],['Thanatos',468e9,146],['Zeno',904e9,155],['Pianus',1.74e12,164],['Moni',3.36e12,173],['Scholar Ghost',6.5e12,182],['Deo',17.3e12,191],['Rurumo',42.2e12,200],['Security Camera',93.8e12,209],['Griffey',208e12,218],['Leviathan',462e12,227],['Tae Roon',1.02e15,236],['Giant Bellflower',2.28e15,245],['King Sage Cat',5.19e15,254],['White Alpha Monkey',11.8e15,263],['Ravana',27e15,272],['Dodo',61.6e15,283],['Lilynouch',140e15,294],['Lyka',320e15,305],['Elite Scarlet Phoenix',730e15,320],['Master Red Nirg',1.66e18,335],['Rock Spirit',3.79e18,350],['Angry Rock Spirit',8.65e18,365],['Dark Flora',22e18,384],['General Hornet',56.2e18,403],['Tarantulus',143e18,422],['Scarred Bear',366e18,441],['Thief Crow',933e18,460],['Demolishizer',2.38e21,479],['Violet Clam Slime',6.06e21,498],['Seagull Slime',15.4e21,517],['Captain Darkgoo',39.4e21,536],['Mutant Orange Mushroom',100e21,555],['Mutant Ribbon Pig',256e21,574],['Mutant Tiguru',654e21,593]];
const WB = [[2e5,1500],[866600,3000],[7.8e6,4500],[31.2e6,7800],[118.56e6,13200],[414.96e6,23200],[1.24e9,35700],[3.73e9,54500],[11.2e9,82500],[33.6e9,62100],[168e9,62100],[840e9,62100],[4.2e12,62100],[21e12,62100],[105e12,62100],[525e12,62100],[2.62e15,62100],[13.1e15,62100],[65.6e15,62100],[Infinity,62100]];
const BOSSES = [
  ...CH_BOSS.map((b,i)=>({id:'c'+(i+1),kind:'chapter',name:b[0],group:'Chapter '+(i+1),hp:b[1],def:i<3?1000:1800+50*(i+1),eva:b[2]})),
  ...WB.map((b,i)=>({id:'w'+(i+1),kind:'world',name:'World Boss stage '+(i+1),group:'World Boss',hp:b[0],def:b[1],eva:15+12*i}))
];
// Ability (Hero Power) lines: stat, then [low, high] from Normal to Mystic (null when the rank cannot roll it)
const ABILITY = {main:[[40,60],[100,150],[200,300],[400,700],[800,1200],[1500,2500]],acc:[[2,3],[4,5],[6,8],[10,12],[14,16],[20,25]],damage:[null,[3,5],[7,10],[12,15],[18,25],[28,40]],min:[null,null,[7,10],[12,15],[18,25],[28,40]],max:[null,null,[7,10],[12,15],[18,25],[28,40]],critRate:[null,null,[3,6],[7,9],[10,14],[15,20]],speed:[null,null,null,[7,9],[10,14],[15,20]],pen:[null,null,null,null,[8,12],[14,20]],boss:[null,null,null,null,[18,25],[28,40]]};
// Every ability line and its range in each rarity, for lines that add no boss damage too. The ranges never overlap, so the amount tells the rarity.
const ABIL_RANGE = {main:ABILITY.main,boss:ABILITY.boss,normal:ABILITY.boss,damage:ABILITY.damage,min:ABILITY.min,max:ABILITY.max,critRate:ABILITY.critRate,speed:ABILITY.speed,pen:ABILITY.pen,exp:[null,null,null,null,[5,8],[9,15]],meso:[null,null,null,null,[5,8],[9,15]],acc:ABILITY.acc,eva:ABILITY.acc,hp:[[1200,1500],[1800,3000],[4500,9000],[15000,30000],[35000,65000],[70000,115000]],mp:[[30,40],[50,70],[100,150],[200,400],[500,800],[900,1500]],mpRec:[[3,5],[6,10],[11,20],[21,30],[40,60],[80,150]],tol:[null,[4,5],[6,8],[10,12],[14,16],[18,25]],critRes:[null,null,[4.5,9],[10.5,13.5],[15,21],[22.5,30]],takenDec:[null,null,null,[2,3],[4,6],[7,10]]};
// Special potential by slot: label, stat or null, first-line value then other-line value for Epic, Unique, Legendary, Mystic
const POTENTIAL = [['Hat','Skill Cooldown Decrease (sec)',null,[[.5,0],[1,.5],[1.5,1],[2,1.5]]],['Top','Basic Attack Targets',null,[[0,0],[1,0],[2,1],[3,2]]],['Bottom','Final Damage','final',[[3,0],[5,3],[8,5],[12,8]]],['Gloves','Critical Damage','critDmg',[[10,0],[20,10],[30,20],[50,30]]],['Ring','All Skill Levels',null,[[5,0],[8,5],[12,8],[16,12]]],['Ring 2','Basic Attack Damage','basic',[[8,0],[14,8],[21,14],[30,21]]],['Eye accessory','Main Stat per level','mainLv',[[10,0],[20,10],[35,20],[50,35]]],['Earrings','Skill Damage','skill',[[8,0],[14,8],[21,14],[30,21]]],['Cape','Final Damage','final',[[3,0],[5,3],[8,5],[12,8]]],['Shoulder','Defense Penetration','pen',[[0,0],[8,0],[12,8],[20,12]]],['Belt','Buff Duration',null,[[5,0],[8,5],[12,8],[20,12]]],['Shoes','Companion Duration',null,[[5,0],[8,5],[12,8],[20,12]]],['Necklace','All Skill Levels',null,[[5,0],[8,5],[12,8],[16,12]]],['Necklace 2','Final Damage','final',[[3,0],[5,3],[8,5],[12,8]]],['Pocket','Main Stat % per 4 levels',null,[[.4,0],[.6,.4],[.8,.6],[1.2,.8]]],['Face accessory','Final Damage','final',[[3,0],[5,3],[8,5],[12,8]]]];
// Star Force: main option boost %, sub option boost %, success %, destroy %
const STAR = [[0,0,0,0],[10,0,100,0],[20,0,100,0],[30,0,90,0],[40,0,85,0],[60,10,80,0],[75,10,70,0],[90,10,65,0],[105,10,60,0],[120,10,55,0],[150,25,50,0],[175,25,35,0],[200,25,34,0],[225,25,33,0],[250,25,32.5,0],[300,50,31.5,0],[350,60,31,0],[400,70,29,0],[450,80,26,0],[500,90,23,0],[600,100,21,0],[700,110,12.8,11],[900,130,11.5,10],[1050,145,11.3,7],[1200,160,9,5],[1350,180,7.5,7.5],[1500,200,7,7.5],[1750,225,4.5,7.5],[2000,250,4,6.5],[2250,275,2,2],[2500,300,2,2]];

// What every character has: starting values, then upgrades unlocked by level. [level, stat, amount]
const BASICS=[[1,'min',65],[1,'max',100],[1,'critDmg',30],[14,'main',30],[17,'critRate',5],[28,'basic',15],[34,'acc',5],[58,'max',10],[64,'targets',1],[86,'skill',15]];
// Passive skills that are always on, at their first level. Ones with a condition, such as an MP limit, are not on the character sheet.
// How passives grow, from Kelly: 0.3% of the first amount per level of the skill. Checked against ten passives in the game, at levels 48, 93, 143, 183 and 202.
// [name, unlock level, job, stat, first amount]. The game cuts them to one decimal, except main stat from Defense, which keeps all of them (14.29 at level 143).
const GROWS={Bishop:[['Agile Magic',33,2,'speed',5],['Invincible',35,2,'intDef',10],['Spell Mastery',43,2,'min',15],['High Wisdom',50,2,'critRate',8],['Divine Protection',60,3,'defPct',25],['Magic Critical',74,3,'critRate',8],['Magic Critical',74,3,'critDmg',12],['Element Amplification',75,3,'final',15],['Buff Mastery',117,4,'buffDur',10]]};
const JOB_START=[10,30,60,100],JOB_MAX=[60,90,120,120];
// Three skill points a level fill a job's skills up to its top level. Gear adds its own levels on top.
const skillLv=(job,lv,sheet)=>Math.min(JOB_MAX[job-1],3*Math.max(0,lv-JOB_START[job-1]))+(+sheet.slAll||0)+(+sheet['sl'+job]||0);
const passivesAt=(cls,lv,sheet)=>(GROWS[cls]||[]).filter(p=>lv>=p[1]).map(([name,,job,k,b])=>{const l=skillLv(job,lv,sheet),v=b*(1+.003*l);return {name,k,lvl:l,v:k==='intDef'?v:Math.floor(v*10+1e-6)/10}});
const PASSIVES={Bishop:[[33,'speed',5],[43,'min',15],[50,'critRate',8],[74,'critRate',8],[74,'critDmg',12],[117,'buffDur',10]]};

// Weapon Mastery: every step and what it gives, read from the game. A step without stats gives an item.
const MASTERY_TIERS=['Rare','Epic','Unique','Legendary','Mystic','Ancient','Eternity'];
const MASTERY={Rare:[{atk:20},0,0,{main:30}],
Epic:[{atk:40},0,{atk:70},{atk:100},0,{atk:150},{main:150}],
Unique:[{atk:150,hp:600},0,{atk:200,hp:800},{atk:250,hp:1000},0,{atk:300,hp:1200},{main:300}],
Legendary:[{main:100,hp:1000},0,{acc:3},{main:150,hp:1500},0,{acc:5},{main:300,hp:3000},{main:500,hp:5000}],
Mystic:[{main:200,hp:2000},{acc:5},{main:250,hp:2500},{main:300,hp:3000},{main:400,hp:4000},{main:500,hp:5000},{acc:7},{main:1000,hp:10000}],
Ancient:[{atk:3000,hp:9000},{atk:3500,hp:10500},{atk:4000,hp:12000},{min:10},{main:400,hp:12000},{main:450,hp:13500},{main:500,hp:15000},{max:15},{main:550,hp:16500},{acc:10},{max:20}],
Eternity:[{atk:15000,hp:45000},{atk:20000,hp:60000},{final:3}]};

// Which total awakening stage opens each Weapon Mastery step. With the stars on the weapons this gives the mastery without opening it.
const MASTERY_AT={Rare:[5,10,15,20],Epic:[3,6,9,12,15,18,20],Unique:[3,6,9,12,15,18,20],Legendary:[2,5,8,11,14,16,18,20],Mystic:[2,5,8,11,14,16,18,20],Ancient:[1,3,5,7,9,11,13,15,17,19,20],Eternity:[1,3,5]};
// Special Stat in the Character window: the amount at its top level. The same for every character.
const SPECIAL={speed:7,critRate:10,min:11,max:11,acc:23,critDmg:20,normal:20,boss:20,skill:25,damage:35};
// Every Hero Power promotion gives 10% Max HP and some main stat: the promotion screen shows 0 to 100 main stat and 0% to 10% Max HP at stage 1.
// Going to stage 5 shows 300 to 500 main stat and 30% to 40%. Stage 3 sits between 100 and 300. Stage 8 is what a full sheet leaves. HERO_GUESS lists the stages nobody has seen yet.
const heroHp=n=>10*Math.max(0,n-1),HERO_MAIN={1:0,2:100,3:200,4:300,5:500,6:800,7:1100,8:1500,9:2000},HERO_GUESS=[3,6,7,9];
// What each Hero Power stage lets you raise: [start, one level adds, levels]. A stage starts where the last one topped out. Stage 2 and stage 8 were seen in the game, the rest is from maplestoryidle.info and joins up with both.
// Stage 9 starts where 8 ends. How far it goes is not known yet, so it has no top.
const HERO_LV=[0,10,15,20,30,40,60,80,100],HERO_ACC=[0,0,0,0,10,15,20,25,30],HERO_STEP=[0,10,15,20,30,40,50,60,70];
const heroCap=(k,st)=>{const from={atk:1,hp:1,def:1,main:2,damage:3,acc:4}[k];if(!from||!(st>=from))return null;const step=s=>k==='atk'||k==='def'?HERO_STEP[s]:k==='hp'?HERO_STEP[s]*20:k==='main'?10:k==='damage'?.3:1,lv=k==='acc'?HERO_ACC:HERO_LV,r=v=>Math.round(v*10)/10;let lo=0;for(let s=from;s<Math.min(st,9);s++)lo+=step(s)*lv[s];return {lo:r(lo),step:lv[st]?step(st):0,hi:lv[st]?r(lo+step(st)*lv[st]):Infinity}};
const heroFit=(k,v,st)=>{const c=heroCap(k,st);if(!c)return 0;v=Math.min(c.hi,Math.max(c.lo,+v||0));return c.step?Math.round((c.lo+Math.round((v-c.lo)/c.step+1e-9)*c.step)*10)/10:v};
// Maple Rank follows from the level: 5 points a level from level 2, stage 1 takes 20 of them and every later stage 25.
// Each stage has 10 levels of main stat, 5 of Defense and 10 of HP (stage 1: 5 of HP). From stage 11 on a level gives 5 x stage - 25 main stat,
// 3 times that in Defense and 50 times that in HP, seen in the game at stages 11, 15, 16, 18, 19, 21, 23 and 24. Stages 1 and 6 were seen too.
// Stages 2 to 7 were read on a new character. 8 to 10 follow the pattern of the increases (1,1,2,2,3,3,4,4,5) and add up to exactly what Kelly's Bishop needs.
const RANK_SEEN=[1,2,3,4,5,6,7,11,15,16,18,19,21,23,24];
const RANK_EARLY=[1,2,3,5,7,10,13,17,21,26],RANK_HP=[10,10,10,20,30,40,50,50,50,50];
const rankMain=n=>n>10?5*n-25:RANK_EARLY[n-1],rankHp=n=>rankMain(n)*(RANK_HP[n-1]||50);
function rankAt(lv){let p=5*Math.max(0,lv-1),n=1;while(p>=(n===1?20:25))p-=n++===1?20:25;const hpMax=n===1?5:10,main=Math.min(10,p),def=Math.min(5,p-main);return {stage:n,points:p,main,def,hp:Math.min(hpMax,p-main-def),hpMax}}
// What it all adds up to. got: levels typed for the boxes of the stage they are in now.
function rankSum(lv,got){const r=rankAt(lv),g=got?.stage===r.stage?{...r,...got}:r,o={main:0,def:0,hp:0};for(let n=1;n<=r.stage;n++){const full=n<r.stage;o.main+=rankMain(n)*(full?10:g.main);o.def+=rankMain(n)*3*(full?5:g.def);o.hp+=rankHp(n)*(full?(n===1?5:10):g.hp)}return {...o,at:g}}
// Companions you own add stats worn or not: beginners and 1st job flat Attack, 2nd job main stat, 3rd and 4th job Damage, and all of them Max HP.
// HP is 10 for each Attack on a beginner and 1st job (17,034 with 1,703 and 9,515 with 951 in the game) and 25 for each main stat on 2nd job.
const COMP_2ND=[1,1.19,1.394,1.602,1.814,2.03,2.246,2.466,2.69,2.919,3.152,3.39,3.633,3.881,4.134,4.392,4.655,4.923,5.196,5.475,5.76,6.05,6.346,6.648,6.956,7.27,7.59,7.917,8.25,8.59];// 2nd job multipliers for levels 1 to 30, worked out by Kelly and checked in the game.
// Every level takes the last multiplier, grows it by 2% (3rd and 4th job 1.5%), adds a fixed bit, and rounds to 3 decimals. This rule hits every amount Kelly read in the game.
const COMP_GROW={0:[220,1.02],1:[220,1.02],3:[190,1.015],4:[200,1.015]},COMP_ONE={0:[25,250],1:[50,500],2:[70,1750],3:[5,10],4:[10,15]};
const compMult=(t,l)=>{if(t===2)return COMP_2ND[Math.min(l,30)-1];const [a,r]=COMP_GROW[t];let m=1000;for(let n=1;n<l;n++)m=Math.round(m*r+a-1000*(r-1)+1e-6);return m/1000};
const compCut=(v,t)=>t<3?Math.floor(v+1e-6):Math.floor(v*10+1e-6)/10;
// Attack, main stat and HP drop the decimals, percentages keep one.
const compOwn=(t,l)=>l&&COMP_ONE[t]?compCut(COMP_ONE[t][0]*compMult(t,l),t):0;
// HP uses the same multiplier.
const compInv=(t,l)=>{const v=compOwn(t,l),hp=compCut(COMP_ONE[t][1]*compMult(t,l),t);return t<2?{atk:v,hp}:t===2?{main:v,hp}:{damage:v,hpPct:hp}};

// The Math page. Every skill from Kelly's own table: name, job, first amount, growth per level, stat, type, and what the game showed at a level.
const SKILL_MATH=[['Magic Guard',1,12,.004,'Attack and Defense','Buff',[57,14.7]],['Energy Bolt',1,26,.004,'Damage','Attack'],
['Agile Magic',2,5,.003,'Attack Speed','Passive',[143,7.1]],['Invincible',2,10,.003,'INT from Defense','Passive',[143,14.2]],['Spell Mastery',2,15,.003,'Min Damage','Passive',[143,21.4]],['MP Eater',2,1.5,.003,'MP','Passive'],['High Wisdom',2,8,.003,'Critical Rate','Passive',[143,11.4]],['Holy Arrow',2,40,.004,'Damage','Attack'],['Heal',2,10,.004,'Attack','Buff',[143,15.7]],['Bless',2,16,.004,'Attack','Buff'],
['Divine Protection',3,25,.003,'Defense','Passive',[202,40.1]],['Triumph Feather',3,150,.004,'Damage','Passive'],['Holy Symbol',3,15,.003,'Normal Monster Damage','Passive'],['Magic Critical',3,8,.003,'Critical Rate','Passive',[202,12.8]],['Magic Critical',3,12,.003,'Critical Damage','Passive',[202,19.2]],['Element Amplification',3,15,.003,'Final Damage','Passive',[202,24]],['Shining Ray',3,80,.004,'Damage','Attack'],['Holy Magic Shell',3,15,.004,'Attack','Buff'],['Holy Fountain',3,1.2,.004,'HP','Buff'],
['Big Bang',4,290,.004,'Damage','Attack'],['Angel Ray',4,680,.005,'Damage','Attack'],['Genesis',4,700,.005,'Damage','Attack'],['Advanced Blessing',4,7,.004,'Final Damage','Buff'],['Infinity',4,15,.004,'Final Damage','Buff',[182,25.9]],['Infinity',4,1,.004,'Final Damage, each second','Buff',[182,1.7]],['Bahamut',4,3500,.005,'Damage','Summon'],['Buff Mastery',4,10,.003,'Buff duration','Passive',[183,15.4]],['Arcane Aim',4,3,.003,'Final Damage, each stack','Passive'],['Blood of the Divine',4,5,.003,'Final Damage','Passive'],['Maple Warrior',4,50,.05,'Triumph Feather','Passive',[183,381.5]]];
// Gear swaps on Kelly's Bishop: what the site worked out and what the game showed, in combat.
const SWAPS=[['Normal gear','402M 168K','78,429','181,365','383.1%'],['Legendary hat, Lv. 104','401M 718K','77,925','181,293','371.2%'],['Necro Magician Suit, T3 Lv. 115','403M 537K','79,178','181,472','378.9%'],['Necro Magician Suit, T4 Lv. 105','403M 932K','77,995','181,303','367.4%']];

// Star Force extras. Final Damage that a slot gives in total at each star, and the pity needed to be sure of the next star. From a table Kelly found online.
// Seen in her game: pity 9, 10, 11 and 20 at 16, 17, 18 and 20 stars. Success and destroy rates in STAR belong to the star you are going to.
const STAR_FINAL=[...Array(20).fill(0),.2,.4,.7,1,1.4,2,2.8,4,6,10,15];
const STAR_PITY=[...Array(12).fill(0),8,8,8,9,9,10,11,12,20,22,23,28,34,36,56,63,125,125,0];
// Pity to reach the next rank, by the rank a slot has now. From the game's Potential Option Info, put together by Kelly and Gemby. Unique and up, and every bonus one, were also read on her own gear. Mystic is the top rank.
const CUBE_PITY={pot:{Normal:33,Rare:60,Epic:120,Unique:333,Legendary:714,Mystic:null},bonus:{Normal:42,Rare:75,Epic:150,Unique:417,Legendary:714,Mystic:null}};

// Chance in % that one cube raises the rank, by the rank a slot has now.
const CUBE_UP={Normal:6,Rare:3.333,Epic:1.67,Unique:.6,Legendary:.21};
// Chance in % that line 1, 2 and 3 is prime.
const CUBE_PRIME=[100,24,8];
// Chance in % of each line. With the special line of the slot in the pool (1%), the four flat stats go from 9.5% to 9.25% each.
const CUBE_ODDS={critRate:2.5,speed:2.5,damage:4,min:4,max:4,strPct:4.5,dexPct:4.5,intPct:4.5,lukPct:4.5,defPct:9,hpPct:9,mpPct:9,str:9.5,dex:9.5,int:9.5,luk:9.5},CUBE_SPECIAL=1,CUBE_FLAT=9.25;
// The one line only this slot can have. The amounts are in POTENTIAL or PRIME.
const SLOT_LINE={Hat:'cdSec',Top:'targets',Bottom:'final',Gloves:'critDmg',Ring:'slAll','Ring 2':'basic','Eye accessory':'mainLv',Earrings:'skill',Cape:'final',Shoulder:'pen',Belt:'buffDur',Shoes:'compDur',Necklace:'slAll','Necklace 2':'final','Face accessory':'final',Pocket:'main4'};

// Prime amount of each potential line by rank, Normal to Mystic. 0 means the line does not exist at that rank. From the game's Potential Option Info, and all 96 lines on Kelly's gear fit it.
// The first line is always prime. Lines 2 and 3 have the amount of the rank below when they are not prime.
const PRIME=Object.fromEntries(Object.entries({mainPct:[3,4.5,6,9,12,15],mainFlat:[50,100,200,400,600,1000],critRate:[3,4.5,6,9,12,15],speed:[3,3.5,4,5,7,10],damage:[5,8,12,18,25,35],min:[3,6,8,10,15,25],max:[3,6,8,10,15,25],hpPct:[6,9,12,15,20,25],mpPct:[3,4.5,6,9,12,15],defPct:[3,4.5,6,9,12,15],
critDmg:[0,0,10,20,30,50],final:[0,0,3,5,8,12],pen:[0,0,0,8,12,20],slAll:[0,0,5,8,12,16],basic:[0,0,8,14,21,30],skill:[0,0,8,14,21,30],mainLv:[0,0,10,20,35,50],main4:[0,0,.4,.6,.8,1.2],cdSec:[0,0,.5,1,1.5,2],targets:[0,0,0,1,2,3],buffDur:[0,0,5,8,12,20],compDur:[0,0,5,8,12,20]}).map(([k,L])=>[k,L.map(v=>v?[v]:0)]));
const PRIME_NAME={mainPct:'STR, DEX, INT, LUK %',mainFlat:'STR, DEX, INT, LUK',mainLv:'Main Stat Per Level',main4:'Main Stat Per 4 Levels',slAll:'All Skill Levels',hpPct:'Max HP %',mpPct:'Max MP %',defPct:'Defense %',cdSec:'Cooldown, sec'};
// Artifact slots: total stars on all your artifacts that open slots 1 to 5. The 4th and 5th are from Nexon's patch notes, the rest from Kelly and the wiki.
const ART_SLOTS=[0,10,30,50,80];
// Artifact Resonance (Amplification Stats): Max HP starts at 1,000 on level 1. Each level is the last one x 1.0035 + 30, rounded. Main stat is a tenth of it, rounded down.
// Exact on Kelly's level 415 (3,209 and 32,098), her Wind Archer (558 and 5,585 is level 113) and eight levels listed by a fan site.
const RES_HP=[0,1000];while(RES_HP.length<=900)RES_HP.push(Math.floor((RES_HP[RES_HP.length-1]*10035+305000)/10000));
const resAt=l=>({main:Math.floor((RES_HP[l]||0)/10),hp:RES_HP[l]||0});
const resLv=o=>{const h=+o?.hp||(+o?.main||0)*10;if(!h)return 0;let b=1;RES_HP.forEach((v,l)=>{if(l&&Math.abs(v-h)<Math.abs(RES_HP[b]-h))b=l});return b};
// Top level by total stars. 5 per star from 24 stars on (67 stars is 415). Below that only 0, 4 and 12 stars are known, the rest is filled in between.
const RES_TOP=[[0,30],[4,50],[12,100],[24,200]];
const resMax=s=>{if(s>=24)return Math.min(900,200+5*(s-24));const i=RES_TOP.findLastIndex(x=>s>=x[0]),[a,b]=RES_TOP[i],[c,e]=RES_TOP[i+1];return Math.floor(b+(e-b)*(s-a)/(c-a))};
// Bishop, from the workbook Kelly made (v7). First amount x (1 + growth x level) fits every number read in her game.
// Maple Warrior is the only one that slows down: past level 120 each level gives 0.5% instead of 2.5%. That lands on the 381.5% in her game.
const skillAt=(name,b,m,l)=>b*(1+m*(name==='Maple Warrior'?Math.min(l,120)+Math.max(0,l-120)/5:l));
// Active skills: name, from level, cooldown in seconds (0 is none), cooldown with its mastery, level of that mastery, what it does at level 1.
const SKILL_ACT=[["Energy Bolt", 1, 0, 0, 0, "26% damage × 3 nearby targets × 2 hits"],
["Nimble Feet", 1, 60, 0, 0, "+15% Attack Speed, +10% Speed for 15 sec"],
["Teleport", 10, 10, 7, 24, "Instant dash (up/down/left/right); cancels current skill"],
["Magic Guard", 15, 30, 21, 21, "+12% Attack, +12% Defense for 15 sec"],
["Holy Arrow", 30, 0, 0, 0, "40% damage × 5 targets in front × 3 hits"],
["Heal", 38, 18, 0, 0, "1% HP/sec for 10 sec; +10% Attack if target HP ≥ 30%"],
["Bless", 40, 24, 0, 0, "+16% Attack for allied players for 15 sec"],
["Shining Ray", 60, 0, 0, 0, "80% damage × 6 nearby targets × 5 hits"],
["Holy Fountain", 66, 30, 0, 0, "25s duration; recovers 1.2% Max HP every 3 sec in range"],
["Holy Magic Shell", 69, 27, 0, 0, "+15% Attack, -5% damage taken for allied players (22 sec)"],
["Big Bang", 100, 0, 0, 0, "290% damage × 6 targets × 5 hits"],
["Angel Ray", 103, 17, 0, 0, "680% damage × 2 hits × 3 attacks + 1s stun"],
["Genesis", 105, 23, 16.1, 126, "700% damage × 10 nearby targets × 6 hits"],
["Advanced Blessing", 107, 26, 0, 0, "+7% Final Damage, -7% MP cost for allied players (20 sec)"],
["Infinity", 110, 30, 0, 0, "+15% Final Damage (15s), +1%/s up to 10 stacks, both grow with the skill level"],
["Bahamut", 115, 80, 56, 138, "30s duration; 3,500% damage × 3 targets every 4 sec"]];
// Skill Mastery, every step: level, what, what it gives.
const SKILL_NODES=[[12, "Energy Bolt - Damage", "Energy Bolt damage +15%"],
[14, "Main Stat Enhancement", "Main Stat +30"],
[15, "Energy Bolt - Target", "Energy Bolt max targets +1"],
[17, "Critical Rate Enhancement", "Critical Rate +5%"],
[19, "Energy Bolt - Damage", "Energy Bolt damage +20%"],
[21, "Magic Guard - Reuse", "Decreases the Magic Guard cooldown by 30% (30s → 21s)"],
[22, "Energy Bolt - Target", "Energy Bolt max targets +1"],
[24, "Teleport - Reuse", "Decreases the Teleport cooldown by 30% (10s → 7s)"],
[26, "Energy Bolt - Damage", "Energy Bolt damage +20%"],
[28, "Basic Attack Damage Enhancement", "Basic Attack Damage +15%"],
[32, "Holy Arrow - Damage", "Holy Arrow damage +15%"],
[34, "Accuracy Enhancement", "Accuracy +5"],
[37, "Holy Arrow - Target", "Holy Arrow max targets +1"],
[39, "Heal - Persistence", "Heal duration +50%"],
[42, "Holy Arrow - Damage", "Holy Arrow damage +20%"],
[44, "Bless - Persistence", "Bless duration +30%"],
[47, "Holy Arrow - Boss Monster Damage", "Adds 15% Boss Monster Damage to Holy Arrow"],
[49, "MP Eater - MP Boost", "When your MP is 50% or higher, increases Attack Speed by 7%"],
[52, "Holy Arrow - Damage", "Holy Arrow damage +20%"],
[54, "Heal - Attack", "When your HP is 50% or higher, increases Attack by 8%"],
[56, "Holy Arrow - Strike", "Holy Arrow target strike count +1"],
[58, "Max Damage Multiplier Enhancement", "Max Damage Multiplier +10%"],
[62, "Shining Ray - Damage", "Shining Ray damage +10%"],
[64, "Basic Attack Target Enhancement", "Basic Attack Target +1"],
[66, "Shining Ray - Damage", "Shining Ray damage +11%"],
[68, "Holy Fountain - Boss Monster Damage", "When Holy Fountain's recovery activates, increases target's Boss Monster Damage by 10% for 15 sec"],
[71, "Shining Ray - Boss Monster Damage", "Adds 10% Boss Monster Damage to Shining Ray"],
[73, "Triumph Feather - Damage", "Triumph Feather damage +50%"],
[76, "Shining Ray - Damage", "Shining Ray damage +12%"],
[78, "Triumph Feather - Chance", "Triumph Feather activation chance +10%"],
[80, "Shining Ray - Damage", "Shining Ray damage +13%"],
[82, "Holy Magic Shell - Purification", "When Holy Magic Shell is activated, removes 1 debuff(s) from the target"],
[84, "Shining Ray - Boss Monster Damage", "Adds 10% Boss Monster Damage to Shining Ray"],
[86, "Skill Damage Enhancement", "Skill Damage +15%"],
[88, "Shining Ray - Damage", "Shining Ray damage +14%"],
[90, "Holy Symbol - Damage Boost", "When Holy Symbol activates, increases damage by 25% if allied players (excl. self) ≤ 2"],
[92, "Shining Ray - Damage", "Shining Ray damage +15%"],
[94, "Triumph Feather - Harnessing", "When harnessing angel power, activates additional damage to 7 random nearby targets. Removes time limit."],
[96, "Shining Ray - Strike", "Shining Ray target strike count +1"],
[98, "Holy Symbol - Persistence", "Holy Symbol duration +50%"],
[102, "Big Bang - Damage", "Big Bang damage +10%"],
[104, "Triumph Feather - Strike", "Triumph Feather target strike count +1"],
[106, "Big Bang - Damage", "Big Bang damage +11%"],
[108, "Angel Ray - Damage", "Angel Ray damage +50%"],
[111, "Big Bang - Boss Monster Damage", "Adds 10% Boss Monster Damage to Big Bang"],
[113, "Advanced Blessing - Final Damage", "When MP ≥ 50% for the duration of Advanced Blessing, increases Final Damage by 4%"],
[116, "Big Bang - Damage", "Big Bang damage +12%"],
[118, "Genesis - Damage", "Genesis damage +50%"],
[120, "Big Bang - Damage", "Big Bang damage +13%"],
[122, "Angel Ray - Boss Monster Damage", "When hitting a boss with Angel Ray, deals 680% additional damage (scales with Angel Ray lv)"],
[124, "Big Bang - Boss Monster Damage", "Adds 10% Boss Monster Damage to Big Bang"],
[126, "Genesis - Reuse", "Decreases the Genesis cooldown by 30% (23s → 16.1s)"],
[128, "Big Bang - Damage", "Big Bang damage +14%"],
[130, "Bahamut - Damage & Target", "Bahamut damage +50%, max targets +3"],
[132, "Big Bang - Damage", "Big Bang damage +15%"],
[134, "Blood of the Divine - Attack Speed", "Increases Attack Speed by 1.5% for every 10% of current HP"],
[136, "Big Bang - Strike", "Big Bang target strike count +1"],
[138, "Bahamut - Reuse", "Decreases the Bahamut cooldown by 30% (80s → 56s)"]];

// A summoned companion: seconds into a boss fight before the button works, seconds it stays, seconds until the next summon, and from which levels a 4th job one gains 25% Final Damage each. Read in Kelly's game.
// Bahamut: hits in its 30 seconds, one every 4 seconds. From Kelly, she will test it.
const BAH_HITS=7;
const COMP_READY=7,COMP_OUT=[30,90],COMP_FINAL=[[5,25],[8,25],[10,25]];
// Attack Succession Rate: the share of your Attack a 4th job companion fights with, by its level. Only level 4 has been read.
const COMP_RATE={4:72};
// Companion skills: name of the kind, cooldown in seconds (0 is none), what it does. They never level up.
// The same skills as numbers for the damage: % on one boss. auto and summon and hits are [amount, hits], every is the cooldown, dot is % a second for how long.
const COMP_KIT={'Night Lord':{summon:[2400,4],auto:[290,5],casts:[{hits:[1100,3],dot:[100,10],every:11},{hits:[1300,4],every:10},{every:30}],proc:[35,1000],grow:[1.5,15],area:[20,20,30],defCut:[15,10,11],boss:15}};
// The same companion on normal mobs: [share of the hit that is left without the boss bonus, targets hit]. area is its extra damage taken on a mob.
const COMP_MOBS={'Night Lord':{summon:[1/3,8],auto:[1,6],casts:[[1,10],[1,1]],dot:[1,10],proc:[0,1],area:10}};
const COMP_SKILLS={'Night Lord':[['Summon',90,'800% damage × 8 targets × 4 hits, 3 times the damage on a boss'],['Basic attack',0,'290% damage × 6 targets × 5 hits'],['Skill 2',11,'1,100% damage × 10 targets × 3 hits, then 100% every second for 10 sec. A boss loses 15% Defense for 10 sec'],['Skill 3',10,'1,300% damage × 4 hits'],['Skill 4',30,'Area for 20 sec: targets take 10% more damage, doubled to 20% on a boss'],['Passive 1',0,'Accuracy +10 for the companion and you'],['Passive 2',0,'Boss Monster Damage +15% for you'],['Passive 3',0,'Its own Final Damage +1.5% every second, up to 15 times'],['Passive 4',0,'35% chance when attacking a boss to deal 1,000% damage']]};
