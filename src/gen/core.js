// ============================================================================
// src/gen/core.js — pure generation core for the 3D crossword.
//
// Pure ESM, browser-safe: ZERO node imports (no fs/path/url/process), ZERO
// network — all words come from an injected provider. Deterministic: given
// the same seed and the same provider responses, output is identical (no
// Math.random, no Date).
//
// Provider protocol:
//   { async wordsMatching(pattern) } — pattern is an uppercase string like
//   "A??LE" ('?' = unknown cell). Returns [{ word, def }] where def may be
//   null. A word may appear on multiple entries (one per definition).
//   Core calls it (a) once per needed word length with an all-'?' pattern to
//   seed candidate pools, and (b) with concrete patterns when the local pool
//   has no fit for a slot. Responses are cached per pattern per call.
//
// Strategy (per attempt):
//   1. Pick through positions FIRST — distinct, spread-out (x,y) cells.
//   2. Generate one block pattern per layer, constrained to keep the through
//      cells white. Density 'dense' makes symmetric, fully-checked crossword
//      patterns (procedural; the hand 5x5 set seeds size 5). 'thin' and
//      'medium' make sparse lattice patterns instead: floating word strips
//      that need not touch an edge or span the grid, with unchecked cells
//      allowed and most of the layer left blank.
//   3. Fill each NxN layer via backtracking (MRV slot ordering) over the
//      provider-seeded pools, honoring the through-cell letter constraints
//      and the duplicate rules; backtrack across layers when a layer proves
//      unfillable.
//   4. On failure, retry with fresh positions / patterns until the retry
//      budget is exhausted, then throw Error('generation failed').
// ============================================================================

// ---------------------------------------------------------------------------
// Curated word lists — real, common English words only. Used by the
// LocalProvider (src/gen/local-provider.js) and available to tests.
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

export const WORDS_BY_LEN = {
  3: parseList(RAW3, 3),
  4: parseList(RAW4, 4),
  5: parseList(RAW5, 5),
};

// ---------------------------------------------------------------------------
// Small utilities.
// ---------------------------------------------------------------------------

export function mulberry32(seed) {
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

// Maximal horizontal / vertical letter runs (len >= 2) of an NxN pattern or
// filled grid given as an array of row strings.
function gridRuns(rows, n) {
  const across = [];
  const down = [];
  for (let y = 0; y < n; y++) {
    let x = 0;
    while (x < n) {
      if (rows[y][x] === '#') { x++; continue; }
      const s = x;
      while (x < n && rows[y][x] !== '#') x++;
      if (x - s >= 2) across.push({ x: s, y, len: x - s });
    }
  }
  for (let x = 0; x < n; x++) {
    let y = 0;
    while (y < n) {
      if (rows[y][x] === '#') { y++; continue; }
      const s = y;
      while (y < n && rows[y][x] !== '#') y++;
      if (y - s >= 2) down.push({ x, y: s, len: y - s });
    }
  }
  return { across, down };
}

// Structural legality of a pattern: every maximal run >= 3 and the letter
// cells form one orthogonally-connected region.
function patternLegal(rows, n) {
  let letters = 0;
  let start = -1;
  for (let y = 0; y < n; y++) {
    let run = 0;
    for (let x = 0; x <= n; x++) {
      if (x < n && rows[y][x] !== '#') {
        run++;
        letters++;
        if (start === -1) start = y * n + x;
      } else {
        if (run > 0 && run < 3) return false;
        run = 0;
      }
    }
  }
  for (let x = 0; x < n; x++) {
    let run = 0;
    for (let y = 0; y <= n; y++) {
      if (y < n && rows[y][x] !== '#') run++;
      else {
        if (run > 0 && run < 3) return false;
        run = 0;
      }
    }
  }
  if (letters === 0) return false;
  const seen = new Set([start]);
  const stack = [start];
  while (stack.length) {
    const i = stack.pop();
    const x = i % n, y = Math.floor(i / n);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || nx >= n || ny < 0 || ny >= n) continue;
      const j = ny * n + nx;
      if (rows[ny][nx] !== '#' && !seen.has(j)) { seen.add(j); stack.push(j); }
    }
  }
  return seen.size === letters;
}

// ---------------------------------------------------------------------------
// Pattern generation. All patterns are 180-degree rotationally symmetric,
// keep every run >= 3, stay connected, and target ~15-20% blocks (size 3 is
// blockless — any block in a 3x3 leaves a run shorter than 3).
// ---------------------------------------------------------------------------

// The hand-tuned 5x5 set (all 180-degree symmetric) seeds size 5.
const HAND5 = [
  ['...##', '.....', '.....', '.....', '##...'],
  ['##...', '.....', '.....', '.....', '...##'],
  ['##...', '#....', '.....', '....#', '...##'],
  ['...##', '....#', '.....', '#....', '##...'],
  ['...##', '...##', '.....', '##...', '##...'],
  ['##...', '##...', '.....', '...##', '...##'],
];

const blankPattern = (n) => Array.from({ length: n }, () => '.'.repeat(n));

// Longest run cap for big grids: without it, sparse block densities leave
// full-width runs that no realistic word pool can fill.
const maxRunFor = (n) => (n > 8 ? 8 : n);

// One procedural symmetric pattern. whiteSet: cells (as "x,y") that must
// stay white — the through positions.
function makePattern(n, rng, whiteSet) {
  if (n === 3) return blankPattern(3);
  const g = Array.from({ length: n }, () => new Array(n).fill('.'));
  const rowsOf = () => g.map((r) => r.join(''));
  const target = Math.round(n * n * (0.15 + 0.05 * rng()));
  const maxRun = maxRunFor(n);
  let blocks = 0;

  const tryPair = (x, y) => {
    const tx = n - 1 - x, ty = n - 1 - y;
    if (g[y][x] === '#' || g[ty][tx] === '#') return false;
    if (whiteSet.has(`${x},${y}`) || whiteSet.has(`${tx},${ty}`)) return false;
    g[y][x] = '#';
    g[ty][tx] = '#';
    if (!patternLegal(rowsOf(), n)) {
      g[y][x] = '.';
      g[ty][tx] = '.';
      return false;
    }
    blocks += (x === tx && y === ty) ? 1 : 2;
    return true;
  };

  // Cells inside a too-long run where a block keeps >= 3 letters both sides.
  const longRunCells = () => {
    const { across, down } = gridRuns(rowsOf(), n);
    const cells = [];
    for (const r of across) {
      if (r.len <= maxRun) continue;
      for (let i = 3; i <= r.len - 4; i++) cells.push({ x: r.x + i, y: r.y });
    }
    for (const r of down) {
      if (r.len <= maxRun) continue;
      for (let i = 3; i <= r.len - 4; i++) cells.push({ x: r.x, y: r.y + i });
    }
    return cells;
  };

  let guard = 40 * n;
  while (blocks < target && guard-- > 0) {
    const long = longRunCells();
    let x, y;
    if (long.length > 0) {
      ({ x, y } = long[Math.floor(rng() * long.length)]);
    } else {
      x = Math.floor(rng() * n);
      y = Math.floor(rng() * n);
    }
    tryPair(x, y);
  }
  return rowsOf();
}

// ---------------------------------------------------------------------------
// Sparse "lattice" patterns for the thin/medium densities. Words are placed
// as floating strips: any row/column, any start, length 3..maxRun — nothing
// is anchored to an edge and most rows/columns carry no word at all.
// Unchecked cells (in only one word) are allowed; what is NOT allowed is a
// maximal run of exactly 2 (a two-letter slot no pool can fill), a run past
// the pool cap, or a white cell in no run at all (an uncluable letter).
// ---------------------------------------------------------------------------

// Target fraction of an NxN layer that holds letters, per density. Dense
// uses the classic block-carved patterns (~80-85% white) instead.
export const DENSITY_WHITE_FRAC = { thin: 0.3, medium: 0.52 };

function sparseLegal(rows, n, maxRun) {
  const covered = new Array(n * n).fill(false);
  for (let y = 0; y < n; y++) {
    let x = 0;
    while (x < n) {
      if (rows[y][x] === '#') { x++; continue; }
      const s = x;
      while (x < n && rows[y][x] !== '#') x++;
      const len = x - s;
      if (len === 2 || len > maxRun) return false;
      if (len >= 3) for (let i = s; i < x; i++) covered[y * n + i] = true;
    }
  }
  for (let x = 0; x < n; x++) {
    let y = 0;
    while (y < n) {
      if (rows[y][x] === '#') { y++; continue; }
      const s = y;
      while (y < n && rows[y][x] !== '#') y++;
      const len = y - s;
      if (len === 2 || len > maxRun) return false;
      if (len >= 3) for (let i = s; i < y; i++) covered[i * n + x] = true;
    }
  }
  for (let i = 0; i < n * n; i++) {
    if (rows[Math.floor(i / n)][i % n] !== '#' && !covered[i]) return false;
  }
  return true;
}

// One sparse pattern, or null when the strips would not settle (caller
// retries / fails the attempt). whiteCells must each end up covered by at
// least one strip so every through cell keeps an in-layer crossing.
function trySparsePattern(n, rng, whiteCells, targetFrac) {
  const maxRun = maxRunFor(n);
  const maxLen = Math.min(n, maxRun);
  const g = Array.from({ length: n }, () => new Array(n).fill('#'));
  const rowsOf = () => g.map((r) => r.join(''));
  const randLen = () => 3 + Math.floor(rng() * (maxLen - 2));

  const tryStrip = (x, y, vert, len) => {
    const dx = vert ? 0 : 1, dy = vert ? 1 : 0;
    if (x < 0 || y < 0 || x + dx * (len - 1) >= n || y + dy * (len - 1) >= n) return false;
    const undo = [];
    for (let i = 0; i < len; i++) {
      const cx = x + dx * i, cy = y + dy * i;
      if (g[cy][cx] === '#') { g[cy][cx] = '.'; undo.push([cx, cy]); }
    }
    if (undo.length === 0 || !sparseLegal(rowsOf(), n, maxRun)) {
      for (const [cx, cy] of undo) g[cy][cx] = '#';
      return false;
    }
    return true;
  };

  // A strip through (px,py) at a random offset — the through cells (and
  // later, crossing anchors) need not sit at a word's first letter.
  const tryThrough = (px, py) => {
    const vert = rng() < 0.5;
    const len = randLen();
    const off = Math.floor(rng() * len);
    return tryStrip(vert ? px : px - off, vert ? py - off : py, vert, len);
  };

  for (const c of whiteCells) {
    if (g[c.y][c.x] === '.') continue; // an earlier strip already covers it
    let placed = false;
    for (let t = 0; t < 60 && !placed; t++) placed = tryThrough(c.x, c.y);
    if (!placed) return null;
  }

  const target = Math.max(3, Math.round(n * n * targetFrac));
  const whites = () => {
    const out = [];
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) if (g[y][x] === '.') out.push({ x, y });
    }
    return out;
  };
  let attempts = 40 * n;
  let count = whites().length;
  while (count < target && attempts-- > 0) {
    const w = whites();
    let placed;
    if (w.length > 0 && rng() < 0.7) {
      // Bias toward crossing an existing word — that is what makes the
      // floating strips read as one lattice instead of confetti.
      const a = w[Math.floor(rng() * w.length)];
      placed = tryThrough(a.x, a.y);
    } else {
      const vert = rng() < 0.5;
      const len = randLen();
      const x = Math.floor(rng() * (vert ? n : n - len + 1));
      const y = Math.floor(rng() * (vert ? n - len + 1 : n));
      placed = tryStrip(x, y, vert, len);
    }
    if (placed) count = whites().length;
  }
  return rowsOf();
}

function makeSparsePattern(n, rng, whiteCells, targetFrac) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const rows = trySparsePattern(n, rng, whiteCells, targetFrac);
    if (rows) return rows;
  }
  return null;
}

// Public pattern factory. Returns `count` legal patterns for the given size,
// or null when a sparse density cannot settle (dense never returns null).
// Options (all optional): count (default = size, one per layer), whiteCells
// — [{x, y}] that must stay white in every pattern — and density ('thin' |
// 'medium' | 'dense', default 'dense').
export function makePatterns(size, rng, { count = size, whiteCells = [], density = 'dense' } = {}) {
  const n = size;
  if (density !== 'dense') {
    const frac = DENSITY_WHITE_FRAC[density];
    const out = [];
    for (let i = 0; i < count; i++) {
      const rows = makeSparsePattern(n, rng, whiteCells, frac);
      if (!rows) return null;
      out.push(rows);
    }
    return out;
  }
  const whiteSet = new Set(whiteCells.map((c) => `${c.x},${c.y}`));
  const out = [];
  if (n === 5) {
    // Seed from the hand-tuned set when its blocks avoid the white cells.
    const compatible = HAND5.filter((p) =>
      whiteCells.every((c) => p[c.y][c.x] !== '#'));
    if (compatible.length > 0) {
      const order = shuffle([...compatible.keys()], rng);
      for (let i = 0; i < count; i++) {
        const pick = rng() < 0.3
          ? order[Math.floor(rng() * order.length)]
          : order[i % order.length];
        out.push(compatible[pick]);
      }
      return out;
    }
  }
  for (let i = 0; i < count; i++) out.push(makePattern(n, rng, whiteSet));
  return out;
}

for (const p of HAND5) {
  if (!patternLegal(p, 5)) throw new Error('HAND5 pattern is illegal');
}

// ---------------------------------------------------------------------------
// Clue hygiene. Datamuse-style defs look like "n\tsome definition text".
// ---------------------------------------------------------------------------

// Lowercased forbidden substrings of an answer: itself and every 4+ letter
// substring (same rule the validator enforces).
function forbiddenSubstrings(answer) {
  const a = answer.toLowerCase();
  const out = new Set([a]);
  for (let L = 4; L <= a.length; L++) {
    for (let i = 0; i + L <= a.length; i++) out.add(a.slice(i, i + L));
  }
  return out;
}

function leaks(answer, text) {
  const t = text.toLowerCase();
  for (const sub of forbiddenSubstrings(answer)) {
    if (t.includes(sub)) return true;
  }
  return false;
}

// First usable clue from a word's defs, or null when none is clean.
function clueFromDefs(word, defs) {
  for (const raw of defs) {
    if (typeof raw !== 'string') continue;
    let d = raw.replace(/^[a-z]+\t/, '').replace(/\t/g, ' ').trim();
    if (!d) continue;
    d = d[0].toUpperCase() + d.slice(1);
    if (d.length > 90) {
      const cut = d.slice(0, 89);
      const at = cut.lastIndexOf(' ');
      d = (at > 40 ? cut.slice(0, at) : cut).trimEnd() + '…';
    }
    if (leaks(word, d)) continue;
    return d;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Word pools. One pool per word length, seeded from the provider with an
// all-'?' pattern and grown by concrete-pattern queries. Every provider
// response is cached per pattern for the duration of one generatePuzzle
// call. A word enters a pool only if it can be clued: it has a clean def,
// or the pool's seed had no defs at all (def-less provider => empty clues).
// ---------------------------------------------------------------------------

const A_CODE = 65;

// Shared deadline sentinel — converted to Error('generation failed') at the
// public boundary.
const DEADLINE = Object.assign(new Error('deadline exceeded'), { isDeadline: true });

function makeStore(provider) {
  const pools = new Map(); // len -> pool
  const cache = new Map(); // pattern string -> raw entries
  const mergedPatterns = new Set(); // patterns whose entries are already in a pool

  async function query(pattern) {
    if (cache.has(pattern)) return cache.get(pattern);
    const res = await provider.wordsMatching(pattern);
    const entries = Array.isArray(res) ? res : [];
    cache.set(pattern, entries);
    return entries;
  }

  function getPool(len) {
    let p = pools.get(len);
    if (!p) {
      p = {
        len,
        words: [],            // placeable words, provider order
        clue: new Map(),      // word -> clue string ('' when def-less)
        set: new Set(),
        byPosLetter: new Map(), // pos*26+letter -> word array
        lettersAt: null,      // cached per-position letter sets
        hasDefs: false,
        seeded: false,
        swept: false,
      };
      pools.set(len, p);
    }
    return p;
  }

  function merge(pool, entries) {
    const defsByWord = new Map();
    const order = [];
    for (const e of entries) {
      if (!e || typeof e.word !== 'string') continue;
      const w = e.word.toUpperCase();
      if (w.length !== pool.len || !/^[A-Z]+$/.test(w)) continue;
      if (!defsByWord.has(w)) { defsByWord.set(w, []); order.push(w); }
      if (typeof e.def === 'string' && e.def.length > 0) {
        defsByWord.get(w).push(e.def);
        pool.hasDefs = true;
      }
    }
    let added = 0;
    for (const w of order) {
      if (pool.set.has(w)) continue;
      const defs = defsByWord.get(w);
      let clue = '';
      if (defs.length > 0) {
        const c = clueFromDefs(w, defs);
        if (c === null) continue; // no clean def -> prefer a different word
        clue = c;
      } else if (pool.hasDefs) {
        continue; // def-having provider: words with no def are not placed
      }
      pool.set.add(w);
      pool.words.push(w);
      pool.clue.set(w, clue);
      for (let i = 0; i < w.length; i++) {
        const key = i * 26 + (w.charCodeAt(i) - A_CODE);
        let arr = pool.byPosLetter.get(key);
        if (!arr) { arr = []; pool.byPosLetter.set(key, arr); }
        arr.push(w);
      }
      added++;
    }
    if (added > 0) pool.lettersAt = null;
    return added;
  }

  async function ensureSeeded(len) {
    const pool = getPool(len);
    if (!pool.seeded) {
      pool.seeded = true;
      const pattern = '?'.repeat(len);
      mergedPatterns.add(pattern);
      merge(pool, await query(pattern));
    }
    return pool;
  }

  // Grow the pool with words matching a concrete pattern; returns how many
  // new words were added. Each pattern is merged at most once — repeats are
  // free (important: this runs on hot backtracking paths).
  async function grow(pool, pattern) {
    if (mergedPatterns.has(pattern)) return 0;
    mergedPatterns.add(pattern);
    return merge(pool, await query(pattern));
  }

  // One-time bulk de-bias of a pool: providers cap all-'?' seed responses
  // (e.g. Datamuse's 1000-row limit), which can hide whole regions of the
  // word space. Sweeping the 26 first-letter patterns retrieves a spread
  // sample instead. Runs at most once per length per generatePuzzle call,
  // and only when the lazy paths have already come up empty.
  async function sweep(pool) {
    if (pool.swept) return 0;
    pool.swept = true;
    let added = 0;
    for (let i = 0; i < 26; i++) {
      added += await grow(pool, String.fromCharCode(A_CODE + i) + '?'.repeat(pool.len - 1));
    }
    return added;
  }

  function lettersAtOf(pool) {
    if (!pool.lettersAt) {
      pool.lettersAt = Array.from({ length: pool.len }, () => new Set());
      for (const w of pool.words) {
        for (let i = 0; i < w.length; i++) pool.lettersAt[i].add(w[i]);
      }
    }
    return pool.lettersAt;
  }

  return { getPool, ensureSeeded, grow, sweep, lettersAtOf, seen: (p) => mergedPatterns.has(p) };
}

// ---------------------------------------------------------------------------
// Layer fill: async backtracking with most-constrained-slot-first ordering.
// When a slot has no fit in the local pool, the provider is asked once for
// that concrete pattern before the branch is declared dead.
// pinSets: Map "x,y" -> Set of allowed letters for that cell (through cells).
// used: words already unavailable (globally for size <= 9, per-layer for
// size >= 10); on success the layer's words stay in `used`.
// ---------------------------------------------------------------------------

async function fillLayer(pattern, n, store, pinSets, used, rng, budget, deadline) {
  const cell = new Array(n * n).fill(null);
  const constraint = new Array(n * n).fill(null);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (pattern[y][x] === '#') cell[y * n + x] = '#';
    }
  }
  for (const [key, set] of pinSets) {
    const [x, y] = key.split(',').map(Number);
    if (cell[y * n + x] === '#' || set.size === 0) return null;
    constraint[y * n + x] = set;
  }

  const { across, down } = gridRuns(pattern, n);
  const slots = [];
  for (const r of across) {
    const cells = [];
    for (let i = 0; i < r.len; i++) cells.push(r.y * n + r.x + i);
    slots.push({ len: r.len, cells });
  }
  for (const r of down) {
    const cells = [];
    for (let i = 0; i < r.len; i++) cells.push((r.y + i) * n + r.x);
    slots.push({ len: r.len, cells });
  }

  const filled = new Array(slots.length).fill(false);
  let nodes = 0;
  // Provider queries are precious (network in the real app): cap how many
  // NEW patterns one layer fill may ask for; the one-time per-length sweep
  // stays available as a last resort.
  let growthLeft = 16 + 6 * n;

  const fits = (slot, w) => {
    for (let i = 0; i < slot.len; i++) {
      const idx = slot.cells[i];
      const c = cell[idx];
      if (c !== null) {
        if (c !== w[i]) return false;
      } else if (constraint[idx] && !constraint[idx].has(w[i])) {
        return false;
      }
    }
    return !used.has(w);
  };

  // Smallest position/letter bucket covering the slot's committed letters
  // (null = provably empty: no pool word has some committed letter there).
  const baseFor = (slot) => {
    const pool = store.getPool(slot.len);
    let base = pool.words;
    for (let i = 0; i < slot.len; i++) {
      const c = cell[slot.cells[i]];
      if (c !== null) {
        const bucket = pool.byPosLetter.get(i * 26 + (c.charCodeAt(0) - A_CODE));
        if (!bucket) return null;
        if (bucket.length < base.length) base = bucket;
      }
    }
    return base;
  };

  // Candidate count with early cutoff at `cap` — the MRV scan only needs
  // counts up to the current best, never the full lists.
  const countFor = (slot, cap) => {
    const base = baseFor(slot);
    if (base === null) return 0;
    let count = 0;
    for (const w of base) {
      if (fits(slot, w) && ++count >= cap) break;
    }
    return count;
  };

  const candidatesFor = (slot) => {
    const base = baseFor(slot);
    if (base === null) return [];
    const out = [];
    for (const w of base) {
      if (fits(slot, w)) out.push(w);
    }
    return out;
  };

  const slotPattern = (slot) => {
    let s = '';
    for (const idx of slot.cells) s += cell[idx] === null ? '?' : cell[idx];
    return s;
  };

  // A slot ran dry locally: ask the provider. First for the committed-letter
  // shape; if that pattern is already known, drill into the tightest pinned
  // open cell, substituting each allowed letter — this is what reaches words
  // an all-'?' seed truncation missed (constraint sets cannot be expressed
  // in the provider's pattern language directly).
  async function tryGrow(slot) {
    const pool = store.getPool(slot.len);
    const tryQuery = async (pattern) => {
      if (store.seen(pattern)) return 0; // cached: no cost, no news
      if (growthLeft <= 0) return 0;
      growthLeft--;
      return store.grow(pool, pattern);
    };
    const pat = slotPattern(slot);
    let added = await tryQuery(pat);
    let bestI = -1;
    let bestSet = null;
    for (let i = 0; i < slot.len; i++) {
      const idx = slot.cells[i];
      if (cell[idx] !== null || !constraint[idx]) continue;
      if (bestSet === null || constraint[idx].size < bestSet.size) {
        bestI = i;
        bestSet = constraint[idx];
      }
    }
    if (added === 0 && bestI >= 0) {
      for (const L of bestSet) {
        added += await tryQuery(pat.slice(0, bestI) + L + pat.slice(bestI + 1));
      }
    }
    if (added === 0) added += await store.sweep(pool);
    return added > 0;
  }

  async function solve() {
    if (++nodes > budget) return false;
    if ((nodes & 127) === 0 && Date.now() > deadline) throw DEADLINE;
    let bestIdx = -1;
    let bestCount = Infinity;
    for (let i = 0; i < slots.length; i++) {
      if (filled[i]) continue;
      let count = countFor(slots[i], bestCount);
      if (count === 0) {
        if (await tryGrow(slots[i])) count = countFor(slots[i], bestCount);
        if (count === 0) return false;
      }
      if (count < bestCount) {
        bestIdx = i;
        bestCount = count;
        if (count === 1) break;
      }
    }
    if (bestIdx === -1) return true; // all slots filled
    const slot = slots[bestIdx];
    const bestCands = candidatesFor(slot);
    shuffle(bestCands, rng);
    for (const w of bestCands) {
      const changed = [];
      for (let i = 0; i < slot.len; i++) {
        const idx = slot.cells[i];
        if (cell[idx] === null) { cell[idx] = w[i]; changed.push(idx); }
      }
      filled[bestIdx] = true;
      used.add(w);
      if (await solve()) return true;
      used.delete(w);
      filled[bestIdx] = false;
      for (const idx of changed) cell[idx] = null;
    }
    return false;
  }

  if (!(await solve())) return null;

  const rows = [];
  for (let y = 0; y < n; y++) {
    let s = '';
    for (let x = 0; x < n; x++) s += cell[y * n + x];
    rows.push(s);
  }
  return rows;
}

// ---------------------------------------------------------------------------
// Through-word helpers.
// ---------------------------------------------------------------------------

// Spread-out distinct through positions anywhere on the board.
function pickPositions(n, count, rng) {
  const cells = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) cells.push({ x, y });
  }
  shuffle(cells, rng);
  const minGap = Math.max(2, Math.floor(n / 3));
  const chosen = [];
  for (const c of cells) {
    if (chosen.every((p) => Math.abs(p.x - c.x) + Math.abs(p.y - c.y) >= minGap)) {
      chosen.push(c);
      if (chosen.length === count) return chosen;
    }
  }
  return null;
}

// allowed.get("x,y") = letters the pool can supply at that cell of the given
// pattern — the intersection over the runs covering it. Sparse patterns have
// unchecked cells covered by a single run; then that run's letters decide.
function allowedMap(pattern, n, store) {
  const { across, down } = gridRuns(pattern, n);
  const map = new Map();
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (pattern[y][x] === '#') continue;
      const a = across.find((r) => r.y === y && x >= r.x && x < r.x + r.len);
      const d = down.find((r) => r.x === x && y >= r.y && y < r.y + r.len);
      const aLetters = a ? store.lettersAtOf(store.getPool(a.len))[x - a.x] : null;
      const dLetters = d ? store.lettersAtOf(store.getPool(d.len))[y - d.y] : null;
      let set;
      if (aLetters && dLetters) {
        set = new Set();
        for (const L of aLetters) {
          if (dLetters.has(L)) set.add(L);
        }
      } else {
        set = new Set(aLetters ?? dLetters ?? []);
      }
      map.set(`${x},${y}`, set);
    }
  }
  return map;
}

// Words a filled layer contributed (exactly its run strings).
function layerWords(grid, n) {
  const { across, down } = gridRuns(grid, n);
  const words = [];
  for (const r of across) words.push(grid[r.y].slice(r.x, r.x + r.len));
  for (const r of down) {
    let w = '';
    for (let i = 0; i < r.len; i++) w += grid[r.y + i][r.x];
    words.push(w);
  }
  return words;
}

// Through-cell letter preference for layer z: keep letters alive in several
// candidate words early on so deep layers still have options. keep(z)
// reproduces the original 5x5 tuning [10, 6, 3, 2, 1] and extends it.
const keepAt = (z) => Math.max(1, Math.round(10 * Math.pow(0.55, z)));

function allowedLetters(cands, z) {
  const counts = new Map();
  for (const w of cands) counts.set(w[z], (counts.get(w[z]) || 0) + 1);
  const need = keepAt(z);
  const roomy = [...counts].filter(([, c]) => c >= need).map(([L]) => L);
  return new Set(roomy.length > 0 ? roomy : [...counts.keys()]);
}

// ---------------------------------------------------------------------------
// Main generation loop.
// ---------------------------------------------------------------------------

// Fail-fast budgets. Large cubes pay heavily per backtracking node, so they
// get SMALLER per-fill budgets and fewer per-layer retries: a stubborn
// layer should abort the attempt and try fresh patterns/positions instead
// of monopolizing the deadline.
const fillBudgetFor = (n) => (n <= 5 ? 3000 : n <= 9 ? 8000 : 6000);
const totalFillsFor = (n) => (n <= 5 ? 250 : n <= 9 ? 40 * n : 5 * n);
const attemptsFor = (n) => (n <= 5 ? 250 : n <= 7 ? 100 : 60);
const phasesFor = (n) => (n >= 8 ? [2] : n === 3 ? [3, 2] : [4, 3, 2]);
const maxTriesFor = (n) => (n >= 10 ? 3 : 12);

// One full attempt. Through words are NOT fixed upfront — each through cell
// carries the set of letters still reachable by some surviving candidate
// word, and the candidate lists narrow as each layer commits its letters.
// When a layer proves unfillable, the previous layer is undone and refilled
// differently. After the last layer every position holds a realized word.
async function generateAttempt(ctx, throughCount) {
  const { n, rng, store, dupGlobal, progress, attempt, deadline, density } = ctx;

  const positions = pickPositions(n, throughCount, rng);
  if (!positions) return null;
  progress('through', { attempt, count: throughCount, positions });

  const patterns = makePatterns(n, rng, { count: n, whiteCells: positions, density });
  if (!patterns) return null; // sparse strips would not settle — fresh attempt
  progress('patterns', { attempt, patterns });

  // Seed a pool for every run length these patterns need.
  const lengths = new Set([n]);
  for (const p of patterns) {
    const { across, down } = gridRuns(p, n);
    for (const r of [...across, ...down]) lengths.add(r.len);
  }
  for (const len of lengths) {
    const pool = await store.ensureSeeded(len);
    if (pool.words.length === 0) return null; // provider has nothing usable
  }

  // Pre-filter through candidates by per-layer cell feasibility. This is
  // only a heuristic: it is computed from the LOCAL pools, which a capped
  // provider seeds incompletely, so an empty filter result falls back to
  // the full pool (optimistic) — real feasibility is enforced during fill,
  // where tryGrow can pull in the missing words by pinned-letter queries.
  const allowedByLayer = patterns.map((p) => allowedMap(p, n, store));
  const throughWordsPool = shuffle(store.getPool(n).words.slice(), rng);
  const initialCands = positions.map((pos) => {
    const filtered = throughWordsPool.filter((w) =>
      allowedByLayer.every((allowed, z) => allowed.get(`${pos.x},${pos.y}`).has(w[z])));
    return filtered.length > 0 ? filtered : throughWordsPool;
  });
  if (initialCands.some((c) => c.length === 0)) return null;

  const globalUsed = dupGlobal ? new Set() : null;
  const layers = new Array(n).fill(null);
  const candsAt = new Array(n + 1).fill(null); // candidate lists entering layer z
  candsAt[0] = initialCands;
  const tries = new Array(n).fill(0);
  const MAX_TRIES = maxTriesFor(n); // refills of one layer before backing up further
  const maxFills = totalFillsFor(n);
  const fillBudget = fillBudgetFor(n);
  let totalFills = 0;
  let z = 0;

  while (z < n) {
    if (++totalFills > maxFills) return null;
    if (Date.now() > deadline) throw DEADLINE;
    const cands = candsAt[z];
    const pinSets = new Map();
    positions.forEach((p, k) => {
      pinSets.set(`${p.x},${p.y}`, allowedLetters(cands[k], z));
    });
    const used = globalUsed ?? new Set();
    const grid = await fillLayer(patterns[z], n, store, pinSets, used, rng, fillBudget, deadline);
    if (grid) {
      layers[z] = grid;
      candsAt[z + 1] = cands.map((list, k) =>
        list.filter((w) => w[z] === grid[positions[k].y][positions[k].x]));
      progress('layer', { attempt, layer: z, of: n });
      z++;
      if (z < n) tries[z] = 0;
    } else {
      // Dead end at layer z: undo and refill the layer below.
      while (true) {
        if (z === 0) return null;
        z--;
        if (globalUsed) {
          for (const w of layerWords(layers[z], n)) globalUsed.delete(w);
        }
        layers[z] = null;
        if (++tries[z] <= MAX_TRIES) break; // retry this layer
        // else keep unwinding
      }
    }
  }

  const throughWords = positions.map((p, k) => candsAt[n][k][0]);
  if (new Set(throughWords).size !== throughCount) return null; // dup through
  if (globalUsed) {
    for (const w of throughWords) if (globalUsed.has(w)) return null; // dup with grid
  }
  return { layers, throughWords, positions };
}

// ---------------------------------------------------------------------------
// Public entry point.
// ---------------------------------------------------------------------------

// Generate a puzzle. Options:
//   size       — cube edge length, integer 3..15.
//   seed       — 32-bit integer for reproducible output (defaults to 1).
//   provider   — { async wordsMatching(pattern) }, required (see header).
//   density    — 'thin' | 'medium' | 'dense' (default 'dense'). Dense fills
//                classic fully-checked crossword layers; thin and medium
//                place sparse floating word strips instead (see the sparse
//                pattern section above).
//   onProgress — optional ({ stage, detail }) callback; stages are
//                'through', 'patterns', 'layer', 'clues'.
//   deadlineMs — hard wall-clock cap (default 240000); generation NEVER
//                runs longer, it throws Error('generation failed') instead.
// Duplicate answers are forbidden globally for size <= 9; for size >= 10
// only within a layer and among the through words. Through count is 2 for
// size >= 8, otherwise 2-4.
// Returns { size, layers: [{ name: null, grid }], slots } — the same slot
// schema src/data/puzzle.json uses. The caller sets title and layer names.
// Throws Error('generation failed') when the retry budget or the deadline
// is exhausted.
export async function generatePuzzle({ size = 5, seed, provider, onProgress, deadlineMs = 240000, density = 'dense' } = {}) {
  const n = size;
  if (!Number.isInteger(n) || n < 3 || n > 15) {
    throw new Error(`unsupported size ${size} (must be an integer 3..15)`);
  }
  if (density !== 'dense' && !(density in DENSITY_WHITE_FRAC)) {
    throw new Error(`unsupported density ${density} (must be thin, medium, or dense)`);
  }
  if (!provider || typeof provider.wordsMatching !== 'function') {
    throw new Error('a provider with wordsMatching(pattern) is required');
  }
  const rng = mulberry32((seed ?? 1) >>> 0);
  const progress = typeof onProgress === 'function'
    ? (stage, detail) => onProgress({ stage, detail })
    : () => {};
  const store = makeStore(provider);
  const deadline = Date.now() + deadlineMs;

  try {
    // Without through words nothing can be generated: check the pool early.
    const throughPool = await store.ensureSeeded(n);
    if (throughPool.words.length === 0) throw new Error('generation failed');

    const dupGlobal = n <= 9;
    const ctx = { n, rng, store, dupGlobal, progress, attempt: 0, deadline, density };
    const phases = phasesFor(n);
    for (let pi = 0; pi < phases.length; pi++) {
      // Soft time slice per through-count phase (the last phase gets all
      // remaining time); the hard deadline still aborts mid-attempt.
      const remaining = deadline - Date.now();
      if (remaining <= 0) break;
      const phaseDeadline = pi === phases.length - 1
        ? deadline
        : Math.min(deadline, Date.now() + Math.floor(remaining / (phases.length - pi)));
      for (let i = 0; i < attemptsFor(n); i++) {
        if (Date.now() > phaseDeadline) break;
        ctx.attempt++;
        const result = await generateAttempt(ctx, phases[pi]);
        if (result) {
          progress('clues', { attempt: ctx.attempt });
          return buildResult(result, n, store);
        }
      }
    }
  } catch (e) {
    if (e && e.isDeadline) throw new Error('generation failed');
    throw e;
  }
  throw new Error('generation failed');
}

function buildResult({ layers, throughWords, positions }, n, store) {
  const clueOf = (w) => store.getPool(w.length).clue.get(w) ?? '';
  const slots = [];
  positions.forEach((p, k) => {
    const answer = throughWords[k];
    slots.push({ dir: 'z', x: p.x, y: p.y, z: 0, len: n, answer, clue: clueOf(answer) });
  });
  layers.forEach((grid, z) => {
    const { across, down } = gridRuns(grid, n);
    for (const r of across) {
      const answer = grid[r.y].slice(r.x, r.x + r.len);
      slots.push({ dir: 'x', x: r.x, y: r.y, z, len: r.len, answer, clue: clueOf(answer) });
    }
    for (const r of down) {
      let answer = '';
      for (let i = 0; i < r.len; i++) answer += grid[r.y + i][r.x];
      slots.push({ dir: 'y', x: r.x, y: r.y, z, len: r.len, answer, clue: clueOf(answer) });
    }
  });
  return {
    size: n,
    layers: layers.map((grid) => ({ name: null, grid })),
    slots,
  };
}
