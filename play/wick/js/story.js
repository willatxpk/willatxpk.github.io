// Every piece of written story in the game.
"use strict";

const PROLOGUE = [
  "In Lanternmouth, the lamps never go out.",
  "Once every winter, the Chandlers choose a child to go down into the salt and bring back more light.",
  "The children come back tall. They come back smiling. They never say what they saw down there.",
  "Last winter, the Chandlers chose Rue.",
  "Rue has not come back at all.",
  "Tonight, her little sibling Wick takes their father's pick, a stub of candle, and goes down after her.",
];

// Memories: collectible pieces of the story. `x,y` are filled in by the world builder.
const MEMORIES = {
  ledger: {
    title: "The Chandlers' Ledger",
    where: "Candleworks",
    text: [
      "WINTER TITHE. One (1) child.",
      "Weighed. Measured. Dipped thrice for luck. Sent down at the ninth bell.",
      "Remarks: the girl RUE asked to be chosen. She was not on the list. Unusual. Accepted.",
      "Next winter, as listed: the small one. WICK.",
    ],
  },
  rules: {
    title: "Rules of the Candleworks Dormitory",
    where: "Candleworks",
    text: [
      "1. Lights out at the bell.",
      "2. Never go past the shaft.",
      "3. Never ask where the Grown come from.",
      "4. Smile when you are chosen.",
      "Scratched underneath, in Rue's handwriting: 5. The Chandlers see by candlelight. Go dark and they're blind as moles.",
    ],
  },
  hale1: {
    title: "Surveyor Hale's Journal, Day 40",
    where: "Salt Galleries",
    text: [
      "We broke through into a hollow under the salt and there was a light in it. Not fire. Warm as a kitchen.",
      "Ezra swears it spoke to him in his mother's voice. The men are calling this place Lanternmouth.",
      "I have written to my wife to bring our daughter. There will be a town here. There will never be a cold night again.",
    ],
  },
  hale2: {
    title: "Surveyor Hale's Journal, Day 71",
    where: "Salt Galleries",
    text: [
      "It wants feeding. Not coal, not oil.",
      "Last night it took Ezra's memory of his wife, and in return the whole camp was warm until the thaw.",
      "He does not miss her. He does not remember to. He smiles all the time now, and he has grown so tall.",
    ],
  },
  rue1: {
    title: "A Note Tucked into a Scarf",
    where: "Salt Galleries",
    text: [
      "Wick. If you're reading this you didn't listen to me. Good. You never do.",
      "Take my scarf, it's the fast one. Remember how you could never catch me? Now you can.",
      "Don't eat the salt. Don't follow the singing. — R",
    ],
  },
  matron: {
    title: "The Matron's Register",
    where: "Drowned Nursery",
    text: [
      "Cot 14 cries for her mother. Cot 9 cries for a dog. Cot 22 will not stop asking for her sister.",
      "Cot 3 has stopped crying. Cot 3 is ready.",
      "The light prefers them quiet. The light prefers them full of everything they love.",
    ],
  },
  hale3: {
    title: "Surveyor Hale's Journal, Year 3",
    where: "Drowned Nursery",
    text: [
      "The town grows, and the light must grow with it.",
      "The adults give too little. We have already forgotten so much that there is hardly anything left in us to burn.",
      "Children remember everything. God forgive me. Children remember everything.",
    ],
  },
  rue2: {
    title: "A Note in a Cot",
    where: "Drowned Nursery",
    text: [
      "There are children down here who never went into the light. They hide from it. They call themselves the Unlit.",
      "You can only hear them in the dark. Put your candle out and listen.",
      "They told me the Lamplighter used to be somebody's father. I don't believe them. Fathers don't do this.",
    ],
  },
  hale4: {
    title: "Surveyor Hale's Journal, Last Page",
    where: "Rootdark",
    text: [
      "I gave it my daughter. She went in laughing, holding her doll. She thought it was a game.",
      "That winter the light was so bright the snow slid off the roofs, and the town named me Founder.",
      "I have forgotten her face. I have forgotten her name. I keep the lamp. I keep the lamp. I keep the lamp.",
    ],
  },
  drawing: {
    title: "A Drawing in Wax",
    where: "Rootdark",
    text: [
      "Pressed into the soft wax of the wall in a child's hand: a girl holding a doll, standing inside a sun.",
      "Underneath, the letters MY NAME IS, and then a smear where the name was rubbed out from the inside.",
      "Somebody has drawn a very tall man at the edge of the picture, holding a lamp, facing the other way.",
    ],
  },
  rue3: {
    title: "Rue's Last Note",
    where: "Rootdark",
    text: [
      "I found out why they chose me. They didn't. The ledger said YOU were next, Wick. It takes the youngest ones, because they remember the most.",
      "So I told them I'd go first, and go deeper, and give it so much that it wouldn't be hungry for you.",
      "I'm going to give it everything. All of it. Even you. I'm sorry. Please, please don't come down.",
    ],
  },
  doll: {
    title: "A Very Old Doll",
    where: "The Wellspring",
    text: [
      "Rag, wax and three hundred years of salt. One button eye. It is still warm.",
      "Stitched on its apron in careful, uneven letters:",
      "THIS DOLL BELONGS TO LUMEN HALE.",
    ],
  },
};
const MEMORY_ORDER = ["rules", "ledger", "hale1", "rue1", "hale2", "matron", "rue2", "hale3", "drawing", "hale4", "rue3", "doll"];

// Whispers: the Unlit only speak to you when your candle is out.
const WHISPERS = {
  pell1: [
    "...can you hear us? Don't light it. Don't light it.",
    "I'm Pell. We're the ones who didn't go into the light. We live in the dark parts, where it can't see.",
    "Your candle is how things find you. Remember that.",
  ],
  pell2: [
    "The white rock is too hard for that little pick.",
    "There's copper in the walls, green-brown, like old pennies. The shrines remember how to make better picks.",
  ],
  pell3: [
    "The Matron keeps the cots. She hums so you'll hum back.",
    "She took your sister's mittens. The ones with the hooks. Rue climbed everything in those.",
  ],
  pell4: [
    "You came all this way in the dark. You're one of us now, a little.",
    "Here. Moth wings. We made them out of the ones that flew too close to the light. They'll carry you over the chasm.",
  ],
  pell5: [
    "The tall one with the lamp walks the roots looking for something he lost.",
    "When his lamp turns toward you, go dark. He can only see you if you're burning.",
  ],
  pell6: [
    "Rue went past here singing. She was so brave.",
    "It's warm in there, Wick. Warm is how it gets you.",
  ],
};

const SIGNS = {
  start: "A–D or ←→ to move. Space to jump, and jump again while touching a wall to kick off it. E to hide or interact. F lights or snuffs your candle.",
  pick: "J or click to swing the pick. It digs dirt and salt as well as it hits things. Hold ↑ or ↓ to swing up or down.",
  shrine: "Rest at shrines (E): they mend you, refill your candle, save, and let you make things from what you dig up.",
  heal: "Hitting things fills your embers. Hold Q to spend three embers and mend a heart.",
  build: "Clay and waxstone you dig are building blocks. B or right-click places one: jump and place one under yourself to climb, or build steps and bridges.",
  torch: "T places a torch. Torches burn forever, and things that hunt by light will find you in them.",
};

const BOSS_LINES = {
  matronIntro: ["Who's out of their cot?", "Hush now. Hush. Matron's here."],
  matronHalf: ["Naughty. Naughty little wick."],
  matronDead: ["The Matron folds down into the water like a dropped sheet.", "Tangled in her fingers: a pair of red mittens with little iron hooks sewn into the palms. Rue's."],
  lampIntro: ["The tall man stops at the gate. He has been waiting a long time.", "“Go back up,” he says, in a voice like a door. “There is nothing down here for children.”"],
  lampHalf: ["“I keep the lamp. I keep the lamp.”"],
  lampDead: ["He folds like an empty coat. His lamp rolls to your feet.", "“Don't let her see you,” he says. “She'll love you. She loves everyone.”"],
  heartIntro: ["The chamber is warm. It smells like bread and wool and the inside of a hug.", "Wick? Is that you? Come and sit by the fire.", "You must be so cold."],
  heart1: ["Don't you want to stop being afraid?", "It doesn't hurt. It's like falling asleep in the car on the way home."],
  heart2: ["Your sister is here. She's so warm. Don't you want to be together?", "Everyone forgets, Wick. Everyone."],
  heart3: ["Please. I'm so hungry. I've been hungry for so long."],
};

const ENDINGS = {
  choicePrompt: "The light is small now, curled up around Rue like a cat around a sleeping child. It is still warm. It is still hungry.",
  snuff: {
    title: "Ending: The Long Dark",
    text: [
      "You put your hands around the light, the way Rue used to cup a match against the wind. It goes out like a breath.",
      "Far above, every lamp in Lanternmouth gutters and dies at once.",
      "In the dark, the Grown sit down in the streets. They begin to remember: names, faces, songs, the children they walked to the shaft. Some of them weep until morning.",
      "Rue wakes up cold. She holds your hand all the way to the top, and neither of you lets go.",
      "There is no more light in Lanternmouth, and no more tithe. In spring, people learn to make candles out of beeswax, like everyone else in the world.",
    ],
  },
  wick: {
    title: "Ending: Every Light Needs a Wick",
    text: [
      "You step into the warmth. It is so easy.",
      "It takes the cold first, then the fear, then the taste of bread, then the sound of your own name, then Rue.",
      "Rue walks up out of the salt alone, blinking, not sure why she is crying.",
      "That winter the lamps of Lanternmouth burn brighter than they have in three hundred years. Nobody can remember who lit them.",
    ],
  },
  lumen: {
    title: "Ending: Lumen",
    text: [
      "“Lumen,” you say.",
      "The light flinches, like someone called from a doorway. For a moment it is only a girl, very small, holding a doll that isn't there anymore. You give it back to her.",
      "“I was waiting for my father,” she says. “He said he'd come back for me when the game was over.”",
      "Behind you, an old voice in the dark says her name too. He remembered. It took him three hundred years, but he remembered.",
      "The light becomes two small shadows holding hands, and then nothing at all.",
      "Everything it ever ate comes loose at once and rises up through the salt like snow falling the wrong way. In Lanternmouth, three hundred years of Grown wake up remembering who they were.",
      "Rue opens her eyes. She remembers everything. She remembers you.",
    ],
  },
};

const ABILITY_TEXT = {
  dash: { name: "Rue's Scarf", how: "Press Shift (or C) to dash. It also carries you through the air." },
  cling: { name: "Hooked Mittens", how: "Hold toward a wall to slide slowly down it. The hooks also bite into wax-glazed rock, which is too slick to jump from bare-handed." },
  wings: { name: "Moth Wings", how: "Jump again in the air." },
  blade: { name: "The Chandlers' Snuffer", how: "A long brass candle-snuffer, its bell hammered into an edge. The Chandlers use these to put out children's candles. It hits harder and reaches further than your pick (which still does the digging). Hold G, or Guard, to block blows from the front. Block just as a blow lands to parry it: the attacker staggers and you catch two embers." },
};
