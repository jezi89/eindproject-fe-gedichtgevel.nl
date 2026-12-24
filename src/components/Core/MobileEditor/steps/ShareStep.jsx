import {useEffect, useMemo, useState} from 'react';
import {Link} from 'react-router';
import {useCanvasStorage} from '@/hooks/canvas/useCanvasStorage.js';
import {uploadCanvasImage} from '@/services/supabase/storageService.js';
import {dataUrlToBlob} from '@/utils/canvas/ownPhoto.js';
import styles from '../MobileEditor.module.scss';

const toFileName = (title) => {
    const slug = title.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return `${slug || 'gedicht'}-gedichtgevel.jpg`;
};

/** Een eigen foto staat nog alleen op de telefoon; zet hem online voor hij in een ontwerp kan. */
async function publishOwnPhoto(photo) {
    const blob = await dataUrlToBlob(photo.url);
    const {publicUrl, error} = await uploadCanvasImage(blob, `muur-${crypto.randomUUID()}.jpg`);
    if (error) throw error;
    return {...photo, url: publicUrl, thumbnail: publicUrl};
}

export function ShareStep({design, poem, designId, savesCopy}) {
    const {renderer, photo, getCanvasState, update} = design;
    const {save, isAuthenticated} = useCanvasStorage();
    const [image, setImage] = useState(null);
    const [savedId, setSavedId] = useState(designId);
    const [message, setMessage] = useState(null); // {type: 'done' | 'error', text}
    const [isSaving, setIsSaving] = useState(false);

    // Alvast klaarzetten: een telefoon opent het deelmenu alleen direct na een tik
    useEffect(() => {
        let cancelled = false;
        renderer.export()
            .then((blob) => {
                if (!cancelled) setImage(new File([blob], toFileName(poem.title), {type: 'image/jpeg'}));
            })
            .catch(() => {
                if (!cancelled) setMessage({type: 'error', text: 'De afbeelding maken lukt niet. Kies een andere muur.'});
            });
        return () => {
            cancelled = true;
        };
    }, [renderer, poem.title]);

    const canShare = useMemo(() => Boolean(image && navigator.canShare?.({files: [image]})), [image]);
    const isOwnPhoto = photo.url.startsWith('data:');

    const handleShare = async () => {
        try {
            await navigator.share({files: [image], title: poem.title});
        } catch (error) {
            // Het deelmenu wegtikken is geen fout
            if (error.name !== 'AbortError') {
                setMessage({type: 'error', text: 'Delen lukt niet. Bewaar de afbeelding en deel hem zelf.'});
            }
        }
    };

    const handleDownload = () => {
        const url = URL.createObjectURL(image);
        const link = document.createElement('a');
        link.href = url;
        link.download = image.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
    };

    const handleSave = async () => {
        setIsSaving(true);
        setMessage(null);
        try {
            const background = isOwnPhoto ? await publishOwnPhoto(photo) : photo;
            if (isOwnPhoto) update({photo: background});
            const result = await save(poem, getCanvasState(background), poem.title, savedId);
            if (!result.success) throw new Error(result.error);
            setSavedId(result.data.id);
            setMessage({type: 'done', text: 'Bewaard. Op je computer vind je dit ontwerp in je Collectiegevel.'});
        } catch (error) {
            console.error('Ontwerp bewaren mislukt:', error);
            setMessage({type: 'error', text: 'Bewaren lukt niet. Controleer je verbinding en probeer het opnieuw.'});
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <>
            <div className={styles.actions}>
                {canShare && (
                    <button type="button" className={styles.primaryButton} onClick={handleShare}>
                        Deel afbeelding
                    </button>
                )}
                <button
                    type="button"
                    className={canShare ? styles.button : styles.primaryButton}
                    onClick={handleDownload}
                    disabled={!image}
                >
                    Download
                </button>
            </div>

            {isAuthenticated ? (
                <>
                    <button type="button" className={styles.wideButton} onClick={handleSave} disabled={isSaving}>
                        {isSaving ? 'Bewaren...' : savedId ? 'Wijzigingen bewaren' : 'Bewaar in je Collectiegevel'}
                    </button>
                    {!message && isOwnPhoto && (
                        <p className={styles.hint}>Als je bewaart, komt je foto openbaar online te staan.</p>
                    )}
                    {!message && savesCopy && !savedId && (
                        <p className={styles.hint}>Dit ontwerp is op een computer gemaakt. We bewaren een kopie.</p>
                    )}
                </>
            ) : (
                <p className={styles.hint}>
                    <Link to="/login">Log in</Link> om dit ontwerp te bewaren en op je computer af te maken.
                </p>
            )}

            {message && (
                <p className={message.type === 'error' ? styles.error : styles.hint} role="status">{message.text}</p>
            )}
        </>
    );
}
