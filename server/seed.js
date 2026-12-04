'use strict';
// Starter content. Everything here is meant to be reviewed by the Tourism Office:
// - Coordinates are APPROXIMATE (2 decimal places, roughly ±1 km) and flagged coordsVerified:false.
// - Business listings are DRAFTS without contact details; they cannot be published until the
//   office records who verified them (enforced by the server).
// - Contact information is placeholder text until the office enters verified details.
// - Amharic text should be reviewed by a native editor before launch.

const t = (en, am = '') => ({ en, am });
const L = (en, am = []) => ({ en, am });

const destinations = [
  {
    slug: 'nech-sar-national-park', order: 1, category: 'wildlife', scene: 'savannah',
    name: t('Nech Sar National Park', 'ነጭ ሳር ብሔራዊ ፓርክ'),
    tagline: t('Golden plains between two lakes', 'በሁለት ሐይቆች መካከል ያለ ወርቃማ ሜዳ'),
    summary: t('Rolling savannah, groundwater forest and the "Bridge of God" isthmus, home to zebra, gazelle and hundreds of bird species.'),
    story: t('Nech Sar — "white grass" in Amharic — takes its name from the pale grasslands that glow in the late afternoon light. The park stretches across the land between Lake Abaya and Lake Chamo, joined in the middle by a narrow ridge locals call Egziabher Dildiy, the Bridge of God.\n\nDrive out across the plains and you may meet Burchell\'s zebra, Grant\'s gazelle, greater kudu and the tiny Guenther\'s dik-dik. The park is also known for the endangered Swayne\'s hartebeest, an antelope found only in Ethiopia. Along the shores and in the forest, birdwatchers find kingfishers, fish eagles, hornbills and pelicans.\n\nThe park is best explored with an official scout and a 4×4 vehicle. Tracks can close after heavy rain.'),
    highlights: L(['Savannah game drives', 'Birdwatching on the lakeshores', 'The Bridge of God viewpoint', 'Wildlife photography', 'Groundwater forest walks'], ['የዱር እንስሳት ጉብኝት', 'የወፎች ምልከታ', 'የእግዚአብሔር ድልድይ መመልከቻ', 'የዱር እንስሳት ፎቶግራፍ', 'የደን ጉዞ']),
    location: t('East of Arba Minch city, between Lake Abaya and Lake Chamo', 'ከአርባ ምንጭ ከተማ በስተምሥራቅ'),
    isExcursion: false, distance: 'Park entrance near the city', openingHours: 'Daylight hours — confirm at park headquarters', fees: 'Entrance and scout fees apply — confirm current rates with the park office',
    visitorInfo: t('Hire an official park scout at the entrance. A high-clearance 4×4 is strongly recommended. Bring water, sun protection and binoculars. Do not leave your vehicle near wildlife without your scout\'s guidance.'),
    lat: 5.93, lng: 37.65, coordsVerified: false, featured: true, status: 'published',
  },
  {
    slug: 'lake-chamo', order: 2, category: 'lakes', scene: 'lake',
    name: t('Lake Chamo', 'ጫሞ ሐይቅ'),
    tagline: t('Crocodiles, hippos and silver water', 'አዞዎች፣ ጉማሬዎችና ብሩህ ውሃ'),
    summary: t('A wide rift-valley lake famous for its giant Nile crocodiles, hippo pods, pelicans and traditional fishing boats.'),
    story: t('South of the Bridge of God lies Lake Chamo, its waters clear and blue-green against the mountains beyond. A boat trip here is one of southern Ethiopia\'s great wildlife encounters: hippos surface beside the boat, pelicans and cormorants crowd the shallows, and along the sandbanks lie some of the largest Nile crocodiles in Africa.\n\nThe lake is also a working landscape. Fishers bring in Nile perch and tilapia, and you can watch the catch arrive at the shore in the morning.'),
    highlights: L(['Boat excursions', 'Nile crocodiles and hippos', 'Pelicans, herons and fish eagles', 'Morning fishing traditions', 'Mountain-backed lake scenery'], ['የጀልባ ጉዞ', 'አዞዎችና ጉማሬዎች', 'የወፎች ምልከታ', 'የዓሣ ማጥመድ ባህል', 'የሐይቅ ገጽታ']),
    location: t('South-east of Arba Minch, inside Nech Sar National Park', 'በነጭ ሳር ብሔራዊ ፓርክ ውስጥ'),
    isExcursion: false, distance: 'Boat landing reached by road from the city', openingHours: 'Boat trips in daylight — mornings are calmest', fees: 'Boat hire and park fees — confirm current rates locally',
    visitorInfo: t('Book boats through licensed operators and always wear the life jacket provided. Never swim in the lake and keep hands inside the boat near crocodiles.'),
    lat: 5.85, lng: 37.56, coordsVerified: false, featured: true, status: 'published',
  },
  {
    slug: 'lake-abaya', order: 3, category: 'lakes', scene: 'lakeSunset',
    name: t('Lake Abaya', 'አባያ ሐይቅ'),
    tagline: t('The great copper-coloured lake', 'ታላቁ የመዳብ ቀለም ሐይቅ'),
    summary: t('The largest lake of the Ethiopian Rift Valley, its reddish waters turning to fire at sunset, with island and shoreline communities.'),
    story: t('Lake Abaya is the largest lake in Ethiopia\'s Rift Valley. Fine sediment gives its water a distinctive reddish-brown colour — and at sunset the whole lake can turn copper and gold.\n\nIts shores are lined with farms, fishing villages and small landing places where reed and wooden boats come and go. Several islands rise from the lake, home to communities with their own long histories.'),
    highlights: L(['Sunset photography', 'Panoramic lake views', 'Shoreline villages', 'Fishing activities', 'Rift Valley landscapes'], ['የፀሐይ መጥለቅ ፎቶግራፍ', 'የሐይቅ እይታ', 'የዳርቻ መንደሮች', 'የዓሣ ማጥመድ', 'የስምጥ ሸለቆ ገጽታ']),
    location: t('North and east of Arba Minch city', 'ከአርባ ምንጭ በስተሰሜንና ምሥራቅ'),
    isExcursion: false, distance: 'Northern shore close to the city', openingHours: 'Best visited late afternoon', fees: 'No general entrance fee for viewpoints; park fees apply inside Nech Sar',
    visitorInfo: t('Ask the Tourism Office or a licensed guide before visiting island communities, and always ask permission before photographing people.'),
    lat: 6.30, lng: 37.85, coordsVerified: false, featured: true, status: 'published',
  },
  {
    slug: 'forty-springs', order: 4, category: 'nature', scene: 'springs',
    name: t('Forty Springs', 'አርባ ምንጮች'),
    tagline: t('The springs that named a city', 'ለከተማዋ ስም የሰጡ ምንጮች'),
    summary: t('Freshwater springs bubbling up through shaded groundwater forest — the "forty springs" that gave Arba Minch its name.'),
    story: t('Arba Minch means "forty springs" in Amharic. At the foot of the escarpment below the city, clear water rises from dozens of springs into a cool, green groundwater forest of tall fig trees and lianas.\n\nIt is a place for slow walks: the sound of running water, troops of monkeys in the canopy, butterflies in the light gaps and birdsong all around. The springs also supply water to the city — a reminder of how closely Arba Minch is tied to its landscape.'),
    highlights: L(['Natural freshwater springs', 'Shaded forest walks', 'Monkeys and forest birds', 'Photography in green light', 'The origin of the city\'s name'], ['የተፈጥሮ ምንጮች', 'የደን የእግር ጉዞ', 'ጦጣዎችና የደን ወፎች', 'ፎቶግራፍ', 'የከተማዋ ስም መነሻ']),
    location: t('Below the escarpment, near the Nech Sar park headquarters', 'ከከተማዋ በታች፣ በፓርኩ ዋና መሥሪያ ቤት አቅራቢያ'),
    isExcursion: false, distance: 'A short drive from the city centre', openingHours: 'Daylight hours', fees: 'Confirm locally',
    visitorInfo: t('Wear shoes with good grip — paths can be wet. Please do not wash, swim or leave litter in the springs: they supply the city\'s drinking water.'),
    lat: 6.02, lng: 37.57, coordsVerified: false, featured: true, status: 'published',
  },
  {
    slug: 'dorze-village', order: 5, category: 'culture', scene: 'village',
    name: t('Dorze Village', 'የዶርዜ መንደር'),
    tagline: t('Highland weavers and beehive houses', 'የደጋ ሸማኔዎችና የቀፎ ቅርጽ ቤቶች'),
    summary: t('An excursion into the cool Gamo highlands to meet Dorze families, famous for towering bamboo houses and fine cotton weaving.'),
    story: t('High in the Gamo mountains above Arba Minch, the Dorze people build some of the most remarkable homes in Africa: tall, beehive-shaped houses woven from bamboo and roofed with enset leaves, with a front porch shaped like an elephant\'s face. When termites eat the base, a house can be lifted and moved — so some grow shorter over the years.\n\nThe Dorze are celebrated weavers. Watch cotton spun by hand and woven into bright shamma and gabi cloth on wooden looms, taste kocho bread made from enset, and share a cup of local coffee while looking out over the lakes far below.'),
    highlights: L(['Beehive-shaped bamboo houses', 'Hand-spinning and cotton weaving', 'Enset and kocho bread preparation', 'Highland market days', 'Views over the lakes'], ['የቀፎ ቅርጽ የቀርከሃ ቤቶች', 'ሽመና', 'የእንሰትና የቆጮ ዝግጅት', 'የገበያ ቀናት', 'የሐይቆች እይታ']),
    location: t('Gamo highlands, north of Arba Minch (excursion)', 'የጋሞ ደጋማ አካባቢ — ከከተማ ውጭ ጉዞ'),
    isExcursion: true, distance: 'Excursion of roughly 30 km by mountain road — about 1 hour each way', openingHours: 'Community visits by arrangement', fees: 'Community visit fee — arrange with a local guide',
    visitorInfo: t('Dorze is an excursion outside Arba Minch city, not a site within it. Go with a licensed local guide, dress warmly — the highlands are much cooler than the lakeshore — and ask before taking photos of people or homes.'),
    lat: 6.18, lng: 37.57, coordsVerified: false, featured: true, status: 'published',
  },
  {
    slug: 'crocodile-market', order: 6, category: 'wildlife', scene: 'crocodile',
    name: t('Crocodile Market', 'የአዞ ገበያ'),
    tagline: t('Where the giants of Lake Chamo gather', 'የጫሞ ግዙፍ አዞዎች የሚሰበሰቡበት'),
    summary: t('A shoreline on Lake Chamo where dozens of huge Nile crocodiles bask in the sun — reached only by boat.'),
    story: t('The "market" sells nothing: the name describes the crowd. On a stretch of Lake Chamo\'s shore, large numbers of Nile crocodiles haul out to bask, mouths open, some of them among the biggest in Africa.\n\nThe boat ride there passes hippo pods and wading birds, and on the way you may see fishers checking their nets.'),
    highlights: L(['Close views of basking crocodiles', 'Boat-based wildlife watching', 'Hippos and waterbirds on the way', 'Local fishing activities'], ['የአዞዎች እይታ', 'በጀልባ የዱር እንስሳት ምልከታ', 'ጉማሬዎችና ወፎች', 'የዓሣ ማጥመድ']),
    location: t('Northern shore of Lake Chamo, by boat', 'በጫሞ ሐይቅ ሰሜናዊ ዳርቻ — በጀልባ'),
    isExcursion: false, distance: 'Boat trip from the Lake Chamo landing', openingHours: 'Daylight; mornings recommended', fees: 'Included in boat hire — confirm with operator',
    visitorInfo: t('Viewing is from the boat only. Follow your boat captain\'s instructions and keep a safe distance from the animals.'),
    lat: 5.92, lng: 37.58, coordsVerified: false, featured: true, status: 'published',
  },
  {
    slug: 'arba-minch-viewpoints', order: 7, category: 'viewpoints', scene: 'viewpoint',
    name: t('Arba Minch Viewpoints', 'የአርባ ምንጭ የመመልከቻ ስፍራዎች'),
    tagline: t('Two lakes, one horizon', 'ሁለት ሐይቆች፣ አንድ አድማስ'),
    summary: t('Ridge-top terraces above the city with sweeping views over Lake Abaya, Lake Chamo and the forests of Nech Sar.'),
    story: t('Arba Minch sits on a series of ridges, and from the upper town the land falls away to reveal both lakes at once: the copper of Abaya to the north, the blue of Chamo to the south, and the green forest of Nech Sar between them.\n\nCome at sunrise for mist over the water, or at sunset when the sky and lakes turn gold.'),
    highlights: L(['Panoramic views of both lakes', 'Sunrise and sunset scenery', 'Photography opportunities', 'Green forest landscapes'], ['የሁለቱ ሐይቆች እይታ', 'የፀሐይ መውጫና መጥለቂያ', 'ፎቶግራፍ', 'አረንጓዴ ገጽታ']),
    location: t('Upper town (Shecha area) and ridge-top lodges', 'የላይኛው ከተማ (ሴቻ አካባቢ)'),
    isExcursion: false, distance: 'Within the city', openingHours: 'Any time — best at sunrise and sunset', fees: 'Free at public viewpoints',
    visitorInfo: t('Several hotels and lodges on the ridge have terraces open to visitors. Bring a jacket for early mornings.'),
    lat: 6.03, lng: 37.55, coordsVerified: false, featured: true, status: 'published',
  },
];

const culture = [
  ['gamo-heritage', 'Gamo heritage', 'የጋሞ ቅርስ', 'The Gamo People', 'የጋሞ ሕዝብ', 'mountains', 'The Gamo highlands rise steeply above Arba Minch. For generations, Gamo communities have governed themselves through open-air assemblies held at traditional meeting places, where elders and community members gather to debate, resolve disputes and make decisions together.'],
  ['dorze-life', 'Living tradition', 'ሕያው ባህል', 'Dorze Daily Life', 'የዶርዜ የዕለት ኑሮ', 'village', 'A Dorze homestead is a small world: the towering bamboo house, the enset garden that feeds the family, the loom under the eaves. Visitors are welcomed to see how the household works — and to taste the results.'],
  ['weaving', 'Craft', 'ዕደ ጥበብ', 'Woven by Hand', 'በእጅ የተሸመነ', 'weaving', 'Dorze weavers are known across Ethiopia. Cotton is spun by hand, then woven on wooden pit looms into shamma and gabi cloth with bright bordered patterns — a skill passed from parents to children.'],
  ['houses', 'Architecture', 'ኪነ ሕንፃ', 'Houses of Bamboo', 'የቀርከሃ ቤቶች', 'village', 'Tall, rounded and woven entirely from bamboo and enset leaves, Dorze houses can stand many metres high. A projecting porch, said to resemble an elephant\'s face, shelters the entrance.'],
  ['coffee-ceremony', 'Hospitality', 'እንግዳ ተቀባይነት', 'The Coffee Ceremony', 'የቡና ሥነ ሥርዓት', 'coffee', 'Green beans roasted over charcoal, the smoke wafted towards guests, coffee poured from a clay jebena in three rounds — the coffee ceremony is an invitation to slow down and talk.'],
  ['food', 'Taste', 'ጣዕም', 'Kocho, Fish & Highland Flavours', 'ቆጮ፣ ዓሣና የደጋ ጣዕም', 'food', 'Highland kitchens are built around enset — the "false banana" — fermented into kocho bread. Down by the lakes, fresh fish from Chamo and Abaya is grilled or served as a hearty soup.'],
  ['music-dance', 'Music & dance', 'ሙዚቃና ጭፈራ', 'Rhythms of the South', 'የደቡብ ዜማዎች', 'dance', 'Drums, lyres and call-and-response songs accompany weddings, harvests and holidays. Ask about evening cultural performances in town during your stay.'],
  ['festivals', 'Celebration', 'በዓል', 'Festivals & Gatherings', 'በዓላትና ስብሰባዎች', 'festival', 'Meskel in September is one of the most important celebrations in the Gamo highlands, when families return home, bonfires are lit and communities gather to dance and feast.'],
  ['crafts', 'Indigenous knowledge', 'ሀገር በቀል ዕውቀት', 'Knowledge of the Land', 'የምድሩ ዕውቀት', 'craft', 'Terraced highland farms, enset cultivation, bamboo building and the protection of sacred forests reflect deep local knowledge of how to live well in a mountain landscape.'],
].map(([slug, kicker, kickerAm, title, titleAm, scene, summary], i) => ({ slug, kicker: t(kicker, kickerAm), title: t(title, titleAm), scene, summary: t(summary), body: t(''), order: i + 1, status: 'published' }));

const experiences = [
  ['wildlife-safari', 'Wildlife Safari', 'የዱር እንስሳት ሳፋሪ', 'Game drives across the Nech Sar plains in search of zebra, gazelle, kudu and the rare Swayne\'s hartebeest.', 'Nech Sar National Park', 'Early morning and late afternoon', 'savannah'],
  ['boat-tours', 'Boat Tours', 'የጀልባ ጉብኝት', 'Glide across Lake Chamo past hippo pods to the famous Crocodile Market.', 'Lake Chamo', 'Mornings, when the lake is calm', 'boat'],
  ['cultural-tourism', 'Cultural Tourism', 'የባህል ቱሪዝም', 'Spend a day with Dorze families — weaving, cooking and coffee in the highlands.', 'Dorze, Gamo highlands (excursion)', 'All year; market days are lively', 'village'],
  ['mountain-nature', 'Mountain & Nature', 'ተራራና ተፈጥሮ', 'Hike forest trails, highland terraces and escarpment paths with views to both lakes.', 'Gamo highlands and Forty Springs forest', 'Drier months', 'mountains'],
  ['photography', 'Photography Tourism', 'የፎቶግራፍ ቱሪዝም', 'Golden-hour light over two lakes, wildlife portraits and vivid highland culture.', 'Viewpoints, lakes and highlands', 'Sunrise and sunset', 'viewpoint'],
  ['food-experiences', 'Traditional Food', 'ባህላዊ ምግብ', 'Taste kocho, fresh lake fish and coffee prepared the traditional way.', 'City restaurants and highland homes', 'Any day', 'food'],
  ['community-tourism', 'Community-Based Tourism', 'ማኅበረሰብ ተኮር ቱሪዝም', 'Travel with local guides so that your visit directly supports the communities you meet.', 'Across the Arba Minch area', 'All year', 'lake'],
  ['birdwatching', 'Birdwatching', 'የወፎች ምልከታ', 'Kingfishers, fish eagles, pelicans and hornbills on the lakeshores and in the groundwater forest.', 'Lakeshores, Nech Sar and Forty Springs', 'All year; many migrants arrive in the northern winter', 'birds'],
].map(([slug, title, titleAm, summary, where, bestTime, scene], i) => ({ slug, title: t(title, titleAm), summary: t(summary), where: t(where), bestTime: t(bestTime), scene, order: i + 1, status: 'published' }));

const events = [
  { title: t('Timket (Epiphany)', 'ጥምቀት'), type: 'Religious festival', startDate: '2027-01-19', endDate: '2027-01-20', dateNote: t('Follows the Ethiopian calendar — confirm local programme closer to the date'), location: t('Arba Minch city'), summary: t('Colourful processions carry the tabots (replicas of the Ark of the Covenant) to water, accompanied by singing, drumming and celebration through the streets.'), scene: 'festival', status: 'published' },
  { title: t('Meskel (Finding of the True Cross)', 'መስቀል'), type: 'Cultural celebration', startDate: '2027-09-27', endDate: '2027-09-28', dateNote: t('Eve celebrations (Demera) on the first day — exact date follows the Ethiopian calendar; to be confirmed by the office'), location: t('Arba Minch and the Gamo highlands'), summary: t('One of the biggest celebrations of the year in Gamo communities: bonfires, homecomings, dancing and feasting across the city and highlands.'), scene: 'festival', status: 'published' },
  { title: t('World Tourism Day celebration'), type: 'Tourism exhibition', startDate: '2027-09-27', endDate: '', dateNote: t('Programme to be announced by the office'), location: t('Arba Minch'), summary: t('Draft event — the office can complete details and publish when the programme is confirmed.'), scene: 'city', status: 'draft' },
];

const listings = [
  ['Paradise Lodge', 'Lodge & resort'],
  ['Haile Resort Arba Minch', 'Lodge & resort'],
  ["Swayne's Hotel", 'Hotel'],
  ['Dorze Lodge', 'Lodge & resort'],
].map(([name, type]) => ({ name, type, description: t('Draft from public travel sources. The office must confirm the business, its licence, address, contacts and services before publishing.'), address: '', phone: '', email: '', website: '', services: [], lat: null, lng: null, status: 'draft' }));

const guide = [
  ['getting-here', 'plane', 'How to Get to Arba Minch', 'ወደ አርባ ምንጭ እንዴት መድረስ ይቻላል', 'By air or by road from Addis Ababa.', ['By air: domestic flights connect Addis Ababa with Arba Minch Airport — check current schedules with the airline.', 'By road: roughly 500 km from Addis Ababa; allow a full day by car or long-distance bus.', 'Many visitors combine Arba Minch with a wider southern Ethiopia route.']],
  ['transport', 'bus', 'Getting Around', 'በከተማ ውስጥ መንቀሳቀስ', 'Bajaj, taxis and 4×4 hire.', ['Bajaj (three-wheel taxis) are the easiest way around town — agree the fare before you go.', 'Hire a 4×4 with driver for Nech Sar National Park and the highlands.', 'Boats on Lake Chamo should be booked through licensed operators.']],
  ['best-time', 'sun', 'Best Time to Visit', 'ለመጎብኘት ተስማሚ ጊዜ', 'Arba Minch is pleasant all year; the drier months are easiest for travel.', ['Drier months — roughly December to February — are best for game drives and road travel.', 'Rainy periods usually fall around March–May and again later in the year; park tracks may close.', 'The highlands (Dorze) are much cooler than the lakeshore year-round.']],
  ['accommodation', 'bed', 'Where to Stay', 'የት ማረፍ ይቻላል', 'From ridge-top lodges to central city hotels.', ['Ridge-top lodges offer views over both lakes.', 'City-centre hotels are close to restaurants and transport.', 'Book ahead around major festivals such as Meskel and Timket.', 'See the verified directory for listings approved by the office.']],
  ['food', 'food', 'Local Food to Try', 'ሊቀምሷቸው የሚገቡ ምግቦች', 'Lake fish, highland kocho and great coffee.', ['Fresh fish from Lake Chamo and Lake Abaya — fried, grilled or in soup.', 'Kocho bread from enset, a highland staple.', 'Injera with spicy wot and shiro.', 'Traditional coffee ceremony.']],
  ['safety', 'shield', 'Travel Safety Tips', 'የጉዞ ደኅንነት ምክሮች', 'Simple precautions for a smooth trip.', ['Never swim in the lakes — crocodiles and hippos are present.', 'Use official park scouts and licensed guides.', 'Carry water, sun protection and insect repellent; seek medical advice about malaria prevention.', 'Keep copies of your passport and travel insurance.']],
  ['etiquette', 'hands', 'Tourist Etiquette', 'የጎብኚዎች ሥነ ምግባር', 'Respect builds the warmest welcome.', ['Always ask before photographing people, homes or ceremonies.', 'Dress modestly, especially at churches and in villages.', 'Remove shoes when entering a home if your hosts do.', 'Buy crafts directly from makers and community cooperatives.']],
  ['visitor-info', 'info', 'Visitor Information', 'የጎብኚዎች መረጃ', 'Practical essentials.', ['Currency: Ethiopian birr (ETB). Cash is widely used; ATMs are available in town.', 'Languages: Amharic, Gamo and other local languages; English is spoken in hotels and by guides.', 'Ethiopia uses its own calendar and clock — confirm times in local and international format.', 'The Tourism Office can help with guides, permits and information.']],
].map(([slug, icon, title, titleAm, summary, points], i) => ({ slug, icon, title: t(title, titleAm), summary: t(summary), points: L(points), order: i + 1, status: 'published' }));

const itineraries = [
  { title: t('One-Day Arba Minch Experience', 'የአንድ ቀን የአርባ ምንጭ ተሞክሮ'), days: 1, kind: 'suggested', summary: t('Lakes, crocodiles and a sunset you will not forget.'),
    plan: L(['Morning: boat trip on Lake Chamo to the Crocodile Market.', 'Midday: lunch with fresh lake fish in town.', 'Afternoon: walk in the Forty Springs forest.', 'Evening: sunset over both lakes from a ridge-top viewpoint.']), order: 1, status: 'published' },
  { title: t('Two-Day Nature & Culture', 'የሁለት ቀን ተፈጥሮና ባህል'), days: 2, kind: 'suggested', summary: t('Wildlife on day one, highland culture on day two.'),
    plan: L(['Day 1: early game drive in Nech Sar National Park and the Bridge of God.', 'Afternoon boat trip on Lake Chamo.', 'Sunset at an Arba Minch viewpoint.', 'Day 2: excursion to Dorze village in the Gamo highlands.', 'Weaving demonstration, kocho tasting and coffee ceremony.', 'Return to Arba Minch for dinner.']), order: 2, status: 'published' },
  { title: t('Three-Day Complete Experience', 'የሦስት ቀን ሙሉ ተሞክሮ'), days: 3, kind: 'suggested', summary: t('The full picture — wildlife, lakes, forests and the highlands.'),
    plan: L(['Day 1: arrive, Forty Springs forest walk, sunset viewpoint.', 'Day 2: full day in Nech Sar National Park with a Lake Chamo boat trip.', 'Day 3: morning in Dorze, afternoon on the shores of Lake Abaya for sunset photography.']), order: 3, status: 'published' },
];

const gallery = [
  ['Morning light on Lake Chamo', 'Lakes & landscapes', 'lake', 'wide'],
  ['Lake Abaya at sunset', 'Lakes & landscapes', 'lakeSunset', 'tall'],
  ['Plains of Nech Sar', 'Wildlife', 'savannah', 'square'],
  ['Nile crocodile basking', 'Wildlife', 'crocodile', 'wide'],
  ['Pelicans on the shore', 'Wildlife', 'birds', 'square'],
  ['Gamo highland ridges', 'Mountains', 'mountains', 'tall'],
  ['Dorze beehive house', 'Traditional houses', 'village', 'tall'],
  ['Shamma weaving patterns', 'Cultural clothing', 'weaving', 'square'],
  ['Meskel bonfire', 'Festivals', 'festival', 'wide'],
  ['Kocho and coffee', 'Traditional food', 'food', 'square'],
  ['Coffee ceremony', 'Community life', 'coffee', 'square'],
  ['Evening dance', 'Community life', 'dance', 'tall'],
].map(([caption, category, scene, shape], i) => ({ caption: t(caption), category, scene, shape, mediaType: 'photo', credit: 'Placeholder artwork — replace with office photography', order: i + 1, status: 'published' }));

const announcements = [
  { title: t('Launch of the official Arba Minch tourism platform', 'የአርባ ምንጭ ይፋዊ የቱሪዝም መድረክ ተጀመረ'), date: '2026-12-04', reference: '', status: 'draft',
    body: t('Draft announcement — the office can edit and publish this notice when the platform goes live.') },
];

function seed(store) {
  for (const [col, rows] of Object.entries({ destinations, culture, experiences, events, listings, guide, itineraries, gallery, announcements })) {
    for (const r of rows) store.insert(col, { ...r, createdBy: 'seed', updatedBy: 'seed' });
  }
  store.setSingle('homepage', {
    eyebrow: t('Discover Southern Ethiopia', 'ደቡብ ኢትዮጵያን ያግኙ'),
    headline: t('Where Nature, Culture & Adventure Meet', 'ተፈጥሮ፣ ባህልና ጀብዱ የሚገናኙበት'),
    lead: t('Discover the breathtaking beauty of Arba Minch — a destination of magnificent lakes, wildlife, ancient traditions, and unforgettable experiences.', 'የአርባ ምንጭን አስደናቂ ውበት ያግኙ — ድንቅ ሐይቆች፣ የዱር እንስሳት፣ ጥንታዊ ባህሎችና የማይረሱ ተሞክሮዎች መዳረሻ።'),
    ctaPrimary: t('Explore Destinations', 'መዳረሻዎችን ያስሱ'),
    ctaSecondary: t('Discover Our Culture', 'ባህላችንን ያግኙ'),
    heroImage: '/uploads/wm-dorze-hut-5.jpg', heroCredit: 'Photo: Richard Mortel from Riyadh, Saudi Arabia · CC BY 2.0 · Wikimedia Commons',
    introTitle: t('Forty springs. Two lakes. One unforgettable place.', 'አርባ ምንጮች። ሁለት ሐይቆች። አንድ የማይረሳ ቦታ።'),
    introText: t('Set on green ridges above the Great Rift Valley, Arba Minch looks out over Lake Abaya and Lake Chamo, the savannah of Nech Sar and the Gamo highlands beyond. Come for the wildlife and the water — stay for the warmth of the people.'),
  });
  store.setSingle('office', {
    officeName: t('Arba Minch City Culture and Tourism Office', 'የአርባ ምንጭ ከተማ ባህልና ቱሪዝም ጽሕፈት ቤት'),
    about: t('The Arba Minch City Culture and Tourism Office works to develop, promote and protect the cultural and natural heritage of Arba Minch, and to support a tourism sector that benefits local communities. [Draft wording — replace with the office\'s approved description.]'),
    vision: t('[Draft] To see Arba Minch recognised as one of Africa\'s leading destinations for nature, culture and community-based tourism.'),
    mission: t('[Draft] To promote Arba Minch locally and internationally, preserve and celebrate its cultural heritage, support quality tourism services and ensure that tourism benefits the people of the city and its surroundings.'),
    objectives: L(['Increase domestic and international visitor numbers', 'Improve the quality and standards of tourism services', 'Develop new community-based tourism products', 'Strengthen partnerships with the private sector and Nech Sar National Park']),
    preservation: L(['Documentation of Gamo and Dorze cultural heritage', 'Support for traditional weavers and craftspeople', 'Promotion of traditional music, dance and festivals', 'Protection of cultural and natural heritage sites']),
    promotion: L(['Digital and social-media promotion', 'Participation in national and international tourism exhibitions', 'Familiarisation trips for media and tour operators', 'Visitor information services']),
    address: t('Arba Minch, Gamo Zone, South Ethiopia Regional State, Ethiopia — exact office address to be confirmed'),
    phone: '+251 — to be confirmed', email: 'to be confirmed', hours: t('Monday–Friday — hours to be confirmed'),
    lat: null, lng: null, facebook: '', telegram: '', instagram: '', youtube: '', x: '',
    emergency: L(['Police: 991', 'Ambulance: 907', 'Fire: 939', 'Local hospital and police numbers: to be confirmed by the office']),
    contactVerified: false, aboutApproved: false,
  });
  require('./photos').applyPhotos(store);
}

module.exports = { seed };
