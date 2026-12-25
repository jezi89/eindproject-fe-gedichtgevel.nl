import {useMemo, useState} from 'react';
import {useProposal} from '@/hooks/proposal/useProposal.js';
import {useWallMaker} from '@/hooks/proposal/useWallMaker.js';
import {useLetterRenderer} from '@/hooks/poster/useLetterRenderer.js';
import {BASE_LAYOUT, COLORS, PAINTS} from '@/data/canvas/mobileEditorOptions.js';
import {RELIEF_MATERIALS} from '@/data/canvas/relief.js';
import {POSTER_WALLS} from '@/data/poster/walls.js';
import {hasPrintPhoto, preparePosterPhoto} from '@/services/poster/posterPhoto.js';
import {createPrintFile} from '@/services/poster/printFile.js';
import {getProduct} from '@shared/proposal/products.js';
import {validatePoster} from '@shared/proposal/schema.js';
import {PoemStep} from '../MobileEditor/steps/PoemStep.jsx';
import {MakerShell} from '../ProposalMaker/MakerShell.jsx';
import {PhotoStep} from '../ProposalMaker/steps/PhotoStep.jsx';
import {TextStep} from '../ProposalMaker/steps/TextStep.jsx';
import {CropSlider} from './CropSlider.jsx';
import {LetterChoice} from './LetterChoice.jsx';
import {PosterOrderStep} from './steps/PosterOrderStep.jsx';
import editor from '../MobileEditor/MobileEditor.module.scss';
import styles from './PosterMaker.module.scss';

const STEPS = [
    {id: 'photo', title: 'Kies de muur'},
    {id: 'text', title: 'Kies het gedicht', isForm: true},
    {id: 'place', title: 'Zet het op zijn plek'},
    {id: 'order', title: 'Bestel je poster', isForm: true},
];
const EMPTY_DETAILS = {name: '', street: '', postalCode: '', city: '', country: 'NL', email: ''};
const POSTER_LAYOUT = {...BASE_LAYOUT, authorBelow: true};
const {print} = getProduct('poster');

function describeLetters({letters, color, paint}) {
    if (letters !== 'verf') return RELIEF_MATERIALS[letters].name;
    const name = COLORS.find(({value}) => value === color)?.name ?? '';
    return `Verf, ${name.toLowerCase()}, ${PAINTS[paint].name.toLowerCase()}`;
}

export function PosterMaker({onExit, onOpenSiteMenu}) {
    const [stepId, setStepId] = useState('photo');
    const order = useProposal({emptyDetails: EMPTY_DETAILS, draftKey: 'gedichtgevel-poster'});
    const {poem, details} = order;
    const maker = useWallMaker({poem, walls: POSTER_WALLS, baseLayout: POSTER_LAYOUT, draftKey: 'gedichtgevel-poster-ontwerp'});
    const {design, frame, wallPoem, isPlacingCorners, setIsPlacingCorners} = maker;
    const {photo} = design;
    const light = photo.light ?? design.light;
    const letters = useLetterRenderer({design, frame, light});

    const validated = useMemo(() => {
        const {email: _, ...recipient} = details;
        return validatePoster({poem, letters: describeLetters(design), recipient});
    }, [poem, details, design]);

    const goTo = (id) => {
        setIsPlacingCorners(false);
        setStepId(id);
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
                    <div ref={letters.layerRef} className={styles.layer} hidden={letters.state !== 'ready'}/>
                    {letters.state === 'busy' && <p className={styles.busy} role="status">Letters maken...</p>}
                </>
            )}
        >
            {stepId === 'photo' && (
                <PhotoStep
                    photo={photo}
                    onSelect={maker.setPhoto}
                    walls={POSTER_WALLS}
                    preparePhoto={preparePosterPhoto}
                    hint="Een foto van een muur die iets voor je betekent, zoals je oude huis of je eigen straat."
                    wallsHint="Of kies een van deze muren."
                >
                    <CropSlider key={photo.originalId ?? 'muur'} photo={photo} onChange={maker.setPhoto}/>
                </PhotoStep>
            )}
            {stepId === 'text' && <TextStep proposal={order}/>}
            {stepId === 'place' && (
                <>
                    <PoemStep
                        design={design}
                        isPlacingCorners={isPlacingCorners}
                        onTogglePlacingCorners={setIsPlacingCorners}
                        letterChoice={<LetterChoice design={design}/>}
                    />
                    {letters.error && <p className={editor.error} role="alert">{letters.error}</p>}
                </>
            )}
            {stepId === 'order' && (
                <PosterOrderStep
                    order={order}
                    validated={validated}
                    photo={photo}
                    hasPrintPhoto={hasPrintPhoto(photo)}
                    letterError={letters.error}
                    createPrintFile={() => createPrintFile({
                        design, poem: wallPoem, light, size: print.pixels, renderLetters: letters.render,
                    })}
                    onGoTo={goTo}
                />
            )}
        </MakerShell>
    );
}
