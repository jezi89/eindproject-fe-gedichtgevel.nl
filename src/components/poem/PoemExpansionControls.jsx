/**
 * PoemExpansionControls Component
 * Shows the actions below a collapsed poem
 * Extracted from PoemResultItem for clarity
 */

import {AnimatePresence, motion} from 'framer-motion';
import {PoemActionButtons} from './PoemActionButtons.jsx';
import {ellipsisVariants} from '@/utils/animationVariants.js';

/**
 * @param {Object} props
 * @param {boolean} props.isExpanded
 * @param {string} props.animationPhase
 * @param {boolean} [props.canvasMode]
 * @param {boolean} props.canExpand
 * @param {number} props.lineCount
 * @param {Function} [props.onLoadInCanvas]
 * @param {Function} props.onNavigateToCanvas
 * @param {Function} [props.onNavigateToRecording]
 * @param {Function} props.onToggle
 * @param {Object} props.styles
 */

export const PoemExpansionControls = ({
                                          isExpanded,
                                          animationPhase,
                                          canvasMode = false,
                                          canExpand,
                                          lineCount = 0,
                                          onLoadInCanvas,
                                          onNavigateToCanvas,
                                          onNavigateToRecording,
                                          onToggle,
                                          styles
                                      }) => {
    if (!canExpand) return null;

    return (
        <AnimatePresence mode="wait">
            {!isExpanded && animationPhase === 'idle' && (
                <motion.div
                    key="ellipsis-and-button"
                    {...ellipsisVariants}
                >
                    <PoemActionButtons
                        canvasMode={canvasMode}
                        isExpanded={false}
                        canExpand={canExpand}
                        animationPhase={animationPhase}
                        lineCount={lineCount}
                        onLoadInCanvas={onLoadInCanvas}
                        onNavigateToCanvas={onNavigateToCanvas}
                        onNavigateToRecording={onNavigateToRecording}
                        onToggle={onToggle}
                        styles={styles}
                    />
                </motion.div>
            )}
        </AnimatePresence>
    );
};