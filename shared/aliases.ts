/**
 * Spelling buddies: different ways of writing the SAME thing, matched automatically.
 *
 * Only spellings, nicknames and abbreviations of one thing belong here. Anything a group could fairly
 * argue about ("chips" vs "fries", plain "Ronaldo", which could be either one) stays out: those are
 * suggested on the phones and the room votes.
 *
 * Entries are written naturally; they go through the same clean-up as answers (case, spaces, accents
 * and punctuation are ignored), so "Gol Gappay" also covers "golgappay" and "gol-gappay".
 */
const FAMILIES: string[][] = [
  // Pakistani food and drink (Roman Urdu spellings vary a lot)
  ['chai', 'chaye', 'chae', 'chaay', 'chaai', 'chay'],
  ['doodh patti', 'dudh patti', 'doodh pati', 'dudh pati'],
  ['biryani', 'biriyani', 'biryaani', 'briyani', 'biriani', 'beryani'],
  ['nihari', 'nehari', 'nahari'],
  ['haleem', 'halim'],
  ['samosa', 'samosay', 'samose', 'samosas', 'samoosa'],
  ['pakora', 'pakoray', 'pakore', 'pakoras', 'pakoda'],
  ['jalebi', 'jalaibi', 'jilebi', 'jalebis', 'jilapi'],
  ['gol gappay', 'gol gappe', 'golgappa', 'gol gappa', 'pani puri', 'panipuri'],
  ['paratha', 'parontha', 'prata', 'parata', 'parathay', 'parathas'],
  ['chapati', 'chapatti', 'chappati', 'chapatis'],
  ['naan', 'nan bread', 'naan bread'],
  ['kebab', 'kabab', 'kebap', 'kabob', 'kebabs', 'kababs'],
  ['seekh kebab', 'seekh kabab', 'sheekh kebab', 'seekh kabob'],
  ['karahi', 'karai', 'kadai', 'kadhai', 'karhai'],
  ['lassi', 'lassy'],
  ['kulfi', 'qulfi'],
  ['halwa', 'halva', 'halwah'],
  ['daal', 'dal', 'dhal'],
  ['chana', 'channa', 'chanay', 'chole', 'chhole'],
  ['aloo', 'alu'],
  ['keema', 'qeema', 'kima'],
  ['korma', 'qorma'],
  ['pulao', 'pulav', 'pilau', 'pilaf'],
  ['sheer khurma', 'sheer qorma', 'sheer korma', 'sheerkhurma'],
  ['paye', 'paya', 'payay', 'siri paye'],
  ['rooh afza', 'roohafza', 'rooh afzah'],
  ['gulab jamun', 'gulab jaman', 'gulab jamuns'],
  ['rasmalai', 'ras malai'],
  ['laddu', 'ladoo', 'laddoo', 'ladoos', 'laddus'],
  ['barfi', 'burfi'],
  ['bun kebab', 'bun kabab', 'bun kebabs'],
  ['halwa puri', 'halwa poori', 'halwa puri breakfast'],
  ['sabzi', 'sabji', 'subzi'],
  ['bhindi', 'bhindi masala', 'bindi'],
  // Pakistani places
  ['rawalpindi', 'pindi'],
  ['islamabad', 'isloo'],
  ['peshawar', 'pishawar'],
  ['lahore', 'lahor'],
  ['karachi', 'karanchi'],
  // Football clubs
  ['manchester united', 'man united', 'man utd', 'man u', 'mufc'],
  ['manchester city', 'man city', 'mcfc'],
  ['tottenham', 'tottenham hotspur', 'spurs'],
  ['arsenal', 'the gunners', 'gunners'],
  ['liverpool', 'lfc'],
  ['chelsea', 'cfc'],
  ['barcelona', 'barca', 'fc barcelona', 'fcb'],
  ['real madrid', 'los blancos', 'rmcf'],
  ['atletico madrid', 'atletico', 'atleti'],
  ['bayern munich', 'bayern', 'fc bayern', 'bayern munchen'],
  ['borussia dortmund', 'dortmund', 'bvb'],
  ['paris saint germain', 'psg', 'paris sg', 'paris st germain'],
  ['juventus', 'juve'],
  ['inter milan', 'inter', 'internazionale'],
  ['ac milan', 'milan'],
  ['wolverhampton', 'wolves', 'wolverhampton wanderers'],
  ['newcastle', 'newcastle united', 'toon'],
  ['west ham', 'west ham united', 'the hammers'],
  ['crystal palace', 'palace'],
  ['napoli', 'ssc napoli'],
  ['as roma', 'roma'],
  ['lazio', 'ss lazio'],
  ['bayer leverkusen', 'leverkusen'],
  ['rb leipzig', 'leipzig'],
  ['schalke', 'schalke 04'],
  // Footballers (only names that can mean just one person)
  ['cristiano ronaldo', 'cr7', 'cristiano'],
  ['lionel messi', 'messi', 'leo messi'],
  ['kylian mbappe', 'mbappe'],
  ['erling haaland', 'haaland'],
  ['mohamed salah', 'mohammed salah', 'mo salah', 'salah'],
  ['kevin de bruyne', 'de bruyne', 'kdb'],
  ['zinedine zidane', 'zidane', 'zizou'],
  ['neymar', 'neymar jr', 'neymar junior'],
  ['ronaldinho', 'ronaldinho gaucho'],
  ['vinicius junior', 'vinicius', 'vini jr', 'vini'],
  ['jude bellingham', 'bellingham'],
  ['harry kane', 'kane'],
  ['robert lewandowski', 'lewandowski', 'lewa'],
  ['luka modric', 'modric'],
  ['andres iniesta', 'iniesta'],
  ['gianluigi buffon', 'buffon', 'gigi buffon'],
  ['manuel neuer', 'neuer'],
  ['iker casillas', 'casillas'],
  ['alisson becker', 'alisson'],
  ['didier drogba', 'drogba'],
  ['samuel etoo', 'etoo'],
  ['sadio mane', 'mane'],
  // Managers
  ['pep guardiola', 'guardiola', 'pep'],
  ['alex ferguson', 'sir alex ferguson', 'sir alex', 'fergie'],
  ['jurgen klopp', 'klopp'],
  ['jose mourinho', 'mourinho', 'the special one'],
  // Cricketers
  ['babar azam', 'babar'],
  ['shahid afridi', 'boom boom afridi', 'lala'],
  ['shaheen afridi', 'shaheen', 'shaheen shah afridi'],
  ['wasim akram', 'wasim'],
  ['shoaib akhtar', 'rawalpindi express'],
  ['mohammad rizwan', 'rizwan', 'muhammad rizwan'],
  ['inzamam', 'inzamam ul haq', 'inzi'],
  ['waqar younis', 'waqar'],
  // Brands
  ['mcdonalds', 'maccies', 'maccas', 'mcd', 'mickey ds'],
  ['kfc', 'kentucky fried chicken'],
  ['coca cola', 'coke', 'cocacola'],
  ['pepsi', 'pepsi cola'],
  // British vs American spellings
  ['doughnut', 'donut'],
  ['grey', 'gray'],
  ['yoghurt', 'yogurt', 'yogourt'],
  ['tv', 'television', 'telly'],
  ['aeroplane', 'airplane', 'plane'],
  ['pyjamas', 'pajamas', 'pjs'],
  ['moustache', 'mustache'],
  // Numbers
  ['0', 'zero'], ['1', 'one'], ['2', 'two'], ['3', 'three'], ['4', 'four'], ['5', 'five'],
  ['6', 'six'], ['7', 'seven'], ['8', 'eight'], ['9', 'nine'], ['10', 'ten'], ['11', 'eleven'],
  ['12', 'twelve'], ['100', 'hundred', 'one hundred'],
];

export const ALIAS_FAMILIES: readonly string[][] = FAMILIES;

/** Build "cleaned spelling -> cleaned first spelling" using the same clean-up as answers. */
export function buildAliasMap(clean: (s: string) => string): Map<string, string> {
  const map = new Map<string, string>();
  for (const family of FAMILIES) {
    const head = clean(family[0]);
    for (const spelling of family) {
      const key = clean(spelling);
      if (key !== head) map.set(key, head);
    }
  }
  return map;
}
