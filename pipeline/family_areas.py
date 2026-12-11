"""Which family statistics area each county court hearing centre falls in.

Family Court Statistics Quarterly publishes waiting times for Designated Family Judge (DFJ)
areas, named as in its "Children Act 26 Weeks" CSV. Courts are placed in an area by the local
authority they stand in, following the DFJ base courts and the areas they cover in Cafcass's
"Review of local arrangements between Cafcass and Designated Family Judges" (2010-11, Annexes
B and C), the scheme the statistics still use: for example Cheshire with Liverpool, Oxfordshire
and Buckinghamshire with Milton Keynes, Shropshire with Wolverhampton.

Where the area isn't clear, a court is given its HMCTS region instead and the site shows the
regional figures: the London courts (London's family work is split between Central, East and
West London in ways that don't follow borough lines), Durham (on the boundary between the two
north-east areas) and Welshpool (Powys).

Keys are MoJ county court codes (county_courts.py). Values: ("area", name) or ("region", name).
"""

A = "area"
R = "region"

AREA = {
    # London: regional figures
    117: (R, "London"), 144: (R, "London"), 152: (R, "London"), 372: (R, "London"), 321: (R, "London"),
    182: (R, "London"), 194: (R, "London"), 240: (R, "London"), 266: (R, "London"), 387: (R, "London"),
    356: (R, "London"), 359: (R, "London"), 375: (R, "London"),
    # South East
    104: (A, "Portsmouth (Hampshire and IOW)"), 122: (A, "Portsmouth (Hampshire and IOW)"),
    279: (A, "Portsmouth (Hampshire and IOW)"), 302: (A, "Portsmouth (Hampshire and IOW)"),
    328: (A, "Portsmouth (Hampshire and IOW)"), 376: (A, "Portsmouth (Hampshire and IOW)"),
    150: (A, "Surrey and Sussex"), 211: (A, "Surrey and Sussex"), 216: (A, "Surrey and Sussex"),
    227: (A, "Surrey and Sussex"), 247: (A, "Surrey and Sussex"), 334: (A, "Surrey and Sussex"),
    383: (A, "Surrey and Sussex"),
    163: (A, "Medway and Canterbury"), 184: (A, "Medway and Canterbury"), 261: (A, "Medway and Canterbury"),
    267: (A, "Medway and Canterbury"), 348: (A, "Medway and Canterbury"),
    305: (A, "Reading"), 327: (A, "Reading"),
    388: (A, "Milton Keynes"), 291: (A, "Milton Keynes"), 223: (A, "Milton Keynes"),
    124: (A, "Luton"), 258: (A, "Luton"),
    221: (A, "Watford"), 362: (A, "Watford"),
    153: (A, "Essex and Suffolk"), 157: (A, "Essex and Suffolk"), 167: (A, "Essex and Suffolk"),
    233: (A, "Essex and Suffolk"), 329: (A, "Essex and Suffolk"),
    285: (A, "Norwich"),
    162: (A, "Peterborough and Cambridge"), 294: (A, "Peterborough and Cambridge"),
    # South West
    123: (A, "Bristol (A, NS and G)"), 151: (A, "Bristol (A, NS and G)"), 203: (A, "Bristol (A, NS and G)"),
    370: (A, "Bristol (A, NS and G)"),
    317: (A, "Swindon"), 345: (A, "Swindon"),
    347: (A, "Taunton"), 385: (A, "Taunton"),
    119: (A, "Devon"), 198: (A, "Devon"), 296: (A, "Devon"), 352: (A, "Devon"),
    136: (A, "Truro"), 354: (A, "Truro"),
    139: (A, "Bournemouth and Dorset"), 371: (A, "Bournemouth and Dorset"),
    # Midlands
    127: (A, "Birmingham"),
    189: (A, "Wolverhampton"), 358: (A, "Wolverhampton"), 378: (A, "Wolverhampton"), 364: (A, "Wolverhampton"),
    180: (A, "Coventry"), 287: (A, "Coventry"), 361: (A, "Coventry"),
    333: (A, "Stoke on Trent"), 338: (A, "Stoke on Trent"),
    380: (A, "Worcester"), 220: (A, "Worcester"),
    171: (A, "Derby"), 185: (A, "Derby"),
    263: (A, "Nottingham"), 286: (A, "Nottingham"),
    244: (A, "Leicester"),
    282: (A, "Northampton"),
    138: (A, "Lincoln"), 249: (A, "Lincoln"),
    # North West
    126: (A, "Liverpool"), 170: (A, "Liverpool"), 181: (A, "Liverpool"), 251: (A, "Liverpool"), 315: (A, "Liverpool"),
    262: (A, "Manchester"), 336: (A, "Manchester"), 374: (A, "Manchester"),
    131: (A, "Blackburn/Lancaster"), 154: (A, "Blackburn/Lancaster"), 242: (A, "Blackburn/Lancaster"),
    303: (A, "Blackburn/Lancaster"),
    120: (A, "Carlisle"), 165: (A, "Carlisle"), 373: (A, "Carlisle"),
    # North East and Yorkshire
    141: (A, "West Yorkshire"), 228: (A, "West Yorkshire"), 243: (A, "West Yorkshire"), 357: (A, "West Yorkshire"),
    118: (A, "South Yorkshire"), 187: (A, "South Yorkshire"), 320: (A, "South Yorkshire"),
    208: (A, "Humberside"), 239: (A, "Humberside"),
    214: (A, "North Yorkshire"), 318: (A, "North Yorkshire"), 325: (A, "North Yorkshire"), 386: (A, "North Yorkshire"),
    183: (A, "Cleveland and South Durham"), 270: (A, "Cleveland and South Durham"),
    190: (R, "North East"),
    202: (A, "Northumbria and North Durham"), 278: (A, "Northumbria and North Durham"),
    283: (A, "Northumbria and North Durham"), 331: (A, "Northumbria and North Durham"),
    343: (A, "Northumbria and North Durham"),
    # Wales
    159: (A, "North Wales"), 271: (A, "North Wales"), 308: (A, "North Wales"), 384: (A, "North Wales"),
    132: (A, "South East Wales"), 164: (A, "South East Wales"), 269: (A, "South East Wales"),
    280: (A, "South East Wales"), 299: (A, "South East Wales"),
    102: (A, "Swansea"), 166: (A, "Swansea"), 217: (A, "Swansea"), 253: (A, "Swansea"), 274: (A, "Swansea"),
    344: (A, "Swansea"),
    366: (R, "Wales"),
}
