import {useNavigate, useOutletContext} from 'react-router';
import {ProposalMaker} from '@/components/Core/ProposalMaker/ProposalMaker.jsx';

export function ProposalMakerPage() {
    const navigate = useNavigate();
    const {toggleNavbarOverlay} = useOutletContext();
    return <ProposalMaker onExit={() => navigate('/muurvoorstel')} onOpenSiteMenu={toggleNavbarOverlay}/>;
}
