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

  // [pattern, primary muscles, secondary muscles, small]. Small ones train muscles outside the 13 tracked here.
  const RULES = [
    [/external rotation|push ?-?up plus|tibialis|copenhagen|\bneck\b/, [], [], true],
    [/y raise/, ['traps'], ['shoulders']],
    [/pronation|supination/, ['forearms'], []],
    [/bird ?dog/, ['lower back'], ['glutes', 'abs']],
    [/farmer|suitcase|\bcarry\b/, ['forearms', 'traps'], ['abs']],
    [/supported.*\brow/, ['back'], ['biceps']],
    [/cable kickback|leg kickback|donkey kick/, ['glutes'], ['hamstrings']],
    [/^rowing( \(machine\))?$|rowing machine/, [], []],
    [/\b(treadmill|running|run|jog|cycling|bike|elliptical|stair ?master|stair ?climber|stairs|spin|spinning|walking|walk|hiking|swimming|jump rope|skipping|skips|aerobics|boxing|skating|climbing|battle ropes?|burpees?|mountain climbers?|(lateral )?box jumps?|ball slams?|bicycle machine|stair step|cardio)\b(?!.*lunge)/, [], []],
    [/leg curl|hamstring curl|nordic|glute ham/, ['hamstrings'], []],
    [/leg extension/, ['quads'], []],
    [/calf|calves/, ['calves'], []],
    [/leg raise|knee raise|toes to bar|crunch|sit ?up|plank|\babs?\b|abdominal|\bcore\b|ab wheel|rollout|russian twist|pallof|wood ?chop|hollow|dead bug|v[- ]?up|bicycle|side bend|cable twist|torso rotation|l[- ]?sit\b/, ['abs'], []],
    [/wrist|forearm|dead hang|gripper|^grip/, ['forearms'], []],
    [/hip thrust|glute|leg bridge|hip abduct|kickback.*(leg|glute)|pull ?through/, ['glutes'], ['hamstrings']],
    [/hip adduct|adductor/, ['glutes'], []],
    [/romanian|\brdl\b|stiff|straight leg deadlift/, ['hamstrings'], ['glutes', 'lower back']],
    [/good ?morning/, ['hamstrings', 'lower back'], ['glutes']],
    [/back extension|hyper ?extension|reverse hyper|superman/, ['lower back'], ['glutes', 'hamstrings']],
    [/deadlift|rack pull/, ['hamstrings', 'glutes', 'lower back'], ['quads', 'back', 'traps', 'forearms']],
    [/clean|snatch|kettlebell swing/, ['glutes', 'hamstrings'], ['quads', 'traps', 'shoulders']],
    [/thruster/, ['quads', 'shoulders'], ['glutes', 'triceps']],
    [/front squat|hack squat|sissy|leg press|goblet|hack press/, ['quads'], ['glutes']],
    [/squat|lunge|step[- ]?ups?|pistol|sled/, ['quads', 'glutes'], ['hamstrings']],
    [/face ?pull|rear delt|reverse fly|reverse pec/, ['shoulders'], ['back']],
    [/upright row/, ['shoulders', 'traps'], ['biceps']],
    [/shrug/, ['traps'], ['forearms']],
    [/pull ?over/, ['back'], ['chest']],
    [/straight arm/, ['back'], []],
    [/skull|tri(cep)?s? |triceps?|push ?down|jm press|kickback/, ['triceps'], []],
    [/close grip.*(bench|press)|bench.*close grip/, ['triceps'], ['chest', 'shoulders']],
    [/\bdips?\b/, ['chest', 'triceps'], ['shoulders']],
    [/lateral raise|front raise|side raise|delt|shoulder (raise|fly)/, ['shoulders'], []],
    [/overhead press|shoulder press|military|arnold|push press|landmine press|handstand|seated press|z press|jerk|press under|cuban|get[- ]?up|\bohp\b/, ['shoulders'], ['triceps']],
    [/incline.*(press|bench|push)|mts incline/, ['chest'], ['shoulders', 'triceps']],
    [/bench|chest press|decline.*press|push ?-?ups?|floor press|iso-lateral.*press|press ?up|larsen/, ['chest'], ['triceps', 'shoulders']],
    [/fly|flye|\bpeck?\b|crossover|around the world|chest/, ['chest'], []],
    [/reverse curl/, ['forearms'], ['biceps']],
    [/hammer curl/, ['biceps'], ['forearms']],
    [/curl/, ['biceps'], []],
    [/pull ?-?ups?|chin ?-?ups?|pull ?downs?|muscle up/, ['back'], ['biceps']],
    [/\brows?\b|\browing\b/, ['back'], ['biceps']],
    [/bicep/, ['biceps'], []],
    [/shoulder/, ['shoulders'], []],
    [/quad|leg/, ['quads'], []],
  ];

  const NAMES = `Bench Press (Barbell)|Bench Press (Dumbbell)|Bench Press (Smith Machine)|Bench Press - Close Grip (Barbell)|Incline Bench Press (Barbell)|Incline Bench Press (Dumbbell)|Decline Bench Press (Barbell)|Chest Press (Machine)|Incline Chest Press (Machine)|Chest Fly (Dumbbell)|Cable Crossover|Pec Deck (Machine)|Push Up|Chest Dip|Triceps Dip|Overhead Press (Barbell)|Overhead Press (Dumbbell)|Shoulder Press (Machine)|Arnold Press (Dumbbell)|Lateral Raise (Dumbbell)|Lateral Raise (Cable)|Lateral Raise (Machine)|Front Raise (Dumbbell)|Face Pull (Cable)|Reverse Fly (Machine)|Reverse Fly (Dumbbell)|Upright Row (Barbell)|Bent Over Row (Barbell)|Bent Over One Arm Row (Dumbbell)|Seated Row (Cable)|Seated Row (Machine)|T Bar Row|Pendlay Row (Barbell)|Chest Supported Row (Machine)|Lat Pulldown (Cable)|Lat Pulldown (Machine)|Straight Arm Pulldown (Cable)|Pullover (Dumbbell)|Pull Up|Pull Up (Assisted)|Pull Up (Weighted)|Chin Up|Shrug (Dumbbell)|Shrug (Barbell)|Bicep Curl (Barbell)|Bicep Curl (Dumbbell)|Bicep Curl (Cable)|Hammer Curl (Dumbbell)|Hammer Curl (Cable)|Preacher Curl (Barbell)|Preacher Curl (Machine)|Incline Curl (Dumbbell)|Concentration Curl (Dumbbell)|Reverse Curl (Barbell)|Triceps Pushdown (Cable)|Triceps Extension (Cable)|Triceps Extension (Dumbbell)|Skullcrusher (Barbell)|Wrist Curl (Dumbbell)|Farmer's Walk (Dumbbell)|Squat (Barbell)|Squat (Smith Machine)|Front Squat (Barbell)|Hack Squat (Machine)|Goblet Squat (Dumbbell)|Bulgarian Split Squat (Dumbbell)|Leg Press|Leg Extension (Machine)|Lunge (Dumbbell)|Walking Lunge (Dumbbell)|Step Up (Dumbbell)|Deadlift (Barbell)|Deadlift (Trap Bar)|Sumo Deadlift (Barbell)|Romanian Deadlift (Barbell)|Romanian Deadlift (Dumbbell)|Good Morning (Barbell)|Lying Leg Curl (Machine)|Seated Leg Curl (Machine)|Hip Thrust (Barbell)|Glute Bridge|Hip Abduction (Machine)|Hip Adduction (Machine)|Back Extension|Standing Calf Raise (Machine)|Seated Calf Raise (Machine)|Calf Press on Leg Press|Hanging Leg Raise|Hanging Knee Raise|Cable Crunch|Crunch|Sit Up|Plank|Ab Wheel|Russian Twist|Kettlebell Swing|Power Clean (Barbell)|Running|Cycling|Stationary Bike|Treadmill|Incline Walk (Treadmill)|Stair Climber|Elliptical|Swimming|Hiking|Rowing (Machine)|External Rotation (Cable)|Push Up Plus|Prone Y Raise|Tibialis Raise|Copenhagen Plank|Side Plank|Neck Extension|Forearm Pronation (Dumbbell)|Forearm Supination (Dumbbell)|Reverse Wrist Curl (Dumbbell)|Bird Dog|Pallof Press (Cable)|Suitcase Carry|Dead Hang|Overhead Triceps Extension (Cable)`.split('|');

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

  // Reference strength, in lb.
  // The first eight are measured: gravitus.com/strength-standards (CC BY, read 2026-12-26). `med` is the median over all
  // lifters. `men` starts at 120 lb bodyweight and `women` at 100 lb, one row per 10 lb: 5th, 20th, 50th, 80th, 95th percentile.
  // The rest are modelled, not measured: `ratio` is the lift over the geometric mean of bench, squat, deadlift, row and
  // overhead press [men, women] in the FitnessVolt standards model (fitnessvolt.com/strength-standards), so they count half.
  // FitnessVolt's tables are CC BY 4.0 (read 2026-12-28; intermediate level at 180 lb for men and 140 lb for women).
  // `machine` lifts count a quarter, because the same number means different things on different machines. The women's
  // rear delt table is left out: at 31 lb against 149 lb for men, it doesn't fit the rest of the model.
  const REFERENCE = [
    { id: 'bench', label: 'Bench press', pattern: 'push', test: /^bench press( \(barbell\))?$/, med: [206, 88],
      men: [[80,120,155,190,225],[85,130,165,200,240],[90,135,175,215,255],[110,150,190,230,270],[120,160,205,245,285],[130,175,220,255,300],[135,180,225,265,310],[140,185,235,275,320],[140,190,240,290,330],[140,190,245,295,335],[140,190,245,300,340],[140,190,250,300,355],[140,190,250,310,370],[140,190,250,310,370],[140,190,250,315,375],[145,195,260,325,385],[150,200,265,335,400],[150,205,275,340,410],[155,210,280,350,420]],
      women: [[40,55,75,95,120],[40,60,80,105,125],[45,65,85,110,135],[45,65,90,115,140],[50,70,95,120,145],[50,75,95,120,155],[50,75,95,125,160],[50,75,100,125,175],[50,75,100,135,175],[50,75,100,135,175],[50,75,100,135,185]] },
    { id: 'squat', label: 'Squat', pattern: 'squat', test: /^(back )?squat( \(barbell\))?$/, med: [251, 137],
      men: [[100,140,185,245,290],[105,150,200,260,305],[110,160,210,275,325],[120,175,235,295,360],[125,180,245,310,380],[135,190,260,325,390],[135,205,270,335,410],[145,205,275,345,430],[145,210,280,355,445],[145,210,285,365,455],[145,215,295,375,455],[145,215,295,390,470],[145,215,295,400,480],[145,215,295,410,485],[145,215,300,415,490],[150,220,310,425,505],[155,230,320,440,520],[155,235,325,450,535],[160,240,335,460,550]],
      women: [[45,85,120,165,200],[45,90,130,175,215],[50,100,140,185,230],[55,100,145,190,235],[55,100,150,200,245],[55,100,150,205,255],[55,100,150,215,260],[55,100,150,215,260],[55,100,150,215,265],[55,100,150,215,265],[55,100,155,230,300]] },
    { id: 'deadlift', label: 'Deadlift', pattern: 'hinge', test: /^(sumo )?deadlift( \(barbell\))?$/, med: [301, 163],
      men: [[125,170,230,290,365],[130,180,240,305,390],[140,190,255,325,410],[150,215,275,350,435],[155,225,300,365,450],[165,235,305,380,465],[165,245,320,395,475],[165,250,330,415,490],[165,255,340,425,510],[165,255,340,430,510],[165,260,345,440,515],[165,260,355,445,530],[165,260,355,450,555],[165,260,365,460,585],[170,270,370,465,595],[175,275,380,480,610],[180,285,390,490,625],[185,290,400,505,645],[190,300,410,520,660]],
      women: [[60,100,150,190,250],[65,105,160,205,265],[65,110,160,205,270],[65,110,165,210,270],[75,125,175,225,275],[75,125,180,230,285],[75,125,180,235,295],[75,125,185,255,310],[80,125,190,255,310],[80,125,190,255,310],[80,125,190,255,345]] },
    { id: 'ohp', label: 'Overhead press', pattern: 'overhead', test: /^((strict )?military|overhead) press( \(barbell\))?$/, med: [122, 59],
      men: [[50,70,90,110,130],[55,75,95,115,140],[55,75,100,125,150],[60,90,110,135,160],[65,90,120,140,165],[70,95,120,145,175],[75,105,130,155,180],[75,105,130,155,185],[75,105,135,165,190],[75,110,135,170,200],[75,110,145,175,205],[75,110,145,180,210],[75,110,145,185,220],[75,110,145,185,225],[75,110,145,190,225],[75,115,150,195,235],[80,115,155,200,240],[80,120,160,205,245],[80,120,165,210,250]],
      women: [[25,40,50,65,80],[30,40,55,70,85],[30,45,60,75,90],[30,45,60,75,90],[30,45,60,75,95],[30,45,60,80,95],[30,45,60,80,95],[30,45,65,80,100],[30,45,65,85,105],[30,45,65,90,110],[30,50,65,90,125]] },
    { id: 'row', label: 'Barbell row', pattern: 'pull', test: /^(bent over row( \(barbell\))?|barbell row)$/, med: [184, 88],
      men: [[65,105,140,185,220],[70,110,150,195,235],[75,120,155,205,250],[80,130,175,220,265],[100,145,185,235,275],[110,155,190,235,280],[110,155,205,245,295],[110,160,205,255,300],[110,160,205,255,310],[110,165,205,265,320],[110,165,220,275,325],[110,170,220,280,325],[110,170,220,280,325],[110,170,220,285,325],[115,170,220,285,330],[115,175,230,295,340],[120,180,235,305,350],[120,185,240,310,360],[125,190,245,320,370]],
      women: [[40,55,80,100,130],[40,60,85,105,135],[45,65,90,120,145],[45,70,95,125,160],[45,70,100,125,160],[45,70,100,125,165],[45,70,100,130,170],[45,70,105,135,175],[45,70,105,135,175],[45,70,105,135,175],[45,70,105,135,180]] },
    { id: 'incline', label: 'Incline bench', pattern: 'push', test: /^incline bench press( \(barbell\))?$/, med: [176, 76],
      men: [[75,105,130,160,190],[80,110,140,170,200],[80,120,145,180,215],[90,130,165,190,230],[100,140,175,205,240],[105,145,180,210,245],[110,150,185,220,255],[115,155,190,230,265],[120,160,195,235,275],[120,160,200,240,280],[120,160,205,245,290],[120,160,205,255,300],[120,160,210,265,305],[120,160,210,270,305],[120,165,210,275,310],[125,170,215,280,315],[125,175,225,290,325],[130,180,230,295,335],[135,185,235,305,345]],
      women: [[35,55,65,85,95],[40,60,70,90,105],[45,60,75,95,110],[45,60,75,95,120],[45,60,80,100,125],[45,60,80,105,125],[45,60,85,110,135],[45,60,85,110,150],[45,60,85,110,160],[45,60,85,110,160],[45,60,85,115,165]] },
    { id: 'front', label: 'Front squat', pattern: 'squat', test: /^front squat( \(barbell\))?$/, med: [192, 103],
      men: [[75,100,145,190,225],[75,110,155,200,240],[80,115,165,210,250],[90,125,175,225,260],[95,135,180,230,275],[100,145,190,240,285],[100,155,195,250,300],[100,155,200,255,305],[105,155,205,265,330],[110,155,210,275,330],[110,155,210,275,330],[110,155,210,275,335],[110,160,215,285,350],[110,160,235,290,365],[110,165,240,295,370],[115,170,245,305,380],[115,175,250,315,390],[120,180,260,320,400],[125,185,265,330,410]],
      women: [[45,70,95,130,165],[50,70,100,140,175],[50,70,100,140,185],[50,70,100,140,185],[50,75,110,155,190],[50,75,120,155,190],[65,100,140,180,230],[70,105,145,190,245],[70,110,150,200,255],[75,115,155,205,265],[80,120,165,215,275]] },
    { id: 'rdl', label: 'Romanian deadlift', pattern: 'hinge', test: /^romanian deadlift( \(barbell\))?$/, med: [246, 132],
      men: [[80,135,195,255,315],[85,145,205,270,335],[90,155,220,285,355],[105,175,235,300,380],[120,175,245,320,395],[120,180,255,330,410],[120,190,265,345,430],[130,200,270,355,440],[130,200,270,365,445],[130,200,270,365,445],[130,200,270,365,450],[130,200,270,365,465],[130,200,270,380,470],[130,200,270,385,470],[135,205,280,395,485],[135,210,290,405,500],[140,215,295,415,510],[145,220,305,430,525],[150,225,310,440,540]],
      women: [[40,85,120,170,225],[45,90,125,180,230],[55,95,135,190,235],[55,95,145,200,245],[55,95,150,200,250],[55,95,150,200,250],[55,95,150,200,250],[55,95,150,200,250],[55,95,150,200,250],[55,95,150,200,250],[55,95,150,200,250]] },
    { id: 'dbbench', label: 'Dumbbell bench', pattern: 'push', test: /^bench press \(dumbbell\)$/, ratio: [0.414, 0.385] },
    { id: 'dbincline', label: 'Incline dumbbell', pattern: 'push', test: /^incline bench press \(dumbbell\)$/, ratio: [0.396, 0.368] },
    { id: 'decline', label: 'Decline bench', pattern: 'push', test: /^decline bench press( \(barbell\))?$/, ratio: [1.039, 0.984] },
    { id: 'dbohp', label: 'Dumbbell press', pattern: 'overhead', test: /^(seated )?(overhead|shoulder) press \(dumbbell\)$/, ratio: [0.326, 0.291] },
    { id: 'seatedohp', label: 'Seated press', pattern: 'overhead', test: /^seated overhead press( \(barbell\))?$/, ratio: [0.682, 0.574] },
    { id: 'latpull', label: 'Lat pulldown', pattern: 'pull', test: /^lat pulldown( - wide grip)? \(cable\)$/, ratio: [0.823, 0.856] },
    { id: 'cablerow', label: 'Cable row', pattern: 'pull', test: /^seated row \(cable\)$/, ratio: [0.863, 0.882] },
    { id: 'bbcurl', label: 'Barbell curl', pattern: '', test: /^bicep curl \(barbell\)$/, ratio: [0.475, 0.462] },
    { id: 'dbcurl', label: 'Dumbbell curl', pattern: '', test: /^bicep curl \(dumbbell\)$/, ratio: [0.238, 0.257] },
    { id: 'hammer', label: 'Hammer curl', pattern: '', test: /^hammer curl \(dumbbell\)$/, ratio: [0.238, 0.240] },
    { id: 'preacher', label: 'Preacher curl', pattern: '', test: /^preacher curl \(barbell\)$/, ratio: [0.458, 0.471] },
    { id: 'skull', label: 'Skullcrusher', pattern: '', test: /^skullcrusher \(barbell\)$/, ratio: [0.440, 0.411] },
    { id: 'pushdown', label: 'Pushdown', pattern: '', test: /^(triceps? push ?down|cable push ?down|triceps? extension \(cable\))/, ratio: [0.572, 0.582] },
    { id: 'trimachine', label: 'Triceps machine', pattern: '', test: /^triceps? extension (\(machine\)|machine)/, ratio: [0.647, 0.437], machine: true },
    { id: 'dipmachine', label: 'Dip machine', pattern: '', test: /^(seated dip|(seated )?triceps? dip machine|dip machine)/, ratio: [1.056, 1.027], machine: true },
    { id: 'calfseated', label: 'Seated calf raise', pattern: '', test: /^seated calf raise( \(machine\))?$/, ratio: [1.008, 1.267], machine: true },
    { id: 'calfmachine', label: 'Standing calf raise', pattern: '', test: /^standing calf raise \(machine\)$/, ratio: [1.364, 1.541], machine: true },
    { id: 'calfbar', label: 'Barbell calf raise', pattern: '', test: /^standing calf raise \(barbell\)$/, ratio: [1.241, 1.412] },
    { id: 'shrug', label: 'Barbell shrug', pattern: '', test: /^shrug( \(barbell\))?$/, ratio: [1.285, 1.216] },
    { id: 'dbshrug', label: 'Dumbbell shrug', pattern: '', test: /^shrug \(dumbbell\)$/, ratio: [0.467, 0.497] },
    { id: 'shrugmachine', label: 'Machine shrug', pattern: '', test: /^(shrug \(machine\)|shrug machine)/, ratio: [0.902, 0.779], machine: true },
    { id: 'reardelt', label: 'Rear delt', pattern: '', test: /^(rear delt|reverse fly|reverse pec deck)(?!.*(dumbbell|cable|raise|row))/, ratio: [0.656, null], machine: true },
    { id: 'latraise', label: 'Lateral raise', pattern: '', test: /^lateral raise \(dumbbell\)$/, ratio: [0.158, 0.171] },
    { id: 'latcable', label: 'Cable lateral raise', pattern: '', test: /^lateral raise \(cable\)$/, ratio: [0.189, 0.180], machine: true },
    { id: 'latmachine', label: 'Machine lateral raise', pattern: '', test: /^lateral raise (\(machine\)|machine)/, ratio: [0.585, 0.402], machine: true },
    { id: 'crunch', label: 'Crunch machine', pattern: '', test: /^(crunch \(machine\)|crunch machine|machine crunch|ab(dominal)? crunch)/, ratio: [0.845, 0.711], machine: true },
    { id: 'cablecrunch', label: 'Cable crunch', pattern: '', test: /^(cable crunch|crunch \(cable\))/, ratio: [0.783, 1.053], machine: true },
    { id: 'reversecurl', label: 'Reverse curl', pattern: '', test: /^reverse curl( \(barbell\))?$/, ratio: [0.427, 0.497] },
    { id: 'wristcurl', label: 'Wrist curl', pattern: '', test: /^(seated )?wrist curl( \(barbell\))?$/, ratio: [0.537, 0.591] },
  ];

  // Movements that group the many names one exercise collects across gyms.
  const FAMILIES = [
    [/calf|calves/, 'Calf raise'], [/leg curl/, 'Leg curl'], [/leg extension/, 'Leg extension'], [/leg press|hack press/, 'Leg press'], [/lunge|split squat|step[- ]?up/, 'Lunge and split squat'], [/squat/, 'Squat'],
    [/deadlift/, 'Deadlift'], [/abduct/, 'Hip abduction'], [/adduct/, 'Hip adduction'], [/hip thrust|glute/, 'Glutes'],
    [/rear delt|reverse fly|face pull/, 'Rear delts'], [/upright row|shrug/, 'Shrug and upright row'], [/(lateral|front|shoulder) (raise|fly)/, 'Shoulder raise'], [/overhead press|shoulder press|military|arnold/, 'Overhead press'],
    [/incline.*(bench|press)/, 'Incline press'], [/decline.*(bench|press)/, 'Decline press'], [/fly|\bpeck?\b|crossover/, 'Chest fly'], [/bench|chest press|push[- ]?up/, 'Bench press'],
    [/pull ?down/, 'Lat pulldown'], [/pull[- ]?up|chin[- ]?up/, 'Pull-up'], [/\brows?\b/, 'Row'], [/preacher/, 'Preacher curl'], [/hammer/, 'Hammer curl'], [/curl/, 'Biceps curl'],
    [/\bdips?\b/, 'Dip'], [/push ?down/, 'Triceps pushdown'], [/triceps?|skull/, 'Triceps extension'], [/raise/, 'Leg raise'], [/rotation|twist/, 'Torso rotation'], [/back extension/, 'Back extension'], [/crunch|abdominal|\babs?\b|core|sit[- ]?up/, 'Crunch'],
  ];

  // Powerlifting age coefficients for ages 14 to 80: Foster to 22, none from 23 to 40, McCulloch from 41.
  const AGE = [1.23, 1.18, 1.13, 1.08, 1.06, 1.04, 1.03, 1.02, 1.01, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.01, 1.02, 1.031, 1.043, 1.055, 1.068, 1.082, 1.097, 1.113, 1.13, 1.147, 1.165, 1.184, 1.204, 1.225, 1.246, 1.268, 1.291, 1.315, 1.34, 1.366, 1.393, 1.421, 1.45, 1.48, 1.511, 1.543, 1.576, 1.61, 1.645, 1.681, 1.718, 1.756, 1.795, 1.835, 1.876, 1.918, 1.961, 2.005, 2.05];
  // What to do about a muscle that is behind: [exercise, sets, reps]. Heavy compound work first, then something that isolates it.
  const STRENGTHEN = {
    chest: [['Bench Press (Barbell)', 4, '4-6'], ['Incline Bench Press (Dumbbell)', 3, '6-10'], ['Chest Dip', 3, '6-10']],
    back: [['Bent Over Row (Barbell)', 4, '5-8'], ['Pull Up', 4, '5-8'], ['Seated Row (Cable)', 3, '8-12']],
    shoulders: [['Overhead Press (Barbell)', 4, '4-6'], ['Overhead Press (Dumbbell)', 3, '6-10'], ['Lateral Raise (Dumbbell)', 3, '10-15']],
    biceps: [['Bicep Curl (Barbell)', 4, '6-8'], ['Preacher Curl (Barbell)', 3, '6-10'], ['Incline Curl (Dumbbell)', 3, '8-12']],
    triceps: [['Bench Press - Close Grip (Barbell)', 4, '5-8'], ['Skullcrusher (Barbell)', 3, '8-10'], ['Triceps Extension (Cable)', 3, '8-12']],
    forearms: [['Wrist Curl (Dumbbell)', 3, '10-15'], ['Reverse Curl (Barbell)', 3, '8-12'], ["Farmer's Walk (Dumbbell)", 3, '30-45 s']],
    traps: [['Shrug (Barbell)', 4, '6-10'], ["Farmer's Walk (Dumbbell)", 3, '30-45 s'], ['Prone Y Raise', 3, '10-15']],
    quads: [['Squat (Barbell)', 4, '4-6'], ['Leg Press', 3, '6-10'], ['Bulgarian Split Squat (Dumbbell)', 3, '8-10']],
    hamstrings: [['Romanian Deadlift (Barbell)', 4, '5-8'], ['Seated Leg Curl (Machine)', 3, '8-12'], ['Deadlift (Barbell)', 3, '3-5']],
    glutes: [['Hip Thrust (Barbell)', 4, '6-8'], ['Deadlift (Barbell)', 3, '3-5'], ['Bulgarian Split Squat (Dumbbell)', 3, '8-10']],
    calves: [['Standing Calf Raise (Machine)', 4, '6-10'], ['Seated Calf Raise (Machine)', 3, '10-15'], ['Calf Press on Leg Press', 3, '10-15']],
    abs: [['Cable Crunch', 3, '8-12'], ['Hanging Leg Raise', 3, '8-12'], ['Ab Wheel', 3, '6-10']],
    'lower back': [['Deadlift (Barbell)', 3, '3-5'], ['Back Extension', 3, '8-12'], ['Good Morning (Barbell)', 3, '8-10']],
  };
  // What to do beside a muscle that is ahead: smaller muscles that steady or assist its lifts. [exercise, sets, reps, what it works]
  const cuff = 'Rotator cuff, which steadies the shoulder', serratus = 'Serratus anterior, which moves the shoulder blade as you press', lower = 'Lower traps, which control the shoulder blade';
  const SUPPORT = {
    chest: [['External Rotation (Cable)', 3, '12-15', cuff], ['Push Up Plus', 3, '12-15', serratus], ['Face Pull (Cable)', 3, '12-15', 'Rear delts and mid traps, opposite the bench press']],
    back: [['Prone Y Raise', 3, '10-15', lower], ['Hammer Curl (Dumbbell)', 3, '8-12', 'Brachialis, which bends the elbow in rows and pull-ups'], ['Dead Hang', 3, '30-45 s', 'Grip, which often gives out first on pulls']],
    shoulders: [['External Rotation (Cable)', 3, '12-15', cuff], ['Prone Y Raise', 3, '10-15', lower], ['Push Up Plus', 3, '12-15', serratus]],
    biceps: [['Reverse Curl (Barbell)', 3, '10-12', 'Brachioradialis, on top of the forearm'], ['Hammer Curl (Dumbbell)', 3, '8-12', 'Brachialis, under the biceps'], ['Forearm Supination (Dumbbell)', 2, '12-15', 'Supinator, which turns the palm up']],
    triceps: [['Overhead Triceps Extension (Cable)', 3, '10-12', 'Long head, which works harder with the arm overhead'], ['Reverse Wrist Curl (Dumbbell)', 3, '12-15', 'Wrist extensors, which keep the wrist steady when you press'], ['External Rotation (Cable)', 3, '12-15', cuff]],
    forearms: [['Reverse Wrist Curl (Dumbbell)', 3, '12-15', 'Wrist extensors, opposite your grip'], ['Forearm Pronation (Dumbbell)', 2, '12-15', 'Pronators, which turn the palm down']],
    traps: [['Prone Y Raise', 3, '10-15', lower], ['Face Pull (Cable)', 3, '12-15', 'Rear delts and mid traps'], ['Neck Extension', 2, '12-15', 'Neck extensors, which share work with the upper traps']],
    quads: [['Hip Abduction (Machine)', 3, '12-15', 'Gluteus medius, which stops the knees caving in'], ['Copenhagen Plank', 3, '15-30 s', 'Adductors, which help you out of a deep squat'], ['Tibialis Raise', 3, '15-20', 'Shin muscles, which steady the ankle']],
    hamstrings: [['Hip Adduction (Machine)', 3, '10-15', 'Adductor magnus, which helps extend the hip'], ['Side Plank', 3, '30-45 s', 'Obliques and side of the lower back'], ['Bird Dog', 3, '8-12', 'Small muscles along the spine']],
    glutes: [['Hip Abduction (Machine)', 3, '12-15', 'Gluteus medius, which steadies the pelvis'], ['Copenhagen Plank', 3, '15-30 s', 'Adductors, opposite the gluteus medius'], ['Pallof Press (Cable)', 3, '10-12', 'Obliques, which resist twisting']],
    calves: [['Tibialis Raise', 3, '15-20', 'Shin muscles, opposite the calves'], ['Seated Calf Raise (Machine)', 3, '12-15', 'Soleus, which works most with the knee bent']],
    abs: [['Pallof Press (Cable)', 3, '10-12', 'Obliques, which resist twisting'], ['Side Plank', 3, '30-45 s', 'Obliques and quadratus lumborum'], ['Suitcase Carry', 3, '30-45 s', 'Side of the trunk, plus grip']],
    'lower back': [['Bird Dog', 3, '8-12', 'Small muscles along the spine'], ['Side Plank', 3, '30-45 s', 'Quadratus lumborum, beside the spine'], ['Suitcase Carry', 3, '30-45 s', 'Side of the trunk, plus grip']],
  };
  const api = { STRENGTHEN, SUPPORT, AGE, MUSCLES, GROUPS, RULES, NAMES, ALIASES, REFERENCE, FAMILIES, TIMED };
  if (typeof module !== 'undefined') module.exports = api; else root.EX = api;
})(this);
