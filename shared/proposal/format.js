const euro = new Intl.NumberFormat('nl-NL', {style: 'currency', currency: 'EUR'});
const decimal = new Intl.NumberFormat('nl-NL', {maximumFractionDigits: 1});
const area = new Intl.NumberFormat('nl-NL', {minimumFractionDigits: 1, maximumFractionDigits: 1});
const day = new Intl.DateTimeFormat('nl-NL', {dateStyle: 'long', timeZone: 'Europe/Amsterdam'});

export const formatEuro = (cents) => (cents % 100
    ? euro.format(cents / 100)
    : euro.format(cents / 100).replace(',00', ''));

/** Een meting op een foto is op de centimeter nauwkeurig, meer beloven we niet. */
export const formatCm = (cm) => `${decimal.format(cm < 10 ? Math.round(cm * 2) / 2 : Math.round(cm))}\u00a0cm`;

export const formatArea = (width, height) => `${area.format((width * height) / 10000)}\u00a0m²`;

export const formatDate = (date) => day.format(new Date(date));

export const RIGHTS = {
    own: 'De aanvrager heeft het gedicht zelf geschreven.',
    permission: 'De aanvrager heeft toestemming van de dichter of de erven.',
    free: 'De dichter is langer dan zeventig jaar dood. Het gedicht is rechtenvrij.',
};
