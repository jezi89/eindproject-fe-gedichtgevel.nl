// src/components/Core/Canvas/components/ShortcutFeedback.jsx
import {Icon} from '@/components/ui/Icon/Icon.jsx';
import React from 'react';
import { createPortal } from 'react-dom';
import styles from './ShortcutFeedback.module.scss';

export default function ShortcutFeedback({ activeShortcut }) {
  if (!activeShortcut) return null;

  const feedbackContent = (
    <div className={styles.feedbackContainer}>
      <div className={styles.feedbackCard}>
        <span className={styles.feedbackIcon}><Icon name="keyboard" /></span>
        <span className={styles.feedbackText}>{activeShortcut}</span>
      </div>
    </div>
  );

  return createPortal(feedbackContent, document.body);
}
