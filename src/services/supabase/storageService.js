/**
 * Service for handling file uploads to Supabase Storage
 *
 * @module services/supabase/storageService
 */

import { supabase } from './supabase';

const BUCKET_NAME = 'shared-poem-designs';
// Besloten: alleen de eigenaar kan bij zijn eigen map (zie de storage policies)
const PRIVATE_BUCKET = 'user_uploads';
const SIGNED_URL_SECONDS = 60 * 60 * 24;

/**
 * Uploads an image blob to the shared designs bucket
 *
 * @param {Blob} imageBlob - The image blob to upload (must be JPEG)
 * @param {string} fileName - The desired filename (e.g., 'design-uuid.jpg')
 * @returns {Promise<{path: string, publicUrl: string, error: object}>} Result object
 */
export const uploadCanvasImage = async (imageBlob, fileName) => {
    try {
        // 1. Upload the file
        const { data, error } = await supabase
            .storage
            .from(BUCKET_NAME)
            .upload(fileName, imageBlob, {
                contentType: 'image/jpeg',
                cacheControl: '3600',
                upsert: false
            });

        if (error) {
            console.error('❌ Supabase Upload Error:', error);
            return { error };
        }

        // 2. Get the public URL
        const { data: { publicUrl } } = supabase
            .storage
            .from(BUCKET_NAME)
            .getPublicUrl(data.path);

        return {
            path: data.path,
            publicUrl,
            error: null
        };

    } catch (err) {
        console.error('❌ Unexpected Upload Error:', err);
        return { error: err };
    }
};

/**
 * Bewaart een eigen muurfoto waar alleen de gebruiker zelf bij kan.
 *
 * @param {Blob} imageBlob - JPEG
 * @param {string} userId - eigenaar; de foto komt in de map met dit id
 * @returns {Promise<string>} het pad in de besloten bucket
 */
export async function uploadPrivatePhoto(imageBlob, userId) {
    const path = `${userId}/muur-${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage
        .from(PRIVATE_BUCKET)
        .upload(path, imageBlob, { contentType: 'image/jpeg' });
    if (error) throw error;
    return path;
}

/**
 * Tijdelijke links naar besloten foto's, een dag geldig.
 *
 * @param {string[]} paths
 * @returns {Promise<Map<string, string>>} link per pad; ontbreekt als het niet lukt
 */
export async function getPrivatePhotoUrls(paths) {
    if (!paths.length) return new Map();
    const { data, error } = await supabase.storage
        .from(PRIVATE_BUCKET)
        .createSignedUrls(paths, SIGNED_URL_SECONDS);
    if (error) {
        console.error('Eigen foto ophalen mislukt:', error);
        return new Map();
    }
    return new Map(data.filter((item) => item.signedUrl).map((item) => [item.path, item.signedUrl]));
}
