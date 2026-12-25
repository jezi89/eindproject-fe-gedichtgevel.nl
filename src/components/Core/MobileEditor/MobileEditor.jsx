import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {useNavigate} from 'react-router';
import {Icon} from '@/components/ui/Icon/Icon.jsx';
import {useMobileDesign} from '@/hooks/canvas/useMobileDesign.js';
import {usePoemGestures} from '@/hooks/canvas/usePoemGestures.js';
import {CornerHandles} from './CornerHandles.jsx';
import {BlockOutlines} from './BlockOutlines.jsx';
import {WallStep} from './steps/WallStep.jsx';
import {LinePicker} from './steps/LinePicker.jsx';
import {PoemStep} from './steps/PoemStep.jsx';
import {ShareStep} from './steps/ShareStep.jsx';
import styles from './MobileEditor.module.scss';

const STEPS = [
    {id: 'wall', label: 'Muur'},
    {id: 'poem', label: 'Gedicht'},
    {id: 'share', label: 'Delen'},
];

/** Grootste maat waarin de foto helemaal in de beschikbare ruimte past. */
function fitInside(photo, space) {
    if (!photo || !space.width || !space.height) return {width: 0, height: 0};
    const scale = Math.min(space.width / photo.width, space.height / photo.height);
    return {width: Math.round(photo.width * scale), height: Math.round(photo.height * scale)};
}

/**
 * Designgevel voor telefoons: muur kiezen, gedicht plaatsen, delen.
 * De uitgebreide editor (losse regels, sliders, print) blijft op desktop.
 */
export function MobileEditor({poemData, savedCanvasState, currentDesignId, onBack, onOpenSiteMenu}) {
    const navigate = useNavigate();
    const canvasHostRef = useRef(null);
    const spaceRef = useRef(null);
    const [step, setStep] = useState('wall');
    const [task, setTask] = useState(null); // null | 'corners' | 'lines', binnen de stap Gedicht
    const isPlacingCorners = task === 'corners';
    const [space, setSpace] = useState({width: 0, height: 0});

    const design = useMobileDesign({poem: poemData, savedState: savedCanvasState, hostRef: canvasHostRef});
    const {renderer, status, photoInfo, corners, setCorners} = design;
    const frame = useMemo(() => fitInside(photoInfo, space), [photoInfo, space]);
    const {activeBlock, handlers} = usePoemGestures({
        corners, frame, onChange: setCorners, findBlock: design.findBlock, moveBlock: design.moveBlock,
        enabled: status === 'ready' && step !== 'share' && !isPlacingCorners,
    });

    // Losse regels die op desktop zijn verplaatst of gekleurd, kan deze editor
    // niet tonen. Dan bewaren we een kopie, zodat dat werk niet verloren gaat.
    const hasDesktopEdits = Boolean(savedCanvasState) && savedCanvasState.editor !== 'mobile';

    useEffect(() => {
        const observer = new ResizeObserver(([entry]) => {
            const {width, height} = entry.contentRect;
            setSpace({width, height});
        });
        observer.observe(spaceRef.current);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (renderer && frame.width) renderer.resize(frame.width, frame.height);
    }, [renderer, frame]);

    const goTo = (id) => {
        setTask(null);
        setStep(id);
    };

    const chooseOtherPoem = useCallback(() => navigate('/'), [navigate]);

    return (
        <div className={styles.editor}>
            <header className={styles.topBar}>
                <button type="button" className={styles.iconButton} onClick={onBack} aria-label="Terug">
                    <Icon name="chevron" rotate={90}/>
                </button>
                <h1 className={styles.poemTitle}>{poemData.title}</h1>
                <button type="button" className={styles.iconButton} onClick={onOpenSiteMenu} aria-label="Menu">
                    <Icon name="menu"/>
                </button>
            </header>

            <div ref={spaceRef} className={styles.space}>
                <div
                    className={styles.frame}
                    style={{width: frame.width, height: frame.height, visibility: status === 'ready' ? 'visible' : 'hidden'}}
                    tabIndex={0}
                    role="application"
                    aria-label="Gedicht op de muur. Verplaats met de pijltjestoetsen, schaal met plus en min."
                    {...handlers}
                >
                    <div ref={canvasHostRef}/>
                    {step === 'poem' && !isPlacingCorners && design.selection?.loose && design.blockCorners && (
                        <BlockOutlines blocks={design.blockCorners} frame={frame} activeBlock={activeBlock}/>
                    )}
                    {isPlacingCorners && corners && (
                        <CornerHandles corners={corners} frame={frame} onChange={setCorners}/>
                    )}
                </div>
                {status === 'loading' && <p className={styles.status}>Muur laden</p>}
                {status === 'photo-error' && (
                    <p className={styles.status}>Deze foto is niet te openen. Kies een andere.</p>
                )}
                {status === 'error' && (
                    <p className={styles.status}>
                        De editor kan niet starten op deze telefoon. Open je ontwerp op een computer.
                    </p>
                )}
            </div>

            <section className={styles.panel} aria-label={STEPS.find(({id}) => id === step).label}>
                {step === 'wall' && <WallStep photo={design.photo} onSelect={design.setPhoto}/>}
                {step === 'poem' && task === 'lines' && (
                    <LinePicker design={design} poem={poemData} onDone={() => setTask(null)}/>
                )}
                {step === 'poem' && task !== 'lines' && (
                    <PoemStep
                        design={design}
                        isPlacingCorners={isPlacingCorners}
                        onTogglePlacingCorners={(isOn) => setTask(isOn ? 'corners' : null)}
                        onPickLines={() => setTask('lines')}
                        onChooseOtherPoem={chooseOtherPoem}
                    />
                )}
                {step === 'share' && (
                    <ShareStep
                        design={design}
                        poem={poemData}
                        designId={hasDesktopEdits ? null : currentDesignId}
                        savesCopy={hasDesktopEdits}
                    />
                )}
            </section>

            <nav className={styles.steps} aria-label="Stappen">
                {STEPS.map(({id, label}) => (
                    <button
                        key={id}
                        type="button"
                        className={styles.step}
                        aria-current={step === id ? 'step' : undefined}
                        disabled={id === 'share' && status !== 'ready'}
                        onClick={() => goTo(id)}
                    >
                        {label}
                    </button>
                ))}
            </nav>
        </div>
    );
}
