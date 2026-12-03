//! Panel window behaviour: glass material, z-order, positioning, show/hide.

use tauri::{AppHandle, Manager, PhysicalPosition, WebviewWindow};

pub const MAIN: &str = "main";

/// Apply the glass material. Returns the name of the material that was applied.
///
/// Mica is only translucent while its window is *active*; an inactive window
/// (which is what a desktop-layer widget is nearly all the time) gets a flat
/// fallback colour. So the default is Acrylic, which keeps blurring when
/// inactive, with Mica as the fallback. `STYKY_MATERIAL=mica|acrylic|none`
/// overrides this for experiments.
pub fn apply_material(window: &WebviewWindow) -> &'static str {
    #[cfg(windows)]
    {
        use window_vibrancy::{apply_acrylic, apply_mica};
        let pref = std::env::var("STYKY_MATERIAL").unwrap_or_default();
        if pref == "none" {
            apply_dwm_chrome(window, true);
            return "none";
        }
        // Use a minimal non-zero alpha (1) with a dark neutral base so Windows
        // Acrylic keeps real background blur active without injecting a bright
        // milky fallback veil; CSS handles the exact smoked/crystal tint.
        if pref != "mica" && apply_acrylic(window, Some((10, 12, 16, 1))).is_ok() {
            apply_dwm_chrome(window, true);
            return "acrylic";
        }
        if apply_mica(window, None).is_ok() {
            apply_dwm_chrome(window, true);
            return "mica";
        }
        apply_dwm_chrome(window, true);
    }
    let _ = window;
    "none"
}

/// Sync native Windows 11 DWM rounded corners, immersive dark mode (so Acrylic
/// renders dark smoked glass instead of a light milky veil in dark mode), and
/// borderless glass edge onto a window.
pub fn apply_dwm_chrome(window: &WebviewWindow, dark: bool) {
    #[cfg(windows)]
    {
        use windows::Win32::Foundation::HWND;
        use windows::Win32::Graphics::Dwm::{
            DWM_WINDOW_CORNER_PREFERENCE, DWMWA_BORDER_COLOR, DWMWA_USE_IMMERSIVE_DARK_MODE,
            DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_ROUND, DwmSetWindowAttribute,
        };
        use windows::core::BOOL;
        const COLOR_NONE: u32 = 0xFFFFFFFE;
        let Ok(hwnd) = window.hwnd() else { return };
        let hwnd = HWND(hwnd.0);
        let corner: DWM_WINDOW_CORNER_PREFERENCE = DWMWCP_ROUND;
        let dark_mode = BOOL::from(dark);
        // SAFETY: valid HWND and properly aligned Win32 DWM attribute values.
        unsafe {
            let _ = DwmSetWindowAttribute(
                hwnd,
                DWMWA_WINDOW_CORNER_PREFERENCE,
                &corner as *const _ as *const _,
                std::mem::size_of::<DWM_WINDOW_CORNER_PREFERENCE>() as u32,
            );
            let _ = DwmSetWindowAttribute(
                hwnd,
                DWMWA_USE_IMMERSIVE_DARK_MODE,
                &dark_mode as *const _ as *const _,
                std::mem::size_of::<BOOL>() as u32,
            );
            let _ = DwmSetWindowAttribute(
                hwnd,
                DWMWA_BORDER_COLOR,
                &COLOR_NONE as *const _ as *const _,
                std::mem::size_of::<u32>() as u32,
            );
        }
    }
    #[cfg(not(windows))]
    {
        let _ = (window, dark);
    }
}

/// Update DWM dark/light chrome for all glass windows (main panel + quick-add).
pub fn sync_theme(app: &AppHandle, dark: bool) {
    for label in [MAIN, crate::quickadd::LABEL] {
        if let Some(w) = app.get_webview_window(label) {
            apply_dwm_chrome(&w, dark);
        }
    }
}

/// Place the panel in the top-right of the primary monitor (first run only).
pub fn place_top_right(window: &WebviewWindow) {
    let Ok(Some(monitor)) = window.primary_monitor() else {
        return;
    };
    let Ok(size) = window.outer_size() else {
        return;
    };
    let scale = monitor.scale_factor();
    let margin = (24.0 * scale) as i32;
    let work = monitor.work_area();
    let x = work.position.x + work.size.width as i32 - size.width as i32 - margin;
    let y = work.position.y + margin;
    let _ = window.set_position(PhysicalPosition::new(x, y));
}

/// Push the panel down to the desktop layer (see `desktop.rs`).
pub fn sink(window: &WebviewWindow) {
    #[cfg(windows)]
    crate::desktop::settle(window);
    #[cfg(not(windows))]
    let _ = window.set_always_on_bottom(true);
}

pub fn show_panel(app: &AppHandle) {
    if let Some(w) = app.get_webview_window(MAIN) {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

pub fn hide_panel(app: &AppHandle) {
    if let Some(w) = app.get_webview_window(MAIN) {
        let _ = w.hide();
    }
}

pub fn toggle_panel(app: &AppHandle) {
    if let Some(w) = app.get_webview_window(MAIN) {
        if w.is_visible().unwrap_or(false) && !w.is_minimized().unwrap_or(false) {
            let _ = w.hide();
        } else {
            show_panel(app);
        }
    }
}
