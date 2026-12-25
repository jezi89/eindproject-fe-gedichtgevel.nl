import {useNavigate, useOutletContext} from 'react-router';
import {PosterMaker} from '@/components/Core/PosterMaker/PosterMaker.jsx';

export function PosterMakerPage() {
    const navigate = useNavigate();
    const {toggleNavbarOverlay} = useOutletContext();
    return <PosterMaker onExit={() => navigate('/poster')} onOpenSiteMenu={toggleNavbarOverlay}/>;
}
