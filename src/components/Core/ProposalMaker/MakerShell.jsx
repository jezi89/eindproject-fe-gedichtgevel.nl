import {useEffect, useRef} from 'react';
import {Icon} from '@/components/ui/Icon/Icon.jsx';
import {CornerHandles} from '../MobileEditor/CornerHandles.jsx';
import editor from '../MobileEditor/MobileEditor.module.scss';
import styles from './ProposalMaker.module.scss';

/** Scherm van een maker: de muur, daaronder (of ernaast) de stap waar je bent. */
export function MakerShell({maker, steps, stepId, onStep, onExit, onOpenSiteMenu, overlay, children}) {
    const {design, frame, gestures, hostRef, spaceRef, isPlacingCorners, placeCorners} = maker;
    const {status, corners} = design;
    const panelRef = useRef(null);
    const index = steps.findIndex(({id}) => id === stepId);
    const step = steps[index];

    useEffect(() => {
        panelRef.current.scrollTop = 0;
    }, [stepId]);

    return (
        <div className={`${editor.editor} ${styles.maker}`} data-form={step.isForm || undefined}>
            <header className={editor.topBar}>
                <button type="button" className={editor.iconButton} onClick={onExit} aria-label="Terug naar uitleg">
                    <Icon name="chevron" rotate={90}/>
                </button>
                <h1 className={editor.poemTitle}>{step.title}</h1>
                <button type="button" className={editor.iconButton} onClick={onOpenSiteMenu} aria-label="Menu">
                    <Icon name="menu"/>
                </button>
            </header>

            <div ref={spaceRef} className={`${editor.space} ${styles.space}`}>
                <div
                    className={editor.frame}
                    style={{width: frame.width, height: frame.height, visibility: status === 'ready' ? 'visible' : 'hidden'}}
                    tabIndex={0}
                    role="application"
                    aria-label="Gedicht op de muur. Verplaats met de pijltjestoetsen, schaal met plus en min."
                    {...gestures}
                >
                    <div ref={hostRef}/>
                    {overlay}
                    {isPlacingCorners && corners && (
                        <CornerHandles corners={corners} frame={frame} onChange={placeCorners}/>
                    )}
                </div>
                {status === 'loading' && <p className={editor.status}>Muur laden</p>}
                {status === 'photo-error' && <p className={editor.status}>Deze foto is niet te openen. Kies een andere.</p>}
                {status === 'error' && (
                    <p className={editor.status}>De maker kan niet starten op dit apparaat. Probeer het op een computer.</p>
                )}
            </div>

            <section ref={panelRef} className={`${editor.panel} ${styles.panel}`} aria-label={step.title}>
                {children}
            </section>

            <nav className={styles.steps} aria-label="Stappen">
                <button type="button" onClick={() => onStep(steps[index - 1].id)} disabled={index === 0}>Vorige</button>
                <span>Stap {index + 1} van {steps.length}</span>
                {index < steps.length - 1
                    ? <button type="button" className={styles.next} onClick={() => onStep(steps[index + 1].id)}>Verder</button>
                    : <span aria-hidden="true"/>}
            </nav>
        </div>
    );
}
