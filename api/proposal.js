import {readFile} from 'node:fs/promises';
import {buildProposalPdf} from '../shared/proposal/buildPdf.js';
import {handle} from '../server/http.js';
import {createOrderService} from '../server/orders.js';

// Voluit geschreven, zodat Vercel ziet welke bestanden mee moeten
const readFonts = async () => {
    const [regular, bold, italic] = await Promise.all([
        readFile(new URL('../shared/fonts/Bitter-Regular.ttf', import.meta.url)),
        readFile(new URL('../shared/fonts/Bitter-Bold.ttf', import.meta.url)),
        readFile(new URL('../shared/fonts/Bitter-Italic.ttf', import.meta.url)),
    ]);
    return {regular, bold, italic};
};

export const GET = handle(async (request) => {
    const token = new URL(request.url).searchParams.get('token');
    const {order, image} = await createOrderService().getDelivery(token);
    const pdf = await buildProposalPdf({
        proposal: order.proposal,
        image,
        fonts: await readFonts(),
        reference: String(order.number),
        date: order.created_at,
    });
    return new Response(pdf, {
        headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename="muurvoorstel-${order.number}.pdf"`,
            'Cache-Control': 'no-store',
            'X-Robots-Tag': 'noindex',
        },
    });
});
