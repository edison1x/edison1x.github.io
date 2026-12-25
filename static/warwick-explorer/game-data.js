/**
 * Data for the Warwick Explorer game: halls, shops, items, lecture questions and quests.
 *
 * What is real and what is made up:
 *  - HALLS: names, areas of campus, room counts, bed and bathroom types come from the
 *    2026/27 residence pages at warwick.ac.uk/services/accommodation (checked December 2026).
 *    Which mapped building belongs to which hall comes from OpenStreetMap building names.
 *  - Shop names and places are real (see SHOPS in piazza.js). Their menus, prices and
 *    interiors, the jobs, the lectures, the geese's manners and the quests are invented.
 *
 * Coordinates are map metres (x east, y north) from the app's origin.
 */

/**
 * Accommodation halls on campus.
 *   match:  buildings (by OpenStreetMap name) that belong to the hall
 *   door:   the building that gets the game's front door
 *   bath:   'ensuite' or 'shared';  bed: 'single' or 'small double'
 *   size:   bedroom floor area in square metres, where Warwick publishes it
 */
export const HALLS = [
  { id: 'rootes', name: 'Rootes', match: /^Rootes [A-P]-/, door: 'Rootes A-C', area: 'Central campus', rooms: 927, bath: 'shared', bed: 'single', size: 11.2, colour: '#e4572e', blurb: 'The most central hall, next to the Piazza. Its 16 areas run from A to P.' },
  { id: 'benefactors', name: 'Benefactors', match: /^Benefactors$/, door: 'Benefactors', area: 'Central campus', rooms: 37, bath: 'ensuite', bed: 'small double', size: 13.5, colour: '#5a4fcf', blurb: 'A small postgraduate hall: 23 en suite rooms and 14 duplex studios.' },
  { id: 'bluebell', name: 'Bluebell', match: /^Bluebell \d/, door: 'Bluebell 2', area: 'Central campus', rooms: 505, bath: 'ensuite', bed: 'small double', size: 15, colour: '#4f6bd8', blurb: 'En suite rooms with large windows, backing on to a nature reserve.' },
  { id: 'jackmartin', name: 'Jack Martin', match: /^Jack Martin/, door: 'Jack Martin 1', area: 'Central campus', rooms: 425, bath: 'ensuite', bed: 'small double', size: 13, colour: '#1f8a70', blurb: 'En suite rooms around paved courtyards beside the woods.' },
  { id: 'arthurvick', name: 'Arthur Vick', match: /^Arthur Vick/, door: 'Arthur Vick 1', area: 'Central campus', rooms: 396, bath: 'ensuite', bed: 'small double', size: 15, colour: '#a23b72', blurb: 'En suite rooms set around a landscaped courtyard.' },
  { id: 'tocil', name: 'Tocil', match: /^Tocil Flats/, door: 'Tocil Flats 1-6', area: 'Central campus', rooms: 574, bath: 'shared', bed: 'single', size: 8.5, colour: '#2f7d32', blurb: 'Small blocks of flats in green surroundings by Tocil Wood.' },
  { id: 'claycroft', name: 'Claycroft', match: /^Claycroft/, door: 'Claycroft 3', area: 'Central campus', rooms: 679, bath: 'shared', bed: 'single', size: 10, colour: '#b5651d', blurb: 'Courtyard blocks on the edge of campus, the closest hall to Cannon Park and Tesco.' },
  { id: 'cryfieldstandard', name: 'Cryfield Standard', match: /^Cryfield [1-3]$/, door: 'Cryfield 1', area: 'Cryfield Village', rooms: 253, bath: 'shared', bed: 'single', size: 8.7, colour: '#c0392b', blurb: 'The older red-brick Cryfield blocks, with a social space in each one.' },
  { id: 'cryfieldvillage', name: 'Cryfield Village', match: /^Cryfield ([4-9]|1\d)$/, door: 'Cryfield 5', area: 'Cryfield Village', rooms: null, bath: 'ensuite', bed: 'small double', size: 12, colour: '#d81b60', blurb: 'The newer Cryfield townhouses, apartments and postgraduate studios, sharing Cryfield Village Hall with its cinema and music room.' },
  { id: 'heronbank', name: 'Heronbank', match: /^Heronbank/, door: 'Heronbank', area: 'Lakeside Village', rooms: 701, bath: 'ensuite', bed: 'single', size: 15, colour: '#00838f', blurb: 'En suite rooms around courtyard gardens, a short walk from the Sports and Wellness Hub.' },
  { id: 'lakeside', name: 'Lakeside', match: /^Lakeside/, door: 'Lakeside', area: 'Lakeside Village', rooms: 596, bath: 'ensuite', bed: 'small double', size: 16.3, colour: '#1976d2', blurb: 'Large en suite rooms by the water, with a shared Residence Hub.' },
  { id: 'sherbourne', name: 'Sherbourne', match: /^Sherbourne/, door: 'Sherbourne 1', area: 'Lakeside Village', rooms: 794, bath: 'ensuite', bed: 'single', size: 13.2, colour: '#c2185b', blurb: "Warwick's largest en suite hall, near the Business School." },
  { id: 'westwoodensuite', name: 'Westwood En Suite', match: /^Arden$/, door: 'Arden', area: 'Westwood', rooms: 120, bath: 'ensuite', bed: 'small double', size: 14, colour: '#6d4c41', blurb: 'The Arden building: en suite rooms, big community kitchens and a cinema room.' },
  { id: 'westwood', name: 'Westwood', match: /^(Gosford|Emscote|Dunmore|Compton|Bericote|Hampton|Loxley|Knightcote)$/, door: 'Hampton', area: 'Westwood', rooms: null, bath: 'shared', bed: 'single', size: 9, colour: '#8d6e63', blurb: 'Postgraduate rooms with shared bathrooms on the Westwood side of campus.' }
];

/**
 * Things to eat and drink.
 *   energy: energy restored;  boost: seconds of faster walking;  icon: emoji for the menus
 */
export const FOOD = {
  americano: { name: 'Americano', icon: '☕', price: 6, energy: 10, boost: 45 },
  latte: { name: 'Latte', icon: '☕', price: 8, energy: 16, boost: 45 },
  hotchoc: { name: 'Hot chocolate', icon: '🍫', price: 8, energy: 22 },
  croissant: { name: 'Butter croissant', icon: '🥐', price: 6, energy: 18 },
  baguette: { name: 'Ham and cheese baguette', icon: '🥖', price: 12, energy: 42 },
  sandwich: { name: 'Egg sandwich', icon: '🥪', price: 9, energy: 32 },
  wrap: { name: 'Falafel wrap', icon: '🌯', price: 12, energy: 44 },
  soup: { name: 'Tomato soup', icon: '🥣', price: 10, energy: 36 },
  cookie: { name: 'Chocolate cookie', icon: '🍪', price: 4, energy: 12 },
  salad: { name: 'Chicken salad box', icon: '🥗', price: 13, energy: 48 },
  oats: { name: 'Bag of oats', icon: '🌾', price: 3, energy: 4, geese: true },
  banana: { name: 'Banana', icon: '🍌', price: 2, energy: 9 },
  mealdeal: { name: 'Meal deal', icon: '🍱', price: 11, energy: 40 },
  energydrink: { name: 'Energy drink', icon: '⚡', price: 7, energy: 14, boost: 80 },
  toastie: { name: 'Cheese toastie', icon: '🧀', price: 9, energy: 34 },
  tea: { name: 'Pot of tea', icon: '🫖', price: 4, energy: 12 },
  cake: { name: 'Slice of cake', icon: '🍰', price: 7, energy: 24 },
  milktea: { name: 'Pearl milk tea', icon: '🧋', price: 9, energy: 22, boost: 40 },
  fruittea: { name: 'Fruit tea', icon: '🍹', price: 8, energy: 20 },
  jelly: { name: 'Jelly dessert', icon: '🍮', price: 8, energy: 24 },
  pizza: { name: 'Pizza', icon: '🍕', price: 15, energy: 60 },
  pasta: { name: 'Pasta', icon: '🍝', price: 14, energy: 55 }
};

/**
 * Shops you can walk into. sign: name of the shop's sign in piazza.js, which gives its real place.
 * theme: colours and fittings for interior.js.
 */
export const GAME_SHOPS = [
  { id: 'pret', sign: 'Pret A Manger', name: 'Pret A Manger', shift: true, menu: ['americano', 'latte', 'hotchoc', 'croissant', 'baguette', 'sandwich', 'wrap', 'soup', 'salad', 'cookie'],
    theme: { wall: 0xf1ebe2, floor: 0x8c6a4f, accent: 0x862633, counter: 0x3b2a24, light: 0xffe2b8, fridge: true, tables: 5 } },
  { id: 'coop', sign: 'Co-op', name: 'Co-op', menu: ['banana', 'mealdeal', 'sandwich', 'cookie', 'energydrink', 'oats'],
    theme: { wall: 0xf4f6f7, floor: 0xc9ccd0, accent: 0x00a1d6, counter: 0x37474f, light: 0xffffff, fridge: true, aisles: 3 } },
  { id: 'nero', sign: 'Caffè Nero', name: 'Caffè Nero', menu: ['americano', 'latte', 'hotchoc', 'croissant', 'cake', 'toastie'],
    theme: { wall: 0xd9c7a8, floor: 0x5b4030, accent: 0x0f2747, counter: 0x2d1f18, light: 0xffd6a0, tables: 5 } },
  { id: 'jidong', sign: 'Jidong', name: 'Jidong', menu: ['milktea', 'fruittea', 'jelly'],
    theme: { wall: 0xfaf3ea, floor: 0xb9a48c, accent: 0xe08a2e, counter: 0x6b4a2f, light: 0xfff0d8, tables: 4 } },
  { id: 'benugo', sign: 'Benugo Bar & Kitchen', name: 'Benugo', menu: ['pizza', 'pasta', 'salad', 'americano', 'cake'],
    theme: { wall: 0xe3ded5, floor: 0x6f5a46, accent: 0x1b1b1b, counter: 0x1f1f1f, light: 0xffdcae, tables: 6 } },
  // Curiositea is already modelled inside the campus itself, so you order at its real counter there.
  { id: 'curiositea', sign: 'Curiositea', name: 'Curiositea', outdoors: true, menu: ['tea', 'latte', 'hotchoc', 'toastie', 'cake'] }
];

/** Things for your bedroom, bought at the laptop on your desk. interior.js knows how to draw each id. */
export const FURNITURE = {
  rug: { name: 'Woven rug', icon: '🟥', price: 15 },
  plant: { name: 'Pot plant', icon: '🪴', price: 12 },
  poster: { name: 'Campus poster', icon: '🖼️', price: 10 },
  fairy: { name: 'Fairy lights', icon: '✨', price: 20 },
  lamp: { name: 'Floor lamp', icon: '💡', price: 25 },
  beanbag: { name: 'Beanbag', icon: '🫘', price: 30 },
  monitor: { name: 'Second monitor', icon: '🖥️', price: 45 },
  guitar: { name: 'Guitar', icon: '🎸', price: 50 },
  fridge: { name: 'Mini fridge', icon: '🧊', price: 60 },
  board: { name: 'Climbing hangboard', icon: '🧗', price: 70 },
  goose: { name: 'Giant toy goose', icon: '🪿', price: 100 }
};

/**
 * Lecture buildings and their question sets. Each question is
 * [question, [options], index of the correct option, one-line reason].
 */
export const LECTURES = [
  { id: 'zeeman', building: 'Zeeman Building', title: 'Foundations and algebra', q: [
    ['What is the greatest common divisor of 84 and 30?', ['2', '6', '12', '14'], 1, 'Euclid: 84 = 2·30 + 24, 30 = 24 + 6, 24 = 4·6, so gcd = 6.'],
    ['A relation is an equivalence relation when it is…', ['reflexive, symmetric and transitive', 'reflexive, antisymmetric and transitive', 'symmetric and transitive only', 'a bijection'], 0, 'Those three properties are the definition. With antisymmetry instead, it is a partial order.'],
    ['What is 7¹⁰⁰ mod 6?', ['0', '1', '5', '6'], 1, '7 ≡ 1 (mod 6), so 7¹⁰⁰ ≡ 1¹⁰⁰ = 1.'],
    ['How many elements does the symmetric group S₄ have?', ['4', '16', '24', '256'], 2, '|Sₙ| = n!, and 4! = 24.'],
    ['By Lagrange’s theorem, a subgroup of a group of order 12 cannot have order…', ['3', '4', '5', '6'], 2, 'The order of a subgroup divides the order of the group, and 5 does not divide 12.'],
    ['A square matrix A over ℝ is invertible exactly when…', ['det A = 0', 'det A ≠ 0', 'A is symmetric', 'A has a real eigenvalue'], 1, 'A is invertible if and only if its determinant is non-zero.'],
    ['f: X → Y is injective when…', ['f(a) = f(b) implies a = b', 'every y in Y equals f(x) for some x', 'a = b implies f(a) = f(b)', '|X| = |Y|'], 0, 'Distinct inputs give distinct outputs. The second option is surjectivity.'],
    ['V has dimension 5 and T: V → W has a kernel of dimension 2. What is the rank of T?', ['2', '3', '5', '7'], 1, 'Rank–nullity: rank + nullity = dim V, so the rank is 5 − 2 = 3.'] ] },
  { id: 'msb', building: 'Mathematical Sciences Building', title: 'Probability', q: [
    ['Two fair dice are rolled. What is the probability that the sum is 7?', ['1/12', '1/9', '1/6', '7/36'], 2, 'Six of the 36 equally likely outcomes sum to 7, and 6/36 = 1/6.'],
    ['If A and B are independent with P(A) = 1/2 and P(B) = 1/3, what is P(A ∪ B)?', ['5/6', '2/3', '1/6', '1/2'], 1, '1/2 + 1/3 − 1/6 = 2/3.'],
    ['X ~ Binomial(10, 0.3). What is E[X]?', ['0.3', '2.1', '3', '7'], 2, 'E[X] = np = 3. The variance is np(1 − p) = 2.1.'],
    ['How many times do you expect to roll a fair die until the first six, counting that roll?', ['3', '5', '6', '36'], 2, 'The count is geometric with p = 1/6, so its mean is 1/p = 6.'],
    ['Which always holds, even when X and Y are dependent (with finite means)?', ['E[XY] = E[X]E[Y]', 'E[X + Y] = E[X] + E[Y]', 'Var(X + Y) = Var(X) + Var(Y)', 'P(X = Y) = 0'], 1, 'Expectation is linear with no independence needed.'],
    ['How many ways are there to choose 3 people from 8?', ['24', '56', '336', '512'], 1, 'C(8, 3) = 8·7·6 / 3! = 56.'],
    ['A test has P(+|ill) = 0.9 and P(+|well) = 0.1, and P(ill) = 0.1. What is P(ill|+)?', ['0.09', '0.5', '0.81', '0.9'], 1, 'Bayes: 0.09 / (0.09 + 0.09) = 0.5.'],
    ['Var(3X + 2) equals…', ['3 Var(X)', '3 Var(X) + 2', '9 Var(X)', '9 Var(X) + 2'], 2, 'Var(aX + b) = a² Var(X).'] ] },
  { id: 'dcs', building: 'Department of Computer Science', title: 'Discrete structures and algorithms', q: [
    ['What is the worst-case number of comparisons made by binary search on n sorted items?', ['Θ(1)', 'Θ(log n)', 'Θ(n)', 'Θ(n log n)'], 1, 'Each comparison halves the remaining range.'],
    ['How many edges does a tree with 20 vertices have?', ['10', '19', '20', '190'], 1, 'A tree on n vertices has exactly n − 1 edges.'],
    ['p → q is logically equivalent to…', ['q → p', '¬p → ¬q', '¬q → ¬p', 'p ∧ ¬q'], 2, 'An implication is equivalent to its contrapositive.'],
    ['How many edges does the complete graph K₇ have?', ['7', '14', '21', '42'], 2, 'C(7, 2) = 21.'],
    ['A connected graph has an Eulerian circuit exactly when…', ['it is bipartite', 'every vertex has even degree', 'it has a Hamiltonian cycle', 'it has no cycles'], 1, 'Every visit to a vertex uses one edge in and one edge out.'],
    ['T(n) = 2T(n/2) + n with T(1) = 1 grows as…', ['Θ(n)', 'Θ(n log n)', 'Θ(n²)', 'Θ(log n)'], 1, 'There are about log₂ n levels, each costing n. Merge sort works this way.'],
    ['Which language is not regular?', ['strings with an even number of a’s', 'strings ending in ab', '{aⁿbⁿ : n ≥ 0}', '(ab)*'], 2, 'By the pumping lemma: a finite automaton cannot count unboundedly many a’s.'],
    ['How many subsets does a set with 6 elements have?', ['12', '36', '64', '720'], 2, 'Each element is in or out, giving 2⁶ = 64.'],
    ['In any simple graph, the sum of the vertex degrees is…', ['the number of edges', 'twice the number of edges', 'odd', 'the number of vertices squared'], 1, 'Handshaking lemma: each edge is counted once at each end.'] ] },
  { id: 'oculus', building: 'The Oculus', title: 'Analysis and calculus', q: [
    ['Which series converges?', ['Σ 1/n', 'Σ 1/n²', 'Σ 1/√n', 'Σ 1'], 1, 'Σ 1/nᵖ converges exactly when p > 1.'],
    ['What is the limit of (1 + 1/n)ⁿ as n → ∞?', ['1', '2', 'e', '∞'], 2, 'This limit is one definition of e.'],
    ['Which statement is true for real functions?', ['continuous implies differentiable', 'differentiable implies continuous', 'bounded implies continuous', 'continuous implies bounded on ℝ'], 1, '|x| is continuous but not differentiable at 0, so the first option fails.'],
    ['A sequence in ℝ converges if and only if it is…', ['bounded', 'monotone', 'Cauchy', 'positive'], 2, 'ℝ is complete, so the Cauchy sequences are exactly the convergent ones.'],
    ['What is the derivative of x·eˣ?', ['eˣ', 'x·eˣ', '(1 + x)·eˣ', 'x²·eˣ'], 2, 'Product rule: 1·eˣ + x·eˣ.'],
    ['What is the supremum of the open interval (0, 1)?', ['0', 'it has none', '1', 'the largest number below 1'], 2, '1 is the least upper bound, although it is not in the set.'],
    ['What is the integral of 1/x from 1 to e?', ['0', '1', 'e', 'e − 1'], 1, 'ln e − ln 1 = 1.'],
    ['f is continuous on [0, 1] with f(0) = −1 and f(1) = 2. Then f must…', ['be increasing', 'have a zero in (0, 1)', 'be differentiable', 'have exactly one zero'], 1, 'Intermediate value theorem. It guarantees a zero, but not only one.'] ] },
  { id: 'wbs', building: 'Warwick Business School', title: 'Interview brainteasers', q: [
    ['You roll a fair die and win its value in pounds. What is a fair price for one roll?', ['£3', '£3.50', '£4', '£6'], 1, '(1 + 2 + 3 + 4 + 5 + 6) / 6 = 3.5.'],
    ['You may roll the die a second time, but must then keep the second result. With best play, what is the game worth?', ['£3.50', '£4', '£4.25', '£4.50'], 2, 'Re-roll on 1, 2 or 3. That gives ½·5 + ½·3.5 = 4.25.'],
    ['What is 17 × 23?', ['381', '391', '401', '411'], 1, '20² − 3² = 391.'],
    ['Invest £100 at 5% a year, compounded annually. What is it worth after 2 years?', ['£110.00', '£110.25', '£110.50', '£112.00'], 1, '100 × 1.05² = 110.25.'],
    ['What is the angle between the clock hands at 3:15?', ['0°', '7.5°', '15°', '30°'], 1, 'The minute hand is at 90° and the hour hand at 97.5°.'],
    ['Flip a fair coin until you see a head. What is the expected number of flips?', ['1', '1.5', '2', '3'], 2, 'Geometric with p = 1/2, so the mean is 2.'],
    ['A stock falls 20% and then rises 20%. Overall it is…', ['unchanged', 'down 4%', 'up 4%', 'down 2%'], 1, '0.8 × 1.2 = 0.96.'],
    ['A knockout tournament has 64 players. How many matches are needed to find the winner?', ['32', '63', '64', '126'], 1, 'Each match knocks out exactly one player, and 63 must go.'] ] }
];

/** Golden eggs hidden around campus: place (map metres), and a clue for the notebook. */
export const EGGS = [
  { near: 'Piazza', clue: 'Where the big screen looks down on the steps.' },
  { near: 'Warwick University Library', clue: 'Quiet, please. Somewhere outside the shelves.' },
  { near: 'Sports and Wellness Hub', clue: 'Near the tallest indoor walls on campus.' },
  { near: 'The Marsh Observatory', clue: 'Where people come to look at the stars.' },
  { near: 'Senate House', clue: 'Close to where the decisions are made.' },
  { near: 'Rootes Pond', clue: 'By the pond behind Bluebell.' },
  { near: 'Lord Bhattacharyya Building', clue: 'Home of the engineers who build cars.' },
  { near: 'Tennis Centre', clue: 'Love, fifteen, thirty, forty. Over in Westwood.' },
  { near: 'Interdisciplinary Biomedical Research Building', clue: 'A long walk to Gibbet Hill.' },
  { near: 'Scarman House', clue: 'Where conference guests sleep.' }
];

/** Levels: experience needed and the title you get. */
export const LEVELS = [[0, 'Fresher'], [100, 'First-year'], [260, 'Second-year'], [500, 'Placement student'], [820, 'Finalist'], [1200, 'Graduate']];

/**
 * The story quests, done in order. done(s) reads the save; target(s) says where the marker goes:
 * a place id used by game.js ('home', 'shop:pret', 'lecture', 'hall', 'egg', 'climb', 'grad').
 */
export const QUESTS = [
  { id: 'movein', title: 'Move in', text: s => 'Walk to your hall and go in through the front door.', target: () => 'home', done: s => s.stats.home > 0, coins: 15, xp: 20 },
  { id: 'breakfast', title: 'Breakfast at Pret', text: s => 'Walk into Pret on the Piazza and buy something to eat or drink.', target: () => 'shop:pret', done: s => s.stats.pret > 0, coins: 10, xp: 20 },
  { id: 'coins', title: 'Loose change', text: s => `Pick up coins along the footpaths: ${Math.min(20, s.stats.coins)} of 20.`, target: () => null, done: s => s.stats.coins >= 20, coins: 10, xp: 20 },
  { id: 'lecture', title: 'First lecture', text: s => 'Get to the Zeeman Building and pass a lecture quiz.', target: () => 'lecture', done: s => s.stats.lectures > 0, coins: 20, xp: 30 },
  { id: 'shift', title: 'Part-time job', text: s => 'Work a shift at Pret and serve at least 4 customers.', target: () => 'shop:pret', done: s => s.stats.bestShift >= 4, coins: 15, xp: 30 },
  { id: 'room', title: 'Make it yours', text: s => `Buy things for your room at your desk: ${Math.min(3, s.owned.length)} of 3.`, target: () => 'home', done: s => s.owned.length >= 3, coins: 15, xp: 30 },
  { id: 'deliver', title: 'Special delivery', text: s => 'Pick up a parcel job at the Co-op and deliver it in time.', target: () => 'shop:coop', done: s => s.stats.deliveries > 0, coins: 20, xp: 30 },
  { id: 'favour', title: 'New faces', text: s => 'Talk to a student with a yellow mark over their head, and do them a favour.', target: () => 'student', done: s => s.stats.favours > 0, coins: 20, xp: 30 },
  { id: 'halls5', title: 'Meet the neighbours', text: s => `Visit other halls for passport stamps: ${Math.min(5, s.stamps.length)} of 5.`, target: () => 'hall', done: s => s.stamps.length >= 5, coins: 25, xp: 40 },
  { id: 'geese', title: 'Make peace with a goose', text: s => 'Buy oats at the Co-op, then feed a goose. They live by the lakes.', target: s => s.bag.oats ? 'goose' : 'shop:coop', done: s => s.stats.fed > 0, coins: 20, xp: 40 },
  { id: 'climb', title: 'Reach the top', text: s => 'Finish any route on the climbing wall in the Sports and Wellness Hub.', target: () => 'climb', done: s => s.stats.climbs > 0, coins: 30, xp: 50 },
  { id: 'eggs3', title: 'Golden eggs', text: s => `Find golden eggs using the clues in your notebook: ${Math.min(3, s.eggs.length)} of 3.`, target: () => null, done: s => s.eggs.length >= 3, coins: 40, xp: 50 },
  { id: 'halls14', title: 'Hall passport', text: s => `Collect a stamp from every hall: ${s.stamps.length} of 14.`, target: () => 'hall', done: s => s.stamps.length >= 14, coins: 80, xp: 100 },
  { id: 'xp', title: 'Finals', text: s => `Reach 1,200 experience: ${s.xp.toLocaleString('en-GB')} so far. Lectures, shifts and deliveries all count.`, target: () => 'lecture', done: s => s.xp >= 1200, coins: 50, xp: 0 },
  { id: 'grad', title: 'Graduation day', text: s => 'Walk to Warwick Arts Centre, where the real ceremonies are held.', target: () => 'grad', done: s => s.stats.grad > 0, coins: 100, xp: 0 }
];

/**
 * Students you can talk to. All of them are invented.
 *   at:    the door (kind:id in game.js) they stand near
 *   likes: things from FOOD they may ask you to fetch;  lost: what they tend to lose
 */
export const STUDENTS = [
  { id: 'priya', name: 'Priya', course: 'Mathematics', at: 'library:library', coat: 0x5a4fcf, hair: 0x1a1210, skin: 0xb07a52, likes: ['latte', 'cookie'], lost: 'calculator', hello: 'I have been in there since eight. Is it still today?' },
  { id: 'tom', name: 'Tom', course: 'Computer Science', at: 'lecture:dcs', coat: 0x2f8a5b, hair: 0x8c5a2f, skin: 0xf0c8a8, likes: ['energydrink', 'mealdeal'], lost: 'USB stick', hello: 'My code works. I have no idea why, so nobody touch it.' },
  { id: 'amara', name: 'Amara', course: 'Law', at: 'lecture:oculus', coat: 0xb23a48, hair: 0x120d0b, skin: 0x6b4530, likes: ['americano', 'salad'], lost: 'notebook', hello: 'I have a moot this afternoon and I am completely calm. Completely.' },
  { id: 'wei', name: 'Wei', course: 'Economics', at: 'lecture:wbs', coat: 0x1976d2, hair: 0x111111, skin: 0xe8bd94, likes: ['milktea', 'baguette'], lost: 'student card', hello: 'Internship applications are due soon. Ask me anything except how they are going.' },
  { id: 'ellie', name: 'Ellie', course: 'Theatre Studies', at: 'grad:grad', coat: 0xe0a030, hair: 0xb5562b, skin: 0xf3d0b5, likes: ['hotchoc', 'cake'], lost: 'script', hello: 'We open on Friday. We have half a set and a very large hat.' },
  { id: 'kofi', name: 'Kofi', course: 'Engineering', at: 'climb:climb', coat: 0x3a3d40, hair: 0x0f0c0b, skin: 0x5f3b27, likes: ['banana', 'wrap'], lost: 'chalk bag', hello: 'My forearms are finished. Best session all week.' },
  { id: 'sofia', name: 'Sofia', course: 'Life Sciences', at: 'hall:arthurvick', coat: 0x00838f, hair: 0x4a2b1a, skin: 0xd9a57e, likes: ['tea', 'sandwich'], lost: 'water bottle', hello: 'The geese have a system, you know. I am writing it down.' },
  { id: 'callum', name: 'Callum', course: 'History', at: 'hall:claycroft', coat: 0x7a4a26, hair: 0xc77b3b, skin: 0xf5d5bd, likes: ['soup', 'croissant'], lost: 'umbrella', hello: 'I walked to Tesco for milk and came back with everything but milk.' },
  { id: 'noor', name: 'Noor', course: 'Physics', at: 'hall:sherbourne', coat: 0xc2185b, hair: 0x2a1a14, skin: 0xc98f68, likes: ['fruittea', 'jelly'], lost: 'lab goggles', hello: 'If I leave now I will be late. If I run I will be late and tired.' },
  { id: 'jonas', name: 'Jonas', course: 'Statistics', at: 'hall:westwood', coat: 0x455a64, hair: 0xd8b26a, skin: 0xf0c8a8, likes: ['pasta', 'pizza'], lost: 'bike light', hello: 'It is a nice walk from here. That is what I tell myself every morning.' }
];

/** Puzzles students ask: [question, [options], index of the correct option, reason]. */
export const PUZZLES = [
  ['Knights always tell the truth and knaves always lie. A says: “B and I are both knaves.” What are they?', ['both knaves', 'A is a knave, B is a knight', 'A is a knight, B is a knave', 'both knights'], 1, 'A knight could not say it, so A is a knave. The claim is then false, so B is not a knave.'],
  ['5 machines make 5 widgets in 5 minutes. How long do 100 machines take to make 100 widgets?', ['1 minute', '5 minutes', '20 minutes', '100 minutes'], 1, 'Each machine makes one widget in 5 minutes, and they all work at once.'],
  ['A patch of lilies doubles in size every day and covers the lake on day 48. When did it cover half the lake?', ['day 12', 'day 24', 'day 47', 'day 46'], 2, 'It doubles overnight, so it was half the size one day earlier.'],
  ['How many people guarantee that two of them were born in the same month?', ['12', '13', '24', '367'], 1, 'Pigeonhole principle: 13 people into 12 months.'],
  ['A drawer holds 10 black and 10 blue socks. In the dark, how many must you take to be sure of a matching pair?', ['2', '3', '11', '12'], 1, 'With two colours, any three socks include two of the same colour.'],
  ['10 people all shake hands with each other exactly once. How many handshakes is that?', ['45', '50', '90', '100'], 0, 'Each handshake is a pair of people, and C(10, 2) = 45.'],
  ['How many squares of any size are there in a 3 by 3 grid?', ['9', '10', '13', '14'], 3, 'Nine 1 × 1, four 2 × 2 and one 3 × 3.'],
  ['A bat and a ball cost £1.10 together. The bat costs £1 more than the ball. What does the ball cost?', ['1p', '5p', '10p', '15p'], 1, 'If the ball is 5p then the bat is £1.05, and together they cost £1.10.']
];
