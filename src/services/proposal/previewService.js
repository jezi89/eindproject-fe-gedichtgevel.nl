import regularUrl from '@shared/fonts/Bitter-Regular.ttf?url';
import boldUrl from '@shared/fonts/Bitter-Bold.ttf?url';
import italicUrl from '@shared/fonts/Bitter-Italic.ttf?url';

const load = async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Lettertype niet geladen: ${response.status}`);
    return new Uint8Array(await response.arrayBuffer());
};

/** Het gratis voorbeeld. Wordt hier op het toestel gemaakt; er gaat niets naar de server. */
export async function createPreviewPdf(proposal, image) {
    const [{buildProposalPdf}, regular, bold, italic] = await Promise.all([
        import('@shared/proposal/buildPdf.js'), load(regularUrl), load(boldUrl), load(italicUrl),
    ]);
    const bytes = await buildProposalPdf({
        proposal,
        image: new Uint8Array(await image.arrayBuffer()),
        fonts: {regular, bold, italic},
        preview: true,
    });
    return new Blob([bytes], {type: 'application/pdf'});
}

export function downloadBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
}
