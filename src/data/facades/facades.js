/**
 * Schetsen van gedichten op bestaande gevels. Elk feit heeft een bron in
 * `sources`. Niemand is nog benaderd: noem een maker of eigenaar nooit als partner.
 */
export const FACADES = [
    {
        id: 'tollenshuis',
        when: 'Alleen in bloei',
        place: 'Tollenshuis, Rijswijk',
        address: 'Herenstraat 67',
        poem: ['Maar de Meimaand bragt het leven', 'En zij trad het roosje dood!'],
        poet: 'Hendrik Tollens, Bij den dood van mijn dochtertje',
        why: [
            'In dit huis woonde Hendrik Tollens van 1846 tot zijn dood in 1856. Hij schreef een gedicht bij de dood van zijn dochtertje. De maand die alles laat bloeien, trapt daarin zijn roosje kapot.',
            'De eerste regel groeit tegen de gevel. De tweede ligt in gevallen blaadjes op de klinkers. Wie naar de voordeur loopt, loopt eroverheen.',
        ],
        details: [
            {term: 'Materiaal', text: 'Klimrozen op draden, en letters verdiept in de klinkers waar de blaadjes in blijven liggen. In de winter zie je alleen de doornen.'},
            {term: 'Wie kan het maken', text: 'Een hovenier, met rozen van een kweker zoals Jan Spek Rozen in Boskoop.'},
            {term: 'Wie moet ja zeggen', text: 'Museum Rijswijk, dat in het huis zit, en de gemeente. Het huis is een rijksmonument.'},
        ],
        image: {
            file: 'tollenshuis',
            width: 1600,
            height: 1200,
            alt: 'Het Tollenshuis in Rijswijk. Over de gevel staat in roze klimrozen: Maar de Meimaand bragt het leven. Op de grond ligt in rozenblaadjes: En zij trad het roosje dood.',
            credit: 'Michiel1972',
            creditUrl: 'https://commons.wikimedia.org/wiki/File:RM20048_Rijswijk_-_Herenstraat_67.jpg',
            licence: 'CC BY-SA 3.0',
            licenceUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
            shareAlike: true,
        },
        sources: [
            {label: 'Rijksmonumentenregister, nummer 20048', url: 'https://monumentenregister.cultureelerfgoed.nl/monumenten/pdf/20048'},
            {label: 'Rijksmuseum, over het huis', url: 'https://www.rijksmuseum.nl/en/collection/RP-P-1889-A-15187'},
            {label: 'DBNL, het gedicht', url: 'https://dbnl.org/tekst/toll003geza03_01/toll003geza03_01_0035.php'},
            {label: 'Boom in Business, over Jan Spek Rozen', url: 'https://boom-in-business.nl/upload/artikelen/bt110janspek.pdf'},
        ],
    },
    {
        id: 'volharding',
        when: 'Alleen \u2019s nachts',
        place: 'De Volharding, Den Haag',
        address: 'Grote Markt 22',
        poem: ['Zie je ik hou van je,', 'ik vin je zoo lief en zoo licht \u2013', 'je oogen zijn zoo vol licht,', 'ik hou van je, ik hou van je.'],
        poet: 'Herman Gorter',
        why: [
            'Dit gebouw uit 1928 is gemaakt om letters te dragen. De banden van melkglas zijn twee meter hoog en zeventig centimeter diep, zodat iemand erin kon lopen om teksten op te hangen.',
            'Links vier banden, rechts vier banden. De eerste strofe van Gorter heeft vier regels, de tweede ook.',
        ],
        details: [
            {term: 'Materiaal', text: 'Neon achter het glas. Overdag zie je niets en aan de gevel verandert niets.'},
            {term: 'Wie kan het maken', text: 'Een neonblazer die in de glasband wil klimmen. Die zoeken we nog.'},
            {term: 'Wie moet ja zeggen', text: 'De eigenaar van het gebouw en de gemeente Den Haag.'},
        ],
        image: {
            file: 'volharding',
            width: 1600,
            height: 1134,
            alt: 'Het gebouw De Volharding bij nacht. In de acht glasbanden branden de eerste twee strofen van Zie je ik hou van je.',
            credit: 'Fred Romero',
            creditUrl: 'https://commons.wikimedia.org/wiki/File:Den_Haag_-_De_Volharding_(25949924548).jpg',
            licence: 'CC BY 2.0',
            licenceUrl: 'https://creativecommons.org/licenses/by/2.0/',
        },
        sources: [
            {label: 'Architectuurgids, over de glasbanden', url: 'https://www.architectureguide.nl/project/item/prj_id/757/alfa/C'},
        ],
    },
    {
        id: 'hotel-new-york',
        when: 'Alleen als het regent',
        place: 'Hotel New York, Rotterdam',
        address: 'Koninginnenhoofd 1',
        poem: ['mijn lief, mijn lief, o waar gebleven'],
        poet: 'J.H. Leopold, Om mijn oud woonhuis peppels staan',
        why: [
            'Hier zat de Holland-Amerika Lijn. Vanaf deze kade begonnen miljoenen emigranten aan een nieuw leven, en bleef er steeds iemand achter.',
            'Leopold gaf les op een gymnasium in Rotterdam. In zijn gedicht regent het, en keert deze ene regel telkens terug. Op de stoep keert hij terug bij elke bui.',
        ],
        details: [
            {term: 'Materiaal', text: 'Een waterafstotende laag, door een sjabloon gespoten. Droog is hij onzichtbaar, bij regen blijven de letters licht. Hij slijt vanzelf weg, volgens een fabrikant na twee tot vier maanden.'},
            {term: 'Wie kan het maken', text: 'Een ontwerper die dit al eens deed. Mari\u00eblle Coppes en Eli\u0161ka Slov\u00e1kov\u00e1 maakten in 2017 zulke regenteksten in Eindhoven.'},
            {term: 'Wie moet ja zeggen', text: 'De beheerder van de stoep, waarschijnlijk de gemeente Rotterdam.'},
        ],
        image: {
            file: 'hotel-new-york',
            width: 1600,
            height: 1145,
            alt: 'Voorbijgangers in de regen voor Hotel New York. Op de natte stoep staat in droge letters: mijn lief, mijn lief, o waar gebleven.',
            credit: 'Wouter Hagens',
            creditUrl: 'https://commons.wikimedia.org/wiki/File:Hotel_New_York,_Rotterdam_in_the_rain.jpg',
            licence: 'CC BY-SA 4.0',
            licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
            shareAlike: true,
        },
        sources: [
            {label: 'Holland America Line, over het gebouw', url: 'https://www.hollandamerica.com/content/dam/hal/inventory-assets/newsroom/presskits/History/hotel-new-york-fact-sheet-final-ada.pdf'},
            {label: 'DBNL, het gedicht', url: 'https://dbnl.org/tekst/leop004verz04_01/leop004verz04_01_0007.php'},
            {label: 'Innovation Origins, over tekst die bij regen verschijnt', url: 'https://ioplus.nl/archive/nl/smilefactor-droge-humor-de-regen/'},
        ],
    },
];
