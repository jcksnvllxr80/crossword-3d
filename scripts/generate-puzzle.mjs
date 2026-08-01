#!/usr/bin/env node
// ============================================================================
// generate-puzzle.mjs — generator for a 5x5x5 three-dimensional crossword.
//
// Strategy:
//   1. Pick five fully-checked 5x5 block patterns (one per layer).
//   2. Pick 2-4 five-letter THROUGH words and distinct (x,y) positions that
//      are letter cells in EVERY chosen pattern; pin each through word's
//      z-th letter into layer z at that position.
//   3. Fill each 5x5 layer via backtracking (MRV slot ordering) over the
//      embedded word lists, honoring the pinned letters and never reusing
//      a word anywhere in the cube.
//   4. On failure, retry with fresh patterns / positions / through words.
//
// Usage:  node scripts/generate-puzzle.mjs [seed]
//
// Env knobs: GEN_PHASE_MS (ms per through-count phase, default 90000),
// GEN_DRY=1 (report only, do not write the file), DEBUG_GEN=1 (verbose
// failure diagnostics on stderr), GEN_AS_LIB=1 (import without running).
//
// Writes src/data/puzzle.json (clues left empty — they are hand-written
// afterwards) and prints a fill report to stdout.
// ============================================================================

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT_FILE = join(HERE, '..', 'src', 'data', 'puzzle.json');

// ---------------------------------------------------------------------------
// Curated word lists — real, common English words only.
// ---------------------------------------------------------------------------

const RAW3 = `
ACE ACT ADD ADO AFT AGE AGO AID AIL AIM AIR ALE ALL AMP AND ANT ANY APE APT
ARC ARE ARK ARM ART ASH ASK ATE AWE AXE
BAD BAG BAN BAR BAT BAY BED BEE BEG BET BIB BID BIG BIN BIO BIT BOA BOG BOO
BOW BOX BOY BUD BUG BUN BUS BUT BUY
CAB CAM CAN CAP CAR CAT COB COD COG CON COO COP COT COW COY CRY CUB CUE CUP CUT
DAB DAD DAM DAY DEN DEW DID DIG DIM DIN DIP DOE DOG DOT DRY DUB DUD DUE DUG
DUO DYE
EAR EAT EBB EEL EGG EGO ELF ELK ELM EMU END EON ERA ERR EVE EWE EYE
FAD FAN FAR FAT FAX FED FEE FEW FIB FIG FIN FIR FIT FIX FLU FLY FOE FOG FOR
FOX FRY FUN FUR
GAG GAL GAP GAS GEL GEM GET GIG GNU GOO GOT GUM GUN GUT GUY GYM
HAD HAM HAS HAT HAY HEM HEN HER HEW HEX HID HIM HIP HIS HIT HOE HOG HOP HOT
HOW HUB HUE HUG HUM HUT
ICE ICY ILK ILL IMP INK INN ION IRE IRK ITS IVY
JAB JAM JAR JAW JAY JET JIG JOB JOG JOT JOY JUG JUT
KEG KEY KID KIN KIT
LAB LAD LAG LAP LAW LAX LAY LEG LET LID LIE LIP LIT LOB LOG LOT LOW LUG
MAD MAN MAP MAT MAW MAX MAY MEN MET MID MIX MOB MOP MOW MUD MUG
NAB NAG NAP NET NEW NIB NIL NIP NOD NOR NOT NOW NUN NUT
OAK OAR OAT ODD ODE OFF OIL OLD ONE OPT ORB ORE OUR OUT OWE OWL OWN
PAD PAL PAN PAR PAT PAW PAY PEA PEG PEN PEP PER PET PEW PIE PIG PIN PIT PLY
POD POP POT PRO PRY PUB PUG PUN PUP PUT
RAG RAM RAN RAP RAT RAW RAY RED REF RIB RID RIG RIM RIP ROB ROD ROE ROT ROW
RUB RUG RUM RUN RUT RYE
SAD SAG SAP SAT SAW SAX SAY SEA SEE SET SEW SHE SHY SIN SIP SIR SIT SIX SKI
SKY SLY SOB SOD SON SOW SOY SPA SPY STY SUB SUE SUM SUN
TAB TAD TAG TAN TAP TAR TAX TEA TEN THE TIC TIE TIN TIP TOE TON TOO TOP TOT
TOW TOY TRY TUB TUG TWO
URN USE
VAN VAT VET VIA VIE VOW
WAD WAG WAR WAS WAX WAY WEB WED WET WHO WHY WIG WIN WIT WOE WOK WON WOO WOW WRY
YAK YAM YES YET YEW YOU
ZAP ZIP ZOO
`;

const RAW4 = `
ABLE ACHE ACID ACRE AGED AJAR AKIN ALLY ALSO ALTO AREA ARIA ARMY ATOM AUNT
AUTO AVID AWAY AXIS
BABY BACK BAKE BALD BALL BAND BANK BARE BARK BARN BASE BASH BASS BATH BEAD
BEAK BEAM BEAN BEAR BEAT BEEF BEER BELL BELT BEND BEST BETA BIKE BILL BIRD
BITE BLED BLEW BLOB BLOC BLOT BLOW BLUE BLUR BOAR BOAT BODE BODY BOIL BOLD
BOLT BOMB BOND BONE BOOK BOOM BOOT BORE BORN BOTH BOUT BOWL BRAG BRAN BRAT
BRED BREW BRIM BROW BUCK BULB BULK BULL BUMP BURN BURY BUSH BUSY BUZZ
CAFE CAGE CAKE CALF CALL CALM CAMP CANE CAPE CARD CARE CART CASE CASH CAST
CAVE CELL CHAT CHEF CHEW CHIC CHIN CHIP CHOP CITE CITY CLAD CLAM CLAN CLAP
CLAW CLAY CLIP CLUB CLUE COAL COAT CODE COIL COIN COLD COLT COMB COME CONE
COOK COOL COPE COPY CORD CORE CORK CORN COST COVE COZY CRAB CREW CRIB CROP
CROW CUBE CULT CURB CURE CURL CUTE
DAMP DARE DARK DART DASH DATA DATE DAWN DEAF DEAL DEAN DEAR DEBT DECK DEED
DEEP DEER DENT DESK DIAL DICE DIET DIME DINE DIRE DIRT DISC DISH DIVE DOCK
DOLL DOME DONE DOOM DOOR DOSE DOTE DOVE DOWN DOZE DRAG DRAW DREW DRIP DROP
DRUM DUCK DUEL DUET DUKE DULL DUMB DUNE DUSK DUST DUTY
EACH EARL EARN EASE EAST EASY ECHO EDGE EDIT ELSE EMIT ENVY EPIC EVEN EVER
EVIL EXAM EXIT
FACE FACT FADE FAIL FAIR FAKE FALL FAME FARE FARM FAST FATE FAWN FEAR FEAT
FEED FEEL FELL FELT FERN FEUD FILE FILL FILM FIND FINE FIRE FIRM FISH FIST
FIVE FLAG FLAP FLAT FLAW FLEA FLED FLEE FLEW FLEX FLIP FLOW FLUX FOAL FOAM
FOIL FOLD FOLK FOND FONT FOOD FOOL FOOT FORD FORE FORK FORM FORT FOUL FOUR
FOWL FREE FROG FROM FUEL FULL FUME FUND FURY FUSE FUSS
GAIN GAIT GALA GAME GANG GAPE GATE GAZE GEAR GENE GIFT GIRL GIST GIVE GLAD
GLEE GLEN GLOW GLUE GNAT GOAL GOAT GOLD GOLF GONE GOOD GOWN GRAB GRAY GREW
GRID GRIM GRIN GRIP GROW GRUB GULF GULL GUST
HAIL HAIR HALF HALL HALO HALT HAND HANG HARD HARE HARM HARP HASH HATE HAUL
HAVE HAWK HAZE HEAD HEAL HEAP HEAR HEAT HEEL HELD HELM HELP HERB HERD HERE
HERO HIDE HIGH HIKE HILL HINT HIRE HIVE HOLD HOLE HOLY HOME HONE HOOD HOOF
HOOK HOOT HOPE HORN HOSE HOST HOUR HOWL HUGE HULL HUNT HURL HURT HUSH HYMN
ICON IDEA IDLE IDOL INCH INTO IRIS IRON ITCH ITEM
JADE JAZZ JEST JOIN JOKE JOLT JURY JUST
KEEN KEEP KELP KEPT KILN KIND KING KISS KITE KNEE KNEW KNIT KNOB KNOT KNOW
LACE LACK LADY LAID LAIR LAKE LAMB LAMP LAND LANE LARD LARK LAST LATE LAVA
LAWN LAZY LEAD LEAF LEAK LEAN LEAP LEFT LEND LENS LENT LESS LEST LIAR LICE
LICK LIFE LIFT LIKE LIMB LIME LIMP LINE LINK LINT LION LIST LIVE LOAD LOAF
LOAN LOCK LOFT LOGO LONE LONG LOOK LOOM LOOP LORD LORE LOSE LOSS LOST LOUD
LOVE LUCK LUMP LUNG LURE LURK LUSH LUTE LYNX LYRE
MADE MAID MAIL MAIN MAKE MALE MALL MALT MANE MANY MARE MARK MASH MASK MAST
MATE MATH MAZE MEAL MEAN MEAT MEEK MEET MELT MEMO MEND MENU MEOW MESH MESS
MICE MILD MILE MILK MILL MIME MIND MINE MINT MIST MOAT MOCK MODE MOLD MOLE
MONK MOOD MOON MORE MOSS MOST MOTH MOVE MUCH MULE MUSE MUST MUTE MYTH
NAIL NAME NAVY NEAR NEAT NECK NEED NEON NEST NEWS NEXT NICE NINE NODE NONE
NOON NORM NOSE NOTE NOUN NUMB
OATH OBEY OBOE ODDS OGRE OKAY OMEN OMIT ONCE ONLY ONTO OPAL OPEN ORAL OVAL
OVEN OVER
PACE PACK PACT PAGE PAID PAIL PAIN PAIR PALE PALM PANE PARK PART PAST PATH
PAVE PAWN PEAK PEAR PEAT PECK PEEL PEER PELT PERK PEST PICK PIER PIKE PILE
PILL PINE PINK PINT PIPE PITY PLAN PLAY PLEA PLOT PLOW PLOY PLUG PLUM PLUS
POEM POET POKE POLE POLL POND PONY POOL POOR PORE PORK PORT POSE POST POUR
PRAY PREY PROP PULL PUMP PUNT PURE PUSH
QUIT QUIZ
RACE RACK RAFT RAGE RAID RAIL RAIN RAKE RAMP RANG RANK RANT RARE RASH RATE
RAVE READ REAL REAP REAR REED REEF REEL RELY RENT REST RICE RICH RIDE RIFT
RIND RING RINK RIPE RISE RISK RITE ROAD ROAM ROAR ROBE ROCK RODE ROLE ROLL
ROOF ROOM ROOT ROPE ROSE ROSY RUDE RUIN RULE RUNG RUSH RUST
SAFE SAGA SAGE SAIL SAKE SALE SALT SAME SAND SANE SANG SANK SASH SAVE SCAN
SCAR SEAL SEAM SEAT SEED SEEK SEEM SEEN SELF SELL SEMI SEND SENT SHED SHIN
SHIP SHOE SHOP SHOT SHOW SHUT SICK SIDE SIGH SIGN SILK SILO SING SINK SITE
SIZE SKID SKIN SKIP SLAB SLAM SLAP SLED SLIM SLIP SLOT SLOW SLUG SMOG SNAP
SNOW SNUG SOAK SOAP SOAR SOCK SODA SOFA SOFT SOIL SOLD SOLE SOLO SOME SONG
SOON SORE SORT SOUL SOUP SOUR SPAN SPAR SPIN SPOT SPUN SPUR STAB STAG STAR
STAY STEM STEP STEW STIR STOP STOW STUB STUN SUCH SUIT SUNG SURE SURF SWAP
SWAY SWIM
TACO TACT TAIL TAKE TALE TALK TALL TAME TANK TAPE TART TASK TAXI TEAL TEAM
TEAR TELL TEND TENT TERM TEST TEXT THAW THIN THUD TICK TIDE TIDY TIER TILE
TILL TILT TIME TINT TINY TIRE TOAD TOFU TOIL TOLD TOLL TOMB TONE TOOK TOOL
TORE TORN TOSS TOUR TOWN TRAP TRAY TREE TREK TRIM TRIO TRIP TROT TRUE TUBA
TUBE TUCK TUNA TUNE TURF TURN TUSK TWIG TWIN TYPE
UGLY UNDO UNIT UPON URGE USED USER
VAIN VASE VAST VEAL VEIL VEIN VENT VERB VERY VEST VIBE VICE VIEW VINE VISA
VOID VOLT VOTE
WADE WAGE WAIT WAKE WALK WALL WAND WANT WARD WARM WARN WARP WART WASH WASP
WAVE WAVY WEAK WEAR WEED WEEK WEEP WELD WELL WENT WEPT WEST WHIM WHIP WIDE
WIFE WILD WILL WILT WIND WINE WING WINK WIPE WIRE WISE WISH WITH WOKE WOLF
WOOD WOOL WORD WORE WORK WORM WORN WRAP WREN
YARD YARN YAWN YEAR YELL YOGA YOLK YOUR
ZERO ZEST ZINC ZONE ZOOM
`;

const RAW5 = `
ABIDE ABOUT ABOVE ACORN ACTOR ACUTE ADAPT ADMIT ADOBE ADOPT ADORE AGENT AGILE
AGREE AHEAD AISLE ALARM ALBUM ALERT ALIKE ALIVE ALLEY ALLOW ALLOY ALOFT ALONE
ALONG ALOUD ALPHA ALTAR ALTER AMBER AMPLE ANGEL ANGER ANGLE ANGRY ANKLE APART
APPLE APRON ARENA ARGUE ARISE ARMOR AROMA ARROW ASIDE ASSET ATLAS ATTIC AUDIO
AVOID AWAKE AWARD AWARE
BACON BADGE BAGEL BAKER BALMY BANJO BARGE BASIC BASIL BASIN BATCH BATON BEACH
BEARD BEAST BEGAN BEGIN BEING BELLY BELOW BENCH BERRY BIRCH BIRTH BISON BLACK
BLADE BLAME BLAND BLANK BLAST BLAZE BLEND BLESS BLIMP BLIND BLINK BLISS BLOCK
BLOOM BLUFF BLUNT BLUSH BOARD BOAST BONUS BOOTH BOUND BRAID BRAIN BRAKE BRAND
BRASS BRAVE BREAD BREAK BRICK BRIDE BRIEF BRINE BRING BRINK BRISK BROAD BROIL
BROKE BROOK BROOM BROTH BROWN BRUSH BUDDY BUILD BUILT BUNCH BURST
CABIN CABLE CACHE CAMEL CANAL CANDY CANOE CARGO CAROL CARRY CARVE CATCH CAUSE
CEDAR CHAIN CHAIR CHALK CHARM CHART CHASE CHEAP CHECK CHEEK CHEER CHESS CHEST
CHIEF CHILD CHILI CHILL CHIME CHINA CHOIR CHORD CHORE CHOSE CIDER CIGAR CIVIC
CIVIL CLAIM CLAMP CLASH CLASP CLASS CLEAN CLEAR CLERK CLICK CLIFF CLIMB CLING
CLOAK CLOCK CLONE CLOSE CLOTH CLOUD CLOWN COACH COAST COBRA COCOA COLOR COMET
COMIC CORAL COUCH COUGH COULD COUNT COURT COVER CRAFT CRANE CRASH CRATE CRAWL
CRAZE CREAM CREEK CREPE CREST CRISP CROSS CROWD CROWN CRUMB CRUST CUMIN CURVE
CYCLE
DAILY DAIRY DAISY DANCE DECAL DECAY DECOR DELAY DELTA DENIM DEPOT DEPTH DERBY
DIARY DIGIT DINER DITCH DIVER DODGE DONOR DOUBT DOUGH DOZEN DRAFT DRAIN DRAMA
DRAPE DREAM DRESS DRIED DRIFT DRILL DRINK DRIVE DRONE DROVE DUSTY DWELL
EAGER EAGLE EARLY EARTH EASEL EATEN EBONY EIGHT ELBOW ELDER ELECT ELITE ELOPE
ELUDE EMBER EMPTY ENACT ENEMY ENJOY ENTER ENTRY EQUAL EQUIP ERASE ERROR ESSAY
EVENT EVERY EXACT EXILE EXIST EXTRA
FABLE FACET FAINT FAIRY FAITH FANCY FATAL FAVOR FEAST FENCE FERRY FETCH FEVER
FIBER FIELD FIERY FIFTY FIGHT FINAL FIRST FJORD FLAIR FLAME FLARE FLASH FLASK
FLEET FLESH FLING FLINT FLOAT FLOCK FLOOD FLOOR FLOUR FLUID FLUTE FOCAL FOCUS
FOGGY FORCE FORGE FORTH FORTY FORUM FOUND FRAME FRESH FROST FROWN FRUIT FUDGE
FUNNY
GAUGE GAVEL GECKO GENIE GENRE GHOST GIANT GIVEN GLADE GLARE GLASS GLAZE GLEAM
GLIDE GLOBE GLOOM GLORY GLOVE GNOME GOING GOOSE GORGE GRACE GRADE GRAIN GRAND
GRANT GRAPE GRAPH GRASP GRASS GRAVE GRAVY GREAT GREEN GREET GRIEF GRILL GRIND
GROVE GROWL GUARD GUAVA GUESS GUEST GUIDE GUILD GUILT GUSTO
HABIT HANDY HAPPY HARSH HASTE HATCH HAVEN HAVOC HAZEL HEART HEAVY HEDGE HEIST
HELLO HENCE HERON HINGE HIPPO HOBBY HOIST HOLLY HONEY HONOR HORSE HOTEL HOUND
HOUSE HOVER HUMAN HUMID HUMOR HURRY HUSKY HYENA
IDEAL IGLOO IMAGE IMPLY INDEX INFER INNER INPUT IRONY ISSUE IVORY
JELLY JEWEL JOINT JOLLY JUDGE JUICE JUICY JUMBO
KAYAK KIOSK KNACK KNEAD KNEEL KNIFE KNOCK KNOWN KOALA
LABEL LABOR LARGE LASER LATCH LATER LATTE LAUGH LAYER LEARN LEASE LEASH LEAST
LEAVE LEDGE LEGAL LEMON LEVEL LEVER LIGHT LILAC LIMIT LINEN LIVER LLAMA LOCAL
LODGE LOGIC LOOSE LOTUS LOWER LOYAL LUCID LUCKY LUNAR LUNCH LYRIC
MACRO MAGIC MAGMA MAIZE MAJOR MANGO MANOR MAPLE MARCH MARSH MASON MATCH MAYBE
MAYOR MEDAL MEDIA MELON MERCY MERGE MERIT MERRY METAL METER METRO MIDST MIGHT
MIMIC MINOR MINUS MIRTH MOCHA MODEL MOIST MONEY MONTH MORAL MOTEL MOTIF MOTOR
MOTTO MOUND MOUNT MOUSE MOUTH MOVIE MOWER MUSIC
NAVAL NERVE NEVER NEWLY NIGHT NINJA NOBLE NOISE NOMAD NORTH NOTCH NOVEL NURSE
NYLON
OASIS OCCUR OCEAN OFFER OFTEN OLIVE ONION ONSET OPERA OPTIC ORBIT ORDER ORGAN
OTHER OTTER OUNCE OUTER OWNER OZONE
PAINT PANDA PANEL PANIC PAPER PARKA PARTY PASTA PASTE PATCH PATIO PAUSE PEACE
PEACH PEARL PEDAL PENNY PERCH PERIL PETAL PHASE PHONE PHOTO PIANO PIECE PILOT
PINCH PIVOT PIXEL PIZZA PLACE PLAID PLAIN PLANE PLANK PLANT PLATE PLAZA PLUCK
PLUME POINT POLAR POLKA PORCH POUCH POUND POWER PRESS PRICE PRIDE PRIME PRINT
PRISM PRIZE PROBE PRONE PROOF PROSE PROUD PROVE PROWL PRUNE PULSE PUNCH PUPIL
PUPPY PURSE
QUACK QUAIL QUAKE QUART QUEEN QUERY QUEST QUEUE QUICK QUIET QUILL QUILT QUIRK
QUOTA QUOTE
RADAR RADIO RAINY RAISE RALLY RANCH RANGE RAPID RATIO RAVEN RAZOR REACH REACT
READY REALM REBEL RECAP REIGN RELAX RELAY RENEW REPAY REPLY RESIN RETRO RHYME
RIDGE RIGHT RINSE RIPEN RISEN RIVAL RIVER ROAST ROBIN ROBOT ROCKY ROGUE ROOST
ROUGH ROUND ROUTE ROVER ROYAL RUGBY RULER RUMOR RURAL
SALAD SALSA SALTY SANDY SATIN SAUCE SAUNA SAVOR SCALE SCARF SCENE SCENT SCOOP
SCOPE SCORE SCOUT SCRAP SCRUB SEDAN SEIZE SENSE SERVE SETUP SEVEN SHADE SHAFT
SHAKE SHALE SHAPE SHARE SHARK SHARP SHAWL SHEAR SHEEP SHEET SHELF SHELL SHIFT
SHINE SHINY SHIRT SHOAL SHOCK SHORE SHORT SHOUT SHOVE SHRUB SHRUG SIEGE SIGHT
SINCE SIREN SIXTY SKATE SKILL SKIRT SKULL SLANG SLANT SLATE SLEEK SLEEP SLEET
SLICE SLIDE SLING SLOPE SLOTH SMALL SMART SMASH SMELL SMILE SMOKE SNACK SNAIL
SNAKE SNARE SNEAK SNORE SNOUT SOLAR SOLID SOLVE SONIC SORRY SOUND SOUTH SPACE
SPADE SPARE SPARK SPEAK SPEAR SPEED SPELL SPEND SPICE SPICY SPINE SPIRE SPLIT
SPOKE SPOON SPORT SPOUT SPRAY SPRIG SQUAD STACK STAFF STAGE STAIN STAIR STAKE
STALE STALK STAMP STAND STARE START STASH STATE STEAK STEAL STEAM STEED STEEL
STEEP STEER STERN STICK STIFF STILL STING STOCK STOLE STONE STOOD STOOL STOOP
STORE STORK STORM STORY STOUT STOVE STRAP STRAW STRAY STRIP STRUT STUDY STUFF
STUMP STUNT STYLE SUGAR SUITE SUNNY SUPER SURGE SWAMP SWEAR SWEAT SWEEP SWEET
SWELL SWEPT SWIFT SWING SWIRL SWORD SYRUP
TABLE TAFFY TAKEN TALON TANGO TASTE TAUNT TEACH TEASE TEETH TEMPO TENOR TENSE
TENTH THEFT THEME THERE THESE THICK THIEF THIGH THING THINK THIRD THORN THOSE
THREE THREW THROW THUMB THYME TIDAL TIGER TIGHT TIMER TITLE TOAST TODAY TOKEN
TONIC TOOTH TOPAZ TOPIC TORCH TOTAL TOUCH TOUGH TOWEL TOWER TOXIC TRACE TRACK
TRADE TRAIL TRAIN TRAIT TRAMP TRASH TREAT TREND TRIAL TRIBE TRICK TROOP TROUT
TRUCE TRUCK TRULY TRUNK TRUST TRUTH TULIP TUNIC TURBO TUTOR TWEED TWICE TWIRL
TWIST
ULTRA UNCLE UNDER UNION UNITE UNITY UNTIL UPPER URBAN USAGE USHER USUAL UTTER
VAGUE VALID VALUE VALVE VAPOR VAULT VENOM VENUE VERSE VIDEO VIGOR VILLA VINYL
VIOLA VIPER VIRUS VISIT VISTA VITAL VIVID VOCAL VOICE VOTER VOWEL
WAFER WAGON WAIST WALTZ WATCH WATER WEAVE WEDGE WEIGH WEIRD WHALE WHARF WHEAT
WHEEL WHERE WHICH WHILE WHIRL WHISK WHITE WHOLE WIDEN WIDOW WIDTH WINDY WITCH
WOMAN WORLD WORRY WORSE WORST WORTH WOUND WOVEN WRIST WRITE WRONG WROTE
YACHT YEARN YEAST YIELD YOUNG YOUTH
ZEBRA
`;

// Showpiece candidates for the front-to-back THROUGH words.
const THROUGH_POOL = `
OCEAN STORM MAGIC DREAM TIGER PIANO ROBOT PEARL EMBER RIVER COMET MAPLE ZEBRA
PANDA TORCH RAVEN CORAL AMBER IVORY GHOST HONEY LEMON TULIP PRISM QUILL TOPAZ
FLINT CEDAR BIRCH HAZEL OLIVE CLOUD FROST BLAZE SPARK GLOBE ORBIT QUEST FABLE
RHYME LYRIC OPERA TANGO WALTZ SALSA POLKA MANGO GUAVA PEACH BERRY COCOA MOCHA
LATTE SPICE THYME BASIL OASIS DELTA FJORD RIDGE CLIFF GROVE MARSH VAPOR VENOM
KOALA GECKO HYENA COBRA BISON OTTER HERON CRANE LUNAR SOLAR
`.trim().split(/\s+/);

function parseList(raw, len) {
  const seen = new Set();
  const out = [];
  for (const token of raw.trim().split(/\s+/)) {
    const w = token.toUpperCase();
    if (!/^[A-Z]+$/.test(w)) throw new Error(`Bad word token: ${token}`);
    if (w.length !== len) throw new Error(`Wrong length (${len}): ${w}`);
    if (!seen.has(w)) { seen.add(w); out.push(w); }
  }
  return out;
}

const WORDS_BY_LEN = {
  3: parseList(RAW3, 3),
  4: parseList(RAW4, 4),
  5: parseList(RAW5, 5),
};

{
  const five = new Set(WORDS_BY_LEN[5]);
  for (const w of THROUGH_POOL) {
    if (!five.has(w)) throw new Error(`THROUGH_POOL word missing from 5-list: ${w}`);
  }
}

// ---------------------------------------------------------------------------
// Fully-checked 5x5 block patterns. Every across/down run has length >= 3,
// letter cells are one connected region, and each has <= 8 blocks.
// ---------------------------------------------------------------------------

// Denser patterns (0-4 blocks) fill too slowly for the retry loop, so the
// pool sticks to fast-filling 4-8 block layouts: mirrored corner cuts,
// staircases, and heavy corner squares.
const PATTERNS = [
  ['...##', '.....', '.....', '.....', '##...'],
  ['##...', '.....', '.....', '.....', '...##'],
  ['##...', '#....', '.....', '....#', '...##'],
  ['...##', '....#', '.....', '#....', '##...'],
  ['...##', '...##', '.....', '##...', '##...'],
  ['##...', '##...', '.....', '...##', '...##'],
];

// ---------------------------------------------------------------------------
// Small utilities.
// ---------------------------------------------------------------------------

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Maximal horizontal / vertical letter runs of a 5x5 pattern or filled grid.
function gridRuns(rows) {
  const across = [];
  const down = [];
  for (let y = 0; y < 5; y++) {
    let x = 0;
    while (x < 5) {
      if (rows[y][x] === '#') { x++; continue; }
      const s = x;
      while (x < 5 && rows[y][x] !== '#') x++;
      if (x - s >= 2) across.push({ x: s, y, len: x - s });
    }
  }
  for (let x = 0; x < 5; x++) {
    let y = 0;
    while (y < 5) {
      if (rows[y][x] === '#') { y++; continue; }
      const s = y;
      while (y < 5 && rows[y][x] !== '#') y++;
      if (y - s >= 2) down.push({ x, y: s, len: y - s });
    }
  }
  return { across, down };
}

// Sanity-check every pattern against the grid rules (paranoia, cheap).
function checkPattern(p) {
  let letters = 0;
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 5; x++) {
      if (p[y][x] !== '#') letters++;
    }
  }
  if (letters < 17) throw new Error('Pattern has fewer than 17 letter cells');
  for (let y = 0; y < 5; y++) {
    let x = 0;
    while (x < 5) {
      if (p[y][x] === '#') { x++; continue; }
      const s = x;
      while (x < 5 && p[y][x] !== '#') x++;
      if (x - s < 3) throw new Error('Pattern has a short across run');
    }
  }
  for (let x = 0; x < 5; x++) {
    let y = 0;
    while (y < 5) {
      if (p[y][x] === '#') { y++; continue; }
      const s = y;
      while (y < 5 && p[y][x] !== '#') y++;
      if (y - s < 3) throw new Error('Pattern has a short down run');
    }
  }
  // Connectivity.
  const seen = new Set();
  let start = -1;
  for (let i = 0; i < 25; i++) {
    if (p[Math.floor(i / 5)][i % 5] !== '#') { start = i; break; }
  }
  const stack = [start];
  seen.add(start);
  while (stack.length) {
    const i = stack.pop();
    const x = i % 5, y = Math.floor(i / 5);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || nx > 4 || ny < 0 || ny > 4) continue;
      const j = ny * 5 + nx;
      if (p[ny][nx] !== '#' && !seen.has(j)) { seen.add(j); stack.push(j); }
    }
  }
  if (seen.size !== letters) throw new Error('Pattern letter cells not connected');
}
PATTERNS.forEach(checkPattern);

// ---------------------------------------------------------------------------
// Layer fill: backtracking with most-constrained-slot-first ordering.
// pinSets: Map "x,y" -> Set of allowed letters for that cell.
// used: global Set of words already in the cube; on success the layer's words
// stay in `used`, on failure it is untouched.
// ---------------------------------------------------------------------------

function fillLayer(pattern, pinSets, used, rng, budget = 20000) {
  const cell = new Array(25).fill(null);
  const constraint = new Array(25).fill(null);
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 5; x++) {
      if (pattern[y][x] === '#') cell[y * 5 + x] = '#';
    }
  }
  for (const [key, set] of pinSets) {
    const [x, y] = key.split(',').map(Number);
    if (cell[y * 5 + x] === '#' || set.size === 0) return null;
    constraint[y * 5 + x] = set;
  }

  const { across, down } = gridRuns(pattern);
  const slots = [];
  for (const r of across) {
    const cells = [];
    for (let i = 0; i < r.len; i++) cells.push(r.y * 5 + r.x + i);
    slots.push({ len: r.len, cells });
  }
  for (const r of down) {
    const cells = [];
    for (let i = 0; i < r.len; i++) cells.push((r.y + i) * 5 + r.x);
    slots.push({ len: r.len, cells });
  }

  const filled = new Array(slots.length).fill(false);
  let nodes = 0;

  const candidatesFor = (slot) => {
    const out = [];
    for (const w of WORDS_BY_LEN[slot.len]) {
      if (used.has(w)) continue;
      let ok = true;
      for (let i = 0; i < slot.len; i++) {
        const idx = slot.cells[i];
        const c = cell[idx];
        if (c !== null) {
          if (c !== w[i]) { ok = false; break; }
        } else if (constraint[idx] && !constraint[idx].has(w[i])) {
          ok = false;
          break;
        }
      }
      if (ok) out.push(w);
    }
    return out;
  };

  function solve() {
    if (++nodes > budget) return false;
    let bestIdx = -1;
    let bestCands = null;
    for (let i = 0; i < slots.length; i++) {
      if (filled[i]) continue;
      const cands = candidatesFor(slots[i]);
      if (cands.length === 0) return false;
      if (bestCands === null || cands.length < bestCands.length) {
        bestIdx = i;
        bestCands = cands;
        if (cands.length === 1) break;
      }
    }
    if (bestIdx === -1) return true; // all slots filled
    const slot = slots[bestIdx];
    shuffle(bestCands, rng);
    for (const w of bestCands) {
      const changed = [];
      for (let i = 0; i < slot.len; i++) {
        const idx = slot.cells[i];
        if (cell[idx] === null) { cell[idx] = w[i]; changed.push(idx); }
      }
      filled[bestIdx] = true;
      used.add(w);
      if (solve()) return true;
      used.delete(w);
      filled[bestIdx] = false;
      for (const idx of changed) cell[idx] = null;
    }
    return false;
  }

  if (!solve()) return null;

  const rows = [];
  for (let y = 0; y < 5; y++) {
    let s = '';
    for (let x = 0; x < 5; x++) s += cell[y * 5 + x];
    rows.push(s);
  }
  return rows;
}

// ---------------------------------------------------------------------------
// Through-word placement helpers.
// ---------------------------------------------------------------------------

// lettersAt[len][offset] = set of letters that occur at that offset in any
// word of that length. Used to prune through-word choices cheaply.
const lettersAt = {};
for (const len of [3, 4, 5]) {
  lettersAt[len] = Array.from({ length: len }, () => new Set());
  for (const w of WORDS_BY_LEN[len]) {
    for (let i = 0; i < len; i++) lettersAt[len][i].add(w[i]);
  }
}

// ALLOWED[patternIndex].get("x,y") = set of letters that at least one across
// word and one down word can supply at that cell (necessary condition for a
// pinned letter there to be fillable).
const ALLOWED = PATTERNS.map((pattern) => {
  const { across, down } = gridRuns(pattern);
  const map = new Map();
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 5; x++) {
      if (pattern[y][x] === '#') continue;
      const a = across.find((r) => r.y === y && x >= r.x && x < r.x + r.len);
      const d = down.find((r) => r.x === x && y >= r.y && y < r.y + r.len);
      const set = new Set();
      for (const L of lettersAt[a.len][x - a.x]) {
        if (lettersAt[d.len][y - d.y].has(L)) set.add(L);
      }
      map.set(`${x},${y}`, set);
    }
  }
  return map;
});

function commonLetterCells(patterns) {
  const cells = [];
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 5; x++) {
      if (patterns.every((p) => p[y][x] !== '#')) cells.push({ x, y });
    }
  }
  return cells;
}

// Pick spread-out through positions, biased toward cells whose crossing
// slots can supply many different letters in every chosen layer pattern.
function pickPositions(cells, count, patIdx, rng) {
  const scored = cells.map((c) => ({
    ...c,
    score: patIdx.reduce((sum, pi) => sum + ALLOWED[pi].get(`${c.x},${c.y}`).size, 0)
      + rng() * 30, // jitter so different attempts explore different sets
  }));
  scored.sort((a, b) => b.score - a.score);
  const chosen = [];
  for (const c of scored) {
    if (chosen.every((p) => Math.abs(p.x - c.x) + Math.abs(p.y - c.y) >= 2)) {
      chosen.push({ x: c.x, y: c.y });
      if (chosen.length === count) return chosen;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Main generation loop.
// ---------------------------------------------------------------------------

// Words a filled layer contributed (exactly its run strings — the fill
// solver placed each of them and left them in `used`).
function layerWords(grid) {
  const { across, down } = gridRuns(grid);
  const words = [];
  for (const r of across) words.push(grid[r.y].slice(r.x, r.x + r.len));
  for (const r of down) {
    let w = '';
    for (let i = 0; i < r.len; i++) w += grid[r.y + i][r.x];
    words.push(w);
  }
  return words;
}

// One full attempt: pick patterns and positions, then fill the five layers
// front to back with inter-layer backtracking. The through words are NOT
// fixed upfront — each through cell carries the set of letters still
// reachable by some surviving candidate word, and the candidate lists narrow
// as each layer commits its letters. When a layer proves unfillable, the
// previous layer is undone and refilled differently. After layer 4 every
// position holds a fully-realized through word.
function generateAttempt(rng, throughCount) {
  // Five patterns: a shuffled base set plus replacement draws, so friendly
  // patterns may repeat when that helps a hard through-count succeed.
  const base = shuffle([...PATTERNS.keys()], rng);
  const patIdx = base.slice(0, 5).map((i) => (rng() < 0.3 ? base[Math.floor(rng() * PATTERNS.length)] : i));
  const patterns = patIdx.map((i) => PATTERNS[i]);
  const positions = pickPositions(commonLetterCells(patterns), throughCount, patIdx, rng);
  if (!positions) return null;

  // Per-position candidate through words, pre-pruned with the per-cell
  // letter-feasibility sets of each layer's pattern. Showpiece pool words
  // come first so they win whenever one survives to the end; the rest of
  // the 5-letter list keeps the constraint sets roomy in deep layers.
  const poolSet = new Set(THROUGH_POOL);
  const fullPool = [
    ...shuffle(THROUGH_POOL.slice(), rng),
    ...shuffle(WORDS_BY_LEN[5].filter((w) => !poolSet.has(w)), rng),
  ];
  const initialCands = positions.map((pos) =>
    fullPool.filter((w) =>
      patIdx.every((pi, z) => ALLOWED[pi].get(`${pos.x},${pos.y}`).has(w[z]))));
  if (initialCands.some((c) => c.length === 0)) return null;

  const used = new Set();
  const layers = new Array(5).fill(null);
  const candsAt = new Array(6).fill(null); // candidate lists entering layer z
  candsAt[0] = initialCands;
  const tries = new Array(5).fill(0);
  const MAX_TRIES = 12; // refills of one layer before backing up further
  let totalFills = 0;
  let z = 0;

  // Letters allowed at a through cell in layer z: prefer letters that keep
  // several candidate words alive (so deep layers still have options); relax
  // to "any reachable letter" when the preference would empty the set.
  const KEEP = [10, 6, 3, 2, 1];
  const allowedLetters = (cands, z) => {
    const counts = new Map();
    for (const w of cands) counts.set(w[z], (counts.get(w[z]) || 0) + 1);
    const roomy = [...counts].filter(([, n]) => n >= KEEP[z]).map(([L]) => L);
    return new Set(roomy.length > 0 ? roomy : [...counts.keys()]);
  };

  let maxZ = 0;
  while (z < 5) {
    if (z > maxZ) maxZ = z;
    if (++totalFills > 600) {
      if (process.env.DEBUG_GEN) console.error(`fills exhausted (deepest layer ${maxZ})`);
      return null;
    }
    const cands = candsAt[z];
    const pinSets = new Map();
    positions.forEach((p, k) => {
      pinSets.set(`${p.x},${p.y}`, allowedLetters(cands[k], z));
    });
    const grid = fillLayer(patterns[z], pinSets, used, rng);
    if (grid) {
      layers[z] = grid;
      candsAt[z + 1] = cands.map((list, k) =>
        list.filter((w) => w[z] === grid[positions[k].y][positions[k].x]));
      z++;
      if (z < 5) tries[z] = 0;
    } else {
      // Dead end at layer z: undo and refill the layer below.
      while (true) {
        if (z === 0) {
          if (process.env.DEBUG_GEN) console.error(`unwound to layer 0 (deepest layer ${maxZ})`);
          return null;
        }
        z--;
        for (const w of layerWords(layers[z])) used.delete(w);
        layers[z] = null;
        if (++tries[z] <= MAX_TRIES) break; // retry this layer
        // else keep unwinding
      }
    }
  }

  const throughWords = positions.map((p, k) => candsAt[5][k][0]);
  if (new Set(throughWords).size !== throughCount) return null; // dup through
  for (const w of throughWords) if (used.has(w)) return null; // dup with grid
  return { layers, throughWords, positions };
}

function generate(seed) {
  const rng = mulberry32(seed);
  let attempt = 0;
  // Try 4 through words first (the showpiece), then relax to 3, then 2.
  const phaseMs = Number(process.env.GEN_PHASE_MS || 90000);
  for (const throughCount of [4, 3, 2]) {
    const deadline = Date.now() + phaseMs;
    while (Date.now() < deadline) {
      attempt++;
      const result = generateAttempt(rng, throughCount);
      if (result) return { ...result, attempt };
    }
  }
  throw new Error('Generation failed — try another seed.');
}

function buildPuzzle({ layers, throughWords, positions }) {
  const slots = [];
  positions.forEach((p, k) => {
    slots.push({ dir: 'z', x: p.x, y: p.y, z: 0, len: 5, answer: throughWords[k], clue: '' });
  });
  layers.forEach((grid, z) => {
    const { across, down } = gridRuns(grid);
    for (const r of across) {
      slots.push({
        dir: 'x', x: r.x, y: r.y, z, len: r.len,
        answer: grid[r.y].slice(r.x, r.x + r.len), clue: '',
      });
    }
    for (const r of down) {
      let answer = '';
      for (let i = 0; i < r.len; i++) answer += grid[r.y + i][r.x];
      slots.push({ dir: 'y', x: r.x, y: r.y, z, len: r.len, answer, clue: '' });
    }
  });
  return {
    title: 'UNTITLED',
    size: 5,
    layers: layers.map((grid, z) => ({ name: `Layer ${z + 1}`, grid })),
    slots,
  };
}

export { WORDS_BY_LEN, PATTERNS, THROUGH_POOL, fillLayer, gridRuns, mulberry32, shuffle, generate };

if (process.env.GEN_AS_LIB) {
  // Imported for testing — skip main.
} else {
  main();
}

function main() {
const seed = process.argv[2] ? Number(process.argv[2]) : 74125;
const result = generate(seed);
const puzzle = buildPuzzle(result);

if (!process.env.GEN_DRY) {
  mkdirSync(dirname(OUT_FILE), { recursive: true });
  writeFileSync(OUT_FILE, JSON.stringify(puzzle, null, 2) + '\n');
}

// ---------------------------------------------------------------------------
// Report.
// ---------------------------------------------------------------------------

console.log(`Seed ${seed}, succeeded on attempt ${result.attempt + 1}.`);
console.log(`Through words: ${result.throughWords
  .map((w, k) => `${w} @ (${result.positions[k].x},${result.positions[k].y})`)
  .join('   ')}`);
console.log('');
result.layers.forEach((grid, z) => {
  console.log(`Layer ${z}:`);
  for (const row of grid) console.log('  ' + row.split('').join(' '));
  console.log('');
});
const xs = puzzle.slots.filter((s) => s.dir === 'x');
const ys = puzzle.slots.filter((s) => s.dir === 'y');
const zs = puzzle.slots.filter((s) => s.dir === 'z');
console.log(`Slots: ${xs.length} across, ${ys.length} down, ${zs.length} through.`);
for (const s of puzzle.slots) {
  console.log(`  ${s.dir} (${s.x},${s.y},${s.z}) len ${s.len}: ${s.answer}`);
}
console.log(`\nWrote ${OUT_FILE} (clues empty — hand-write them next).`);
}
