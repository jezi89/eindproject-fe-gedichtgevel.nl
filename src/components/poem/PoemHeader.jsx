/**
 * PoemHeader Component
 * Displays poem title and author information
 * Extracted from PoemResultItem for modularity
 *
 * @component
 * @param {Object} props
 * @param {{display: string, title?: string}} props.title - Title object with display and optional title string.
 * @param {{display: string, title?: string}} props.author - Author object with display and optional title string.
 * @param {Object} props.styles - CSS module or style object for class names.
 */

import {memo} from 'react';
import {Icon} from '@/components/ui/Icon/Icon.jsx';

export const PoemHeader = memo(({title, author, styles, isFavorite, onToggleFavorite}) => {
    const favoriteLabel = isFavorite ? 'Verwijder uit favorieten' : 'Bewaar als favoriet';

    return (
        <div className={styles.cardHeader}>
            <h3 className={styles.poemTitle} title={title.title}>
                {title.display}
            </h3>
            <p className={styles.poemAuthor} title={author.title}>
                {author.display}
            </p>
            <button
                type="button"
                className={styles.favoriteButton}
                onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite();
                }}
                aria-pressed={isFavorite}
                aria-label={favoriteLabel}
                title={favoriteLabel}
            >
                <Icon name="star" filled={isFavorite}/>
            </button>
        </div>
    );
});
