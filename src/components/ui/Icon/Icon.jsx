import PropTypes from 'prop-types';

/**
 * Lijniconen in de stijl van de site. Alleen voor knoppen zonder tekst of als
 * richtingaanwijzer; een knop met tekst heeft geen icoon nodig.
 * Schaalt mee met font-size en neemt de tekstkleur over.
 */
const PATHS = {
    close: <path d="M6 6l12 12M18 6L6 18"/>,
    menu: <path d="M4 7h16M4 12h16M4 17h16"/>,
    chevron: <path d="M6 9.5l6 6 6-6"/>,
    reset: <path d="M5 5v5h5M5.6 10A7.5 7.5 0 1 1 4.5 14"/>,
    swap: <path d="M4 9h15l-4-4M20 15H5l4 4"/>,
    star: <path d="M12 4l2.4 5.1 5.6.7-4.1 3.8 1.1 5.5-5-2.8-5 2.8 1.1-5.5L4 9.8l5.6-.7z"/>,
    trash: <path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7M10.5 10.5v5.5M13.5 10.5v5.5"/>,
    mic: <path d="M12 4a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-5 0v-5A2.5 2.5 0 0 1 12 4zM6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v3"/>,
    wall: <path d="M4 5h16v14H4zM4 9.7h16M4 14.3h16M12 5v4.7M8 9.7v4.6M16 9.7v4.6M12 14.3V19"/>,
    drop: <path d="M12 4c3.4 4 5.5 6.7 5.5 9.6a5.5 5.5 0 0 1-11 0C6.5 10.7 8.6 8 12 4z"/>,
    keyboard: <path d="M3.5 7h17v10h-17zM7 10.5h.01M10.3 10.5h.01M13.6 10.5h.01M17 10.5h.01M8 14h8"/>,
    pause: <path d="M9 6v12M15 6v12"/>,
    marker: <path d="M5 19h14M8 15l-1-3 7.5-7.5 4 4L11 16z"/>,
};

export function Icon({name, filled = false, rotate = 0, className}) {
    return (
        <svg
            className={className}
            width="1em"
            height="1em"
            viewBox="0 0 24 24"
            fill={filled ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={rotate ? {transform: `rotate(${rotate}deg)`} : undefined}
            aria-hidden="true"
            focusable="false"
        >
            {PATHS[name]}
        </svg>
    );
}

Icon.propTypes = {
    name: PropTypes.oneOf(Object.keys(PATHS)).isRequired,
    filled: PropTypes.bool,
    rotate: PropTypes.number,
    className: PropTypes.string,
};
