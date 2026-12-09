namespace ScaleManager {
    export type ExpandDirection = 'horizontal' | 'vertical' | 'none';
    export type ScaleMode = 'canvas' | 'upscale' | 'mobilesmallscreen';
}

class ScaleManager {
    private static scaleMode: ScaleManager.ScaleMode;
    private static expandDirection: ScaleManager.ExpandDirection;
    private static windowedScale: number;

    private static currentCanvasWidth: number;
    private static currentCanvasHeight: number;

    private static resolutionScale = 1;

    static init(config: Main.Config) {
        this.scaleMode = config.scaling.scaleMode;
        this.expandDirection = config.scaling.expandDirection;
        this.windowedScale = config.scaling.windowedScale;
        this.scale();
    }

    /**
     * Resolution scale, which makes the game render at a lower resolution, then scale up.
     * @param resolutionScale The resolution scale. Should be 1, 0.5, 0.25, etc.
     */
    static setResolutionScale(resolutionScale: number) {
        if (this.resolutionScale === resolutionScale) return;
        this.resolutionScale = resolutionScale;
        if (this.scaleMode) this.scale();
    }

    static update() {
        if (this.currentCanvasWidth !== this.getTargetWidth() || this.currentCanvasHeight !== this.getTargetHeight()) {
            this.scale();
        }
    }

    private static scale() {
        if (this.isFullscreen()) {
            this.scaleFullscreen();
        } else {
            this.scaleWindowed();
        }
    }

    private static scaleFullscreen() {
        let newScale = this.getFullscreenScale();
        let upscale: number;

        if (this.scaleMode === 'canvas') {
            Main.rendererView.style.transform = `scale(${newScale})`;
            upscale = 1;
        } else if (this.scaleMode === 'upscale') {
            Main.rendererView.style.transform = '';
            upscale = newScale;
        } else {
            upscale = this.getMobileSmallScreenUpscale(newScale);
            Main.rendererView.style.transform = `scale(${newScale / upscale})`;
        }

        if (this.scaleMode !== 'canvas') {
            let reducedUpscale = this.applyResolutionScale(upscale);
            if (reducedUpscale !== upscale) {
                upscale = reducedUpscale;
                Main.rendererView.style.transform = `scale(${newScale / upscale})`;
            }
        }

        this.resize(upscale);
        this.centerOnMobile();

        this.currentCanvasWidth = this.getViewportWidth();
        this.currentCanvasHeight = this.getViewportHeight();
    }

    private static scaleWindowed() {
        let canvasScale = this.getWindowedCanvasScaleFor({
            scaleMode: this.scaleMode,
            expandDirection: this.expandDirection,
            windowedScale: this.windowedScale,
        });
        let upscale = this.getWindowedUpscaleFor({
            scaleMode: this.scaleMode,
            expandDirection: this.expandDirection,
            windowedScale: this.windowedScale,
        });

        let reducedUpscale = this.applyResolutionScale(upscale);
        if (reducedUpscale !== upscale) {
            canvasScale = canvasScale * upscale / reducedUpscale;
            upscale = reducedUpscale;
        }

        Main.rendererView.style.transform = `scale(${canvasScale})`;
        
        this.resize(upscale);

        this.currentCanvasWidth = global.gameWidth * this.windowedScale;
        this.currentCanvasHeight = global.gameHeight * this.windowedScale;
    }

    private static applyResolutionScale(upscale: number) {
        if (this.resolutionScale >= 1) return upscale;
        return Math.max(1, Math.round(upscale * this.resolutionScale));
    }

    private static resize(upscale: number) {
        let ratio = this.getTargetWidth() / this.getTargetHeight();

        let width: number, height: number;
        if (this.expandDirection === 'horizontal') {
            height = OrFactory.resolve(Main.config.gameHeight);
            width = Math.ceil(height * ratio);
        } else if (this.expandDirection === 'vertical') {
            width = OrFactory.resolve(Main.config.gameWidth);
            height = Math.ceil(width / ratio);
        } else {
            width = OrFactory.resolve(Main.config.gameWidth);
            height = OrFactory.resolve(Main.config.gameHeight);
        }

        Main.forceResize(width, height, upscale);
    }

    private static getFullscreenScale() {
        let hscale = this.getViewportWidth() / global.gameWidth;
        let vscale = this.getViewportHeight() / global.gameHeight;

        if (this.expandDirection === 'horizontal') {
            return vscale;
        }

        if (this.expandDirection === 'vertical') {
            return hscale;
        }

        return Math.min(hscale, vscale);
    }

    /**
     * On mobile, window.innerWidth/innerHeight are in CSS pixels, which are smaller than the physical resolution
     * by a factor of devicePixelRatio. Fall back to a fixed upscale of 5 if devicePixelRatio is unavailable.
     */
    private static getMobileSmallScreenUpscale(cssScale: number) {
        const FALLBACK_UPSCALE = 5;
        let dpr = window.devicePixelRatio;
        if (!isFinite(dpr) || dpr <= 0 || !isFinite(cssScale) || cssScale <= 0) {
            return FALLBACK_UPSCALE;
        }
        // Subtract a small epsilon so that float noise (e.g. 3.0000001) doesn't bump us up an extra level.
        let upscale = Math.ceil(cssScale * dpr - 0.01);
        return M.clamp(upscale, 1, FALLBACK_UPSCALE);
    }

    /**
     * Width of the visible area in CSS pixels.
     */
    static getViewportWidth() {
        if (!MobileUtils.isMobileBrowser()) return window.innerWidth;
        let screenSize = this.getOrientedScreenSize();
        return screenSize ? Math.min(window.innerWidth, screenSize.width) : window.innerWidth;
    }

    /**
     * Height of the visible area in CSS pixels.
     */
    static getViewportHeight() {
        if (!MobileUtils.isMobileBrowser()) return window.innerHeight;
        let screenSize = this.getOrientedScreenSize();
        return screenSize ? Math.min(window.innerHeight, screenSize.height) : window.innerHeight;
    }

    /**
     * Some mobile browsers (e.g. Brave on Android) keep reporting the portrait viewport height after rotating
     * to landscape, so window.innerWidth/innerHeight are inaccurate. The screen dimensions are reliable, but
     * sometimes they are swapped on Android (iOS does not swap), so orient them explicitly.
     */
    private static getOrientedScreenSize(): { width: number, height: number } | undefined {
        let sw = window.screen?.width;
        let sh = window.screen?.height;
        if (!sw || !sh || !isFinite(sw) || !isFinite(sh)) return undefined;

        let long = Math.max(sw, sh);
        let short = Math.min(sw, sh);
        return this.isLandscape()
            ? { width: long, height: short }
            : { width: short, height: long };
    }

    private static isLandscape() {
        let orientationType = window.screen?.orientation?.type;
        if (orientationType) return orientationType.startsWith('landscape');
        let legacyOrientation = (window as any).orientation;
        if (typeof legacyOrientation === 'number') return Math.abs(legacyOrientation) === 90;
        return window.innerWidth > window.innerHeight;
    }

    /**
     * The page centers the game with CSS percentages, which are relative to the (possibly wrong) layout viewport.
     * On mobile, center it in pixels using the corrected viewport size instead.
     */
    private static centerOnMobile() {
        if (!MobileUtils.isMobileBrowser()) return;
        document.body.style.left = `${this.getViewportWidth() / 2}px`;
        document.body.style.top = `${this.getViewportHeight() / 2}px`;
    }

    private static isFullscreen() {
        return Fullscreen.enabled || MobileUtils.isMobileBrowser();
    }

    private static getTargetWidth() {
        return this.isFullscreen() ? this.getViewportWidth() : OrFactory.resolve(Main.config.gameWidth) * this.windowedScale;
    }

    private static getTargetHeight() {
        return this.isFullscreen() ? this.getViewportHeight() : OrFactory.resolve(Main.config.gameHeight) * this.windowedScale;
    }

    static getWindowedCanvasScaleFor(scaling: Main.Config['scaling']) {
        if (scaling.scaleMode === 'canvas') {
            return scaling.windowedScale;
        }

        if (scaling.scaleMode === 'upscale') {
            return 1;
        }

        if (scaling.scaleMode === 'mobilesmallscreen') {
            return 1;
        }

        assertUnreachable(scaling.scaleMode);
        return 1;
    }

    static getWindowedUpscaleFor(scaling: Main.Config['scaling']) {
        if (scaling.scaleMode === 'canvas') {
            return 1;
        }

        if (scaling.scaleMode === 'upscale') {
            return scaling.windowedScale;
        }

        if (scaling.scaleMode === 'mobilesmallscreen') {
            return 5;
        }

        assertUnreachable(scaling.scaleMode);
        return 1;
    }
}