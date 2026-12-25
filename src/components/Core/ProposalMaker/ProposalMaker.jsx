import {useMemo, useState} from 'react';
import {useProposal} from '@/hooks/proposal/useProposal.js';
import {useWallMaker} from '@/hooks/proposal/useWallMaker.js';
import {COLORS, PAINTS} from '@/data/canvas/mobileEditorOptions.js';
import {measurePoem} from '@/utils/canvas/wallMeasure.js';
import {validateProposal} from '@shared/proposal/schema.js';
import {formatCm} from '@shared/proposal/format.js';
import {PoemStep} from '../MobileEditor/steps/PoemStep.jsx';
import {MakerShell} from './MakerShell.jsx';
import {ReferenceLine} from './ReferenceLine.jsx';
import {PhotoStep} from './steps/PhotoStep.jsx';
import {TextStep} from './steps/TextStep.jsx';
import {MeasureStep} from './steps/MeasureStep.jsx';
import {DetailsStep} from './steps/DetailsStep.jsx';
import styles from './ProposalMaker.module.scss';

const STEPS = [
    {id: 'photo', title: 'Kies de muur'},
    {id: 'text', title: 'Kies het gedicht', isForm: true},
    {id: 'place', title: 'Zet het op zijn plek'},
    {id: 'measure', title: 'Bepaal de maat'},
    {id: 'details', title: 'Maak het voorstel', isForm: true},
];

export function ProposalMaker({onExit, onOpenSiteMenu}) {
    const [stepId, setStepId] = useState('photo');
    const proposal = useProposal();
    const {poem, reference, resetReference} = proposal;
    const maker = useWallMaker({poem, canMove: stepId !== 'measure'});
    const {design, frame, isPlacingCorners, setIsPlacingCorners} = maker;
    const {renderer, photo, photoInfo, box, corners} = design;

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

    const goTo = (id) => {
        setIsPlacingCorners(false);
        setStepId(id);
    };

    const handlePhoto = (next) => {
        maker.setPhoto(next);
        resetReference();
    };

    return (
        <MakerShell
            maker={maker}
            steps={STEPS}
            stepId={stepId}
            onStep={goTo}
            onExit={onExit}
            onOpenSiteMenu={onOpenSiteMenu}
            overlay={(
                <>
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
                </>
            )}
        >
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
        </MakerShell>
    );
}
