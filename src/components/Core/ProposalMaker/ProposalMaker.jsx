import {useCallback, useDeferredValue, useEffect, useMemo, useRef, useState} from 'react';
import {Icon} from '@/components/ui/Icon/Icon.jsx';
import {useMobileDesign} from '@/hooks/canvas/useMobileDesign.js';
import {usePoemGestures} from '@/hooks/canvas/usePoemGestures.js';
import {useProposal} from '@/hooks/proposal/useProposal.js';
import {COLORS, PAINTS} from '@/data/canvas/mobileEditorOptions.js';
import {PROPOSAL_FONTS} from '@/data/proposal/options.js';
import {measurePoem} from '@/utils/canvas/wallMeasure.js';
import {validateProposal} from '@shared/proposal/schema.js';
import {formatCm} from '@shared/proposal/format.js';
import {CornerHandles} from '../MobileEditor/CornerHandles.jsx';
import {PoemStep} from '../MobileEditor/steps/PoemStep.jsx';
import {ReferenceLine} from './ReferenceLine.jsx';
import {PhotoStep} from './steps/PhotoStep.jsx';
import {TextStep} from './steps/TextStep.jsx';
import {MeasureStep} from './steps/MeasureStep.jsx';
import {DetailsStep} from './steps/DetailsStep.jsx';
import editor from '../MobileEditor/MobileEditor.module.scss';
import styles from './ProposalMaker.module.scss';

const STEPS = [
    {id: 'photo', title: 'Kies de muur'},
    {id: 'text', title: 'Kies het gedicht', isForm: true},
    {id: 'place', title: 'Zet het op zijn plek'},
    {id: 'measure', title: 'Bepaal de maat'},
    {id: 'details', title: 'Maak het voorstel', isForm: true},
];

const EMPTY_LINES = [' '];

/** Grootste maat waarin de foto helemaal in de beschikbare ruimte past. */
function fitInside(photo, space) {
    if (!photo || !space.width || !space.height) return {width: 0, height: 0};
    const scale = Math.min(space.width / photo.width, space.height / photo.height);
    return {width: Math.round(photo.width * scale), height: Math.round(photo.height * scale)};
}

export function ProposalMaker({onExit, onOpenSiteMenu}) {
    const hostRef = useRef(null);
    const spaceRef = useRef(null);
    const panelRef = useRef(null);
    const [stepId, setStepId] = useState('photo');
    const [isPlacingCorners, setIsPlacingCorners] = useState(false);
    const [space, setSpace] = useState({width: 0, height: 0});

    const proposal = useProposal();
    const {poem, reference, resetReference} = proposal;
    // Tijdens het typen loopt de muur achter, zodat het toetsenbord soepel blijft
    const deferredPoem = useDeferredValue(poem);
    const wallPoem = useMemo(() => ({
        ...deferredPoem, lines: deferredPoem.lines.length ? deferredPoem.lines : EMPTY_LINES,
    }), [deferredPoem]);
    const design = useMobileDesign({poem: wallPoem, savedState: null, hostRef, availableFonts: PROPOSAL_FONTS});
    const {renderer, status, photo, photoInfo, box, corners, setCorners, update} = design;

    // Zolang niemand het gedicht heeft verplaatst, mag het vanzelf meeschalen
    const isPlacedByHand = useRef(false);
    const placeCorners = useCallback((next) => {
        isPlacedByHand.current = true;
        setCorners(next);
    }, [setCorners]);

    const frame = useMemo(() => fitInside(photoInfo, space), [photoInfo, space]);
    const gestures = usePoemGestures({
        corners, frame, onChange: placeCorners,
        enabled: status === 'ready' && stepId !== 'measure' && !isPlacingCorners,
    });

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

    // Een ander gedicht heeft een andere vorm en begint daarom weer in het midden.
    // Een verbeterde typefout laat een zelfgekozen plek met rust.
    const previousPoem = useRef(poem);
    useEffect(() => {
        const previous = previousPoem.current;
        if (previous === poem) return;
        previousPoem.current = poem;
        if (previous.id === poem.id && isPlacedByHand.current) return;
        isPlacedByHand.current = false;
        update({placement: null});
    }, [poem, update]);

    const measurements = useMemo(() => {
        if (!renderer || !box || !corners || !photoInfo) return null;
        return measurePoem({
            box, corners, reference,
            photo: {...photoInfo, focal35: photo.focal35},
            lines: renderer.getLines(),
        });
    }, [renderer, box, corners, photoInfo, photo.focal35, reference]);

    const {place, motivation, name, organisation} = proposal.details;
    const validated = useMemo(() => validateProposal({
        poem,
        style: {
            font: design.font,
            color: design.color,
            colorName: COLORS.find(({value}) => value === design.color)?.name ?? '',
            paint: PAINTS[design.paint]?.name ?? '',
        },
        measurements: measurements && {...measurements, reference},
        place,
        motivation,
        applicant: {name, organisation},
    }), [poem, design.font, design.color, design.paint, measurements, reference, place, motivation, name, organisation]);

    const index = STEPS.findIndex(({id}) => id === stepId);
    const step = STEPS[index];
    const goTo = (id) => {
        setIsPlacingCorners(false);
        setStepId(id);
        panelRef.current.scrollTop = 0;
    };

    const handlePhoto = (next) => {
        isPlacedByHand.current = false;
        design.setPhoto(next);
        resetReference();
    };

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
                    {isPlacingCorners && corners && (
                        <CornerHandles corners={corners} frame={frame} onChange={placeCorners}/>
                    )}
                    {stepId === 'measure' && (
                        <ReferenceLine
                            reference={reference}
                            frame={frame}
                            photoUrl={photo.url}
                            onChange={proposal.setReference}
                        />
                    )}
                    {stepId === 'place' && measurements && (
                        <p className={styles.size}>{formatCm(measurements.width)} × {formatCm(measurements.height)}</p>
                    )}
                </div>
                {status === 'loading' && <p className={editor.status}>Muur laden</p>}
                {status === 'photo-error' && <p className={editor.status}>Deze foto is niet te openen. Kies een andere.</p>}
                {status === 'error' && (
                    <p className={editor.status}>De maker kan niet starten op dit apparaat. Probeer het op een computer.</p>
                )}
            </div>

            <section ref={panelRef} className={`${editor.panel} ${styles.panel}`} aria-label={step.title}>
                {stepId === 'photo' && <PhotoStep photo={photo} onSelect={handlePhoto}/>}
                {stepId === 'text' && <TextStep proposal={proposal}/>}
                {stepId === 'place' && (
                    <PoemStep
                        design={design}
                        isPlacingCorners={isPlacingCorners}
                        onTogglePlacingCorners={setIsPlacingCorners}
                    />
                )}
                {stepId === 'measure' && (
                    <MeasureStep
                        key={photo.url.length}
                        reference={reference}
                        measurements={measurements}
                        onChange={proposal.setReference}
                    />
                )}
                {stepId === 'details' && (
                    <DetailsStep
                        proposal={proposal}
                        validated={validated}
                        isDemoWall={photo.source !== 'own'}
                        exportImage={() => renderer.export()}
                        onGoTo={goTo}
                    />
                )}
            </section>

            <nav className={styles.steps} aria-label="Stappen">
                <button type="button" onClick={() => goTo(STEPS[index - 1].id)} disabled={index === 0}>Vorige</button>
                <span>Stap {index + 1} van {STEPS.length}</span>
                {index < STEPS.length - 1
                    ? <button type="button" className={styles.next} onClick={() => goTo(STEPS[index + 1].id)}>Verder</button>
                    : <span aria-hidden="true"/>}
            </nav>
        </div>
    );
}
