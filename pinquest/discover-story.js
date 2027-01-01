// PinQuest Discover. Facts are tied to a specific catalogue ID AND label.
(() => {
const {stories,sources,labels}={
 "sources": {
  "1": "https://www.leitrimhockey.ca/about-us/",
  "2": "https://ottawasting.com/Pages/1533/Constitution_and_Rules/",
  "5": "https://www.nhl.com/news/canadiens-byron-game-winning-goal-from-knees-324884508",
  "9": "https://www.basiclaw.gov.hk/en/basiclaw/chapter1.html?sid=1uu11D",
  "10": "https://www.juniortigersislandleague.com/news/detail?cHash=626292b60f2a99c566e698ebc3e66a59&tx_gminewsclient_detail%5Baction%5D=detail&tx_gminewsclient_detail%5Bcontroller%5D=News&tx_gminewsclient_detail%5BnewsId%5D=734",
  "13": "https://www.blackburnstingers.ca/about-us/welcome-to-bmha",
  "14": "https://www.blueshockey.ca/",
  "20": "https://www.oursportscentral.com/services/releases/amerks-perinton-youth-hockey-announce-launch-of-junior-amerks-organization/n-5606577",
  "21": "https://www.nydynamo.com/juniors-hockey",
  "22": "https://www.danburyhattricks.com/news/danbury-to-pay-tribute-to-trashers-on-alumni-night",
  "23": "https://ryhockey.com/about-roco/",
  "26": "https://www.plattsburghyouthhockey.com/program/plattsburgh-junior-cardinals/7817",
  "27": "https://www.danburyhattricks.com/news/hat-tricks-resiliency-sparked-2023-championship-ru",
  "30": "https://nationals.usahockey.com/news_article/show/773275",
  "34": "https://cumberlandminorhockey.ca/programs/dukes/",
  "35": "https://metcalfejets.ca/about-us/",
  "36": "https://cumberlandminorhockey.ca/programs/grads/",
  "38": "https://sfmha.ca/news_images/org_1905/files/SFMHA_Bylaws%202016.pdf#page=4",
  "40": "https://www.omha.net/news_article/show/1221722-ajax-pickering-and-ajax-pickering-amalgamate-into-ajax-pickering-mha",
  "45": "https://www.nhl.com/player/adam-clendening-8476431/bio",
  "46": "https://www.chunichi-icehockey.com/about/",
  "49": "https://highlandershockey.ca/Pages/1225/Our_History/",
  "56": "https://mbcougarshockey.ca/Articles/14666/Looking_Ahead_to_the_2026%E2%80%932027_Season/",
  "58": "https://www.hockeyeasternontario.ca/members/districts-associations/",
  "64": "https://silversevenhockey.net/ottawasilversevenhockeyclub/AboutUs",
  "67": "https://www.russellwarriors.ca/rep-b/",
  "68": "https://www.canada.ca/en/canadian-heritage/services/anniversaries-significance/2017.html",
  "69": "https://eastendstorm.ca/wp-content/uploads/sites/1626/2025/08/appendix_27_-_team_fees.pdf#page=1",
  "70": "https://www.kemptvillehockey.com/kemptvillehockey/KDMHA",
  "72": "https://www.victoriavillagehockey.ca/gthl",
  "75": "https://cdn-app.teamlinkt.com/media/association_data/18829/site_data/images/library/images/CRC_Constitution_2025-08.pdf#page=4",
  "78": "https://alliancehockey.com/Pages/1031/History_and_Structure/",
  "83": "https://mississippithunderkings.ca/Pages/1112/Who_We_Are/",
  "87": "https://www.hockeycanada.ca/en-ca/news/2018-19-bdp-warriors-win-good-deeds-cup",
  "88": "https://www.nhl.com/news/florida-panthers-toronto-maple-leafs-game-5-recap-344102992",
  "90": "https://www.easternontariocobras.com/easternontariocobras/AboutUs",
  "95": "https://www.adkhockey.com/history",
  "101": "https://www.cyha.org/about/about-us/25027",
  "102": "https://providencehockeyclub.com/capitals-youth/",
  "108": "https://southshorekings.com/about/",
  "111": "https://www.nhl.com/avalanche/news/avalanche-signs-calvin-de-haan",
  "113": "https://upperottawavalleyaces.com/Pages/1423/About_Us/",
  "115": "https://timminsminorhockey.com/Pages/1112/History/",
  "116": "https://georgianbayminorhockey.ca/Categories/1041/Articles/1192/GBMHA_Name_and_Colours/",
  "120": "https://museums.greatersudbury.ca/wp-content/themes/museums-spectraone/assets/files/IncoTriangleData/INCOTriangle-19941101.pdf#page=6",
  "121": "https://tyj.beijing.gov.cn/bjsports/ztzl/qsnty/rcap/11080135/2021090815521856395.pdf#page=25",
  "122": "https://www.oswegohockey.com/aboutus",
  "124": "https://www.chathamsportshalloffame.com/items-2/jones%2C-ryan",
  "125": "https://bulldogshockeyclub.org/",
  "131": "https://www.nhl.com/goldenknights/player/mitch-marner-8478483/stats",
  "132": "https://choosecornwall.ca/news-english/ontario-hockey-academy-reveals-expansion-plans/",
  "134": "https://kreezee.com/portail/ligue-elite-de-hockey-du-quebec/7456/montreal-meltdown",
  "136": "https://newhamburghockey.com/Public/Documents/NHHA%20Organization%20Documents/NHHA_Constitution_v0.05.pdf#page=3",
  "140": "https://atlantichockeyfederation.com/organizations/ct-oil-kings/",
  "141": "https://www.nyhockeyonline.com/utica-announces-new-team/",
  "142": "https://www.fultonyouthhockey.com/page/show/2853640-about-fulton-youth-hockey",
  "146": "https://youthhockeycenter.com/directory/mass-bay-chiefs/?yhc_state=massachusetts",
  "150": "https://www.valleyyouthhockey.com/about/about-us/85846",
  "204": "https://www.stittsvilleminorhockey.com/smharams/MissionStatement",
  "215": "https://whitbyhockey.com/Pages/2472/History/",
  "221": "https://brantfordminorhockey.com/Teams/5766/Articles/39384/Hard_Work_Pays_Off_%E2%80%93_U12_AA_99ers_Are_Gretzky_Champs_/",
  "223": "https://www.ottawajr67s.ca/wp-content/uploads/sites/3081/2022/03/minutes_jr67s_agm_2014_-_may_5_2014_v1_0.pdf#page=2",
  "224": "https://www.heominor.ca/system/files/Rules%20and%20Regulations2017-18.pdf#page=8",
  "225": "https://www.rocketshockeyclub.com/about/who-we-are/35478",
  "228": "https://www.nhl.com/news/logan-stanley-using-size-to-advantage-280634252",
  "230": "https://www.ottawavalleytitans.ca/alumni/",
  "234": "https://www.bellcapitalcup.ca/",
  "235": "https://southshorekings.com/alumni/",
  "240": "https://otonabeewolves.com/Pages/1014/Arenas/",
  "342": "https://www.bellcapitalcupstats.ca/en/stats/team_schedule.html?category=7622&season=3742&subSeason=4381&team=181527",
  "357": "https://www.bellcapitalcupstats.ca/en/stats/schedule.html?category=7270&season=3742&subSeason=4810",
  "361": "https://www.bellcapitalcupstats.ca/en/stats/team_schedule.html?category=8003&season=3742&subSeason=4810&team=196135",
  "392": "https://www.bellcapitalcupstats.ca/en/stats/sommaire.html?category=7271&game=1854537&season=3742&subSeason=4810",
  "433": "https://www.bellcapitalcupstats.ca/en/stats/schedule.html?season=3742&subSeason=5024",
  "435": "https://www.bellcapitalcupstats.ca/en/stats/schedule.html?season=3742&subSeason=5024",
  "439": "https://www.bellcapitalcupstats.ca/en/stats/boxscore.html%3Fseason%3D3742%26subSeason%3D4381%26category%3D7275%26game%3D1698228",
  "442": "https://www.bellcapitalcupstats.ca/en/stats/schedule.html?category=6560&season=3742&subSeason=5024",
  "443": "https://www.bellcapitalcupstats.ca/en/stats/schedule.html?category=7275&season=3742&subSeason=4810",
  "446": "https://www.bellcapitalcupstats.ca/en/stats/team_schedule.html?category=7270&season=3742&subSeason=4810&team=195847",
  "450": "https://www.bellcapitalcupstats.ca/en/stats/schedule.html?category=7273&season=3742&subSeason=4381",
  "501": "https://therinksociety.com/about/",
  "502": "https://highlandershockey.ca/Public/Documents/General/GREY_BRUCE_HIGHLANDERS_AAA_MINOR_HOCKEY_ASSOCIATION_CONSTITUTION_JUNE_2024_Final.pdf#page=1",
  "507": "https://georgianbayminorhockey.ca/Teams/1268/Articles/1827/Celebrating_the_Launch_of_the_Georgian_Bay_Islanders/",
  "515": "https://www.ogdensburgminorhockey.com/program/omha-hockey/865",
  "516": "https://archive.sdgcounties.ca/uploads/r/dundas-county-archives/1/3/f/13f5fa219f439c207a7deb87be1c88b557c4f3c1b077aae22c1cf82fc9a910e6/1987-04-01.pdf#page=14",
  "519": "https://silverstick.org/Tournaments/32173/Games/111895/",
  "553": "https://www.hebdorivenord.com/article/sports/les-ambassadeurs-1-m15-b-triomphent-au-tournoi-du-cll/",
  "558": "https://www.devilsyouth.com/page/show/533572-contact",
  "559": "https://complexethibaultgm.com/nos-locataires/hockey-sherbrooke/",
  "562": "https://silverstick.org/Tournaments/2948/Pages/3628/Who_has_Qualified_and_Status/",
  "563": "https://kartanbay.ca/",
  "601": "https://www.nhl.com/flyers/player/oliver-bonk-8484148/bio",
  "602": "https://www.nhl.com/utah/news/utah-hockey-club-signs-forward-owen-allard-to-entry-level-contract-release-10-25-24",
  "610": "https://silverstick.org/Pages/1629/Hockey_Hall_of_Fame",
  "650": "https://sensplex.ca/wp-content/uploads/2026/09/Rules-GOB-Blues.pdf#page=1",
  "652": "https://silverstick.org/Public/Documents/Haliburton/SILVER_STICK_Book_b_2017.pdf#page=2",
  "654": "https://www.noha-hockey.ca/2025-2026tocwinners",
  "cup": "https://www.bellcapitalcup.ca/counters/",
  "draft": "https://www.nhl.com/senators/news/two-67-s-forwards-headline-local-prospect-pool-for-2026-nhl-entry-draft",
  "site": "https://media.nhl.com/site/asset/public/ext/Draft%20Lottery%20Results/2008.pdf",
  "km": "https://kmha.ca/Pages/1103/KMHA_History/",
  "mark": "https://www.nhl.com/predators/news/mark-borowiecki-announces-retirement-344127140",
  "ryan": "https://www.nhl.com/news/boston-bruins-montreal-canadiens-game-recap-284650000",
  "202.1": "https://nepeanminorhockey.ca/Public/Documents/Minutes/NMHABoardMinutesAugust20251stDraft-1-1.pdf#page=2",
  "211.1": "https://www.bellcapitalcupstats.ca/en/stats/team_schedule.html?category=7274&season=3742&subSeason=4810&team=195917",
  "208.1": "https://www.bellcapitalcupstats.ca/en/stats/sommaire.html%3Fseason%3D3742%26subSeason%3D4810%26category%3D7274%26game%3D1854556",
  "41.7": "https://kihm6.wordpress.com/2009/09/20/austin-park/",
  "51.4": "https://www.innisfiltoday.ca/local-sports/ceremony-reveals-name-of-newly-created-ssmha-6619314",
  "118.2": "https://www.theeojhl.ca/mack-miller-named-2019-20-cchl2-sportsmanship-ability-award-winner/",
  "28.1": "https://lambtonjrsting.ca/Pages/1164/Organization_and_Mission_Statement/",
  "561.1": "https://www.bellcapitalcupstats.ca/en/stats/schedule.html?category=7269&season=3742&subSeason=4810",
  "can": "https://cdn.hockeycanada.ca/hockey-canada/Team-Canada/Men/Junior/2024/downloads/2024-can-njt-media-guide.pdf",
  "ref0": "https://www.bellcapitalcup.ca/wp-content/uploads/2026/12/U12-A9.pdf#page=1",
  "ref2": "https://my.200x85.com/tournaments/e3da7029-3552-4bb4-9735-27ae00d5d57e/teams/9c554c60-882a-471e-a742-b9badb37f51d",
  "ref6": "https://colonialshockey.org/home-page/club-history/",
  "ref11": "https://peterboroughhockey.com/Articles/31507/Liftlock_U11_ATOM_Tournament_2027_and_BEYOND_/",
  "ref13": "https://www.hockeyeasternontario.ca/about-us/",
  "ref5": "https://lcmhl.ca/lcmhl/WhatisDistrict4",
  "ref9": "https://sensplex.ca/tournaments/capital-blues-hockey-fest-presented-by-the-g-o-b-blues",
  "ref10": "https://www.canada.ca/en/canadian-heritage/services/flag-canada-description.html",
  "ref4": "https://icedogshockey.ca/casselmanembrunicedogs/Links",
  "ref3": "https://barrieaaazone.ca/Public/Documents/Administration/Policy%20Manuals/Barrie_AAA_Policy_Manual_-_34th_Edition_-_Mar_24_24.pdf#page=7",
  "ref7": "https://www.restonraiders.com/?org=site.restonraiders.com",
  "ref12": "https://www.stittsvilleminorhockey.com/smharams/MissionStatement",
  "ref8": "https://eastendstorm.ca/about-the-emha/",
  "ref14": "https://atlantichockeyfederation.com/rockets-hockey-club/",
  "ref1": "https://www.bellcapitalcup.ca/wp-content/uploads/2026/12/U10-AA9.pdf#page=1"
 },
 "stories": {
  "0": [
   [
    "Two sticks, two programs",
    "Follow the two sticks to the orange K. Kanata’s hockey story also starts with a pair. In 1979, Glen Cairn and March Township brought their players together under one association.",
    "km"
   ],
   [
    "The orange K",
    "Mark Borowiecki and Ryan Spooner represented the Kanata Blazers at the Bell Capital Cup. One would be drafted right here in Ottawa.",
    "cup draft site"
   ],
   [
    "Two become one",
    "In 1979, Glen Cairn and March Township merged their hockey programs to form the Kanata Minor Hockey Association.",
    "km"
   ],
   [
    "Mark Borowiecki",
    "The Bell Capital Cup lists the future NHL defenceman with the Blazers in 2002–03. In 2008, Ottawa hosted the NHL Draft.",
    "cup site mark"
   ],
   [
    "Hometown pick",
    "With the 139th pick, the Senators chose Borowiecki. He went on to play 375 games for his hometown team.",
    "draft mark"
   ],
   [
    "Ryan Spooner",
    "Spooner played for Kanata at the 2005 Bell Capital Cup. Eleven years later, he faced Carey Price in overtime in Montréal.",
    "cup ryan"
   ],
   [
    "Overtime winner",
    "Price was deep in his net. Spooner faked a shot and beat him with 1:40 left in overtime. Boston won 2–1.",
    "ryan"
   ],
   [
    "Oliver Bonk",
    "Bonk played U11 AA and U12 AA with Kanata before joining Ottawa Myers at U13 AAA. In his first NHL game, he scored a goal and added an assist for Philadelphia.",
    "can 601"
   ],
   [
    "Owen Allard",
    "Allard played U11 and U13 hockey with Kanata and U15 AAA with Ottawa Myers. Utah later signed him to a three-year entry-level contract.",
    "can 602"
   ]
  ],
  "1": [
   [
    "Ready for takeoff",
    "The outstretched wings frame the Leitrim name. Fold them away in your mind and you’re left with the sharp beak that takes centre stage on the Hawks’ side-view pin.",
    ""
   ],
   [
    "The Hawks",
    "Leitrim’s hockey community belongs to District 9, the Gloucester Hockey Association in Ottawa.",
    "1"
   ],
   [
    "Hawks meet Riverhawks",
    "Leitrim and Fulton met on New Year’s Eve 2026 at the Bell Capital Cup. The Hawks won their U11 House A game 4–2.",
    "442"
   ]
  ],
  "2": [
   [
    "Bytown hockey",
    "The Ottawa Sting run competitive A and AA teams in Ottawa’s Bytown district.",
    "2"
   ],
   [
    "One goal apart",
    "The Mass Bay Chiefs edged the Ottawa Sting 2–1 in a U11 A Bell Capital Cup game in Gatineau.",
    "446"
   ]
  ],
  "3": [
   [
    "A city inside a leaf",
    "Look behind the Raiders name. A skyline rises inside the red maple leaf while crossed sticks frame the city. At the bottom, the Bell Capital Cup gets a line of its own.",
    ""
   ],
   [
    "Six decades",
    "Nepean’s minor hockey association put a 60th anniversary logo on the agenda for the 2025–26 season.",
    "202.1"
   ],
   [
    "A one-goal game",
    "At the 2025 Bell Capital Cup, Nepean’s U13 AA Raiders kept the Carinthian Eagles off the scoresheet and won 1–0.",
    "211.1"
   ]
  ],
  "4": [
   [
    "Reading upside down",
    "The ram’s horns curl back towards its ears while STITTSVILLE stretches along the bottom. Cover that last line and see if you can still tell this team from the other Rams in the album.",
    ""
   ],
   [
    "The Rams",
    "Stittsville’s house league teams play as the Rams in the Lanark Carleton Minor Hockey League.",
    "204"
   ]
  ],
  "5": [
   [
    "A knight in a circle",
    "A plume curves around a gold helmet on this Ottawa West crest. One Golden Knight who came through the Cup, Paul Byron, would later win a playoff game from his knees.",
    "cup 5"
   ],
   [
    "Paul Byron",
    "Before playing for the Montréal Canadiens, Paul Byron skated for the Ottawa West Golden Knights at the 2001 Bell Capital Cup.",
    "cup"
   ],
   [
    "From his knees",
    "Knocked down on a playoff breakaway against Toronto, Byron still lifted the puck past Jack Campbell. That goal won Game 1 for Montréal.",
    "5"
   ]
  ],
  "9": [
   [
    "Two flags, one crossing",
    "Start at the point where the poles cross. Above it, stars fill one red field while a white flower fills the other. Look for tiny stars inside that flower, too.",
    "9"
   ],
   [
    "The bauhinia",
    "Hong Kong’s regional emblem features a bauhinia flower. Each of its five stamens ends in a star.",
    "9"
   ]
  ],
  "10": [
   [
    "A lion after dark",
    "On the dark Greater Bay pin the gold mane nearly disappears into the black centre. Read the outer ring from top to bottom to find both the Lions and their Hong Kong home.",
    ""
   ],
   [
    "Hong Kong to Ottawa",
    "The Greater Bay Lions prepared two teams, the 2014 and 2015 age groups, to represent Hong Kong at the Bell Capital Cup.",
    "10"
   ]
  ],
  "11": [
   [
    "A clear path to goal",
    "A single skater bears down on an empty net on this GIHA Korea badge. GIHA’s AA Blue squad scored 28 goals in seven games at the 2025 Bell Capital Cup.",
    "208.1"
   ]
  ],
  "13": [
   [
    "Blackburn hockey",
    "Blackburn’s association offers a path from introductory hockey to house league and competitive play in east Ottawa.",
    "13"
   ]
  ],
  "14": [
   [
    "The little leaf",
    "Look between BLUES and HOCKEY on the navy ring. A tiny maple leaf marks the gap. The pale blue shape in the middle is much harder to read than the name around it.",
    ""
   ]
  ],
  "15": [
   [
    "A hawk in profile",
    "The Leitrim hawk faces right. Its beak meets a stick standing almost straight up, and the striped handle drops below the HAWKS lettering.",
    ""
   ],
   [
    "The Hawks",
    "Leitrim’s hockey community belongs to District 9, the Gloucester Hockey Association in Ottawa.",
    "1"
   ],
   [
    "Hawks meet Riverhawks",
    "Leitrim and Fulton met on New Year’s Eve 2026 at the Bell Capital Cup. The Hawks won their U11 House A game 4–2.",
    "442"
   ]
  ],
  "16": [
   [
    "The long underline",
    "Follow the bottom stroke of Nepean’s opening N. It runs beneath almost the entire name, making a shelf just wide enough for RAIDERS.",
    ""
   ],
   [
    "Six decades",
    "Nepean’s minor hockey association put a 60th anniversary logo on the agenda for the 2025–26 season.",
    "202.1"
   ],
   [
    "A one-goal game",
    "At the 2025 Bell Capital Cup, Nepean’s U13 AA Raiders kept the Carinthian Eagles off the scoresheet and won 1–0.",
    "211.1"
   ]
  ],
  "17": [
   [
    "A name on the ice",
    "This slanted Myers script belongs to an Ottawa AAA program. Two players who reached it by different routes through Kanata were Oliver Bonk and Owen Allard.",
    "can 601 602"
   ],
   [
    "Eastern Ontario",
    "Hockey Eastern Ontario lists Ottawa Myers Automotive among its AAA associations, alongside the Eastern Ontario Wild.",
    "58"
   ],
   [
    "A busy third period",
    "Boston and Myers were scoreless after one period at the 2025 Bell Capital Cup. Three goals came in the third as Myers won 3–1.",
    "392"
   ],
   [
    "Oliver Bonk",
    "Bonk played U11 AA and U12 AA with Kanata before joining Ottawa Myers at U13 AAA. In his first NHL game, he scored a goal and added an assist for Philadelphia.",
    "can 601"
   ],
   [
    "Owen Allard",
    "Allard played U11 and U13 hockey with Kanata and U15 AAA with Ottawa Myers. Utah later signed him to a three-year entry-level contract.",
    "can 602"
   ]
  ],
  "18": [
   [
    "Inside the circle",
    "The words Carleton Place wrap around the crown like a second rim. In the nearby Thunder Kings name, it’s the last word that came from this town.",
    "83"
   ]
  ],
  "19": [
   [
    "A crown for the Cup",
    "The Carleton Place crown sits above a second title on this edition. Read past KINGS to find Bell Capital Cup and the year 2026 on the shield.",
    ""
   ],
   [
    "Two names in one",
    "The Mississippi Thunder Kings take their name from two local teams. Thunder comes from Almonte Pakenham and Kings from Carleton Place.",
    "83"
   ]
  ],
  "20": [
   [
    "A new partnership",
    "In 2020, the Rochester Americans and Perinton Youth Hockey announced a new youth organization, the Rochester Junior Americans.",
    "20"
   ]
  ],
  "21": [
   [
    "A letter on a sweater",
    "A small star sits against a lowercase d on the black Dynamo sweater. The white jersey in this series puts that same letter inside a shield.",
    ""
   ],
   [
    "Two New York rinks",
    "In 2025–26, NY Dynamo joined the USPHL with an NCDC team in Clifton Park and a Premier team in Plattsburgh.",
    "21"
   ]
  ],
  "22": [
   [
    "A banner season",
    "The Danbury Trashers won the United Hockey League’s Eastern Division in 2005–06. Years later, the Hat Tricks announced a banner in their honour.",
    "22"
   ]
  ],
  "23": [
   [
    "Joining forces",
    "The Rochester Coalition began when the Rochester Youth Hockey League teamed up with Village Sports and the Rochester Grizzlies.",
    "23"
   ]
  ],
  "24": [
   [
    "Hockey in Asia",
    "The Rink Society works with schools, clubs and federations in Thailand to bring more families into hockey.",
    "501"
   ]
  ],
  "25": [
   [
    "Logan Stanley",
    "Stanley played for Waterloo at the 2009 Bell Capital Cup. He was back in Wolves colours for the 2013–14 minor midget season.",
    "cup 228"
   ],
   [
    "First round",
    "In 2014, the Windsor Spitfires selected Stanley 12th overall in the OHL draft. He went on to play in the NHL for Winnipeg.",
    "228 cup"
   ]
  ],
  "26": [
   [
    "Campus connection",
    "Plattsburgh Youth Hockey and the Plattsburgh State Cardinals teamed up to create the Junior Cardinals program.",
    "26"
   ]
  ],
  "27": [
   [
    "Five lives",
    "Five times in the 2023 Commissioner’s Cup playoffs, Danbury faced elimination. Five times the Hat Tricks won.",
    "27"
   ],
   [
    "One last goal",
    "Michael Marchesan scored in overtime in Game 5 against Carolina to give Danbury its first FPHL championship.",
    "27"
   ]
  ],
  "28": [
   [
    "The AAA path",
    "The Sarnia-Lambton Jr. Sting play in ALLIANCE Hockey. Teams in eligible age groups can compete for an Ontario Hockey Federation title.",
    "28.1"
   ]
  ],
  "29": [
   [
    "Home ice",
    "The Wolves’ rink guide takes visiting teams to Otonabee Memorial Community Centre in Keene, southeast of Peterborough.",
    "240"
   ]
  ],
  "30": [
   [
    "The road sign to Ottawa",
    "The big red E sits over a destination and a season. Put this Bell Cup design beside the Express to Ottawa bus and the dates carry the trip from 2023–24 to 2026–27.",
    ""
   ],
   [
    "Before Westchester",
    "The team once went by the Snapple Express. When the program joined Brewster Ice Arena in New York, it became the Westchester Express.",
    "30"
   ]
  ],
  "31": [
   [
    "Home colours in miniature",
    "Orange and blue stripes ring the sleeves of this tiny white Blazers jersey. Look at the chest and you can pick out the same K that fills the crossed-sticks pin.",
    ""
   ],
   [
    "The orange K",
    "Mark Borowiecki and Ryan Spooner represented the Kanata Blazers at the Bell Capital Cup. One would be drafted right here in Ottawa.",
    "cup draft site"
   ],
   [
    "Two become one",
    "In 1979, Glen Cairn and March Township merged their hockey programs to form the Kanata Minor Hockey Association.",
    "km"
   ]
  ],
  "32": [
   [
    "From blade to boot",
    "On the Kanata skate, the club name runs across the boot just above the blade. The orange K has to squeeze into the space between the heel and the laces.",
    ""
   ],
   [
    "The orange K",
    "Mark Borowiecki and Ryan Spooner represented the Kanata Blazers at the Bell Capital Cup. One would be drafted right here in Ottawa.",
    "cup draft site"
   ],
   [
    "Two become one",
    "In 1979, Glen Cairn and March Township merged their hockey programs to form the Kanata Minor Hockey Association.",
    "km"
   ]
  ],
  "33": [
   [
    "One last goal in December",
    "Richmond and Metcalfe were still level when regulation ended on the last day of 2026. The Royals scored in overtime to take the Bell Capital Cup game 3–2.",
    "442"
   ]
  ],
  "34": [
   [
    "Who wears the crown?",
    "A crown tops the Cumberland name above two crossed sticks. In this association, the players wearing the Dukes crest are the ones skating in house league.",
    "34 36"
   ]
  ],
  "35": [
   [
    "Five communities, one M",
    "A large M fills the round Metcalfe crest. The Jets also bring players together from Greely, Vernon, Kenmore and Edwards, all behind that one initial.",
    "35 442"
   ],
   [
    "New Year’s Eve",
    "On December 31, 2026, Richmond and Metcalfe needed overtime at the Bell Capital Cup. The Royals edged the Jets 3–2.",
    "442"
   ]
  ],
  "36": [
   [
    "The other Cumberland crest",
    "Start with the crossed sticks. The Dukes use them too, but the blue centre gives this one away. Cumberland’s competitive teams wear the Jr. Grads name.",
    "34 36"
   ]
  ],
  "37": [
   [
    "A second game in the lobby",
    "A rink and a red maple leaf share the Bell Capital Cup badge. Away from the ice, players have another reason to meet their opponents. They can trade pins like this one.",
    "234"
   ],
   [
    "Off the ice",
    "Pin trading is a Bell Capital Cup tradition. The tournament also gives a Player of the Game trophy to each team after every game.",
    "234"
   ],
   [
    "The class of 2006",
    "Mitch Marner represented Whitby and Connor McDavid played for York Simcoe at the 2006 Bell Capital Cup.",
    "cup"
   ]
  ],
  "38": [
   [
    "Black, gold and white",
    "The Smiths Falls minor hockey rulebook calls for every team to use the Bears name and the same three colours.",
    "38"
   ]
  ],
  "39": [
   [
    "A division in small print",
    "Between the Cup logo and the red Ottawa banner are four small characters, U13 A. They narrow this 2022 souvenir down to one division of the tournament.",
    ""
   ],
   [
    "Off the ice",
    "Pin trading is a Bell Capital Cup tradition. The tournament also gives a Player of the Game trophy to each team after every game.",
    "234"
   ],
   [
    "The class of 2006",
    "Mitch Marner represented Whitby and Connor McDavid played for York Simcoe at the 2006 Bell Capital Cup.",
    "cup"
   ]
  ],
  "40": [
   [
    "Three become one",
    "Ajax Minor Hockey, Pickering Minor Hockey and the Ajax-Pickering Raiders joined forces to form a new AAA association.",
    "40"
   ]
  ],
  "41": [
   [
    "An anchor on the flag",
    "The Lakers shield carries an anchor over the Stars and Stripes. The first step towards a home rink in Skaneateles came when William Allyn offered to cover half its cost in 1969.",
    "41.7 443"
   ],
   [
    "At Walter Baker",
    "Prince Edward County faced the Skaneateles Lakers at Walter Baker in the Bell Capital Cup’s U13 A division. The Lakers won with a shutout.",
    "443"
   ]
  ],
  "42": [
   [
    "A puck under the star",
    "Two sticks meet behind a black puck on the Syracuse pin. The star cuts into the middle of the Nats lettering, a detail that survives on the net-shaped version, too.",
    ""
   ],
   [
    "A one-goal finish",
    "At the 2024 Bell Capital Cup, Syracuse faced the Lehigh Valley Phantoms in U13 AAA. One goal separated them at the final buzzer, 3–2 for Lehigh Valley.",
    "342"
   ]
  ],
  "43": [
   [
    "Round the anchor",
    "Trace the gold edge of this Lakers pin. The stripes bend into waves inside the circle, with the anchor holding the centre of the design still.",
    ""
   ],
   [
    "Home ice",
    "In 1969, former high school captain William Allyn offered to pay half the cost of a rink in Skaneateles. Allyn Arena was completed in 1971.",
    "41.7"
   ],
   [
    "At Walter Baker",
    "Prince Edward County faced the Skaneateles Lakers at Walter Baker in the Bell Capital Cup’s U13 A division. The Lakers won with a shutout.",
    "443"
   ]
  ],
  "44": [
   [
    "Rockets alumni",
    "The Rockets trace their history to 1970. The club lists Jeremy Roenick and Brian Mullen among its players who went on to professional hockey.",
    "225"
   ]
  ],
  "45": [
   [
    "Adam Clendening",
    "Future NHL defenceman Adam Clendening played for the Buffalo Regals at the 2003 Bell Capital Cup.",
    "cup 45"
   ]
  ],
  "46": [
   [
    "Nagoya, 1969",
    "Chunichi Ice Hockey Club began at the Osu skating rink in Nagoya. Its youth divisions span the early years through high school.",
    "46"
   ],
   [
    "Japan meets Ontario",
    "Chunichi and the Perth Lanark Wings met in the Bell Capital Cup’s U13 A division at the Nepean Sportsplex. Chunichi won 5–0.",
    "443"
   ]
  ],
  "47": [
   [
    "A silver border",
    "The bright ring around the Greater Bay lion makes the words HONG KONG easy to spot. Compare it with the cutout head and see which parts of the mane become the edge.",
    ""
   ],
   [
    "Hong Kong to Ottawa",
    "The Greater Bay Lions prepared two teams, the 2014 and 2015 age groups, to represent Hong Kong at the Bell Capital Cup.",
    "10"
   ]
  ],
  "48": [
   [
    "Four titles",
    "In 2013–14, the Ottawa Jr. 67’s won four league championships. Their minor midget team also made the OHL Cup semifinals.",
    "223"
   ]
  ],
  "49": [
   [
    "Grey Bruce roots",
    "The Grey Bruce Highlanders trace their beginnings to the 1995–96 season, when local organizers wanted players to have a chance to compete at the highest level.",
    "502 49"
   ]
  ],
  "50": [
   [
    "A number on the schedule",
    "Two digits fill this small shield. The Delhi Norwich 59ers appear on the 2026 Bell Capital Cup U12 A schedule opposite the GOB Blues at Nepean’s Yzerman Arena.",
    "ref0"
   ]
  ],
  "51": [
   [
    "A storm gathers",
    "Two blue curves spiral towards the middle. South Simcoe’s hockey program also brought two sides together when Bradford and Innisfil joined forces.",
    "51.4"
   ]
  ],
  "52": [
   [
    "The storm gets a face",
    "The South Simcoe swirl is small enough to fit on the mascot’s chest. Follow the stick from the furry player’s glove right down to the blade between the skates.",
    ""
   ],
   [
    "A new storm",
    "Bradford and Innisfil joined their minor hockey programs. Their mayors helped show off the new South Simcoe Storm jerseys.",
    "51.4"
   ]
  ],
  "53": [
   [
    "The flag below the script",
    "The Myers signature cuts across a two-tone circle. The small Canadian flag below it makes this version easy to pick out beside the red wordmark.",
    ""
   ],
   [
    "Eastern Ontario",
    "Hockey Eastern Ontario lists Ottawa Myers Automotive among its AAA associations, alongside the Eastern Ontario Wild.",
    "58"
   ],
   [
    "A busy third period",
    "Boston and Myers were scoreless after one period at the 2025 Bell Capital Cup. Three goals came in the third as Myers won 3–1.",
    "392"
   ]
  ],
  "54": [
   [
    "Reading the fine print",
    "MYERS takes up almost the entire red crest. Look above and below the script for the two words that complete the name, Ottawa Automotive.",
    ""
   ],
   [
    "Eastern Ontario",
    "Hockey Eastern Ontario lists Ottawa Myers Automotive among its AAA associations, alongside the Eastern Ontario Wild.",
    "58"
   ],
   [
    "A busy third period",
    "Boston and Myers were scoreless after one period at the 2025 Bell Capital Cup. Three goals came in the third as Myers won 3–1.",
    "392"
   ]
  ],
  "55": [
   [
    "Three communities",
    "CLL stands for Charlemagne, Le Gardeur and L’Assomption. The local U15 B Ambassadeurs 1 won their division at the tournament’s 50th edition.",
    "553"
   ]
  ],
  "56": [
   [
    "Moving to AA",
    "The Ontario Minor Hockey Association designated the Mount Brydges Cougars’ rep program AA starting in the 2026–27 season.",
    "56"
   ]
  ],
  "57": [
   [
    "At the Sportsplex",
    "Orillia’s U11 A Terriers faced the Stittsville Rams at the Bell Capital Cup. They played on Rink 2 at the Nepean Sportsplex.",
    "357"
   ]
  ],
  "58": [
   [
    "An age group in the leaves",
    "The Wild tucked U13 into the lower edge of a red and green crest. Behind that age group is a much larger territory spanning two eastern Ontario hockey districts.",
    "224"
   ]
  ],
  "59": [
   [
    "A goalie’s view",
    "The Wild logo sits in the mouth of the goal. A mask above the crossbar and a puck below the crest turn a team badge into a tiny goaltending scene.",
    ""
   ],
   [
    "Zone 5",
    "Hockey Eastern Ontario’s zone map places the Eastern Ontario Wild in Zone 5, including the Lower St. Lawrence and Lower Ottawa Valley districts.",
    "224"
   ]
  ],
  "60": [
   [
    "A crown above the water",
    "Blue water spreads below the Prince Edward County crown. At Walter Baker, the Kings ran into another team with water in its name, the Skaneateles Lakers.",
    "443"
   ]
  ],
  "61": [
   [
    "On NHL ice",
    "The Ottawa Sledge Hawks faced Rocket de Montréal in the Bell Capital Cup’s sledge division at Canadian Tire Centre, home of the Ottawa Senators.",
    "361 234"
   ]
  ],
  "62": [
   [
    "Two years in gold",
    "A single stick crosses the gold disc. Look up Gloucester in two consecutive Bell Capital Cup years, 2004 and 2005, and you’ll find Erik Gudbranson in both.",
    "cup"
   ],
   [
    "Three visits",
    "Will Bitten returned to the Bell Capital Cup with the Rangers three years in a row, from 2009 through 2011.",
    "cup"
   ]
  ],
  "63": [
   [
    "Three trips back",
    "A gold star sits behind the green Rangers name. One Gloucester player made three straight Cup appearances for the club. Will Bitten returned each year from 2009 through 2011.",
    "cup"
   ],
   [
    "Erik Gudbranson",
    "The Bell Capital Cup lists future NHL defenceman Erik Gudbranson with the Gloucester Rangers in 2004 and 2005.",
    "cup"
   ]
  ],
  "64": [
   [
    "Opening night",
    "The Ottawa Valley Silver Seven’s first league game came on October 2, 2007. Their Minor Peewee A Black team beat Cumberland 4–3.",
    "64"
   ],
   [
    "Jorian Donovan",
    "Donovan skated for West Carleton, the Silver Seven and the Ottawa Valley Titans before Ottawa picked him in the 2022 NHL Draft.",
    "can draft"
   ]
  ],
  "65": [
   [
    "A year between two blades",
    "The Avalanche name arches over a puck. Follow the crossed sticks down to the blades and you’ll find the year 2022 nestled between them.",
    ""
   ]
  ],
  "66": [
   [
    "Canada 150",
    "In 2017, communities across Canada celebrated 150 years since Confederation.",
    "68"
   ]
  ],
  "67": [
   [
    "Castor River",
    "The Castor River Canucks draw players from two minor hockey associations, Metcalfe and Russell.",
    "67"
   ]
  ],
  "68": [
   [
    "The Dukes in 2025",
    "Split the two numbers at the top corners of the rink and you get 20 and 25. Put them back together and you have the year of this Cumberland Dukes design.",
    ""
   ],
   [
    "One association",
    "In Cumberland, house league teams wear the Dukes name. Competitive teams from the same association skate as the Jr. Grads.",
    "34 36"
   ]
  ],
  "69": [
   [
    "The Rush crest",
    "The Orléans Rush crest brings hockey and Canada together with a stick, a puck and the outline of a maple leaf.",
    "69"
   ],
   [
    "A new name in the east",
    "For the 2025–26 season, Orléans and Gloucester-Centre merged. The Rush and Cougars families now share the Eastend Storm name.",
    "ref8"
   ]
  ],
  "70": [
   [
    "Kemptville hockey",
    "Kemptville’s minor hockey association is home to both the Royals and the Storm, its girls’ teams.",
    "70"
   ]
  ],
  "71": [
   [
    "A town inside a leaf",
    "The maple leaf frames the Metcalfe M with room for a skyline underneath. Compare that lower edge with the plain black circle on the round Jets badge.",
    ""
   ],
   [
    "Five communities",
    "The Jets’ association brings together players from Metcalfe, Greely, Vernon, Kenmore and Edwards.",
    "35"
   ],
   [
    "New Year’s Eve",
    "On December 31, 2026, Richmond and Metcalfe needed overtime at the Bell Capital Cup. The Royals edged the Jets 3–2.",
    "442"
   ]
  ],
  "72": [
   [
    "A name change",
    "Before they became the Victoria Village Mustangs, the club’s competitive teams were known as the Don Mills Mustangs.",
    "72"
   ]
  ],
  "73": [
   [
    "Gold in flight",
    "The wing on this Leitrim design cuts diagonally across a gold disc. Even with much of the bird hidden, the hooked beak still points the way.",
    ""
   ],
   [
    "The Hawks",
    "Leitrim’s hockey community belongs to District 9, the Gloucester Hockey Association in Ottawa.",
    "1"
   ],
   [
    "Hawks meet Riverhawks",
    "Leitrim and Fulton met on New Year’s Eve 2026 at the Bell Capital Cup. The Hawks won their U11 House A game 4–2.",
    "442"
   ]
  ],
  "74": [
   [
    "A season in the leaf",
    "Read across the two sides of the gold maple leaf. The year and the U11 mark tie this Hawks design to one age group in 2026.",
    ""
   ],
   [
    "The Hawks",
    "Leitrim’s hockey community belongs to District 9, the Gloucester Hockey Association in Ottawa.",
    "1"
   ],
   [
    "Hawks meet Riverhawks",
    "Leitrim and Fulton met on New Year’s Eve 2026 at the Bell Capital Cup. The Hawks won their U11 House A game 4–2.",
    "442"
   ]
  ],
  "75": [
   [
    "Rep B hockey",
    "The Crush oversee competitive B hockey for the city of Clarence-Rockland in eastern Ontario.",
    "75"
   ]
  ],
  "76": [
   [
    "A second name",
    "A tall plume gives this gold helmet its outline. Follow the curve down to the puck and you’ll find AAA beside a second name, the Cyclones.",
    ""
   ]
  ],
  "77": [
   [
    "A face in the shadows",
    "Start with the gold shield on the Crusaders pin. Follow its edge upwards and a dark visor emerges. The knight’s helmet is almost lost against the navy background.",
    ""
   ]
  ],
  "78": [
   [
    "A 1993 start",
    "ALLIANCE Hockey dates back to 1993. Its work includes developing both young players and the adults who volunteer in minor hockey.",
    "78"
   ]
  ],
  "79": [
   [
    "A season under the shield",
    "The Romans laid out 2026–2027 in a strip beneath their soldier. That little strip is the quickest way to separate this season’s pin from the classic figure.",
    ""
   ],
   [
    "A clean sheet",
    "The Osgoode Richmond Romans shut out the Peterborough Petes 4–0 in a U11 A game at the Bell Capital Cup.",
    "357"
   ]
  ],
  "80": [
   [
    "A leaf on the helmet",
    "The classic Romans soldier grips his stick with both hands. Look at the blade rising beside his helmet and then find the little red maple leaf above his eyes.",
    ""
   ],
   [
    "A clean sheet",
    "The Osgoode Richmond Romans shut out the Peterborough Petes 4–0 in a U11 A game at the Bell Capital Cup.",
    "357"
   ]
  ],
  "81": [
   [
    "One letter for Nepean",
    "A red N rests between two sticks on a white disc. The helmet and maple leaf have disappeared, but the little RAIDERS line still gives the team away.",
    ""
   ],
   [
    "Six decades",
    "Nepean’s minor hockey association put a 60th anniversary logo on the agenda for the 2025–26 season.",
    "202.1"
   ],
   [
    "A one-goal game",
    "At the 2025 Bell Capital Cup, Nepean’s U13 AA Raiders kept the Carinthian Eagles off the scoresheet and won 1–0.",
    "211.1"
   ]
  ],
  "82": [
   [
    "Counting to sixty",
    "The red N sits across a ribbon, splitting the anniversary dates between its two ends. Trace the rim to find the milestone they mark, sixty years of Nepean hockey.",
    ""
   ]
  ],
  "83": [
   [
    "A name in two halves",
    "Split Thunder Kings down the middle. The first half points to Almonte Pakenham and the second to Carleton Place. Both fit on the blue Mississippi shield.",
    "83"
   ]
  ],
  "84": [
   [
    "Before the Kings",
    "The lightning bolt cuts across the circular Almonte Pakenham badge. When its name travelled into a shared rep program, Thunder went with it and Carleton Place supplied Kings.",
    "83 433"
   ],
   [
    "A close finish",
    "Almonte Pakenham and Oswego met at Bob MacQuarrie Arena in U11 House C at the Bell Capital Cup. The Buccaneers won 3–2.",
    "433"
   ]
  ],
  "85": [
   [
    "The P before the Islanders",
    "The red P stands for Penetang. The Flames later joined Midland’s Centennials in a shared rep program with a new name, the Georgian Bay Islanders.",
    "507"
   ],
   [
    "Islanders origins",
    "The Midland Centennials and Penetang Flames brought their rep programs together to form the Georgian Bay Islanders.",
    "507"
   ]
  ],
  "86": [
   [
    "A sweater with two years",
    "The black and red Rams sweater gives each stick blade a different year. Read from left to right across the Bell Capital Cup lettering to get the 2026–27 season.",
    ""
   ]
  ],
  "87": [
   [
    "Off the ice",
    "After tornadoes struck the Ottawa area, the West Carleton Warriors raised more than $9,100 for local disaster relief and won the Good Deeds Cup.",
    "87"
   ],
   [
    "Jorian Donovan",
    "Donovan skated for West Carleton, the Silver Seven and the Ottawa Valley Titans before Ottawa picked him in the 2022 NHL Draft.",
    "can draft"
   ]
  ],
  "88": [
   [
    "Nick Cousins",
    "Cousins played for Quinte at the 2004 Bell Capital Cup. He later scored a series winner for Florida in the Stanley Cup Playoffs.",
    "cup 88"
   ],
   [
    "Overtime in Toronto",
    "At 15:32 of overtime in Game 5, Cousins gave Florida a 3–2 win and its first trip to the Eastern Conference Final since 1996.",
    "88"
   ],
   [
    "Owen Beck",
    "Beck played three seasons with Quinte, from U14 to U16 AAA. Montréal selected him 33rd overall in the 2022 NHL Draft.",
    "can"
   ]
  ],
  "89": [
   [
    "The slant of the Grads",
    "Read the blue GRADS letters from left to right. The type leans forward, with Cumberland just above it and Hockey tucked beneath the final letters.",
    ""
   ],
   [
    "One association",
    "In Cumberland, house league teams wear the Dukes name. Competitive teams from the same association skate as the Jr. Grads.",
    "34 36"
   ]
  ],
  "90": [
   [
    "District 3",
    "The Eastern Ontario Cobras represent District 3 in competitive hockey within Hockey Eastern Ontario.",
    "90"
   ]
  ],
  "91": [
   [
    "A storm in winter",
    "Snow falls around two evergreens on this Hurricanes pin. In the middle, the storm spins around a puck, with the sponsor’s name across the front and 2026 below.",
    ""
   ]
  ],
  "92": [
   [
    "Two dates on a shield",
    "The Boston Americans put 2014 at the top and 2025 at the bottom of a red and white striped shield. A pair of sticks frames the B between the two dates.",
    ""
   ]
  ],
  "93": [
   [
    "Changing jerseys",
    "Set the white Dynamo sweater beside the black one. Here the star and d sit on a dark shield, and narrow orange stripes run all the way around the sleeves.",
    ""
   ],
   [
    "Two New York rinks",
    "In 2025–26, NY Dynamo joined the USPHL with an NCDC team in Clifton Park and a Premier team in Plattsburgh.",
    "21"
   ]
  ],
  "94": [
   [
    "A goalie’s trip to Ottawa",
    "The goalie stretches across the crease while the puck below carries the season, 26/27. Up near the crossbar, the Ottawa and 9U AA markings finish the story of this trip.",
    ""
   ],
   [
    "On the Ottawa schedule",
    "The 2026 U10 AA schedule pairs Adirondack Thunder with South Simcoe Storm. The shorter Thunder name on this pin alone cannot confirm which club made it.",
    "ref1"
   ]
  ],
  "95": [
   [
    "A hometown on the boards",
    "The rink is small enough to hold in your palm, but the designer still found room for a hometown. Look below the faceoff circles for Glens Falls, NY.",
    ""
   ],
   [
    "Five at the Sensplex",
    "Adirondack beat the Ottawa Valley Silver Seven 5–1 in U11 AA at the 2025 Bell Capital Cup. The teams played on the Mattamy Homes rink.",
    "561.1"
   ]
  ],
  "96": [
   [
    "A beard like a bolt",
    "The Viking’s red beard points down towards THUNDER. Read the two sides of his helmet together to find the year 2026 and the Bell Cup name.",
    ""
   ],
   [
    "Five at the Sensplex",
    "Adirondack beat the Ottawa Valley Silver Seven 5–1 in U11 AA at the 2025 Bell Capital Cup. The teams played on the Mattamy Homes rink.",
    "561.1"
   ]
  ],
  "97": [
   [
    "Hanging in the rafters",
    "A pair of crossed sticks holds up what looks like a Thunder sweater. The 12U AA mark narrows the design to one age and level of play.",
    ""
   ],
   [
    "Five at the Sensplex",
    "Adirondack beat the Ottawa Valley Silver Seven 5–1 in U11 AA at the 2025 Bell Capital Cup. The teams played on the Mattamy Homes rink.",
    "561.1"
   ]
  ],
  "98": [
   [
    "Through the mesh",
    "Behind the Syracuse star is a little goal net. The 2016 AAA mark sits beside a Bell Capital Cup badge bearing the number 25.",
    ""
   ],
   [
    "A one-goal finish",
    "At the 2024 Bell Capital Cup, Syracuse faced the Lehigh Valley Phantoms in U13 AAA. One goal separated them at the final buzzer, 3–2 for Lehigh Valley.",
    "342"
   ]
  ],
  "99": [
   [
    "Two ends of a stick",
    "Look at the blades below the Nats star. One carries American stripes and the other a Canadian maple leaf. The Bell Capital Cup name sits between them.",
    ""
   ],
   [
    "A one-goal finish",
    "At the 2024 Bell Capital Cup, Syracuse faced the Lehigh Valley Phantoms in U13 AAA. One goal separated them at the final buzzer, 3–2 for Lehigh Valley.",
    "342"
   ]
  ],
  "100": [
   [
    "Silver Stick",
    "The International Silver Stick tournament lists the Saints from St. Clair Shores, Michigan, among the qualifiers for its 2016–17 Newmarket Finals.",
    "562"
   ]
  ],
  "101": [
   [
    "Camillus, 1971",
    "Camillus Youth Hockey Association formed in 1971 as a nonprofit to run a youth hockey program.",
    "101"
   ]
  ],
  "102": [
   [
    "Three programs",
    "The Providence Capitals, Providence Jr. Friars and North Stars came together under the Providence Hockey Club banner in Rhode Island.",
    "102"
   ]
  ],
  "103": [
   [
    "Skating out of the crest",
    "The Korean skater leans forward so far that the helmet and gloves break the outline of the badge. GIHA stretches across the space left behind.",
    ""
   ],
   [
    "Seven games",
    "GIHA Korea’s AA Blue team scored 28 goals in seven games at the 2025 Bell Capital Cup. That’s four goals per game.",
    "208.1"
   ]
  ],
  "104": [
   [
    "Centre ice in Korea",
    "The faceoff circle on this miniature rink holds the red and blue centre of the Korean flag. Look at the corners for the bars that complete the design.",
    ""
   ],
   [
    "Seven games",
    "GIHA Korea’s AA Blue team scored 28 goals in seven games at the 2025 Bell Capital Cup. That’s four goals per game.",
    "208.1"
   ]
  ],
  "105": [
   [
    "Beyond the circle",
    "On the Greater Bay cutout, the mane itself forms the pin’s edge. A narrow strip of lettering along the neck takes the place of the wide circular border.",
    ""
   ],
   [
    "Hong Kong to Ottawa",
    "The Greater Bay Lions prepared two teams, the 2014 and 2015 age groups, to represent Hong Kong at the Bell Capital Cup.",
    "10"
   ]
  ],
  "106": [
   [
    "Count the stars",
    "The white bauhinia curls around a red centre. Follow each of its five stamens to the tip and you’ll find a tiny star tucked into every petal.",
    "9"
   ]
  ],
  "107": [
   [
    "Glens Falls, 1975",
    "Adirondack Youth Hockey began as the Glens Falls Hockey Club. In 2021, New York State recognized its work growing girls’ hockey.",
    "95"
   ]
  ],
  "108": [
   [
    "Foxboro hockey",
    "The South Shore Kings skate out of Foxboro, Massachusetts. Their alumni list includes John Marino and Brett Berard.",
    "108 235"
   ]
  ],
  "109": [
   [
    "A trip to Ottawa",
    "The Carinthian Eagles beat Kanata 5–2 at the 2025 Bell Capital Cup. Their U13 AA game against Nepean came down to a single goal.",
    "211.1"
   ]
  ],
  "110": [
   [
    "An extra teammate",
    "Three figures celebrate above the crossed sticks. A moose joins the party on the right, just above the banner marking the Express trip to Ottawa in 2025–26.",
    ""
   ],
   [
    "Before Westchester",
    "The team once went by the Snapple Express. When the program joined Brewster Ice Arena in New York, it became the Westchester Express.",
    "30"
   ]
  ],
  "111": [
   [
    "Calvin de Haan",
    "The future NHL defenceman played for the Titans at the 2003 Bell Capital Cup. His NHL career took him past 600 regular-season games.",
    "cup 111 230"
   ],
   [
    "Jorian Donovan",
    "Donovan skated for West Carleton, the Silver Seven and the Ottawa Valley Titans before Ottawa picked him in the 2022 NHL Draft.",
    "can draft"
   ]
  ],
  "112": [
   [
    "Home ice",
    "The New Jersey Devils Youth Hockey Club is based at Codey Arena at South Mountain in West Orange, New Jersey.",
    "558"
   ]
  ],
  "113": [
   [
    "Valley hockey",
    "The Upper Ottawa Valley Aces oversee competitive AA hockey in District 5.",
    "113"
   ]
  ],
  "114": [
   [
    "A shield in three lines",
    "Cumberland at the top, GRADS across the middle and a small point underneath. The Jr. Grads fit their identity into a shield barely wider than the name.",
    ""
   ],
   [
    "One association",
    "In Cumberland, house league teams wear the Dukes name. Competitive teams from the same association skate as the Jr. Grads.",
    "34 36"
   ]
  ],
  "115": [
   [
    "Timmins hockey",
    "Hockey was already being played in Timmins in the early 1920s. The city’s minor hockey association incorporated in 1995.",
    "115"
   ]
  ],
  "116": [
   [
    "A local vote",
    "Members voted on the association’s new identity. The Islanders name honours the islands of Georgian Bay.",
    "116"
   ],
   [
    "Islanders origins",
    "The Midland Centennials and Penetang Flames brought their rep programs together to form the Georgian Bay Islanders.",
    "507"
   ]
  ],
  "117": [
   [
    "A familiar blue disc",
    "Compare the faded blue centre with Pin 14. The same two words circle it in white and the tiny leaf sits in the same place. These may be two records of the same design.",
    ""
   ]
  ],
  "118": [
   [
    "Captain’s award",
    "Perth captain Mack Miller won the league’s Sportsmanship and Ability award in 2019–20 after leading the Blue Wings through three straight 25-win seasons or better.",
    "118.2"
   ]
  ],
  "119": [
   [
    "Why Phoenix?",
    "An agreement with the city’s major junior club gave Hockey Sherbrooke teams the Phoenix name. Its school program uses a different name, the Harfangs.",
    "559"
   ]
  ],
  "120": [
   [
    "Copper Cliff, 1934",
    "Local residents worked with Inco to organize a hockey league for children in Copper Cliff. By 1994 the league had marked its 60th anniversary.",
    "120"
   ]
  ],
  "121": [
   [
    "Beijing hockey",
    "The Beijing Ice Hockey Association was established on May 28, 2012.",
    "121"
   ]
  ],
  "122": [
   [
    "Skating since 1964",
    "Oswego’s minor hockey association has taught local children to skate and play hockey since 1964.",
    "122"
   ],
   [
    "A close finish",
    "Almonte Pakenham and Oswego met at Bob MacQuarrie Arena in U11 House C at the Bell Capital Cup. The Buccaneers won 3–2.",
    "433"
   ]
  ],
  "123": [
   [
    "The season on the rim",
    "Tiny lettering under the d reads EST. 2024. Above it, the rim carries a longer date, 2024–2025, for the season on this New York Dynamo shield.",
    ""
   ],
   [
    "Two New York rinks",
    "In 2025–26, NY Dynamo joined the USPHL with an NCDC team in Clifton Park and a Premier team in Plattsburgh.",
    "21"
   ]
  ],
  "124": [
   [
    "Ryan Jones",
    "After playing AAA hockey for the Chatham-Kent Cyclones, Jones reached the NHL with Nashville and Edmonton.",
    "124"
   ],
   [
    "A hundred points",
    "Jones scored 54 goals and added 46 assists across 334 NHL games. That made exactly 100 points.",
    "124"
   ]
  ],
  "125": [
   [
    "Metro Detroit",
    "The Bulldogs Hockey Club is a nonprofit that works to grow youth hockey on the east side of Metro Detroit.",
    "125"
   ]
  ],
  "126": [
   [
    "Two teams in Ottawa",
    "Kazakhstan Select brought two age groups to the Bell Capital Cup, with AA teams for players born in 2013 and 2014.",
    "563"
   ]
  ],
  "127": [
   [
    "Three stars above the ice",
    "Three stars sit above a familiar piece of hockey equipment. Follow the last letter in caps down to the line below it and the lettering turns into a stick.",
    ""
   ]
  ],
  "128": [
   [
    "All aboard for Ottawa",
    "A player stands between an American flag and the front of a train. Follow the curve along the bottom and the 2023–24 Express announces its destination, Ottawa.",
    ""
   ],
   [
    "Before Westchester",
    "The team once went by the Snapple Express. When the program joined Brewster Ice Arena in New York, it became the Westchester Express.",
    "30"
   ]
  ],
  "129": [
   [
    "Under the Dome",
    "A small devil fills the middle of the round Ogdensburg pin. For local families, Sunday is usually the day to catch a home game at the Dome.",
    "515"
   ],
   [
    "Hockey Sundays",
    "In Ogdensburg, the minor hockey association usually schedules home games on Sundays at the Dome.",
    "515"
   ]
  ],
  "130": [
   [
    "Two towns vote",
    "In 1987, hockey families in Chesterville and Winchester voted to join forces. The proposed name for the new association was North Dundas.",
    "516"
   ]
  ],
  "131": [
   [
    "Whitby roots",
    "Organized hockey in Whitby began in 1943. In 2006, future Toronto Maple Leafs forward Mitch Marner played for the Wildcats at the Bell Capital Cup.",
    "215 cup 131"
   ],
   [
    "Seven seasons",
    "Matthew Poitras played for Whitby every season from U10 to U16 AAA. Boston picked him 54th overall in the 2022 NHL Draft.",
    "can"
   ]
  ],
  "132": [
   [
    "Hockey at school",
    "Ontario Hockey Academy opened in Cornwall in 2008. Its students have come from dozens of countries to combine school and hockey.",
    "132"
   ]
  ],
  "133": [
   [
    "Across the river",
    "The Remparts de Gatineau played the West-End Wolverines in Kanata in the U13 House A division of the Bell Capital Cup.",
    "433"
   ]
  ],
  "134": [
   [
    "A tournament evolves",
    "The tournament began in 1994 as Montréal Metro AAA. It also went by Coupe Mission before adopting the Meltdown name.",
    "134"
   ]
  ],
  "135": [
   [
    "Six goals",
    "Milton’s U10 AA Winterhawks scored six times against the Middlesex Islanders at the Bell Capital Cup. The final was 6–2.",
    "435"
   ]
  ],
  "136": [
   [
    "A winter charter",
    "The New Hamburg Hockey Association’s charter dates back to January 21, 1980.",
    "136"
   ]
  ],
  "137": [
   [
    "The anchor goes skating",
    "The anchor drops to the bottom of this Lakers disc. A skater takes its place in front of the American flag, with the letters of Skaneateles curling over one shoulder.",
    ""
   ],
   [
    "Home ice",
    "In 1969, former high school captain William Allyn offered to pay half the cost of a rink in Skaneateles. Allyn Arena was completed in 1971.",
    "41.7"
   ],
   [
    "At Walter Baker",
    "Prince Edward County faced the Skaneateles Lakers at Walter Baker in the Bell Capital Cup’s U13 A division. The Lakers won with a shutout.",
    "443"
   ]
  ],
  "138": [
   [
    "Hometown win",
    "Brantford’s U12 AA 99ers beat Cambridge 4–1 to win the 54th Wayne Gretzky International Hockey Tournament.",
    "221"
   ]
  ],
  "139": [
   [
    "Four in the third",
    "Kapuskasing led the Ottawa Sting 3–1 after two periods at the 2024 Bell Capital Cup. Four more goals made it a 7–2 win for the Icehawks.",
    "439"
   ]
  ],
  "140": [
   [
    "Across the border",
    "The Connecticut Oil Kings skate at Brewster Ice Arena in New York. Their full-ice mite program is affiliated with the Westchester Express.",
    "140"
   ]
  ],
  "141": [
   [
    "Utica joins forces",
    "The Mohawk Valley Youth Hockey Association partnered with the American Hockey League’s Utica Comets to launch the Junior Comets.",
    "141"
   ]
  ],
  "142": [
   [
    "Hawks meet Riverhawks",
    "Leitrim and Fulton met on New Year’s Eve 2026 at the Bell Capital Cup. The Hawks won their U11 House A game 4–2.",
    "442"
   ],
   [
    "Behind the rink",
    "Volunteers run Fulton Youth Hockey. From October through March they also operate the community centre, sharing ice with figure skaters.",
    "142"
   ]
  ],
  "143": [
   [
    "An early start in Ottawa",
    "The Perth Lanark sticks cross behind a blue crest. At the Nepean Sportsplex the Wings had an early appointment with the Syracuse Valley Eagles, an 8:15 a.m. faceoff on Rink 2.",
    "443 450"
   ],
   [
    "Japan meets Ontario",
    "Chunichi and the Perth Lanark Wings met in the Bell Capital Cup’s U13 A division at the Nepean Sportsplex. Chunichi won 5–0.",
    "443"
   ]
  ],
  "144": [
   [
    "The shot that stayed in the net",
    "The Rockets stretched a red goal frame around the 2025 Bell Cup name. The rocket climbs out of the top corner, leaving a trail that becomes the first letter of the club’s name.",
    ""
   ],
   [
    "Home ice",
    "The Atlantic Hockey Federation lists the Rockets Hockey Club at Bridgewater in New Jersey.",
    "ref14"
   ]
  ],
  "145": [
   [
    "A map with a clue",
    "The outline gives you New York. The flags give you the border. Zoom in on the round badge above 2026 and the tiny lettering around the fleur-de-lis reads Saints Hockey Club.",
    ""
   ]
  ],
  "146": [
   [
    "North Shore ice",
    "The Mass Bay Chiefs are based at the Mass Bay Hockey Center in Peabody, Massachusetts.",
    "146"
   ],
   [
    "One goal apart",
    "The Mass Bay Chiefs edged the Ottawa Sting 2–1 in a U11 A Bell Capital Cup game in Gatineau.",
    "446"
   ]
  ],
  "147": [
   [
    "Ottawa in miniature",
    "A red skyline rises above the ram. Look at the bottom edge for U13 T1 and a team number, details that narrow the 2026 Cup souvenir to a particular Rams squad.",
    ""
   ],
   [
    "The Rams",
    "Stittsville’s house league teams play as the Rams in the Lanark Carleton Minor Hockey League.",
    "204"
   ]
  ],
  "148": [
   [
    "Four letters on a leaf",
    "The blue leaf is filled with OMHA. The words wrapped around it locate these initials in Ogdensburg, across the border in New York.",
    ""
   ],
   [
    "Hockey Sundays",
    "In Ogdensburg, the minor hockey association usually schedules home games on Sundays at the Dome.",
    "515"
   ]
  ],
  "149": [
   [
    "A cover you can trade",
    "South Simcoe put a skater on a miniature NHL 27 cover. Look at the top corner for the Storm swirl that connects the game-style artwork to the club.",
    ""
   ],
   [
    "A new storm",
    "Bradford and Innisfil joined their minor hockey programs. Their mayors helped show off the new South Simcoe Storm jerseys.",
    "51.4"
   ]
  ],
  "150": [
   [
    "Two home rinks",
    "Valley Youth Hockey uses two rinks in New York, one in Syracuse and another at the Onondaga Nation Arena in Nedrow.",
    "150"
   ],
   [
    "An early start",
    "At 8:15 a.m. on Rink 2 at the Nepean Sportsplex, the Syracuse Valley Eagles faced Perth Lanark in U12 A. The Eagles won 3–0.",
    "450"
   ]
  ],
  "151": [
   [
    "A roster around a helmet",
    "Two rows of numbered pucks frame the Empire helmet. The 24–25 mark connects the design to a season when California’s Empire Hockey Club PWAA appeared in the Chicago World Invite field.",
    "ref2"
   ]
  ],
  "10000": [
   [
    "Between two trips",
    "Put the Express designs in order. This 2024–25 edition sits between the train bound for Ottawa in 2023–24 and the celebration with a moose in 2025–26.",
    ""
   ],
   [
    "Before Westchester",
    "The team once went by the Snapple Express. When the program joined Brewster Ice Arena in New York, it became the Westchester Express.",
    "30"
   ]
  ],
  "10001": [
   [
    "A bison at the rink",
    "The gold rink carries a Bisons emblem alongside the tournament name. Read the two years together and you can place this souvenir at the turn from 2026 to 2027.",
    ""
   ],
   [
    "Off the ice",
    "Pin trading is a Bell Capital Cup tradition. The tournament also gives a Player of the Game trophy to each team after every game.",
    "234"
   ],
   [
    "The class of 2006",
    "Mitch Marner represented Whitby and Connor McDavid played for York Simcoe at the 2006 Bell Capital Cup.",
    "cup"
   ]
  ],
  "10002": [
   [
    "Silver Stick",
    "Flint Ice Raiders Red appear on the International Silver Stick schedule for the Port Huron Regional in Michigan.",
    "519"
   ]
  ],
  "10003": [
   [
    "The first Silver Stick",
    "The first tournament took place in Richmond, Ontario, in 1958. The Ottawa Citizen donated a silver hockey stick for the occasion.",
    "652"
   ],
   [
    "Hall of Fame",
    "The original stick from the 1958 opening ceremonies has been on display at the Hockey Hall of Fame since 1982.",
    "610"
   ]
  ],
  "10004": [
   [
    "A date in the design",
    "The date 2024 gives this hockey design a place on a collector’s timeline. Matching its equipment and crest to a second copy could help put a team name to the year.",
    ""
   ]
  ],
  "10005": [
   [
    "Three clues on a stick",
    "Follow the shaft down the green S. First comes SHARK, then 77, then 1974. The two numbers share a design, but only the lower one is written as a four-digit year.",
    ""
   ]
  ],
  "10006": [
   [
    "Northern Ontario",
    "In 2025–26 the Porcupine Jr. Gold Kings won the Northern Ontario Hockey Association’s U15 A Tournament of Champions.",
    "654"
   ]
  ],
  "10007": [
   [
    "A puck for the Blazers",
    "Line up the Kanata pins and you can dress a player with the jersey and skate, then give them the crossed sticks. This round design supplies the last thing needed for a faceoff.",
    ""
   ],
   [
    "The orange K",
    "Mark Borowiecki and Ryan Spooner represented the Kanata Blazers at the Bell Capital Cup. One would be drafted right here in Ottawa.",
    "cup draft site"
   ],
   [
    "Two become one",
    "In 1979, Glen Cairn and March Township merged their hockey programs to form the Kanata Minor Hockey Association.",
    "km"
   ]
  ],
  "10008": [
   [
    "Before the Colonials",
    "Follow the New Jersey name around this circular pin and rewind to 1971. The club began with about ten teams under a different name, the Morris County All-Stars.",
    "ref6"
   ]
  ],
  "10009": [
   [
    "A landmark on the sweater trail",
    "The bridge gives this Petes design a local landmark. Peterborough also puts a landmark into its hockey calendar with the long-running Liftlock tournament for U11 players.",
    "ref11"
   ]
  ],
  "10010": [
   [
    "One player, a whole region",
    "The skater on this HEO pin represents a whole branch of hockey. Hockey Eastern Ontario is one of three Hockey Canada branches serving Ontario, alongside the OHF and Hockey Northwestern Ontario.",
    "ref13"
   ]
  ],
  "10011": [
   [
    "Five letters, seven associations",
    "LCMHL stands for Lanark Carleton Minor Hockey League. District 4 runs it for seven associations, so the single skater on this design can stand for players from several communities.",
    "ref5"
   ]
  ],
  "10012": [
   [
    "Four chances to advance",
    "The words around this round Blues pin lead to Ottawa’s Capital Blues Hockey Fest. The Richcraft Sensplex hosts the tournament, where teams get four round-robin games to earn a playoff place.",
    "ref9"
   ]
  ],
  "10013": [
   [
    "A February first",
    "The maple leaf on this pin made its debut on Canada’s national flag on February 15, 1965. Three decades later, February 15 became an annual celebration of the flag.",
    "ref10"
   ]
  ],
  "10014": [
   [
    "Where the B came from",
    "Gloucester Centre and Orléans gave the GO Blues their first two letters. Blackburn joined in 2015 and added the B to the name on this maple leaf design.",
    "14 650"
   ]
  ],
  "10015": [
   [
    "Two towns on one crest",
    "Read the black and gold IceDogs name from one end to the other. Casselman and Embrun share this hockey identity, and the club points its families to the Ottawa B League.",
    "ref4"
   ]
  ],
  "10016": [
   [
    "A horseshoe for a hockey team",
    "The horse and horseshoe offer a clue to the Colts name. Barrie’s AAA program covers a long stretch of a player’s development, from U10 through U18.",
    "ref3"
   ]
  ],
  "10017": [
   [
    "The first shift in Reston",
    "The crossed sticks behind the blue R can belong to beginners, too. Reston’s Raiders welcome children aged five to eleven into Learn to Play before the choice of house or travel hockey.",
    "ref7"
   ]
  ],
  "10018": [
   [
    "A place in the Rams lineup",
    "A1 separates this Stittsville design from the other Rams pins. The Rams are the house division of Stittsville Minor Hockey, playing in the Lanark Carleton league.",
    "ref12"
   ]
  ],
  "10019": [
   [
    "When two teams became a Storm",
    "The maple leaf holds a new name for Ottawa’s east end. In 2025–26, families from the Gloucester-Centre Cougars and Orléans Rush came together as the Eastend Storm.",
    "ref8"
   ]
  ],
  "10020": [
   [
    "A wolf without a name",
    "Try identifying the wolf by colour alone. Blue, black and gold outline the head. A matching crest with lettering could be the clue that finally gives this wolf a home.",
    ""
   ]
  ],
  "10021": [
   [
    "From the rink to a key ring",
    "The Kazakhstan Select crest has travelled onto a rectangular keychain. The program brought two AA groups to the Bell Capital Cup, one for players born in 2013 and one for 2014.",
    "563"
   ]
  ]
 },
 "labels": {
  "0": "Kanata Blazers · Sticks",
  "1": "Leitrim Hawks · Wings",
  "2": "Ottawa Sting",
  "3": "Nepean Raiders · Maple",
  "4": "Stittsville Rams",
  "5": "Ottawa West Golden Knights",
  "9": "China and Hong Kong · Crossed flags",
  "10": "Greater Bay Lions · Black",
  "11": "GIHA Korea",
  "13": "Blackburn Stingers",
  "14": "Blues Hockey · Navy ring",
  "15": "Leitrim Hawks · Profile",
  "16": "Nepean Raiders · Script",
  "17": "Ottawa Myers Automotive",
  "18": "Carleton Place Kings · Round",
  "19": "Carleton Place Kings · Cup",
  "20": "Rochester Jr. Americans",
  "21": "New York Dynamo",
  "22": "Danbury Trashers",
  "23": "Rochester Coalition",
  "24": "The Rink Society",
  "25": "Waterloo Wolves",
  "26": "Plattsburgh Jr. Cardinals",
  "27": "Danbury Hat Tricks",
  "28": "Sarnia-Lambton Jr. Sting",
  "29": "Otonabee Wolves",
  "30": "Westchester Express",
  "31": "Kanata Blazers · Jersey",
  "32": "Kanata Blazers · Skate",
  "33": "Richmond Royals",
  "34": "Cumberland Dukes · Crown",
  "35": "Metcalfe Jets · Round",
  "36": "Cumberland Jr. Grads · Sticks",
  "37": "Bell Capital Cup · Shield",
  "38": "Smiths Falls Bears",
  "39": "Bell Capital Cup · 2022",
  "40": "Ajax-Pickering Raiders",
  "41": "Skaneateles Lakers · Shield",
  "42": "Syracuse Nationals · Puck",
  "43": "Skaneateles Lakers · Anchor",
  "44": "New Jersey Rockets · Round",
  "45": "Buffalo Regals",
  "46": "Chunichi Ice Hockey Club",
  "47": "Greater Bay Lions · Silver",
  "48": "Ottawa Jr. 67’s AAA",
  "49": "Highlanders AAA",
  "50": "59ers Hockey",
  "51": "South Simcoe Storm",
  "52": "South Simcoe Storm · Mascot",
  "53": "Ottawa Myers · Canada",
  "54": "Ottawa Myers · Red",
  "55": "C.L.L. Ambassadeurs",
  "56": "Mount Brydges Cougars U12 AA",
  "57": "Orillia Terriers",
  "58": "Eastern Ontario Wild AAA · U13",
  "59": "Eastern Ontario Wild · Net",
  "60": "Prince Edward County Kings",
  "61": "Sledge Hawks",
  "62": "Gloucester Rangers · Gold",
  "63": "Gloucester Rangers · Star",
  "64": "Silver Seven",
  "65": "Avalanche · 2022",
  "66": "Canada 150",
  "67": "Castor River Canucks",
  "68": "Cumberland Dukes · 2025",
  "69": "Orleans Rush",
  "70": "Kemptville Royals",
  "71": "Metcalfe Jets · Skyline",
  "72": "Victoria Village Mustangs",
  "73": "Leitrim Hawks · Gold",
  "74": "Leitrim Hawks · U11 2026",
  "75": "Clarence-Rockland Crush",
  "76": "Ottawa West Golden Knights · Helmet",
  "77": "Crusaders",
  "78": "Alliance Hockey",
  "79": "Romans · 2026–27",
  "80": "Romans · Classic",
  "81": "Nepean Raiders · White",
  "82": "Nepean Raiders · 60 Years",
  "83": "Mississippi Thunder Kings",
  "84": "Almonte Pakenham Thunder",
  "85": "Penetang Minor Hockey",
  "86": "Rams · Bell Capital Cup 2026–27",
  "87": "West Carleton Warriors",
  "88": "Quinte Red Devils U12 AAA",
  "89": "Cumberland Jr. Grads · Wordmark",
  "90": "Eastern Ontario Cobras",
  "91": "Mastrovito Hyundai Hurricanes · 2026",
  "92": "Boston Americans · 2014",
  "93": "New York Dynamo · White",
  "94": "Thunder · Ottawa 9U AA",
  "95": "Adirondack Thunder · Rink",
  "96": "Adirondack Thunder · Viking",
  "97": "Adirondack Thunder · 12U AA",
  "98": "Syracuse Nationals · Net · 2016 AAA",
  "99": "Syracuse Nationals · Crossed flags",
  "100": "Saint Clair Shores Saints",
  "101": "Camillus Cougars",
  "102": "Providence Capitals",
  "103": "GIHA Korea · Skater",
  "104": "GIHA Korea · Rink",
  "105": "Greater Bay Lions · Lion Head",
  "106": "Hong Kong · Bauhinia",
  "107": "Adirondack Youth Hockey · 50th",
  "108": "South Shore Kings",
  "109": "Carinthian Eagles",
  "110": "Westchester Express · 2025–26",
  "111": "Ottawa Valley Titans AAA",
  "112": "New Jersey Youth Devils Elite · 2015",
  "113": "Upper Ottawa Valley Aces",
  "114": "Cumberland Jr. Grads · Shield",
  "115": "Timmins North Stars",
  "116": "Georgian Bay Islanders",
  "117": "Blues Hockey · Round",
  "118": "Perth Blue Wings",
  "119": "Hockey Sherbrooke · Phoenix M13B",
  "120": "Copper Cliff Reds",
  "121": "Beijing Hockey Association · BHA",
  "122": "Oswego Bucs · Jersey",
  "123": "New York Dynamo · Shield 2024–25",
  "124": "Chatham-Kent Cyclones AAA · 2024",
  "125": "Detroit Bulldogs · Detroit vs Everybody",
  "126": "Kazakhstan Select",
  "127": "Caps Hockey Academy",
  "128": "Westchester Express · Express to Ottawa 2023–24",
  "129": "Ogdensburg Junior Devils",
  "130": "North Dundas District · ND",
  "131": "Whitby Wildcats",
  "132": "Ontario Hockey Academy · Team OHA",
  "133": "Remparts de Gatineau",
  "134": "Montréal Meltdown AAA · Player of the Game",
  "135": "Milton Winterhawks · 2026",
  "136": "New Hamburg Huskies",
  "137": "Skaneateles Lakers · Skater",
  "138": "Brantford 99ers · Minor Hockey",
  "139": "Kapuskasing Icehawks",
  "140": "Connecticut Oil Kings",
  "141": "Utica Jr. Comets",
  "142": "Fulton Riverhawks",
  "143": "Perth Lanark Wings · Crossed sticks",
  "144": "Rockets Hockey Club · Bell Cup 2025",
  "145": "Saints Hockey Club · New York Bell Capital Cup 2026",
  "146": "Mass Bay Chiefs",
  "147": "Stittsville Rams · Bell Capital Cup Shield",
  "148": "Ogdensburg Minor Hockey · Maple leaf",
  "149": "South Simcoe Storm · NHL 27",
  "150": "Valley Eagles · Syracuse",
  "151": "Empire · PWAA",
  "10000": "Westchester Express · 2024–2025",
  "10001": "Bell Capital Cup · Gold hockey rink with Bisons logo · 2026-2027",
  "10002": "Flint Ice Raiders · Sticks",
  "10003": "SILVER STICK FINALS · Canada and United States flags with a green hockey rink · 1992-1993",
  "10004": "Hockey pin · 2024",
  "10005": "Shark 77 · Green S and stick · 1974",
  "10006": "Porcupine Gold Kings · Crown and shield with banner · 1988",
  "10007": "Kanata Blazers · puck",
  "10008": "New Jersey Colonials · Circular pin",
  "10009": "Peterborough Petes · Bridge",
  "10010": "HEO · Hockey player",
  "10011": "LCMHL · Hockey player",
  "10012": "Capital Blues Hockey Fest · Round pin",
  "10013": "Canada flag",
  "10014": "GOB Blues · Maple leaf with hockey player and stick",
  "10015": "Casselman-Embrun IceDogs · Black and gold",
  "10016": "Barrie Colts AAA",
  "10017": "Reston Raiders · Blue R and crossed sticks",
  "10018": "Stittsville Rams · A1",
  "10019": "Eastend Storm · Maple leaf",
  "10020": "Wolf head · Blue, black and gold",
  "10021": "Kazakhstan Select · Rectangular keychain"
 }
};

const {facts,tiers:estimates,prior}={
 "facts": {
  "3": {
   "event": "Bell Capital Cup"
  },
  "14": {
   "name": "Blues Hockey · Navy ring"
  },
  "19": {
   "event": "Bell Capital Cup",
   "year": "2026"
  },
  "20": {
   "city": "Rochester, NY"
  },
  "22": {
   "city": "Danbury, CT"
  },
  "23": {
   "city": "Rochester, NY"
  },
  "26": {
   "city": "Plattsburgh, NY",
   "event": "Bell Capital Cup",
   "year": "2026"
  },
  "27": {
   "city": "Danbury, CT"
  },
  "28": {
   "event": "Bell Capital Cup"
  },
  "29": {
   "year": "2026"
  },
  "30": {
   "city": "Brewster, NY",
   "event": "Bell Capital Cup",
   "year": "2026–27"
  },
  "37": {
   "event": "Bell Capital Cup"
  },
  "39": {
   "event": "Bell Capital Cup",
   "year": "2022"
  },
  "41": {
   "city": "Skaneateles, NY"
  },
  "42": {
   "city": "Syracuse, NY"
  },
  "43": {
   "city": "Skaneateles, NY"
  },
  "45": {
   "city": "Buffalo, NY"
  },
  "46": {
   "city": "Nagoya"
  },
  "50": {
   "city": "Delhi / Norwich, ON"
  },
  "51": {
   "city": "Bradford / Innisfil, ON"
  },
  "52": {
   "city": "Bradford / Innisfil, ON"
  },
  "56": {
   "city": "Mount Brydges, ON"
  },
  "57": {
   "city": "Orillia, ON"
  },
  "61": {
   "city": "Ottawa"
  },
  "63": {
   "name": "Gloucester Rangers · Star"
  },
  "65": {
   "year": "2022"
  },
  "68": {
   "year": "2025"
  },
  "70": {
   "city": "Kemptville, ON"
  },
  "74": {
   "event": "Bell Capital Cup",
   "year": "2026"
  },
  "75": {
   "city": "Clarence-Rockland, ON"
  },
  "79": {
   "city": "Ottawa",
   "year": "2026–27"
  },
  "80": {
   "city": "Ottawa"
  },
  "84": {
   "city": "Almonte / Pakenham, ON"
  },
  "85": {
   "city": "Penetanguishene, ON"
  },
  "86": {
   "event": "Bell Capital Cup",
   "year": "2026–27"
  },
  "91": {
   "year": "2026"
  },
  "92": {
   "year": "2025"
  },
  "94": {
   "year": "2026–27"
  },
  "95": {
   "city": "Glens Falls, NY"
  },
  "96": {
   "event": "Bell Capital Cup",
   "year": "2026"
  },
  "97": {
   "year": "2026"
  },
  "98": {
   "name": "Syracuse Nationals · Net · 2016 AAA",
   "city": "Syracuse, NY",
   "event": "Bell Capital Cup"
  },
  "99": {
   "name": "Syracuse Nationals · Crossed flags",
   "city": "Syracuse, NY",
   "event": "Bell Capital Cup"
  },
  "100": {
   "city": "St. Clair Shores, MI"
  },
  "101": {
   "city": "Camillus, NY"
  },
  "107": {
   "city": "Glens Falls, NY"
  },
  "108": {
   "city": "Foxboro, MA"
  },
  "110": {
   "city": "Brewster, NY",
   "event": "Bell Capital Cup",
   "year": "2025–26"
  },
  "112": {
   "city": "West Orange, NJ"
  },
  "115": {
   "city": "Timmins, ON"
  },
  "121": {
   "city": "Beijing"
  },
  "122": {
   "city": "Oswego, NY"
  },
  "123": {
   "year": "2024–25"
  },
  "124": {
   "year": "2024"
  },
  "128": {
   "city": "Brewster, NY",
   "event": "Bell Capital Cup",
   "year": "2023–24"
  },
  "129": {
   "city": "Ogdensburg, NY"
  },
  "134": {
   "event": "Montréal Meltdown AAA"
  },
  "135": {
   "year": "2026"
  },
  "137": {
   "city": "Skaneateles, NY"
  },
  "140": {
   "city": "Brewster, NY"
  },
  "141": {
   "city": "Utica, NY"
  },
  "142": {
   "city": "Fulton, NY"
  },
  "143": {
   "event": "Bell Capital Cup",
   "year": "2026"
  },
  "144": {
   "event": "Bell Capital Cup",
   "year": "2025"
  },
  "145": {
   "name": "Saints Hockey Club · New York Bell Capital Cup 2026",
   "event": "Bell Capital Cup",
   "year": "2026"
  },
  "146": {
   "city": "Peabody, MA"
  },
  "147": {
   "event": "Bell Capital Cup",
   "year": "2026"
  },
  "148": {
   "city": "Ogdensburg, NY"
  },
  "149": {
   "city": "Bradford / Innisfil, ON"
  },
  "150": {
   "city": "Syracuse, NY"
  },
  "151": {
   "year": "2024–25"
  },
  "10000": {
   "city": "Brewster, NY",
   "year": "2024–25"
  },
  "10001": {
   "city": "Ottawa",
   "event": "Bell Capital Cup",
   "year": "2026–27"
  },
  "10003": {
   "event": "International Silver Stick Finals",
   "year": "1992–93"
  },
  "10004": {
   "name": "Hockey pin · 2024",
   "year": "2024"
  },
  "10005": {
   "name": "Shark 77 · Green S and stick · 1974"
  },
  "10006": {
   "year": "1988"
  },
  "10007": {
   "city": "Ottawa"
  },
  "10009": {
   "city": "Peterborough, ON"
  },
  "10010": {
   "name": "HEO · Hockey player"
  },
  "10012": {
   "name": "Capital Blues Hockey Fest · Round pin",
   "city": "Ottawa",
   "event": "Capital Blues Hockey Fest"
  },
  "10014": {
   "city": "Ottawa"
  },
  "10015": {
   "city": "Casselman / Embrun, ON"
  },
  "10016": {
   "city": "Barrie, ON"
  },
  "10017": {
   "city": "Reston, VA"
  },
  "10018": {
   "city": "Ottawa"
  },
  "10019": {
   "city": "Ottawa"
  }
 },
 "tiers": {
  "0": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "1": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "2": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "3": [
   "Uncommon",
   "The event or governing body narrows the trading circle to a regional hockey program."
  ],
  "4": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "5": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "13": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "15": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "16": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "17": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "18": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "19": [
   "Uncommon",
   "Local team or tournament design tied to a specific season. Later editions can carry different dates."
  ],
  "20": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "21": [
   "Uncommon",
   "Visiting club sweater design. A match depends on the jersey colour as well as the team."
  ],
  "22": [
   "Rare",
   "Earlier visual identity or program with a documented change. A current team crest may differ from this version."
  ],
  "23": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "24": [
   "Epic",
   "An overseas hockey program with limited opportunities for an in-person exchange in Ottawa. Travel access is the main constraint."
  ],
  "25": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "26": [
   "Rare",
   "This design identifies a specific squad, season or travel event. Another pin from the club may not match this edition."
  ],
  "27": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "28": [
   "Rare",
   "This design identifies a specific squad, season or travel event. Another pin from the club may not match this edition."
  ],
  "29": [
   "Rare",
   "This design identifies a specific squad, season or travel event. Another pin from the club may not match this edition."
  ],
  "30": [
   "Rare",
   "This design identifies a specific squad, season or travel event. Another pin from the club may not match this edition."
  ],
  "31": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "32": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "33": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "34": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "35": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "36": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "37": [
   "Uncommon",
   "The event or governing body narrows the trading circle to a regional hockey program."
  ],
  "38": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "39": [
   "Rare",
   "A past dated local edition. Finding the exact year depends on collectors who kept that version."
  ],
  "40": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "41": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "42": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "43": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "44": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "45": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "46": [
   "Epic",
   "An overseas hockey program with limited opportunities for an in-person exchange in Ottawa. Travel access is the main constraint."
  ],
  "48": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "49": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "50": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "51": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "52": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "53": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "54": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "55": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "56": [
   "Rare",
   "This design identifies a specific squad, season or travel event. Another pin from the club may not match this edition."
  ],
  "57": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "58": [
   "Rare",
   "This design identifies a specific squad, season or travel event. Another pin from the club may not match this edition."
  ],
  "59": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "60": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "61": [
   "Uncommon",
   "A distinct squad, program or crest variant within the local hockey community."
  ],
  "62": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "63": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "64": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "66": [
   "Rare",
   "Commemorative or earlier team edition. Matching a particular milestone or season narrows the search."
  ],
  "67": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "68": [
   "Rare",
   "A past dated local edition. Finding the exact year depends on collectors who kept that version."
  ],
  "69": [
   "Rare",
   "Earlier visual identity or program with a documented change. A current team crest may differ from this version."
  ],
  "70": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "71": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "72": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "73": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "74": [
   "Uncommon",
   "Local team or tournament design tied to a specific season. Later editions can carry different dates."
  ],
  "75": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "76": [
   "Uncommon",
   "A distinct squad, program or crest variant within the local hockey community."
  ],
  "78": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "79": [
   "Uncommon",
   "Local team or tournament design tied to a specific season. Later editions can carry different dates."
  ],
  "80": [
   "Uncommon",
   "A distinct squad, program or crest variant within the local hockey community."
  ],
  "81": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "82": [
   "Rare",
   "A past dated local edition. Finding the exact year depends on collectors who kept that version."
  ],
  "83": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "84": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "85": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "86": [
   "Uncommon",
   "Local team or tournament design tied to a specific season. Later editions can carry different dates."
  ],
  "87": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "88": [
   "Rare",
   "This design identifies a specific squad, season or travel event. Another pin from the club may not match this edition."
  ],
  "89": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "90": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "91": [
   "Rare",
   "This design identifies a specific squad, season or travel event. Another pin from the club may not match this edition."
  ],
  "92": [
   "Rare",
   "The 2014 team label and 2025 event inscription narrow the search to one squad and tournament."
  ],
  "93": [
   "Uncommon",
   "Visiting club sweater design. A match depends on the jersey colour as well as the team."
  ],
  "94": [
   "Rare",
   "This design identifies a specific squad, season or travel event. Another pin from the club may not match this edition."
  ],
  "95": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "96": [
   "Rare",
   "This design identifies a specific squad, season or travel event. Another pin from the club may not match this edition."
  ],
  "97": [
   "Rare",
   "This design identifies a specific squad, season or travel event. Another pin from the club may not match this edition."
  ],
  "98": [
   "Rare",
   "Commemorative or earlier team edition. Matching a particular milestone or season narrows the search."
  ],
  "99": [
   "Rare",
   "This design identifies a specific squad, season or travel event. Another pin from the club may not match this edition."
  ],
  "100": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "101": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "102": [
   "Rare",
   "Earlier visual identity or program with a documented change. A current team crest may differ from this version."
  ],
  "107": [
   "Rare",
   "Commemorative or earlier team edition. Matching a particular milestone or season narrows the search."
  ],
  "108": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "110": [
   "Rare",
   "This design identifies a specific squad, season or travel event. Another pin from the club may not match this edition."
  ],
  "111": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "112": [
   "Rare",
   "This design identifies a specific squad, season or travel event. Another pin from the club may not match this edition."
  ],
  "113": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "114": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "115": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "116": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "118": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "119": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "120": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "121": [
   "Epic",
   "An overseas hockey program with limited opportunities for an in-person exchange in Ottawa. Travel access is the main constraint."
  ],
  "122": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "123": [
   "Rare",
   "This design identifies a specific squad, season or travel event. Another pin from the club may not match this edition."
  ],
  "124": [
   "Rare",
   "This design identifies a specific squad, season or travel event. Another pin from the club may not match this edition."
  ],
  "125": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "128": [
   "Rare",
   "Commemorative or earlier team edition. Matching a particular milestone or season narrows the search."
  ],
  "129": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "130": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "131": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "132": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "133": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "134": [
   "Epic",
   "The Player of the Game inscription suggests an award design with a narrower audience than a general event souvenir."
  ],
  "135": [
   "Rare",
   "This design identifies a specific squad, season or travel event. Another pin from the club may not match this edition."
  ],
  "136": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "137": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "138": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "139": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "140": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "141": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "142": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "143": [
   "Rare",
   "This design identifies a specific squad, season or travel event. Another pin from the club may not match this edition."
  ],
  "144": [
   "Rare",
   "This design identifies a specific squad, season or travel event. Another pin from the club may not match this edition."
  ],
  "145": [
   "Rare",
   "This design identifies a specific squad, season or travel event. Another pin from the club may not match this edition."
  ],
  "146": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "147": [
   "Uncommon",
   "Local team or tournament design tied to a specific season. Later editions can carry different dates."
  ],
  "148": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "150": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "151": [
   "Rare",
   "Commemorative or earlier team edition. Matching a particular milestone or season narrows the search."
  ],
  "10000": [
   "Rare",
   "This design identifies a specific squad, season or travel event. Another pin from the club may not match this edition."
  ],
  "10001": [
   "Uncommon",
   "Local team or tournament design tied to a specific season. Later editions can carry different dates."
  ],
  "10003": [
   "Epic",
   "The 1992–93 Finals mark narrows the search to a specific historical tournament edition. Survival and reissues are unknown."
  ],
  "10007": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "10008": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "10009": [
   "Uncommon",
   "A local landmark distinguishes this Petes edition from the standard crest."
  ],
  "10010": [
   "Uncommon",
   "The event or governing body narrows the trading circle to a regional hockey program."
  ],
  "10011": [
   "Uncommon",
   "The event or governing body narrows the trading circle to a regional hockey program."
  ],
  "10012": [
   "Uncommon",
   "The event or governing body narrows the trading circle to a regional hockey program."
  ],
  "10013": [
   "Common",
   "General national flag motif with no visible team, tournament or season restriction."
  ],
  "10014": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "10015": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "10016": [
   "Uncommon",
   "Regional program outside the immediate local trading circle or a specialized hockey program. Club exchanges are the likely route."
  ],
  "10017": [
   "Uncommon",
   "Visiting club design without a clear event date. A club contact or travel tournament is a plausible source."
  ],
  "10018": [
   "Uncommon",
   "A distinct squad, program or crest variant within the local hockey community."
  ],
  "10019": [
   "Common",
   "Regional club crest with no visible season. Local league exchanges are a plausible route to another copy."
  ],
  "10021": [
   "Epic",
   "An overseas hockey program with limited opportunities for an in-person exchange in Ottawa. Travel access is the main constraint."
  ]
 },
 "aliases": {
  "14": "Blues Hockey · Navy ring",
  "63": "Gloucester Rangers · Star",
  "98": "Syracuse Nationals · Net · 2016 AAA",
  "99": "Syracuse Nationals · Crossed flags",
  "145": "Saints Hockey Club · New York Bell Capital Cup 2026",
  "10004": "Hockey pin · 2024",
  "10005": "Shark 77 · Green S and stick · 1974",
  "10010": "HEO · Hockey player",
  "10012": "Capital Blues Hockey Fest · Round pin"
 },
 "prior": {
  "14": "GOB Blues",
  "63": "Gloucester Rangers · Sticks",
  "98": "Syracuse Nationals · 25 Years",
  "99": "Syracuse Nationals · 2016 AAA",
  "145": "Rangers · New York Bell Capital Cup 2026",
  "10004": "Toronto St. Michael's Majors · Toronto St. Michael's Majors crest with hockey equipment",
  "10005": "SILVER STICK · Stick · 1974",
  "10010": "Heo · Hockey player",
  "10012": "Blues Capital Hockey Fest · Round pin"
 }
};
const matched=(id,name)=>labels[id]===name||!!prior[id]&&prior[id]===name;
const flagged=new Set([14,117,65,77,94,10004,10005,10020]);
window.pinEstimate=(id,name)=>matched(id,name)?estimates[id]:undefined;
// Apply versioned catalogue defaults without changing a saved revision or an admin rating.
window.applyPinProfiles=(rows,info)=>{
 for(const [id,f] of Object.entries(facts)){
  if(!rows[id])continue;
  const [n,c,country]=rows[id],v=info[id]||{};
  if(!matched(id,v.name||n))continue;
  const city=v.city||c||'';
  const useCity=f.city&&(!city||city===country||['Ontario','Québec'].includes(city));
  info[id]={...v,name:f.name||v.name||n,city:useCity?f.city:city,country:v.country||country,
   year:v.year||f.year||'',event:v.event||f.event||'',builtin:!v.revision};
 }
};
// Compare the actual slide bodies. A different heading, source, or edition does not make a new story.
const normalize=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s\p{P}]+/gu,' ').trim();
function catalogStory(id,name){
 const ok=matched(id,name);
 return {questionable:ok&&flagged.has(+id),slides:ok?stories[id]||[]:[]};
}
window.pinAudit=function(rows,metadata,ratings){
 const audit={},owners=new Map();
 for(const [id,[name,city,country]] of Object.entries(rows)){
  const v=metadata[id]||{}, {questionable,slides}=catalogStory(id,name);
  const texts=[v.description,...slides.map(x=>x[1])].map(normalize).filter(s=>s&&s!==normalize(name));
  const bodies=[...new Set(texts)];
  for(const body of bodies){
   if(!owners.has(body))owners.set(body,[]);
   owners.get(body).push(id);
  }
  const manual=['Common','Uncommon','Rare','Epic','Insane','Legendary','Mythic','Godly'].includes(ratings[id]);
  const location=!country.trim(),estimate=!manual&&window.pinEstimate(id,name),unknown=!manual&&!estimate;
  audit[id]={location,city:!city.trim(),identity:questionable||!name.trim(),bodies,slides,
   source:!v.source&&!slides.some(s=>s[2]?.split(' ').some(k=>sources[k])),
   unassigned:!manual,unknown,automatic:!!estimate,reason:estimate?.[1],estimate:estimate?.[0],edited:!!metadata[id]&&!v.builtin};
 }
 for(const [id,r] of Object.entries(audit)){
  r.none=!r.bodies.length;
  r.shared=!r.none&&r.bodies.every(b=>owners.get(b).length>1);
  r.others=r.shared?[...new Set(r.bodies.flatMap(b=>owners.get(b)))].filter(i=>i!==id):[];
  r.story=r.none||r.shared;
  r.both=r.story&&r.unassigned;
  r.needs=r.location||r.identity||r.story||r.unassigned;
  r.storyLabel=r.none?'No story':r.shared?'Shared story':'Individual story';
  r.rateLabel=r.unknown?'Unknown':r.automatic?r.estimate+' (estimate)':ratings[id];
 }
 return audit;
};
if(document.getElementById('pinAuditPanel'))return;
const style=document.createElement('style');
style.textContent=`
@font-face{font-family:PQCondensed;src:url(data:font/woff;base64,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) format("woff");font-display:swap}
#pqStory{border:0;padding:0;margin:auto;overflow:auto;border-radius:22px;width:min(100%,460px);max-width:100%;max-height:100dvh;overscroll-behavior:contain;background:radial-gradient(circle at 50% 31%,#264b78,#0c223e 43%,#050f20 85%);color:white;box-shadow:0 18px 65px #0009;touch-action:manipulation}
#pqStory::backdrop{background:#020914cf}
#pqStory .wrap{display:flex;flex-direction:column;align-items:center;text-align:center;min-height:min(795px,95dvh);padding:12px 20px 18px;box-sizing:border-box}
#pqStory button,#pqStory a{background:none;color:white;margin:0;border:0;box-shadow:none;font:600 14px system-ui;min-height:44px;min-width:44px;width:auto;padding:8px;cursor:pointer;border-radius:18px}
#pqStory button:focus-visible,#pqStory a:focus-visible{outline:2px solid #ff8d54}
#pqStory .bar{display:flex;align-items:center;justify-content:space-between;width:100%}
#pqStory .brand{font:26px PQCondensed,sans-serif}
#pqStory .brand b{color:#ff783e;font-weight:400}
#pqStory .brand small{display:block;color:#bfd9fa;font:9px system-ui;letter-spacing:3px}
#pqStory .stage{width:100%;display:flex;flex:1;flex-direction:column;align-items:center;justify-content:center;cursor:pointer}
#pqStory .ice{position:relative;width:min(100%,38dvh,340px);aspect-ratio:1;display:grid;place-items:center;isolation:isolate}
#pqStory canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#pqStory .crest{width:70%;height:70%;display:grid;place-items:center;animation:pqFly .87s cubic-bezier(.22,.8,.3,1) both}
#pqStory .crest svg,#pqStory .crest img{display:block;position:static;width:100%;height:100%;max-height:min(26.6dvh,238px);object-fit:contain;filter:drop-shadow(0 9px 8px #0009);border:0;border-radius:0;margin:0;background:transparent}
#pqStory .name{font:clamp(23px,4.4dvh,36px)/1.05 PQCondensed,sans-serif;overflow-wrap:anywhere;text-transform:uppercase;max-width:100%;color:white}
#pqStory .place{font:600 11px system-ui;letter-spacing:2px;color:#ff955c;text-transform:uppercase;margin:9px 0 0}
#pqStory .copy{min-height:150px;display:grid;align-content:center;gap:8px;max-width:100%;padding:14px 0}
#pqStory .copy strong{font:26px/1.05 PQCondensed,sans-serif;color:#ff9b69;text-transform:uppercase}
#pqStory .copy div{font:17px/1.42 system-ui;color:#f2f7ff;max-width:37ch;text-wrap:pretty;overflow-wrap:anywhere}
#pqStory .tracks{display:flex;gap:5px;width:100%}
#pqStory .tracks i{flex:1;height:3px;background:#ffffff40;border-radius:3px}
#pqStory .tracks b{display:block;background:#ff783e;height:100%;transform-origin:left}
#pqStory .tools{display:flex;align-items:center;justify-content:space-between;width:100%;gap:3px;margin-top:7px}
#pqStory .tools .next,#pqStory .tools .prev{font:30px/1 system-ui;padding:0}#pqStory .tools button:disabled{opacity:.38}
#pqStory .tools .info{white-space:nowrap;color:#08192d;background:#ff935b;padding:10px 15px}
#pqStory .links{width:100%;text-align:left;overflow-wrap:anywhere}
#pqStory .links a{display:block;font-size:13px;color:#c2e0ff}
#pqStory [hidden]{display:none!important}
@keyframes pqFly{0%{transform:perspective(650px) rotateY(-360deg) scale(.32);opacity:0}65%{transform:perspective(650px) rotateY(-12deg) scale(1.12)}100%{transform:perspective(650px) rotateY(0) scale(1)}}
@media(prefers-reduced-motion:reduce){#pqStory .crest{animation:none}}
@media(max-width:360px){#pqStory .wrap{padding:8px 10px}#pqStory .tools button{font-size:13px;padding:6px}#pqStory .tools .info{padding:8px}#pqStory .copy div{font-size:15px}}
@media(max-height:590px){#pqStory .ice{width:170px}#pqStory .copy{min-height:0}#pqStory .copy div{font-size:15px}}
`;
document.head.append(style);
const sound=new Audio('data:audio/mpeg;base64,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johKxtKw5FlQRfCKWMLmMXUhaqrV4iiQ9Flemhit01Mwnj7rI40ZYSZlVNKSxsFXZe0QCdeY4BUsoAOLJ1t3Yttejak+OSbX4xJZY/1tqroBKfaghXOrYrRkoCKGwyqAro91KllV1K7QCYSFXi6s/Sahq8yclQHSzkU5ssYLPaikiVTOTqUxv2bRZ/Oothy9gpM7da/LXFH/83TE/yecMgACwwadZBPxRua7HqejrCfWo/UcJZstbGt7nKfz6baRrK9bO943cqHs45OTMynkJen2Ev63L187dcoEB0kgOIofJ9Mz6Gywp3ss1rQZn261hNbi+3l7Ae4fXYYDtlbqRrSsrc5MMStcHHAQQqN/xqKoDAJ1yCoKqk20OqTGq1YzqTNsyiYKBias4alFgqqTHWqxvUlJj9Y2xhSDGpKR8Nf/83TE+yacJfwMYM011BCgpHtTwqCqRNPY1jX/41l59bONTblS1aa+b3ZI2CMBRYSDJkSspnROuWxnanUde/yyRoYBFDpIlDgVAlVMQU1FMy4xMDBVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/83TE+ydcOcgAeM1cVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/83TEZAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/83TEZAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/83TEZAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/83TEZAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/83TEZAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/83TEZAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=');
const motion=matchMedia('(prefers-reduced-motion:reduce)');
function rings(canvas){
 const c=canvas.getContext('2d'),tau=Math.PI*2;
 return t=>{
  c.clearRect(0,0,640,640);c.save();c.translate(320,320);
  const u=motion.matches?1:Math.min(1,t/.72);
  c.scale(u,u);
  for(let i=0;i<3;i++){
   const r=250+i*13;
   c.beginPath();c.arc(0,0,r,0,tau);c.lineWidth=1;c.strokeStyle='#accffa47';c.stroke();
   for(let j=0;j<3;j++){
    const a=t*(i===1?-.58:.45)+j*tau/3+i*2;
    c.beginPath();c.arc(0,0,r,a,a+.48);c.lineWidth=i===1?6:3;
    c.strokeStyle=i===1?'#ff7637':'#abe6ff';c.stroke()
   }
  }
  for(let i=0;i<100;i++){c.rotate(tau/100);c.fillStyle=i%5?'#aacffc66':'#ffffff99';c.fillRect(0,285,2,i%5?6:14)}
  for(let i=0;i<74;i++){
   const b=(t*.27+i*.618)%1,r=180+145*b,angle=i*13.33+t*.12;
   c.globalAlpha=Math.sin(b*Math.PI)*.8;c.fillStyle=i%3?'#ff783c':'white';
   c.fillRect(Math.cos(angle)*r,Math.sin(angle)*r,3+i%4,3+i%4)
  }
  if(t<1.5){c.globalAlpha=Math.sin(Math.PI*t/1.5);for(let i=0;i<54;i++){c.rotate(tau/54);c.fillRect(0,t*225,2,42)}}
  c.restore()
 }
}
window.showPinStory=function(i){
 if(document.getElementById('pqStory'))return;
 const [catalogName,city,country]=pins()[i];
 // Two submitted labels do not match the visible pin. Keep the original catalogue intact.
 const uncertain=(i===10004&&catalogName.startsWith("Toronto St. Michael's Majors"))||
  (i===10005&&catalogName==='SILVER STICK · Stick · 1974');
 const name=uncertain?labels[i]:catalogName;
 const place=uncertain||[10004,10005].includes(+i)&&matched(i,catalogName)?'':[...new Set([city,country].filter(Boolean))].join(' / ');
 const info=typeof pinDetails!=="undefined"&&pinDetails[i];
 const existing=catalog[i]&&catalogStory(i,catalogName).slides;
 const original=existing?.length?existing:null;
 const edition=info&&[info.event,info.year].filter(Boolean).join(" · ");
 const cards=info&&(info.description||(!original&&edition))?
  [[(info.description&&edition)||"About this pin",info.description||edition,info.source?"pinSource":""],...(original||[])]:original;
 const d=document.createElement('dialog');d.id='pqStory';d.setAttribute('aria-label',name);
 d.innerHTML=`<div class="wrap">
 <div class="bar"><button class="audioToggle" aria-label="Mute sound">Sound</button><div class="brand">PIN<b>QUEST</b><small>DISCOVER</small></div><button class="exit" aria-label="Close story" style="font-size:26px">×</button></div>
 <div class="stage"><div class="ice"><canvas width="640" height="640" aria-hidden="true"></canvas><div class="crest">${badge(i)}</div></div>
 <div class="name"></div><div class="place"></div>
 <div class="copy" aria-live="polite"><strong></strong><div></div></div></div>
 <div class="tracks"></div>
 <div class="tools"><button class="prev" aria-label="Previous slide">‹</button><button class="play"></button><button class="next" aria-label="Next slide">›</button><button class="refs" aria-expanded="false">Sources</button><button class="info">Pin details</button></div>
 <div class="links" hidden></div></div>`;
 const q=s=>d.querySelector(s), title=q('.name'), body=q('.copy div'), linkbox=q('.links'), tracks=q('.tracks');
 title.textContent=name.length>52?name.split(' · ')[0]:name;
 if(title.textContent.length>35)title.style.fontSize='26px';q('.place').textContent=place;
 if(!catalog[i]&&user().bag[i]?.photo){const img=new Image();img.src=user().bag[i].photo;img.alt=name;q('.crest').replaceChildren(img)}
 const slides=cards||[['','', '']];
 q('.copy').hidden=!cards;
 q('.refs').hidden=!cards;
 q('.prev').hidden=q('.next').hidden=slides.length===1;
 tracks.innerHTML=slides.map(()=>'<i><b></b></i>').join('');
 const bars=tracks.querySelectorAll('b'), paint=rings(q('canvas'));
 let pos=0,elapsed=0,time=0,last=0,frame,paused=false,finished=false,duration,disposed=false;
 function draw(){
  bars.forEach((bar,k)=>bar.style.transform='scaleX('+(k<pos?1:k>pos?0:Math.min(1,elapsed/duration))+')');
  paint(motion.matches?2:time/1000);
 }
 function slide(index){
  if(!slides[index])return;
  pos=index;elapsed=0;finished=false;
  const [heading,copy,refs]=slides[pos];q('.refs').hidden=!refs;
  duration=cards?Math.max(6100,copy.split(' ').length*320):3400;
  q('.copy strong').textContent=heading;body.textContent=copy;
  q('.prev').disabled=!pos;q('.next').disabled=pos===slides.length-1;
  linkbox.hidden=true;q('.refs').setAttribute('aria-expanded','false');
  linkbox.replaceChildren();
  if(refs)for(const key of refs.split(' ')){
   const a=document.createElement('a');a.href=key==="pinSource"?info.source:sources[key];a.target='_blank';a.rel='noopener noreferrer';
   a.textContent=new URL(a.href).hostname.replace(/^www\./,'')+' ↗';linkbox.append(a)
  }
  if(!motion.matches&&cards)q('.copy').animate?.([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:360});
  draw()
 }
 function tick(now){
  if(disposed||paused)return;
  let dt=last?Math.min(120,now-last):0;last=now;elapsed+=dt;time+=dt;
  if(elapsed>=duration){
   if(pos+1<slides.length)slide(pos+1);
   else{finished=true;draw();run(false);return}
  }
  draw();frame=requestAnimationFrame(tick)
 }
 function run(on){
  cancelAnimationFrame(frame);paused=!on;last=0;
  q('.play').textContent=finished?'Replay':paused?'Play':'Pause';
  if(on){frame=requestAnimationFrame(tick);if(!sound.muted&&time<2800)sound.play().catch(()=>{})}
  else sound.pause()
 }
 function toggle(){
  if(finished){time=0;sound.currentTime=0;slide(0);for(const a of q('.crest').getAnimations()){a.currentTime=0;a.play()}}
  if(paused){linkbox.hidden=true;q('.refs').setAttribute('aria-expanded','false')}
  run(paused)
 }
 function mute(value){
  sound.muted=value;q('.audioToggle').textContent=value?'Muted':'Sound';
  q('.audioToggle').setAttribute('aria-label',value?'Enable sound':'Mute sound');
  if(!value&&!paused&&time<2800)sound.play().catch(()=>{})
 }
 function visibility(){if(document.hidden)run(false)}
 function cleanup(){if(disposed)return;disposed=true;cancelAnimationFrame(frame);sound.pause();document.removeEventListener('visibilitychange',visibility);d.remove()}
 function leave(){d.close();cleanup()}
 q('.exit').onclick=leave;q('.info').onclick=()=>{leave();detail(i)};
 q('.play').onclick=q('.stage').onclick=toggle;
 q('.prev').onclick=()=>{slide(pos-1);run(false)};
 q('.next').onclick=()=>{slide(pos+1);run(false)};
 q('.refs').onclick=()=>{run(false);linkbox.hidden=!linkbox.hidden;q('.refs').setAttribute('aria-expanded',String(!linkbox.hidden));if(!linkbox.hidden)d.scrollTop=d.scrollHeight};
 q('.audioToggle').onclick=()=>{mute(!sound.muted);try{localStorage.setItem('pqStoryMuted',String(sound.muted))}catch{}};
 d.onclose=cleanup;
 d.onclick=e=>{if(e.target===d)leave()};
 d.onkeydown=e=>{if(e.key==='ArrowRight')q('.next').click();if(e.key==='ArrowLeft')q('.prev').click()};
 document.body.append(d);
 try{
  d.showModal();document.addEventListener('visibilitychange',visibility);
  sound.currentTime=0;slide(0);mute(localStorage.getItem('pqStoryMuted')==='true');run(true)
 }catch(error){leave();detail(i)}
};
})();

/*
Copyright 2017 The Barlow Project Authors (https://github.com/jpt/barlow)

This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
http://scripts.sil.org/OFL


-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded, 
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.

*/
