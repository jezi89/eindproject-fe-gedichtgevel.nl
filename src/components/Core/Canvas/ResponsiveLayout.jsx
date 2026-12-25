import {Icon} from '@/components/ui/Icon/Icon.jsx';
import React, {memo} from 'react';
import styles from './ResponsiveLayout.module.scss';

export const ResponsiveLayout = memo(
  ({
    layout,
    controls,
    canvas,
    navigation,
    previewState = "normal",
    layoutPosition = "standard", // 'standard' (Controls Left) or 'swapped' (Controls Right)
    onToggleLayoutPosition,
    isMobile,
    onMobilePanel,
    onOpenSiteMenu,
  }) => {
    const getLayoutClass = () => {
      let className = styles.layoutContainer;
      if (previewState === "dimmed") className += ` ${styles.dimmed}`;
      else if (previewState === "preview") className += ` ${styles.preview}`;
      if (isMobile) className += ` ${styles.mobile}`;
      return className;
    };

    const isSwapped = layoutPosition === "swapped";

    const controlsPanelClass = `${styles.controlsPanel} ${
      !layout.controlsVisible ? styles.collapsed : ""
    } ${isSwapped ? styles.swapped : ""}`;
    const navPanelClass = `${styles.navPanel} ${
      !layout.navVisible ? styles.collapsed : ""
    } ${isSwapped ? styles.swapped : ""}`;

    const openControlsBtnClass = `${styles.openButton} ${
      styles.openControlsButton
    } ${isSwapped ? styles.swapped : ""}`;
    const openNavBtnClass = `${styles.openButton} ${styles.openNavButton} ${
      isSwapped ? styles.swapped : ""
    }`;

    return (
      <div className={getLayoutClass()}>
        {/* Canvas - Always full size, bottom layer (z-index: 1) */}
        <div className={styles.canvasWrapper}>
          {canvas}

          {/* Open Buttons - Render OVER canvas when panels collapsed */}
          {/* Desktop Open Buttons - Hide on Mobile */}
          {!isMobile && !layout.controlsVisible && (
            <button
              className={openControlsBtnClass}
              onClick={layout.toggleControls}
              aria-label="Open styling controls"
            >
              <Icon name="menu" />
            </button>
          )}

          {!isMobile && !layout.navVisible && (
            <button
              className={openNavBtnClass}
              onClick={layout.toggleNav}
              aria-label="Open navigation"
            >
              <Icon name="menu" />
            </button>
          )}
        </div>

        {/* Controls Panel */}
        <div className={controlsPanelClass}>
          {React.cloneElement(controls, {
            toggle: layout.toggleControls,
            onToggleLayoutPosition: onToggleLayoutPosition, // Pass toggle handler
          })}
        </div>

        {/* Navigation Panel */}
        <div className={navPanelClass}>
          {React.cloneElement(navigation, {
            navWidth: layout.navWidth,
            navVisible: layout.navVisible,
            toggle: layout.toggleNav,
          })}
        </div>

        {/* Mobiel: vaste werkbalk binnen duimbereik, met tekstlabels */}
        {isMobile && onMobilePanel && (
          <div className={styles.mobileToolbar}>
            <button
              type="button"
              className={styles.mobileToolbarButton}
              onClick={() => onMobilePanel("controls")}
              aria-expanded={layout.controlsVisible}
            >
              Vormgeven
            </button>
            <button
              type="button"
              className={styles.mobileToolbarButton}
              onClick={() => onMobilePanel("nav")}
              aria-expanded={layout.navVisible}
            >
              Plaatsen en delen
            </button>
            <button
              type="button"
              className={styles.mobileToolbarButton}
              onClick={onOpenSiteMenu}
            >
              Menu
            </button>
          </div>
        )}
      </div>
    );
  }
);
