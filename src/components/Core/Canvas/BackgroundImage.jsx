import React, {useEffect, useRef, useState, useMemo, forwardRef, useImperativeHandle} from 'react';
import {Assets, Texture, Rectangle} from 'pixi.js';
import defaultBackground from '@/assets/default-poem-background.png';
import {calculateOptimalImageRequest, IMAGE_QUALITY_MODE} from '@/utils/imageOptimization';
import {getRenderResolution} from '@/utils/viewport';

/** Schaal waarbij de foto het hele canvas vult; wat overschiet valt buiten beeld. */
const getCoverScale = (width, height, canvasWidth, canvasHeight) =>
    Math.max(canvasWidth / width, canvasHeight / height);

export const BackgroundImage = forwardRef(({
    imageUrl,
    photoData,
    imageQualityMode = IMAGE_QUALITY_MODE.AUTO,
    canvasWidth,
    canvasHeight,
    onTextureLoaded
}, ref) => {
    const [texture, setTexture] = useState(null);
    const previousTextureRef = useRef(null);
    const spriteRef = useRef(null);

    useImperativeHandle(ref, () => ({
        getSpriteBounds: () => {
            if (!spriteRef.current) return null;
            return spriteRef.current.getBounds();
        },
        getBoundsInParent: () => {
            if (!spriteRef.current) return null;
            const s = spriteRef.current;
            // Calculate bounds in parent (viewport) space
            // Anchor is 0.5, 0 so x is center, y is top
            return new Rectangle(
                s.x - (s.width * s.anchor.x),
                s.y - (s.height * s.anchor.y),
                s.width,
                s.height
            );
        },
        getScale: () => {
            if (!spriteRef.current) return 1;
            return spriteRef.current.scale.x;
        },
        getSpriteScale: () => {
            if (!spriteRef.current) return 1;
            return spriteRef.current.scale.x;
        },
        getTexture: () => texture
    }), [texture]);

    const effectiveUrl = useMemo(() => {
        if (!photoData) {
            return imageUrl;
        }

        // Staand scherm: vraag de foto op in het formaat waarin hij getoond wordt
        if (canvasHeight > canvasWidth && photoData.width && photoData.height) {
            const coverScale = getCoverScale(photoData.width, photoData.height, canvasWidth, canvasHeight);
            // 'high' vermenigvuldigt zelf al met 2,5
            const density = imageQualityMode === IMAGE_QUALITY_MODE.HIGH ? 1 : getRenderResolution();
            return calculateOptimalImageRequest(
                photoData,
                photoData.width * coverScale * density,
                photoData.height * coverScale * density,
                imageQualityMode
            );
        }

        return calculateOptimalImageRequest(
            photoData,
            canvasWidth,
            canvasHeight,
            imageQualityMode
        );
    }, [photoData, canvasWidth, canvasHeight, imageQualityMode, imageUrl]);

    useEffect(() => {
        let isMounted = true;

        if (previousTextureRef.current && previousTextureRef.current !== Texture.EMPTY) {
            try {
                if (previousTextureRef.current.source && previousTextureRef.current.source.destroyed === false) {

                }
            } catch (err) {

            }
        }

        const urlToLoad = effectiveUrl || defaultBackground;

        Assets.load(urlToLoad)
            .then(loadedTexture => {
                if (isMounted) {
                    setTexture(loadedTexture);
                    previousTextureRef.current = loadedTexture;
                    if (onTextureLoaded) {
                        onTextureLoaded({
                            width: loadedTexture.width,
                            height: loadedTexture.height
                        });
                    }
                }
            })
            .catch(err => {
                if (urlToLoad !== defaultBackground) {
                    Assets.load(defaultBackground)
                        .then(loadedTexture => {
                            if (isMounted) {
                                setTexture(loadedTexture);
                                previousTextureRef.current = loadedTexture;
                            }
                        })
                        .catch(fallbackErr => {
                            if (isMounted) {
                                setTexture(Texture.EMPTY);
                            }
                        });
                }
            });

        return () => {
            isMounted = false;
        };
    }, [effectiveUrl]);

    if (!texture || texture === Texture.EMPTY) {
        return (
            <pixiGraphics
                draw={(graphics) => {
                    graphics.clear();
                    graphics.rect(0, 0, canvasWidth, canvasHeight);
                    graphics.fill({ color: 0xE5E5E5 });
                }}
            />
        );
    }

    const isPortrait = texture.height > texture.width;
    let scale = 1;

    if (canvasHeight > canvasWidth) {
        // Een liggende foto passend maken op een telefoon laat 3/4 van het scherm zwart
        scale = getCoverScale(texture.width, texture.height, canvasWidth, canvasHeight);
    } else if (isPortrait) {
        scale = canvasWidth / texture.width;
    } else {
        const scaleX = canvasWidth / texture.width;
        const scaleY = canvasHeight / texture.height;
        scale = Math.min(scaleX, scaleY);
    }

    return (
        <pixiSprite
            ref={spriteRef}
            texture={texture}
            anchor={{x: 0.5, y: 0}}
            x={canvasWidth / 2}
            y={0}
            scale={scale}
        />
    );
});

BackgroundImage.displayName = 'BackgroundImage';
