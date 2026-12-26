// Exercise names, aliases and the rules that decide which muscles an exercise trains.
// Rules are matched in order against the lower-case name, so custom names from Strong work too.
(function (root) {
  const MUSCLES = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'traps', 'quads', 'hamstrings', 'glutes', 'calves', 'abs', 'lower back'];

  // Words in a pasted list that mean a muscle group rather than one exercise.
  const GROUPS = {
    chest: ['chest'], pecs: ['chest'], back: ['back'], lats: ['back'], 'upper back': ['back'],
    shoulders: ['shoulders'], shoulder: ['shoulders'], delts: ['shoulders'], 'side delts': ['shoulders'], 'rear delts': ['shoulders'],
    biceps: ['biceps'], bicep: ['biceps'], bis: ['biceps'], triceps: ['triceps'], tricep: ['triceps'], tris: ['triceps'],
    arms: ['biceps', 'triceps'], forearms: ['forearms'], forearm: ['forearms'], grip: ['forearms'], traps: ['traps'],
    legs: ['quads', 'hamstrings', 'glutes'], leg: ['quads', 'hamstrings', 'glutes'], quads: ['quads'], quad: ['quads'],
    hamstrings: ['hamstrings'], hamstring: ['hamstrings'], hams: ['hamstrings'], glutes: ['glutes'], glute: ['glutes'],
    calves: ['calves'], calf: ['calves'], abs: ['abs'], core: ['abs'], 'lower back': ['lower back'],
  };

  // [pattern, primary muscles, secondary muscles]
  const RULES = [
    [/farmer|suitcase|\bcarry\b/, ['forearms', 'traps'], ['abs']],
    [/supported.*\brow/, ['back'], ['biceps']],
    [/cable kickback|leg kickback|donkey kick/, ['glutes'], ['hamstrings']],
    [/^rowing( \(machine\))?$|rowing machine/, [], []],
    [/\b(treadmill|running|run|jog|cycling|bike|elliptical|stair ?master|stairs|walking|walk|hiking|swimming|jump rope|skipping|skips|aerobics|boxing|skating|climbing|battle ropes?|burpees?|mountain climbers?|(lateral )?box jumps?|ball slams?|cardio)\b(?!.*lunge)/, [], []],
    [/leg curl|hamstring curl|nordic|glute ham/, ['hamstrings'], []],
    [/leg extension/, ['quads'], []],
    [/calf|calves/, ['calves'], []],
    [/leg raise|knee raise|toes to bar|crunch|sit ?up|plank|\bab\b|ab wheel|rollout|russian twist|pallof|wood ?chop|hollow|dead bug|v[- ]?up|bicycle|side bend|cable twist|torso rotation|l[- ]?sit\b/, ['abs'], []],
    [/wrist|forearm|dead hang|gripper|^grip/, ['forearms'], []],
    [/hip thrust|glute|leg bridge|hip abduct|kickback.*(leg|glute)|pull ?through/, ['glutes'], ['hamstrings']],
    [/hip adduct|adductor/, ['glutes'], []],
    [/romanian|\brdl\b|stiff|straight leg deadlift/, ['hamstrings'], ['glutes', 'lower back']],
    [/good ?morning/, ['hamstrings', 'lower back'], ['glutes']],
    [/back extension|hyper ?extension|reverse hyper|superman/, ['lower back'], ['glutes', 'hamstrings']],
    [/deadlift|rack pull/, ['hamstrings', 'glutes', 'lower back'], ['quads', 'back', 'traps', 'forearms']],
    [/clean|snatch|kettlebell swing/, ['glutes', 'hamstrings'], ['quads', 'traps', 'shoulders']],
    [/thruster/, ['quads', 'shoulders'], ['glutes', 'triceps']],
    [/front squat|hack squat|sissy|leg press|goblet/, ['quads'], ['glutes']],
    [/squat|lunge|step[- ]?ups?|pistol|sled/, ['quads', 'glutes'], ['hamstrings']],
    [/face ?pull|rear delt|reverse fly|reverse pec/, ['shoulders'], ['back']],
    [/upright row/, ['shoulders', 'traps'], ['biceps']],
    [/shrug/, ['traps'], ['forearms']],
    [/pull ?over/, ['back'], ['chest']],
    [/straight arm/, ['back'], []],
    [/skull|tri(cep)?s? |triceps?|push ?down|jm press|kickback/, ['triceps'], []],
    [/close grip.*(bench|press)|bench.*close grip/, ['triceps'], ['chest', 'shoulders']],
    [/\bdips?\b/, ['chest', 'triceps'], ['shoulders']],
    [/lateral raise|front raise|side raise|delt|shoulder raise|y raise/, ['shoulders'], []],
    [/overhead press|shoulder press|military|arnold|push press|landmine press|handstand|seated press|z press|jerk|press under|cuban|get[- ]?up|\bohp\b/, ['shoulders'], ['triceps']],
    [/incline.*(press|bench|push)/, ['chest'], ['shoulders', 'triceps']],
    [/bench|chest press|push ?-?ups?|floor press|iso-lateral.*press|press ?up|larsen/, ['chest'], ['triceps', 'shoulders']],
    [/fly|flye|pec deck|crossover|around the world|chest/, ['chest'], []],
    [/reverse curl/, ['forearms'], ['biceps']],
    [/hammer curl/, ['biceps'], ['forearms']],
    [/curl/, ['biceps'], []],
    [/pull ?-?ups?|chin ?-?ups?|pull ?downs?|muscle up/, ['back'], ['biceps']],
    [/\brows?\b|\browing\b/, ['back'], ['biceps']],
    [/bicep/, ['biceps'], []],
    [/shoulder/, ['shoulders'], []],
    [/quad|leg/, ['quads'], []],
  ];

  const NAMES = `Bench Press (Barbell)|Bench Press (Dumbbell)|Bench Press (Smith Machine)|Bench Press - Close Grip (Barbell)|Incline Bench Press (Barbell)|Incline Bench Press (Dumbbell)|Decline Bench Press (Barbell)|Chest Press (Machine)|Incline Chest Press (Machine)|Chest Fly (Dumbbell)|Cable Crossover|Pec Deck (Machine)|Push Up|Chest Dip|Triceps Dip|Overhead Press (Barbell)|Overhead Press (Dumbbell)|Shoulder Press (Machine)|Arnold Press (Dumbbell)|Lateral Raise (Dumbbell)|Lateral Raise (Cable)|Lateral Raise (Machine)|Front Raise (Dumbbell)|Face Pull (Cable)|Reverse Fly (Machine)|Reverse Fly (Dumbbell)|Upright Row (Barbell)|Bent Over Row (Barbell)|Bent Over One Arm Row (Dumbbell)|Seated Row (Cable)|Seated Row (Machine)|T Bar Row|Pendlay Row (Barbell)|Chest Supported Row (Machine)|Lat Pulldown (Cable)|Lat Pulldown (Machine)|Straight Arm Pulldown (Cable)|Pullover (Dumbbell)|Pull Up|Pull Up (Assisted)|Pull Up (Weighted)|Chin Up|Shrug (Dumbbell)|Shrug (Barbell)|Bicep Curl (Barbell)|Bicep Curl (Dumbbell)|Bicep Curl (Cable)|Hammer Curl (Dumbbell)|Hammer Curl (Cable)|Preacher Curl (Barbell)|Preacher Curl (Machine)|Incline Curl (Dumbbell)|Concentration Curl (Dumbbell)|Reverse Curl (Barbell)|Triceps Pushdown (Cable)|Triceps Extension (Cable)|Triceps Extension (Dumbbell)|Skullcrusher (Barbell)|Wrist Curl (Dumbbell)|Farmer's Walk (Dumbbell)|Squat (Barbell)|Squat (Smith Machine)|Front Squat (Barbell)|Hack Squat (Machine)|Goblet Squat (Dumbbell)|Bulgarian Split Squat (Dumbbell)|Leg Press|Leg Extension (Machine)|Lunge (Dumbbell)|Walking Lunge (Dumbbell)|Step Up (Dumbbell)|Deadlift (Barbell)|Deadlift (Trap Bar)|Sumo Deadlift (Barbell)|Romanian Deadlift (Barbell)|Romanian Deadlift (Dumbbell)|Good Morning (Barbell)|Lying Leg Curl (Machine)|Seated Leg Curl (Machine)|Hip Thrust (Barbell)|Glute Bridge|Hip Abduction (Machine)|Hip Adduction (Machine)|Back Extension|Standing Calf Raise (Machine)|Seated Calf Raise (Machine)|Calf Press on Leg Press|Hanging Leg Raise|Hanging Knee Raise|Cable Crunch|Crunch|Sit Up|Plank|Ab Wheel|Russian Twist|Kettlebell Swing|Power Clean (Barbell)|Running|Cycling|Rowing (Machine)`.split('|');

  // Logged by time held rather than reps.
  const TIMED = /plank|dead hang|l[- ]?sit\b|wall sit|hollow hold|\bhold\b|farmer|suitcase|\bcarry\b/i;

  // Shorthand people type, mapped to one name above.
  const ALIASES = {
    bench: 'Bench Press (Barbell)', 'bench press': 'Bench Press (Barbell)', 'flat bench': 'Bench Press (Barbell)', 'db bench': 'Bench Press (Dumbbell)',
    'incline bench': 'Incline Bench Press (Barbell)', 'incline press': 'Incline Bench Press (Barbell)', 'incline db press': 'Incline Bench Press (Dumbbell)', 'incline dumbbell press': 'Incline Bench Press (Dumbbell)',
    ohp: 'Overhead Press (Barbell)', 'overhead press': 'Overhead Press (Barbell)', 'military press': 'Overhead Press (Barbell)', 'shoulder press': 'Overhead Press (Dumbbell)',
    squat: 'Squat (Barbell)', 'back squat': 'Squat (Barbell)', deadlift: 'Deadlift (Barbell)', dl: 'Deadlift (Barbell)', rdl: 'Romanian Deadlift (Barbell)', 'romanian deadlift': 'Romanian Deadlift (Barbell)',
    'bent over row': 'Bent Over Row (Barbell)', 'barbell row': 'Bent Over Row (Barbell)', 'bb row': 'Bent Over Row (Barbell)', 'dumbbell row': 'Bent Over One Arm Row (Dumbbell)', 'db row': 'Bent Over One Arm Row (Dumbbell)',
    'cable row': 'Seated Row (Cable)', 'lat pulldown': 'Lat Pulldown (Cable)', pulldown: 'Lat Pulldown (Cable)', 'lateral raise': 'Lateral Raise (Dumbbell)', 'side raise': 'Lateral Raise (Dumbbell)', laterals: 'Lateral Raise (Dumbbell)',
    curl: 'Bicep Curl (Dumbbell)', 'bicep curl': 'Bicep Curl (Dumbbell)', 'barbell curl': 'Bicep Curl (Barbell)', 'hammer curl': 'Hammer Curl (Dumbbell)', 'preacher curl': 'Preacher Curl (Barbell)',
    pushdown: 'Triceps Pushdown (Cable)', 'tricep pushdown': 'Triceps Pushdown (Cable)', skullcrusher: 'Skullcrusher (Barbell)', 'skull crusher': 'Skullcrusher (Barbell)', dip: 'Chest Dip',
    'leg curl': 'Lying Leg Curl (Machine)', 'hamstring curl': 'Lying Leg Curl (Machine)', 'calf raise': 'Standing Calf Raise (Machine)', 'leg extension': 'Leg Extension (Machine)', lunge: 'Lunge (Dumbbell)',
    'bulgarian split squat': 'Bulgarian Split Squat (Dumbbell)', 'split squat': 'Bulgarian Split Squat (Dumbbell)', 'hip thrust': 'Hip Thrust (Barbell)', 'face pull': 'Face Pull (Cable)', 'rear delt fly': 'Reverse Fly (Machine)', shrug: 'Shrug (Dumbbell)',
    'chest fly': 'Chest Fly (Dumbbell)', 'pec deck': 'Pec Deck (Machine)', 'front squat': 'Front Squat (Barbell)', 'hack squat': 'Hack Squat (Machine)',
  };

  // Median estimated 1RM in lb, [men, women], from logged workouts at gravitus.com/strength-standards
  // (read 2026-12-26). Only the ratios between lifts are used, never the absolute values.
  const REFERENCE = [
    { id: 'bench', label: 'Bench press', test: /^bench press( \(barbell\))?$/, med: [206, 88] },
    { id: 'squat', label: 'Squat', test: /^(back )?squat( \(barbell\))?$/, med: [251, 137] },
    { id: 'deadlift', label: 'Deadlift', test: /^(sumo )?deadlift( \(barbell\))?$/, med: [301, 163] },
    { id: 'ohp', label: 'Overhead press', test: /^((strict )?military|overhead) press( \(barbell\))?$/, med: [122, 59] },
    { id: 'row', label: 'Barbell row', test: /^(bent over row( \(barbell\))?|barbell row)$/, med: [184, 88] },
    { id: 'incline', label: 'Incline bench', test: /^incline bench press( \(barbell\))?$/, med: [176, 76] },
    { id: 'front', label: 'Front squat', test: /^front squat( \(barbell\))?$/, med: [192, 103] },
    { id: 'rdl', label: 'Romanian deadlift', test: /^romanian deadlift( \(barbell\))?$/, med: [246, 132] },
  ];

  const api = { MUSCLES, GROUPS, RULES, NAMES, ALIASES, REFERENCE, TIMED };
  if (typeof module !== 'undefined') module.exports = api; else root.EX = api;
})(this);
