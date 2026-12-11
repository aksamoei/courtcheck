"""County court hearing centres with civil statistics, and their GOV.UK records.

Civil statistics (Civil Justice Statistics Quarterly) are published per county court hearing
centre, identified by its court code. The GOV.UK slug is the Find a Court or Tribunal record
carrying that county court code; where several records share a code, it is the one for the
county court itself.

Not included:
- National processing centres (Civil National Business Centre, Courts and Tribunals Service
  Centre Salford, County Court Online, the Bury St Edmunds money enforcement centre), the Royal
  Courts of Justice and "UNKNOWN": they issue or process claims but are not local courts.
- Bow, Lambeth and Woolwich: old court codes that still carry possession claims but have no
  county court building on GOV.UK.
- Blackburn, Kendal, Warrington and the Central Family Court: only stray records in the data.

NOT_LOCAL lists the left-out codes that still have hearings, so the build doesn't flag them as new.

Each row: (MoJ court code, place, GOV.UK slug). The page is "<place> County Court", except
the Mayor's and City of London Court, which keeps its own name.
"""

COURTS = [
    (102, "Aberystwyth", "aberystwyth-justice-centre"),  # ABERYSTWYTH
    (104, "Aldershot and Farnham", "aldershot-justice-centre"),  # ALDERSHOT & FARNHAM
    (117, "Barnet", "barnet-civil-and-family-courts-centre"),  # BARNET
    (118, "Barnsley", "barnsley-law-courts"),  # BARNSLEY
    (119, "Barnstaple", "barnstaple-magistrates-county-and-family-court"),  # BARNSTAPLE
    (120, "Barrow-in-Furness", "barrow-in-furness-county-court-and-family-court"),  # BARROW-IN-FURNESS
    (153, "Basildon", "basildon-combined-court"),  # BASILDON
    (122, "Basingstoke", "basingstoke-law-courts"),  # BASINGSTOKE
    (123, "Bath", "bath-law-courts-civil-family-and-magistrates"),  # BATH
    (124, "Bedford", "bedford-county-court-and-family-court"),  # BEDFORD
    (126, "Birkenhead", "birkenhead-county-court"),  # BIRKENHEAD
    (127, "Birmingham", "birmingham-civil-and-family-justice-centre"),  # BIRMINGHAM
    (131, "Blackpool", "blackpool-family-and-civil-court"),  # BLACKPOOL
    (132, "Blackwood", "blackwood-civil-and-family-court"),  # BLACKWOOD
    (136, "Bodmin", "bodmin-county-court-and-family-court"),  # BODMIN
    (138, "Boston", "boston-county-court-and-family-court"),  # BOSTON
    (139, "Bournemouth and Poole", "bournemouth-and-poole-county-court-and-family-court"),  # BOURNEMOUTH AND POOLE
    (141, "Bradford", "bradford-combined-court-centre"),  # BRADFORD
    (144, "Brentford", "brentford-county-and-family-court"),  # BRENTFORD
    (150, "Brighton", "brighton-county-court"),  # BRIGHTON
    (151, "Bristol", "bristol-civil-and-family-justice-centre"),  # BRISTOL
    (152, "Bromley", "bromley-county-court-and-family-court"),  # BROMLEY
    (154, "Burnley", "burnley-combined-court-centre"),  # BURNLEY
    (157, "Bury St Edmunds", "bury-st-edmunds-county-court-and-family-court"),  # BURY ST. EDMUNDS
    (159, "Caernarfon", "caernarfon-justice-centre"),  # CAERNARFON
    (162, "Cambridge", "cambridge-county-court-and-family-court"),  # CAMBRIDGE
    (163, "Canterbury", "canterbury-combined-court-centre"),  # CANTERBURY
    (164, "Cardiff", "cardiff-civil-and-family-justice-centre"),  # CARDIFF
    (165, "Carlisle", "carlisle-combined-court"),  # CARLISLE
    (166, "Carmarthen", "carmarthen-county-court-and-family-court"),  # CARMARTHEN
    (372, "Central London", "central-london-county-court"),  # CENTRAL LONDON
    (167, "Chelmsford", "chelmsford-county-and-family-court"),  # CHELMSFORD
    (170, "Chester", "chester-civil-and-family-justice-centre"),  # CHESTER
    (171, "Chesterfield", "chesterfield-justice-centre"),  # CHESTERFIELD
    (321, "Clerkenwell and Shoreditch", "clerkenwell-and-shoreditch-county-court-and-family-court"),  # CLERKENWELL & SHOREDITCH
    (180, "Coventry", "coventry-combined-court-centre"),  # COVENTRY
    (181, "Crewe", "crewe-county-court-and-family-court"),  # CREWE
    (182, "Croydon", "croydon-county-court-and-family-court"),  # CROYDON
    (183, "Darlington", "darlington-county-court-and-family-court"),  # DARLINGTON
    (184, "Dartford", "dartford-county-court-and-family-court"),  # DARTFORD
    (185, "Derby", "derby-combined-court-centre"),  # DERBY
    (187, "Doncaster", "doncaster-justice-centre-south"),  # DONCASTER
    (189, "Dudley", "dudley-county-court-and-family-court"),  # DUDLEY
    (190, "Durham", "durham-county-court-and-family-court"),  # DURHAM
    (194, "Edmonton", "edmonton-county-court-and-family-court"),  # EDMONTON
    (198, "Exeter", "exeter-law-courts"),  # EXETER
    (202, "Gateshead", "gateshead-law-courts"),  # GATESHEAD
    (203, "Gloucester and Cheltenham", "gloucester-and-cheltenham-county-and-family-court"),  # GLOUCESTER AND CHELTENHAM
    (208, "Great Grimsby", "great-grimsby-combined-court-centre"),  # GREAT GRIMSBY
    (211, "Guildford", "guildford-county-court-and-family-court"),  # GUILDFORD
    (214, "Harrogate", "harrogate-justice-centre"),  # HARROGATE
    (216, "Hastings", "hastings-county-court-and-family-court"),  # HASTINGS
    (217, "Haverfordwest", "haverfordwest-county-court-and-family-court"),  # HAVERFORDWEST
    (220, "Hereford", "hereford-justice-centre"),  # HEREFORD
    (221, "Hertford", "hertford-county-court-and-family-court"),  # HERTFORD
    (223, "High Wycombe", "high-wycombe-county-court-and-family-court"),  # HIGH WYCOMBE
    (227, "Horsham", "horsham-county-court-and-family-court"),  # HORSHAM
    (228, "Huddersfield", "huddersfield-county-court-and-family-court"),  # HUDDERSFIELD
    (233, "Ipswich", "ipswich-county-court-and-family-hearing-centre"),  # IPSWICH
    (239, "Kingston upon Hull", "kingston-upon-hull-combined-court-centre"),  # KINGSTON-UPON-HULL
    (240, "Kingston upon Thames", "kingston-upon-thames-county-court-and-family-court"),  # KINGSTON-UPON-THAMES
    (242, "Lancaster", "lancaster-courthouse"),  # LANCASTER
    (243, "Leeds", "leeds-combined-court-centre"),  # LEEDS
    (244, "Leicester", "leicester-county-court-and-family-court"),  # LEICESTER
    (247, "Lewes", "lewes-combined-court-centre"),  # LEWES
    (249, "Lincoln", "lincoln-county-court-and-family-court"),  # LINCOLN
    (251, "Liverpool", "liverpool-civil-and-family-court"),  # LIVERPOOL
    (253, "Llanelli", "llanelli-law-courts"),  # LLANELLI
    (258, "Luton", "luton-justice-centre"),  # LUTON
    (261, "Maidstone", "maidstone-combined-court-centre"),  # MAIDSTONE
    (262, "Manchester", "manchester-civil-justice-centre-civil-and-family-courts"),  # MANCHESTER
    (263, "Mansfield", "mansfield-magistrates-and-county-court"),  # MANSFIELD
    (266, "Mayor’s and City of London", "mayors-and-city-of-london-court"),  # MAYORS & CITY OF LONDON COURT
    (267, "Medway", "medway-county-court-and-family-court"),  # MEDWAY
    (269, "Merthyr Tydfil", "merthyr-tydfil-combined-court-centre"),  # MERTHYR TYDFIL
    (270, "Middlesbrough", "middlesbrough-county-court-at-teesside-combined-court"),  # MIDDLESBROUGH
    (388, "Milton Keynes", "milton-keynes-county-court-and-family-court"),  # MILTON KEYNES
    (271, "Mold", "mold-justice-centre"),  # MOLD
    (278, "Newcastle upon Tyne", "newcastle-civil-family-courts-and-tribunals-centre"),  # NEWCASTLE UPON TYNE
    (280, "Newport (South Wales)", "newport-south-wales-county-court-and-family-court"),  # NEWPORT ( GWENT )
    (279, "Isle of Wight", "isle-of-wight-combined-court"),  # NEWPORT ( I O W )
    (283, "North Shields", "north-shields-county-court-and-family-court"),  # NORTH SHIELDS
    (282, "Northampton", "northampton-crown-county-and-family-court-1"),  # NORTHAMPTON
    (285, "Norwich", "norwich-combined-court-centre"),  # NORWICH
    (286, "Nottingham", "nottingham-county-court-and-family-court"),  # NOTTINGHAM
    (287, "Nuneaton", "nuneaton-county-court"),  # NUNEATON
    (291, "Oxford", "oxford-combined-court-centre"),  # OXFORD
    (294, "Peterborough", "peterborough-combined-court-centre"),  # PETERBOROUGH
    (296, "Plymouth", "plymouth-combined-court"),  # PLYMOUTH
    (299, "Pontypridd", "pontypridd-county-court-and-family-court"),  # PONTYPRIDD
    (274, "Port Talbot", "port-talbot-justice-centre"),  # PORT TALBOT JUSTICE CENTRE
    (302, "Portsmouth", "portsmouth-combined-court-centre"),  # PORTSMOUTH
    (303, "Preston", "preston-combined-court-centre"),  # PRESTON
    (305, "Reading", "reading-county-court-and-family-court"),  # READING
    (308, "Rhyl", "prestatyn-justice-centre"),  # RHYL
    (387, "Romford", "romford-county-court-and-family-court"),  # ROMFORD
    (317, "Salisbury", "salisbury-law-courts"),  # SALISBURY
    (318, "Scarborough", "scarborough-justice-centre"),  # SCARBOROUGH
    (320, "Sheffield", "sheffield-combined-court-centre"),  # SHEFFIELD
    (325, "Skipton", "skipton-county-court-and-family-court"),  # SKIPTON
    (327, "Slough", "slough-county-court-and-family-court"),  # SLOUGH
    (331, "South Shields", "south-tyneside-county-court-and-family-court"),  # SOUTH SHIELDS
    (328, "Southampton", "southampton-combined-court-centre"),  # SOUTHAMPTON
    (329, "Southend", "southend-county-court-and-family-court"),  # SOUTHEND
    (315, "St Helens", "st-helens-county-court-and-family-court"),  # ST. HELENS
    (333, "Stafford", "stafford-combined-court-centre"),  # STAFFORD
    (334, "Staines", "staines-county-court-and-family-court"),  # STAINES
    (336, "Stockport", "stockport-county-court-and-family-court"),  # STOCKPORT
    (338, "Stoke-on-Trent", "stoke-on-trent-combined-court"),  # STOKE ON TRENT
    (343, "Sunderland", "sunderland-county-family-magistrates-and-tribunal-hearings"),  # SUNDERLAND
    (344, "Swansea", "swansea-civil-justice-centre"),  # SWANSEA
    (345, "Swindon", "swindon-combined-court"),  # SWINDON
    (347, "Taunton", "taunton-crown-county-and-family-court"),  # TAUNTON
    (364, "Telford", "telford-county-court-and-family-court"),  # TELFORD
    (348, "Thanet", "thanet-county-court-and-family-court"),  # THANET
    (352, "Torquay and Newton Abbot", "torquay-and-newton-abbot-county-and-family-court"),  # TORQUAY & NEWTON ABBOT
    (354, "Truro", "truro-county-court-and-family-court"),  # TRURO
    (356, "Uxbridge", "uxbridge-county-court-and-family-court"),  # UXBRIDGE
    (357, "Wakefield", "wakefield-civil-and-family-justice-centre"),  # WAKEFIELD
    (358, "Walsall", "walsall-county-and-family-court"),  # WALSALL
    (359, "Wandsworth", "wandsworth-county-court-and-family-court"),  # WANDSWORTH
    (361, "Warwick", "warwickshire-justice-centre"),  # WARWICK
    (362, "Watford", "watford-county-court-and-family-court"),  # WATFORD
    (366, "Welshpool", "welshpool-magistrates-court"),  # WELSHPOOL
    (373, "West Cumbria", "west-cumbria-courthouse"),  # WEST CUMBRIA
    (370, "Weston-super-Mare", "weston-super-mare-county-court-and-family-court"),  # WESTON-SUPER-MARE
    (371, "Weymouth", "weymouth-combined-court"),  # WEYMOUTH
    (374, "Wigan", "wigan-county-court-and-family-court"),  # WIGAN
    (375, "Willesden", "willesden-county-court-and-family-court"),  # WILLESDEN
    (376, "Winchester", "winchester-combined-court-centre"),  # WINCHESTER
    (378, "Wolverhampton", "wolverhampton-combined-court-centre"),  # WOLVERHAMPTON
    (380, "Worcester", "worcester-combined-court"),  # WORCESTER
    (383, "Worthing", "worthing-county-court-and-family-court"),  # WORTHING
    (384, "Wrexham", "wrexham-county-and-family-court"),  # WREXHAM
    (385, "Yeovil", "yeovil-county-family-and-magistrates-court"),  # YEOVIL
    (386, "York", "york-county-court-and-family-court"),  # YORK
]

# Court codes deliberately left out (see above) that can still have hearings in the data.
NOT_LOCAL = {
    700,  # County Court Online
    335, 390, 391,  # Civil National Business Centre
    807,  # Courts and Tribunals Service Centre Salford
    392,  # Bury St Edmunds Money Enforcement Business Centre
}
