/**
 * Canvas State Serializer
 *
 * Handles serialization and deserialization of canvas state for database storage.
 * Converts useCanvasState data to/from JSONB format for Supabase.
 */

/**
 * Serialize canvas state for database storage
 * @param {Object} canvasState - Full state from useCanvasState
 * @param {Object} poemData - Poem data from canvas
 * @returns {Object} Serialized design settings for JSONB storage
 */
export function serializeCanvasState(canvasState, poemData = null) {
    try {
        const serialized = {
            version: '1.0.0', // For future migrations
            timestamp: Date.now(),

            // Poem positioning
            poemOffset: {
                x: canvasState.poemOffset?.x ?? 170,
                y: canvasState.poemOffset?.y ?? 0
            },
            poemScale: canvasState.poemScale ?? 1,
            poemRotation: canvasState.poemRotation ?? 0,

            // Plek ten opzichte van de foto in plaats van het scherm; gaat bij
            // het openen voor poemOffset. Zie utils/canvas/photoPlacement.js
            placement: canvasState.placement ?? canvasState.getPlacementRef?.current?.() ?? null,
            editor: canvasState.editor ?? 'desktop',
            paintStyle: canvasState.paintStyle ?? null,

            // Background - normalize string to object if needed
            backgroundImage: (() => {
                if (!canvasState.backgroundImage) return null;

                // If it's a string, convert to object
                if (typeof canvasState.backgroundImage === 'string') {

                    return {
                        url: canvasState.backgroundImage,
                        thumbnail: canvasState.backgroundImage,
                        photographer: 'Unknown',
                        source: 'custom',
                        width: null,
                        height: null
                    };
                }

                // It's already an object
                if (canvasState.backgroundImage.url) {
                    return {
                        ...canvasState.backgroundImage // Preserve all properties (including Flickr variants)
                    };
                }

                return null;
            })(),

            // Global text styling
            textStyles: {
                fontSize: canvasState.fontSize ?? 20,
                fillColor: canvasState.fillColor ?? '#000000',
                letterSpacing: canvasState.letterSpacing ?? 0,
                lineHeight: canvasState.lineHeight ?? 30,
                lineHeightMultiplier: canvasState.lineHeightMultiplier ?? 1.5,
                textAlign: canvasState.textAlign ?? 'center',
                fontWeight: canvasState.fontWeight ?? 'normal',
                fontStyle: canvasState.fontStyle ?? 'normal',
                fontFamily: canvasState.currentFontFamily ?? 'Lato'
            },

            // Gekozen regels, null = het hele gedicht. Zie utils/canvas/poemSelection.js
            poemSelection: canvasState.poemSelection ?? null,

            // Per-line overrides
            lineOverrides: canvasState.lineOverrides ?? {},

            // Title/Author color overrides
            titleColorOverride: canvasState.titleColorOverride ?? null,
            authorColorOverride: canvasState.authorColorOverride ?? null,

            // Container-level skew (legacy)
            containerSkew: {
                x: canvasState.skewX ?? 0,
                y: canvasState.skewY ?? 0,
                z: canvasState.skewZ ?? 0
            },

            // Echte perspectiefprojectie (PerspectiveMesh) — graden -45..45, 0 = uit
            perspective: {
                x: canvasState.perspX ?? 0,
                y: canvasState.perspY ?? 0,
                freeMode: canvasState.perspFreeMode ?? false,
                corners: canvasState.perspCorners ?? null
            },

            // 3D transformations per line
            lineTransforms: canvasState.lineTransforms ?? {},

            // Global 3D settings
            global3DSettings: canvasState.global3DSettings ?? {
                perspective: 1000,
                depthSorting: true,
                lightingEnabled: false,
                defaultPivotMode: 'center',
                gevelPreset: 'none',
                globalLighting: {
                    enabled: false,
                    direction: {x: 0, y: 0, z: 1},
                    intensity: 1.0,
                    ambient: 0.3
                },
                material: {
                    blendMode: 'normal'
                }
            },

            // Text Effects & Material (New)
            textEffect: {
                mode: canvasState.textEffectMode ?? 'none',
                params: canvasState.textEffectParams ?? {
                    opacity: 0.8,
                    blur: 0.5,
                    distance: 2,
                    depth: 2
                },
                material: canvasState.textMaterial ?? null,
                padding: canvasState.textPadding ?? 20
            },

            // UI preferences
            preferences: {
                isOptimizationEnabled: canvasState.isOptimizationEnabled ?? false,
                moveMode: canvasState.moveMode ?? 'edit'
            },

            // Poem data reference (optional, for quick access)
            poemReference: poemData ? {
                title: poemData.title,
                author: poemData.author,
                lineCount: poemData.lines?.length ?? 0,
                lines: poemData.lines ?? null
            } : null
        };

        // Validate serialized data size
        const jsonString = JSON.stringify(serialized);
        // const sizeInKB = (jsonString.length / 1024).toFixed(2);

        if (jsonString.length > 1024 * 1024) { // 1MB limit
            console.warn('Canvas state exceeds 1MB limit');
        }

        return serialized;

    } catch (error) {
        console.error('❌ Serialization failed:', error);
        throw new Error('Failed to serialize canvas state for storage');
    }
}

/**
 * Deserialize canvas state from database
 * @param {Object} designSettings - JSONB design_settings from database
 * @returns {Object} Canvas state object ready for useCanvasState
 */
export function deserializeCanvasState(designSettings) {
    try {
        if (!designSettings) {
            throw new Error('No design settings provided');
        }

        // Handle version migrations if needed
        const version = designSettings.version || '1.0.0';

        if (version !== '1.0.0') {
            // Handle future migrations here
        }

        // Return state object matching useCanvasState structure
        const canvasState = {
            // Poem positioning
            poemOffset: designSettings.poemOffset || {x: 170, y: 0},
            poemScale: designSettings.poemScale ?? 1,
            poemRotation: designSettings.poemRotation ?? 0,
            placement: designSettings.placement ?? null,
            editor: designSettings.editor ?? 'desktop',
            paintStyle: designSettings.paintStyle ?? null,
            poemSelection: designSettings.poemSelection ?? null,

            // Background
            backgroundImage: designSettings.backgroundImage || null,

            // Text styles
            fontSize: designSettings.textStyles?.fontSize ?? 20,
            fillColor: designSettings.textStyles?.fillColor ?? '#000000',
            letterSpacing: designSettings.textStyles?.letterSpacing ?? 0,
            lineHeight: designSettings.textStyles?.lineHeight ?? 30,
            lineHeightMultiplier: designSettings.textStyles?.lineHeightMultiplier ?? 1.5,
            textAlign: designSettings.textStyles?.textAlign ?? 'center',
            fontWeight: designSettings.textStyles?.fontWeight ?? 'normal',
            fontStyle: designSettings.textStyles?.fontStyle ?? 'normal',
            currentFontFamily: designSettings.textStyles?.fontFamily ?? 'Lato',

            // Overrides
            lineOverrides: designSettings.lineOverrides || {},
            titleColorOverride: designSettings.titleColorOverride ?? null,
            authorColorOverride: designSettings.authorColorOverride ?? null,

            // Skew
            skewX: designSettings.containerSkew?.x ?? 0,
            skewY: designSettings.containerSkew?.y ?? 0,
            skewZ: designSettings.containerSkew?.z ?? 0,

            // Perspectiefprojectie
            perspX: designSettings.perspective?.x ?? 0,
            perspY: designSettings.perspective?.y ?? 0,
            perspFreeMode: designSettings.perspective?.freeMode ?? false,
            perspCorners: designSettings.perspective?.corners ?? null,

            // 3D transforms
            lineTransforms: designSettings.lineTransforms || {},
            global3DSettings: designSettings.global3DSettings || {
                perspective: 1000,
                depthSorting: true,
                lightingEnabled: false,
                defaultPivotMode: 'center',
                gevelPreset: 'none',
                globalLighting: {
                    enabled: false,
                    direction: {x: 0, y: 0, z: 1},
                    intensity: 1.0,
                    ambient: 0.3
                },
                material: {
                    blendMode: 'normal'
                }
            },

            // Text Effects & Material (New)
            textEffectMode: designSettings.textEffect?.mode ?? 'none',
            textEffectParams: designSettings.textEffect?.params ?? {
                opacity: 0.8,
                blur: 0.5,
                distance: 2,
                depth: 2
            },
            textMaterial: designSettings.textEffect?.material ?? null,
            textPadding: designSettings.textEffect?.padding ?? 20,

            // Preferences
            isOptimizationEnabled: designSettings.preferences?.isOptimizationEnabled ?? false,
            moveMode: designSettings.preferences?.moveMode ?? 'edit',

            // Metadata
            _metadata: {
                version: version,
                loadedAt: Date.now(),
                originalTimestamp: designSettings.timestamp
            }
        };

        return canvasState;

    } catch (error) {
        console.error('❌ Deserialization failed:', error);
        throw new Error('Failed to deserialize canvas state from storage');
    }
}
