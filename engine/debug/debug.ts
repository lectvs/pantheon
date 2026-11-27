namespace Debug {
    export type Config = {
        debug?: boolean;
        font?: string;
        fontStyle?: SpriteText.Style;
        showAllPhysicsBounds?: boolean;
        showTouches?: boolean;
        moveCameraWithArrows?: boolean; 
        showOverlay?: boolean;
        overlayFeeds?: ((world: World) => string | number)[];
        skipRate?: number;
        skipRateKeyModifier?: number;
        programmaticInput?: boolean;
        autoplay?: boolean;
        skipMainMenuStage?: () => World;
        frameStepEnabled?: boolean;
        resetOptionsAtStart?: boolean;
        forceMobile?: boolean;
        experiments?: Dict<Experiment>;
    }
}

namespace Debug {
    var _DEBUG: boolean;
    var _QUERY_PARAMS: URLSearchParams;
    var _SHOW_ALL_PHYSICS_BOUNDS: boolean;
    var _SHOW_TOUCHES: boolean;
    var _MOVE_CAMERA_WITH_ARROWS: boolean;
    var _SKIP_RATE: number;
    var _SKIP_RATE_KEY_MODIFIER: number = 1;
    var _PROGRAMMATIC_INPUT: boolean;
    var _AUTOPLAY: boolean;
    var _SKIP_MAIN_MENU_STAGE: Factory<World> | undefined;
    var _FRAME_STEP_ENABLED: boolean;
    var _RESET_OPTIONS_AT_START: boolean;
    var _FORCE_MOBILE: boolean;

    export declare var DEBUG: boolean;
    export declare var QUERY_PARAMS: URLSearchParams;
    export declare var SHOW_ALL_PHYSICS_BOUNDS: boolean;
    export declare var SHOW_TOUCHES: boolean;
    export declare var MOVE_CAMERA_WITH_ARROWS: boolean;
    export declare var SKIP_RATE: number;
    export declare var SKIP_RATE_KEY_MODIFIER: number;
    export declare var PROGRAMMATIC_INPUT: boolean;
    export declare var AUTOPLAY: boolean;
    export declare var SKIP_MAIN_MENU_STAGE: Factory<World> | undefined;
    export declare var FRAME_STEP_ENABLED: boolean;
    export declare var RESET_OPTIONS_AT_START: boolean;
    export declare var FORCE_MOBILE: boolean;

    export var FONT: string;
    export var FONT_STYLE: SpriteText.Style;
    export var SHOW_OVERLAY: boolean;
    export var OVERLAY_FEEDS: ((world: World) => string | number)[];
    export var SKIP_RATE_KEY_MODIFIER_MAX: number;
    export var EXPERIMENTS: Dict<Experiment>;

    Object.defineProperties(Debug, {
        DEBUG: {
            get: () => _DEBUG,
            set: (value: boolean) => { _DEBUG = value; },
        },
        QUERY_PARAMS: {
            get: () => DEBUG ? _QUERY_PARAMS : Utils.EMPTY_QUERY_PARAMS,
        },
        SHOW_ALL_PHYSICS_BOUNDS: {
            get: () => DEBUG && _SHOW_ALL_PHYSICS_BOUNDS,
            set: (value: boolean) => { _SHOW_ALL_PHYSICS_BOUNDS = value; },
        },
        SHOW_TOUCHES: {
            get: () => DEBUG && _SHOW_TOUCHES,
            set: (value: boolean) => { _SHOW_TOUCHES = value; },
        },
        MOVE_CAMERA_WITH_ARROWS: {
            get: () => DEBUG && _MOVE_CAMERA_WITH_ARROWS,
            set: (value: boolean) => { _MOVE_CAMERA_WITH_ARROWS = value; },
        },
        SKIP_RATE: {
            get: () => DEBUG ? M.clamp(_SKIP_RATE * _SKIP_RATE_KEY_MODIFIER, 1, Infinity) : 1,
            set: (value: number) => { _SKIP_RATE = value; },
        },
        PROGRAMMATIC_INPUT: {
            get: () => DEBUG && _PROGRAMMATIC_INPUT,
            set: (value: boolean) => { _PROGRAMMATIC_INPUT = value; },
        },
        AUTOPLAY: {
            get: () => DEBUG && _AUTOPLAY,
            set: (value: boolean) => { _AUTOPLAY = value; },
        },
        SKIP_MAIN_MENU_STAGE: {
            get: () => DEBUG ? _SKIP_MAIN_MENU_STAGE : undefined,
            set: (value: Factory<World> | undefined) => { _SKIP_MAIN_MENU_STAGE = value; },
        },
        FRAME_STEP_ENABLED: {
            get: () => DEBUG && _FRAME_STEP_ENABLED,
            set: (value: boolean) => { _FRAME_STEP_ENABLED = value; },
        },
        RESET_OPTIONS_AT_START: {
            get: () => DEBUG && _RESET_OPTIONS_AT_START,
            set: (value: boolean) => { _RESET_OPTIONS_AT_START = value; },
        },
        FORCE_MOBILE: {
            get: () => DEBUG && _FORCE_MOBILE,
            set: (value: boolean) => { _FORCE_MOBILE = value; },
        },
    });

    export function init(config: Debug.Config) {
        Debug.DEBUG = config.debug ?? false;
        _QUERY_PARAMS = Utils.getQueryParams();
        Debug.FONT = config.font ?? SpriteText.DEFAULT_FONT;
        Debug.FONT_STYLE = config.fontStyle ?? { color: 0xFFFFFF };
        Debug.SHOW_ALL_PHYSICS_BOUNDS = config.showAllPhysicsBounds ?? false;
        Debug.SHOW_TOUCHES = config.showTouches ?? true;
        Debug.MOVE_CAMERA_WITH_ARROWS = config.moveCameraWithArrows ?? true;
        Debug.SHOW_OVERLAY = Debug.DEBUG && (config.showOverlay ?? false);
        Debug.OVERLAY_FEEDS = config.overlayFeeds ?? [];
        Debug.SKIP_RATE = config.skipRate ?? 1;
        Debug.SKIP_RATE_KEY_MODIFIER_MAX = config.skipRateKeyModifier ?? 10;
        Debug.PROGRAMMATIC_INPUT = config.programmaticInput ?? false;
        Debug.AUTOPLAY = config.autoplay ?? false;
        Debug.SKIP_MAIN_MENU_STAGE = config.skipMainMenuStage;
        Debug.FRAME_STEP_ENABLED = config.frameStepEnabled ?? false;
        Debug.RESET_OPTIONS_AT_START = config.resetOptionsAtStart ?? false;
        Debug.FORCE_MOBILE = config.forceMobile ?? false;
        Debug.EXPERIMENTS = config.experiments ?? {};
    }

    export function update() {
        for (let experiment in Debug.EXPERIMENTS) {
            Debug.EXPERIMENTS[experiment].update(experiment);
        }

        if (Debug.isDebugInputAllowed()) {
            if (Input.justDown(Input.DEBUG_TOGGLE_OVERLAY)) {
                Debug.SHOW_OVERLAY = Debug.DEBUG && !Debug.SHOW_OVERLAY;
            }

            if (Input.justDown(Input.DEBUG_FRAME_SKIP_STEP) || Input.justDown(Input.DEBUG_FRAME_SKIP_RUN)) {
                Debug.FRAME_STEP_ENABLED = true;
            }

            if (Input.justDown(Input.DEBUG_FRAME_SKIP_DISABLE)) {
                Debug.FRAME_STEP_ENABLED = false;
            }

            if (Debug.DEBUG && Input.justDown(Input.DEBUG_SCREENSHOT)) {
                Main.takeScreenshot(1, 'clipboard');
            }

            _SKIP_RATE_KEY_MODIFIER = Debug.isSkipping() ? Debug.SKIP_RATE_KEY_MODIFIER_MAX : 1;
        }
    }

    export function isDebugInputAllowed() {
        if (global.world) {
            return global.world.allowDebugInput;
        }
        return true;
    }

    export function isSkipping() {
        return Debug.DEBUG && Input.isDown(Input.DEBUG_SKIP_RATE);
    }

    export function frameStepSkipFrame() {
        return Debug.FRAME_STEP_ENABLED && !(Input.justDown(Input.DEBUG_FRAME_SKIP_STEP) || Input.isDown(Input.DEBUG_FRAME_SKIP_RUN));
    }
}

function get(nameOrType: string | (new (...args: any[]) => any)) {
    if (!global.world) return undefined;
    let worldObjects = St.isString(nameOrType)
                        ? global.world.select.nameAll$(nameOrType)
                        : global.world.select.typeAll$(nameOrType);
    if (worldObjects.length === 1) return worldObjects[0];
    if (!A.isEmpty(worldObjects)) return A.clone(worldObjects);
    let modules = St.isString(nameOrType)
        ? undefined
        : global.world.select.modules$(nameOrType);
    return modules ? A.clone(modules) : undefined;
}

function getByText(text: string) {
    if (!global.world) return undefined;
    return global.world.select.typeAll$(SpriteText).find(st => st.getCurrentText() === text);
}
