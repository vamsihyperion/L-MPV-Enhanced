//! Native Linux `mpv_render_context` (OpenGL) embedding inside a GTK3 `GLArea`.
//!
//! Places a `gtk::GLArea` (video layer) behind Tauri's transparent `WebKitWebView`
//! inside a `gtk::Overlay`. Works natively on both Wayland and X11/XWayland with
//! zero separate `mpv` window and zero `vo_x11_init` assertion crashes.

use crate::commands::PlayerState;
use crate::logging;
use gdk::RGBA;
use gtk::prelude::*;
use std::ffi::{c_char, c_int, c_void};
use tauri::{AppHandle, Manager, WebviewWindow};
use webkit2gtk::{WebView, WebViewExt};

const GL_FRAMEBUFFER_BINDING: u32 = 0x8CA6;

unsafe extern "C" fn gl_get_proc_address(_ctx: *mut c_void, name: *const c_char) -> *mut c_void {
    type ProcGetter = unsafe extern "C" fn(*const c_char) -> *mut c_void;

    let sym = libc::dlsym(libc::RTLD_DEFAULT, b"eglGetProcAddress\0".as_ptr().cast());
    if !sym.is_null() {
        let f: ProcGetter = std::mem::transmute(sym);
        let p = f(name);
        if !p.is_null() {
            return p;
        }
    }

    let sym_glx = libc::dlsym(
        libc::RTLD_DEFAULT,
        b"glXGetProcAddressARB\0".as_ptr().cast(),
    );
    if !sym_glx.is_null() {
        let f: ProcGetter = std::mem::transmute(sym_glx);
        let p = f(name);
        if !p.is_null() {
            return p;
        }
    }

    libc::dlsym(libc::RTLD_DEFAULT, name)
}

unsafe fn current_gl_fbo() -> c_int {
    type GlGetIntegerv = unsafe extern "C" fn(pname: u32, data: *mut c_int);
    let sym = gl_get_proc_address(std::ptr::null_mut(), b"glGetIntegerv\0".as_ptr().cast());
    if sym.is_null() {
        return 0;
    }
    let f: GlGetIntegerv = std::mem::transmute(sym);
    let mut fbo: c_int = 0;
    f(GL_FRAMEBUFFER_BINDING, &mut fbo);
    fbo
}

struct GlAreaUpdateCtx {
    gl_area_weak: glib::SendWeakRef<gtk::GLArea>,
}

unsafe extern "C" fn on_mpv_render_update(cb_ctx: *mut c_void) {
    if cb_ctx.is_null() {
        return;
    }
    let ctx = &*(cb_ctx as *const GlAreaUpdateCtx);
    let weak = ctx.gl_area_weak.clone();
    glib::idle_add_once(move || {
        if let Some(area) = weak.upgrade() {
            area.queue_render();
        }
    });
}

fn find_and_make_webview_transparent(widget: &gtk::Widget) -> bool {
    widget.set_hexpand(true);
    widget.set_vexpand(true);
    widget.set_halign(gtk::Align::Fill);
    widget.set_valign(gtk::Align::Fill);
    widget.set_app_paintable(true);
    if let Ok(wv) = widget.clone().downcast::<WebView>() {
        wv.set_background_color(&RGBA::new(0.0, 0.0, 0.0, 0.0));
        return true;
    }
    if let Ok(container) = widget.clone().downcast::<gtk::Container>() {
        let mut found = false;
        for child in container.children() {
            if find_and_make_webview_transparent(&child) {
                found = true;
            }
        }
        return found;
    }
    false
}

fn install_transparent_overlay_css() {
    let provider = gtk::CssProvider::new();
    let css = b"window, window.background, overlay, box, fixed, scrolledwindow, viewport { background-color: transparent; background-image: none; }";
    if provider.load_from_data(css).is_ok() {
        if let Some(screen) = gdk::Screen::default() {
            gtk::StyleContext::add_provider_for_screen(
                &screen,
                &provider,
                gtk::STYLE_PROVIDER_PRIORITY_APPLICATION,
            );
        }
    }
}

/// Wraps the existing Tauri WebKitGTK view in a `gtk::Overlay` over a `gtk::GLArea`
/// and binds `mpv_render_context` (OpenGL) to it.
pub fn attach_mpv_gl_area(window: &WebviewWindow, app: AppHandle) {
    let Ok(gtk_win) = window.gtk_window() else {
        logging::log_error("mpv-gl", "Failed to acquire GTK window for GLArea embedding");
        return;
    };

    let Some(existing_child) = gtk_win.child() else {
        logging::log_error("mpv-gl", "GTK window has no child widget to overlay");
        return;
    };

    install_transparent_overlay_css();
    gtk_win.set_resizable(true);
    gtk_win.set_app_paintable(true);
    if let Some(screen) = WidgetExt::screen(&gtk_win) {
        if let Some(visual) = screen.rgba_visual() {
            gtk_win.set_visual(Some(&visual));
        }
    }

    let transparent_ok = find_and_make_webview_transparent(&existing_child);
    println!("[L-MPV] WebKitWebView transparency applied: {transparent_ok}");
    if !transparent_ok {
        logging::log_warn(
            "mpv-gl",
            "Could not locate WebKitWebView to set transparent background",
        );
    }

    gtk_win.remove(&existing_child);
    existing_child.set_hexpand(true);
    existing_child.set_vexpand(true);
    existing_child.set_halign(gtk::Align::Fill);
    existing_child.set_valign(gtk::Align::Fill);
    existing_child.set_app_paintable(true);

    let gl_area = gtk::GLArea::new();
    gl_area.set_has_alpha(false);
    gl_area.set_auto_render(false);
    gl_area.set_hexpand(true);
    gl_area.set_vexpand(true);
    gl_area.set_halign(gtk::Align::Fill);
    gl_area.set_valign(gtk::Align::Fill);

    let overlay = gtk::Overlay::new();
    overlay.set_hexpand(true);
    overlay.set_vexpand(true);
    overlay.set_halign(gtk::Align::Fill);
    overlay.set_valign(gtk::Align::Fill);
    overlay.set_app_paintable(true);
    overlay.add(&gl_area);
    overlay.add_overlay(&existing_child);
    overlay.set_overlay_pass_through(&existing_child, false);

    // Guarantee the WebKitGTK overlay ALWAYS spans the entire window allocation
    // instead of shrinking to its minimum natural size in the top-left corner.
    overlay.connect_get_child_position(move |ov, _child| {
        let alloc = ov.allocation();
        Some(gtk::Allocation::new(0, 0, alloc.width().max(1), alloc.height().max(1)))
    });

    // Clear stale WebKit pixels cleanly on each composite pass so unmounted UI
    // (dot-matrix empty screen, closed menus, seek tooltips) never leaves ghost trails.
    existing_child.connect_draw(|_widget, cr| {
        cr.set_operator(gtk::cairo::Operator::Clear);
        let _ = cr.paint();
        cr.set_operator(gtk::cairo::Operator::Over);
        glib::Propagation::Proceed
    });

    gtk_win.add(&overlay);
    overlay.show_all();

    let app_realize = app.clone();
    let app_render = app.clone();
    let app_unrealize = app.clone();
    let gl_weak: glib::SendWeakRef<gtk::GLArea> = gl_area.downgrade().into();

    gl_area.connect_realize(move |area| {
        area.make_current();
        if let Some(err) = area.error() {
            let msg = format!("GTK GLArea realize failed: {err}");
            eprintln!("[L-MPV] {msg}");
            logging::log_error("mpv-gl", &msg);
            return;
        }
        let state = app_realize.state::<PlayerState>();
        let ctx_ptr = Box::into_raw(Box::new(GlAreaUpdateCtx {
            gl_area_weak: gl_weak.clone(),
        })) as *mut c_void;
        if let Err(err) = state.mpv.init_render_context_gl(
            gl_get_proc_address,
            on_mpv_render_update,
            ctx_ptr,
        ) {
            unsafe {
                drop(Box::from_raw(ctx_ptr as *mut GlAreaUpdateCtx));
            }
            let msg = format!("Failed to initialize mpv OpenGL render context: {err}");
            eprintln!("[L-MPV] {msg}");
            logging::log_error("mpv-gl", &msg);
        } else {
            println!("[L-MPV] Bound mpv_render_context (OpenGL) to GTK GLArea");
        }
    });

    gl_area.connect_resize(move |area, _w, _h| {
        area.queue_render();
    });

    gl_area.connect_render(move |area, _gl_ctx| {
        let scale = area.scale_factor().max(1);
        let width = area.allocated_width().max(1) * scale;
        let height = area.allocated_height().max(1) * scale;
        let fbo = unsafe { current_gl_fbo() };
        let state = app_render.state::<PlayerState>();
        if let Err(err) = state.mpv.render_gl_frame(fbo, width, height) {
            logging::log_warn("mpv-gl", &err);
        }
        glib::Propagation::Stop
    });

    gl_area.connect_unrealize(move |_area| {
        let state = app_unrealize.state::<PlayerState>();
        state.mpv.destroy_render_context();
    });
}
