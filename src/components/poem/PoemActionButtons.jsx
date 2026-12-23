/**
 * PoemActionButtons Component
 * Acties onder een gedicht: eerst verder lezen, daarna wat je ermee kunt doen.
 */

import {memo} from 'react';
import {motion} from 'framer-motion';
import {Icon} from '@/components/ui/Icon/Icon.jsx';
import {buttonVariants} from '@/utils/animationVariants.js';

export const PoemActionButtons = memo(({
                                           canvasMode = false,
                                           isExpanded = false,
                                           canExpand = false,
                                           animationPhase = 'idle',
                                           hiddenLinesLength = 0,
                                           lineCount = 0,
                                           onLoadInCanvas,
                                           onNavigateToCanvas,
                                           onNavigateToRecording,
                                           onToggle,
                                           styles,
                                           className = ''
                                       }) => {

    // Animation delay for expanded state buttons
    const expandedButtonDelay = 0.4 + (hiddenLinesLength * 0.06);
    const toggleDisabled = !['idle', 'complete', 'revealing'].includes(animationPhase);

    return (
        <motion.div
            className={`${styles.poemActions} ${className}`}
            initial={buttonVariants.container.initial}
            animate={buttonVariants.container.animate}
            exit={buttonVariants.container.exit}
            transition={{
                ...buttonVariants.container.transition,
                // Add delay for expanded state
                delay: isExpanded ? expandedButtonDelay : 0,
                duration: isExpanded ? 0.6 : 0.3,
                ease: isExpanded ? [0.25, 0.46, 0.45, 0.94] : undefined,
            }}
        >
            {canExpand && (
                <button
                    type="button"
                    className={styles.readToggle}
                    onClick={onToggle}
                    disabled={toggleDisabled}
                    aria-expanded={isExpanded}
                >
                    {isExpanded ? 'Inklappen' : `Lees alle ${lineCount} regels`}
                    <Icon name="chevron" rotate={isExpanded ? 180 : 0}/>
                </button>
            )}

            <div className={styles.actionRow}>
                {onNavigateToRecording && (
                    <button type="button" className={styles.actionLink} onClick={onNavigateToRecording}>
                        Spreek in
                    </button>
                )}
                <button
                    type="button"
                    className={styles.actionLink}
                    onClick={canvasMode ? onLoadInCanvas : onNavigateToCanvas}
                >
                    {canvasMode ? 'Laad in ontwerp' : 'Op een gevel'}
                </button>
            </div>
        </motion.div>
    );
});
