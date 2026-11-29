// Dustcrown — lore, names and voice lines.
// Everything here is data; the game reads it but never changes it.

// ---------------------------------------------------------------- tribes (the four warbands of the occupation)
export const TRIBES = {
  saltborn: {
    name: 'Saltborn', color: 0xb89466, trim: 0x5a3e22, glow: 0xffd27a,
    blurb: 'Dust-clan mercenaries who sold their wells to the Sovereignty for water rights. Patient, hard to kill, quick to run.',
    traitBias: ['regen', 'coward', 'hunter', 'slingweak'],
  },
  ironvow: {
    name: 'Ironvow', color: 0x6f7c8c, trim: 0x2a313b, glow: 0x9fd0ff,
    blurb: 'The Pale Legion\'s regulars. Drilled offworld, armoured in imported steel, contemptuous of the planet they hold.',
    traitBias: ['veil', 'ironhide', 'counterproof', 'unbreakable'],
  },
  cinderkin: {
    name: 'Cinderkin', color: 0xa4472a, trim: 0x2b140c, glow: 0xff7a3a,
    blurb: 'Raiders from the edge of the Dayside, masked in fused glass. They walk into fire on purpose and come out laughing.',
    traitBias: ['fireproof', 'berserk', 'executeproof', 'pulseweak'],
  },
  hushmarked: {
    name: 'Hushmarked', color: 0x5b4a78, trim: 0x1b1426, glow: 0xc89cff,
    blurb: 'Apostates of the Choir who sing for the Viceroy now. They hear the glass in your blood and know where you are going.',
    traitBias: ['pulseward', 'ambusher', 'veil', 'fireweak'],
  },
};

// ---------------------------------------------------------------- traits (strengths and weaknesses that change the fight)
// kind: 'str' strength, 'weak' weakness
export const TRAITS = {
  veil:         { kind: 'str',  name: 'Veil-Bearer',        desc: 'Carries a refractive veil. Arc-sling shots from the front glance off.' },
  ironhide:     { kind: 'str',  name: 'Ironhide',           desc: 'Light strikes do half damage. Use heavy strikes, fire or the sling.' },
  counterproof: { kind: 'str',  name: 'Unreadable',         desc: 'Cannot be countered. Dodge their attacks instead of parrying.' },
  unbreakable:  { kind: 'str',  name: 'Unbreakable Will',   desc: 'Their torc has been hardened. They cannot be Bound, only killed.' },
  regen:        { kind: 'str',  name: 'Well-Blooded',       desc: 'Regenerates health while not taking damage.' },
  berserk:      { kind: 'str',  name: 'Bloodrage',          desc: 'Below half health, strikes faster and harder.' },
  executeproof: { kind: 'str',  name: 'Glass-Necked',       desc: 'Immune to executions. Their collar is fused to the spine.' },
  fireproof:    { kind: 'str',  name: 'Dayside-Born',       desc: 'Immune to Flare fire.' },
  pulseward:    { kind: 'str',  name: 'Choir-Deafened',     desc: 'Immune to the stunning Pulse.' },
  ambusher:     { kind: 'str',  name: 'Ambusher',           desc: 'Never fights alone. Brings a retinue that arrives mid-fight.' },
  hunter:       { kind: 'str',  name: 'Storm-Tracker',      desc: 'Hunts you. More likely to appear uninvited when you are near.' },
  coward:       { kind: 'weak', name: 'Coward',             desc: 'Flees when badly hurt. Kill quickly or they get away.' },
  slingweak:    { kind: 'weak', name: 'Exposed',            desc: 'Takes triple damage from the Arc-sling.' },
  fireweak:     { kind: 'weak', name: 'Fear of Fire',       desc: 'Flare burns them for double and breaks their guard.' },
  pulseweak:    { kind: 'weak', name: 'Glass-Sick',         desc: 'Pulse stuns them three times as long.' },
  executeweak:  { kind: 'weak', name: 'Brittle Collar',     desc: 'Any execution kills them outright, even at full health.' },
  heavyweak:    { kind: 'weak', name: 'Thin Guard',         desc: 'Heavy strikes always break their guard and stagger them.' },
};
export const STRENGTHS = Object.keys(TRAITS).filter(k => TRAITS[k].kind === 'str');
export const WEAKNESSES = Object.keys(TRAITS).filter(k => TRAITS[k].kind === 'weak');
// pairs that cannot coexist on one captain
export const TRAIT_CLASH = { fireproof: 'fireweak', fireweak: 'fireproof', pulseward: 'pulseweak', pulseweak: 'pulseward', executeproof: 'executeweak', executeweak: 'executeproof', veil: 'slingweak', slingweak: 'veil' };

// ---------------------------------------------------------------- names
export const NAME_PARTS = {
  saltborn:   { first: ['Harak', 'Oussa', 'Temmet', 'Rhadi', 'Ysmé', 'Kaddo', 'Seref', 'Marrow', 'Tull', 'Ibbe', 'Qasim', 'Durra'], epi: ['the Well-Keeper', 'Two-Water', 'the Patient', 'Saltjaw', 'of the Dry Cistern', 'the Bargainer', 'Brine-Eye', 'the Tallyman', 'Sand-Sewn', 'the Long Walk'] },
  ironvow:    { first: ['Corvane', 'Hask', 'Ulden', 'Breya', 'Tavik', 'Moro', 'Severin', 'Ostra', 'Grell', 'Pallas', 'Vey', 'Danek'], epi: ['the Drillmaster', 'Iron-Oath', 'the Tithe-Taker', 'of the Ninth Cohort', 'the Square', 'Rivet', 'the Unbent', 'Pale-Eye', 'the Ledger', 'Twice-Decorated'] },
  cinderkin:  { first: ['Skarra', 'Vosh', 'Ashe', 'Krell', 'Nimma', 'Ruukh', 'Jhet', 'Brannoc', 'Zil', 'Orra', 'Fennek', 'Tobb'], epi: ['the Kiln', 'Glassface', 'the Laughing', 'Scald', 'Who Walked Through', 'the Wick', 'Slagtooth', 'Sunbitten', 'the Burnt Promise', 'Cinder-Crowned'] },
  hushmarked: { first: ['Irael', 'Senn', 'Mournat', 'Lisse', 'Cadre', 'Hollin', 'Vael', 'Quiet', 'Ossory', 'Tamsin', 'Eld', 'Ruth'], epi: ['the Unsung', 'Who Listens', 'the Muted Hymn', 'Glass-Ear', 'the Wrong Note', 'Last Verse', 'the Hush', 'Dirge-Hand', 'the Off-Key', 'Echo-Eater'] },
};

// ---------------------------------------------------------------- fortresses
export const FORTRESSES = [
  { id: 'kesh', name: 'Kesh Wells', tribe: 'saltborn', pos: [-150, -90], blurb: 'A cistern-fortress over the deepest thermal wells in the Ember Belt. Whoever holds Kesh decides who drinks.' },
  { id: 'varrow', name: 'Varrow Gate', tribe: 'ironvow', pos: [160, -110], blurb: 'The Legion\'s bastion in the only pass through the Spine. Every convoy to the Citadel goes under its guns.' },
  { id: 'emberdeep', name: 'Emberdeep', tribe: 'cinderkin', pos: [-120, 170], blurb: 'A foundry dug into the glass at the edge of the Dayside, where the Sovereignty smelts torcs for its conscripts.' },
  { id: 'citadel', name: 'Sunward Citadel', tribe: 'hushmarked', pos: [170, 180], final: true, blurb: 'The Viceroy\'s seat, built on the ruins of the Hollow Throne. Sealed until the other three fall.' },
];

// ---------------------------------------------------------------- fortress defences, each tied to a living warlord
export const DEFENCES = {
  gate:   { name: 'Reinforced Gate', desc: 'The gate takes twice as long to break.' },
  guns:   { name: 'Stormguns',       desc: 'Wall-mounted coil-throwers fire on you during the siege.' },
  mines:  { name: 'Glassmines',      desc: 'Buried charges around the capture points.' },
  guard:  { name: 'Elite Guard',     desc: 'More defenders hold every capture point.' },
};

// ---------------------------------------------------------------- the companion's voice (Imre, the echo in the shard)
export const IMRE = {
  intro: ['Breathe. You are not dead, Sorin, though you were for most of an hour. I am Imre. I was a Cantor of the Choir. Now I am the glass in your chest.'],
  bindFirst: 'There. Feel it? The torc on their neck was singing the Viceroy\'s note. You sang over it. They are yours now. Do not enjoy it too much.',
  bindAgain: ['Another voice in your choir.', 'They will fight for you. Whether they would have chosen to is a question for later.', 'The torc bends. So do they.'],
  death: ['Up. The glass will not let you stay down, and neither will I.', 'You were gone longer this time. Things changed while you were away.', 'The Belt remembers who killed you. So should you.'],
  target: 'I have their scent in the glass. Follow the mark.',
  siegeWin: 'One more shard. The crown remembers its shape.',
  intel: 'An echo. Hold it to the light, I will read it for you.',
  promoted: 'Someone climbed over your corpse to a higher seat.',
};

// ---------------------------------------------------------------- captain voice (taunts built from memory)
export const TAUNTS = {
  first: [
    'Another scion of a dead house. I\'ll add your collar to my wall.',
    'They said Vel was hanged. They were sloppy. I am not.',
    'The Viceroy pays by the head. Yours is worth a well.',
    'You hear that hum? That is the glass in your chest. It sounds like a reward.',
    'Come closer. I want to see the light go out behind your eyes.',
  ],
  killedYou: [
    'You again? I killed you at {place}. I can do it twice.',
    'I wear your blood as a sash now, Vel. It got me promoted.',
    'They gave me a higher seat for killing you. Let\'s see what I get for doing it again.',
    'Back from the glass? I\'ll put you back in it.',
  ],
  survivedKill: [
    'You left me in the sand at {place}. The sand gave me back.',
    'Look at my face, Vel. You did this. I\'ve been waiting.',
    'You should have made sure. You never make sure.',
  ],
  survivedFire: [
    'Fire. You used FIRE. Look at me! I walk through it now.',
    'I smelled myself burning for a week. My turn.',
  ],
  fled: [
    'I ran last time. I\'m not running now.',
    'I lived. That makes me the winner, doesn\'t it?',
  ],
  shamed: [
    'You made a fool of me in front of my soldiers. They laughed. Then I killed them.',
  ],
  freedFromBind: [
    'You put a song in my head that wasn\'t mine. I tore it out with my own fingers.',
  ],
  promoted: [
    'Warlord now. I owe you that, at least.',
    'Look at the banner over my head. You helped put it there.',
  ],
  fear: ['Wait— wait. I\'ll tell you anything.', 'Not the glass, not the glass—'],
  flee: ['This isn\'t over!', 'Another day, Vel!', 'You haven\'t seen the last of me!'],
  bound: ['...yes. Yes. I hear it. What do you need?', 'The note changed. I follow you now.', 'Strange. I feel lighter. Command me.'],
  allyGreet: ['Lord Vel.', 'Your blade, my blade.', 'Point and I\'ll go.'],
};

// ---------------------------------------------------------------- codex
// unlock: 'start' (always), or an event key the game sets when it happens
export const CODEX = [
  { id: 'qareth', unlock: 'start', title: 'Qareth', cat: 'The World', text: [
    'Qareth turns one face to its sun and keeps it there. It has done so for longer than there has been anyone to notice. The Dayside is a plain of melted and remelted glass, too hot for anything that breathes. The Nightside is ice two kilometres deep. Between them runs the Ember Belt, a ring of twilight a few hundred kilometres wide where the sun sits on the horizon forever, red and swollen, and never sets.',
    'Everything that lives on Qareth lives in the Belt. Wind pours from the cold side to the hot side without pause, and the dunes walk west at the pace of a slow man. The locals measure distance in "shadows": how far your shadow reaches across the sand at a given hour. The joke is that there are no hours. The shadow is always the same length. That is the point of the joke.',
  ]},
  { id: 'ilm', unlock: 'start', title: 'Ilm, the Red Sun', cat: 'The World', text: [
    'Ilm is small and cool and violent. It is a red dwarf, a tenth the mass of the stars humans were born under, and like all of its kind it flares. Several times a day the surface of Ilm erupts and throws a wall of charged particles at Qareth, which is close enough to feel every one.',
    'The Belt\'s people call the flares "the Hand". When the Hand comes down, the sky over the Belt turns green and violet, metal tools hum, and anyone touching a long wire is a fool. Old songs say Ilm is a jealous god who strikes at anything that rises too high. The Choir teaches that this is true, and that it is also just physics, and that there is no conflict between the two.',
  ]},
  { id: 'stormcap', unlock: 'start', title: 'The Stormcap', cat: 'The World', text: [
    'Qareth\'s magnetic field is strong, and Ilm\'s flares never stop. The result is the Stormcap: a permanent auroral sheath over the whole planet, a few kilometres up, through which current pours like rain.',
    'Anything long and conductive picks the current up. Power lines melt. Large circuits burn out in the first flare. Flying machines fall within minutes. This is why the wars of Qareth are fought on foot, with blades and pikes and mechanical siege engines, as wars were fought on old Earth. The Sovereignty arrived with gunships and orbital lances. The gunships fell. The lances work, but every shot costs a ship, and the Viceroy is not that rich.',
    'Only one thing passes through the Stormcap unharmed: ashglass.',
  ]},
  { id: 'ashglass', unlock: 'start', title: 'Ashglass', cat: 'The World', text: [
    'When the Hand strikes the Dayside, lightning runs through the sand for kilometres and fuses it into twisting tubes of glass. Most of it is ordinary. A small fraction, perhaps one tube in ten thousand, forms around a seam of trace metals, and that glass is different. It glows faintly when struck. It holds a charge for years. And it remembers.',
    'Shine a light of the right colour into a pane of ashglass and the glass keeps it. Not the brightness, the colour itself, written into the stuff a few atoms at a time, so that later, with the right touch, you can draw it back out. Ashglass circuits are small enough and strange enough that the Stormcap does not burn them. Every navigation core, every working machine on Qareth runs on it. It is the only reason the planet is worth owning.',
  ]},
  { id: 'physics', unlock: 'echo3', title: 'On the Memory of Glass', cat: 'Fragments', text: [
    'From the notebooks of Cantor Imre, recovered from an echo-shard:',
    '"The novices think the glass remembers like a mind. It does not. It remembers like a scar. Each impurity in the lattice is a tiny bell, and each bell rings at a slightly different pitch because each sits in a slightly different crook of the glass. Shine a pure note in and only the bells tuned to that note answer. They take the note and hold it. The others never notice.',
    '"So a single pane holds ten thousand notes side by side, each in its own band of bells, and they do not bleed into one another for hours, sometimes days, if the glass is cold and still. Warm it and the bells jostle and forget. That is why the Choir sings in the cold rooms. That is why the dead fade. The longer an echo is carried in a warm body, the more of it is lost."',
  ]},
  { id: 'choir', unlock: 'start', title: 'The Choir', cat: 'Powers', text: [
    'Ships cannot cross the Stormcap blind. The currents twist instruments and cook pilots who fly by sense alone. To leave Qareth, or to land on it, a ship needs a song: a sequence of patterns written into ashglass that charts the safe gaps in the aurora as they open and close.',
    'The Choir writes those songs. It is part guild, part priesthood, part university. Its Cantors spend their lives in cold rooms under the Belt, listening to the glass and to the sky, composing. No other power on Qareth can get a ship off the planet. For four centuries this made the Choir neutral, untouchable and very rich.',
    'Then the Sovereignty came, and found it could not take the Choir by force without losing the songs. So it took the Choir by persuasion, and by the Hushmarked, and by burning the ones who would not be persuaded.',
  ]},
  { id: 'sovereignty', unlock: 'start', title: 'The Sovereignty of Aurex', cat: 'Powers', text: [
    'Aurex is a throneworld eleven light-years coreward, and the Sovereignty is what its emperors call the forty worlds that pay them. It does not conquer for land. It conquers for chokepoints: places that other worlds cannot do without. Qareth\'s ashglass is one. The Choir\'s songs are another.',
    'The Sovereignty sent a fleet, a Viceroy and the Pale Legion. The fleet stayed in orbit. The Legion came down. The Viceroy built a seat on the ruins of the Hollow Throne, which is a statement no one on Qareth has missed.',
  ]},
  { id: 'viceroy', unlock: 'start', title: 'Viceroy Casimir Oran-Teld', cat: 'Powers', text: [
    'A minor cousin of the Aurexi line, sent to Qareth because nobody at court wanted him nearby. He has turned out to be better at this than anyone expected. He does not hate the Belt. He finds it interesting. He has read every song in the Choir\'s library, and has rewritten some.',
    'It was the Viceroy who first thought to make torcs out of ashglass.',
  ]},
  { id: 'torcs', unlock: 'start', title: 'Obedience Torcs', cat: 'Powers', text: [
    'The Pale Legion is not large enough to hold a planet. It holds Qareth with conscripts: dust-clan sons, foundry workers, debtors, prisoners. Each one wears a collar of ashglass around the neck, close against the spine.',
    'The torc carries a single note, written by Hushmarked Cantors and tuned to the Viceroy. Worn long enough, it settles into the body and the note becomes something like loyalty. Not slavery, exactly. The wearers can still think, still hate, still joke. But when the order comes, they follow it, and they feel good doing so. Remove the torc and most of them do not know what to do with their hands for a week.',
    'Captains wear finer torcs than grunts. The finer the torc, the more of the captain is left inside it.',
  ]},
  { id: 'hollowthrone', unlock: 'start', title: 'The Hollow Throne', cat: 'History', text: [
    'Before Aurex, the Belt was ruled by no one in particular and by the Hollow Throne in theory. The Throne was a seat carved from a single ashglass tube as tall as a house, found on the Dayside eight hundred years ago. Every ruler of the Belt sat on it, and every one of them left a little of themselves in the glass. By the end, sitting on it meant hearing three dozen dead monarchs at once.',
    'It was hollow because the first ruler had the core drilled out and worn as a circlet. The Dustcrown. The crown was the master note. It was said that anyone wearing it could hear every pane of glass in the Belt, and that every pane would listen back.',
    'When the Viceroy landed, he had the Throne broken into four pieces and the pieces taken to four fortresses, so that it could never be reassembled in one place. The crown itself he could not find.',
  ]},
  { id: 'vel', unlock: 'start', title: 'House Vel', cat: 'History', text: [
    'Vel was the last house to sit on the Hollow Throne, by election of the clans rather than by blood. Seven generations of Vel kept the wells honest and the Choir independent. When the Sovereignty came, Vel negotiated for a year, fought for a month and was executed in an afternoon.',
    'Sorin was the youngest. Sorin was hanged from the walls of Kesh Wells with the rest of the household, and left there, and should have stayed there.',
  ]},
  { id: 'imre', unlock: 'start', title: 'Imre', cat: 'People', text: [
    'A Cantor of the Choir, sixty years old at her death, who refused to write torc-songs for the Viceroy and was burned for it in the Choir\'s own cold rooms. Before they came for her she did one forbidden thing: she sang her whole self into a shard of the Dustcrown, which the Choir had kept hidden for a hundred years.',
    'A Saltborn ferryman carried the shard out in his mouth. He went to Kesh Wells because it was the nearest place, and found the Vel household hanging from the wall, and found one of them still twitching. He did not know what the shard would do. He pushed it into the wound anyway. It was the bravest thing he ever did, and nobody will ever know his name.',
  ]},
  { id: 'binding', unlock: 'firstBind', title: 'Binding', cat: 'People', text: [
    'A torc is a pane of glass with one note in it. The Dustcrown is the master note that every pane on Qareth was cut to answer. The shard in Sorin\'s chest is a fragment of that note, and when Sorin seizes a broken soldier by the collar and sings through it, the torc does what it was always made to do: it listens to the crown.',
    'The Viceroy\'s note is overwritten. The soldier stands up loyal to Vel.',
    'Imre does not like to talk about what this means. She says only that the Viceroy built the lock, and that a key is not a better thing than a lock just because you are the one holding it.',
  ]},
  { id: 'tribes', unlock: 'start', title: 'The Four Warbands', cat: 'Powers', text: [
    'The Viceroy rules the Belt through four warbands, each holding one fortress, each made of a different people with a different reason to serve.',
    'The SALTBORN were dust-clans who sold their wells in exchange for water rights. The IRONVOW are the Legion\'s own offworld regulars. The CINDERKIN are raiders from the edge of the Dayside who were promised the foundries. The HUSHMARKED are Cantors of the Choir who chose the Viceroy\'s side, and those they have trained.',
    'Each warband has its Overlord, its Warlords, its Captains. They compete for promotion constantly, and murder is a recognised method of applying for a post.',
  ]},
  { id: 'echoes', unlock: 'firstEcho', title: 'Echoes', cat: 'The World', text: [
    'Shards of ashglass lying in the sand sometimes hold the last thing someone near them saw or said: a face, an order, a scream. The Belt calls them echoes. Most fade within a few days. Some, kept cool under the sand, last for years.',
    'Imre can read them. Officers of the warbands are loud, and their glass is everywhere, and so are the echoes of what they fear.',
  ]},
  { id: 'kesh', unlock: 'win_kesh', title: 'The Fall of Kesh Wells', cat: 'History', text: [
    'Sorin walked back under the wall where the household had been hanged. The ropes were still there. The Saltborn who had held it were digging new wells for Vel before the day was out, because it is a Saltborn virtue to know when the water has changed hands.',
    'Under the Overlord\'s seat was the first piece of the Hollow Throne. When Sorin touched it, the shard in their chest rang like a struck bell, and Imre said, very quietly, "There you are."',
  ]},
  { id: 'varrow', unlock: 'win_varrow', title: 'The Fall of Varrow Gate', cat: 'History', text: [
    'The Ironvow do not surrender. When Varrow Gate fell they formed a square in the courtyard and waited to be killed. Sorin bound them instead, one at a time, and the ones that could not be bound were walked to the edge of the Spine and told to go home, eleven light-years away.',
    'The Legion\'s convoys to the Citadel stopped that day. The Viceroy sent no message. Imre said that was the message.',
  ]},
  { id: 'emberdeep', unlock: 'win_emberdeep', title: 'The Fall of Emberdeep', cat: 'History', text: [
    'In the foundry under Emberdeep there were forty thousand blank torcs, stacked like plates, waiting to be tuned. Sorin stood among them for a long time.',
    'Imre asked what they were going to do with them. Sorin did not answer, and Imre did not ask again.',
  ]},
  { id: 'citadel', unlock: 'citadelOpen', title: 'The Sunward Citadel', cat: 'History', text: [
    'With three shards of the Throne in Vel hands, the fourth calls to them through the glass. The Sunward Citadel stands on the edge of the Dayside, where the light is so constant the walls never cool. The Viceroy is inside. So is every Hushmarked Cantor left on the planet.',
    'Imre says the Viceroy has been waiting for this. Imre says he wants the crown as badly as Sorin does, and that he has no way to take it from a living bearer, and that he has spent a year working on the problem.',
  ]},
];

// echo-shard fragments: picked up in the field, each reveals intel and a line of story
export const ECHO_LINES = [
  '"…the water ration is cut again. They say the Vel brat walked off the wall. Nobody believes it. Everybody believes it…"',
  '"…don\'t look at the sky during the Hand. My cousin looked. Says he still sees green when he closes his eyes…"',
  '"…the torc itches, the first month. Then it doesn\'t. Then you can\'t remember it ever did…"',
  '"…the Cantors sing to the collars at night. You can hear it through the walls if you put your ear to the glass…"',
  '"…a convoy of blank torcs came up from Emberdeep. Four hundred. Who are they for? There aren\'t four hundred prisoners in the Belt…"',
  '"…the Viceroy walked the wells today. Asked me my name. Wrote it down. Why would he write it down…"',
  '"…old Ferryman Doss is gone. Took his boat out on the dunes and never came back. They found his teeth…"',
  '"…the Throne isn\'t dead, my grandmother said. Glass doesn\'t die. It waits…"',
  '"…they hung the whole house from the wall. I counted. Eleven. Ten, the next morning…"',
  '"…the Hand came down hard last week. Took out the pump at Varrow. Legion engineers cried like children…"',
  '"…I asked the Cantor what the torc song says. She said it doesn\'t say anything. It just agrees…"',
  '"…ten thousand bells, she said, and each one keeps a different colour. I didn\'t understand her. Then they burned her…"',
];

// endings
export const ENDINGS = {
  crown: {
    title: 'The Dustcrown',
    text: [
      'Sorin set the four shards around the hollow and stepped into it, and every pane of glass in the Belt turned to listen.',
      'The torcs did not break. They changed key. Forty thousand soldiers who had sung the Viceroy\'s note now sang Vel\'s, and felt good doing it, and did not remember it ever being otherwise.',
      'The Belt was at peace within a month. The wells were honest. The Choir sang again in the cold rooms, carefully, choosing its words. Imre said nothing at all for a very long time, and then she said: "It is a good crown. You wear it well. I hope you are still in there."',
    ],
  },
  shatter: {
    title: 'The Unsung',
    text: [
      'Sorin set the four shards around the hollow, lifted the Viceroy\'s fallen blade, and sang the one note the crown was never meant to sing: its own breaking.',
      'Across the Belt, forty thousand torcs cracked at once. Soldiers sat down in the sand and wept, or laughed, or walked away from their posts and kept walking. Some of Vel\'s own captains drew steel on Sorin the moment the song left them. Others stayed. The ones who stayed meant it.',
      'The wars did not end. They became the Belt\'s wars again, fought by people who had chosen their sides. The shard in Sorin\'s chest went dark. Imre\'s last words were: "Thank you. Now go and be no one\'s."',
    ],
  },
};

export const PLACES = ['the Kesh road', 'the Ninefold dunes', 'the glass flats', 'the Spine', 'the Ember wells', 'the Dayside edge', 'the dry cisterns', 'the Varrow pass', 'the Shadow-line', 'the ferry dunes'];
