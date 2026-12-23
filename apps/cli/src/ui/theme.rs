//! The site's surfaces, mixed from its page and ink colours.

use std::cell::Cell;

use ratatui::style::{Color, Modifier, Style};

use super::accent;

/// Red, green and blue.
pub(crate) type Rgb = (u8, u8, u8);

/// The site's page and ink when it is dark.
const PAGE: Rgb = (0x14, 0x14, 0x14);
const INK: Rgb = (0xec, 0xec, 0xec);

/// What everything is mixed from.
#[derive(Debug, Clone, Copy)]
struct Theme {
    page: Rgb,
    ink: Rgb,
    truecolor: bool,
    /// The accent, unless it is the ink itself.
    accent: Option<Rgb>,
}

thread_local! {
    /// Kept here, not passed down, since every drawing function wants it and
    /// the view draws on one thread.
    static THEME: Cell<Theme> = const {
        Cell::new(Theme {
            page: PAGE,
            ink: INK,
            truecolor: true,
            accent: None,
        })
    };
}

fn theme() -> Theme {
    THEME.with(Cell::get)
}

/// Use the light palette on terminals advertising a light background.
pub(crate) fn init(truecolor: bool) {
    let light = std::env::var("COLORFGBG")
        .ok()
        .and_then(|value| value.rsplit(';').next()?.parse::<u8>().ok())
        .is_some_and(|index| {
            matches!(index, 7 | 15) || (index >= 16 && brightness(accent::of_index(index)) > 0.6)
        });
    THEME.with(|cell| {
        let (page, ink) = if light {
            ((250, 250, 250), PAGE)
        } else {
            (PAGE, INK)
        };
        cell.set(Theme {
            page,
            ink,
            truecolor,
            accent: None,
        });
    });
}

/// Switches the accent, from the next frame on: `None` for the ink itself.
pub(crate) fn set_accent(colour: Option<Rgb>) {
    THEME.with(|cell| {
        let mut theme = cell.get();
        theme.accent = colour;
        cell.set(theme);
    });
}

/// `part` of the way from `from` to `to`.
pub(crate) fn mix(from: Rgb, to: Rgb, part: f32) -> Rgb {
    let part = part.clamp(0.0, 1.0);
    let channel = |from: u8, to: u8| {
        #[expect(
            clippy::cast_possible_truncation,
            clippy::cast_sign_loss,
            clippy::as_conversions,
            reason = "between two bytes, so a byte"
        )]
        let mixed = (f32::from(to) - f32::from(from))
            .mul_add(part, f32::from(from))
            .round() as u8;
        mixed
    };
    (
        channel(from.0, to.0),
        channel(from.1, to.1),
        channel(from.2, to.2),
    )
}

/// How bright `colour` looks, from 0 to 1.
pub(crate) fn brightness((red, green, blue): Rgb) -> f32 {
    f32::from(blue).mul_add(
        0.114,
        f32::from(red).mul_add(0.299, f32::from(green) * 0.587),
    ) / 255.0
}

/// `part` of the ink over the page, the way the site names its greys.
pub(crate) fn grey(part: f32) -> Rgb {
    let theme = theme();
    mix(theme.page, theme.ink, part)
}

/// Whether the page is the darker of the two.
pub(crate) fn is_dark() -> bool {
    let theme = theme();
    brightness(theme.page) < brightness(theme.ink)
}

/// `dark` on a dark page, `light` on a light one.
fn either(dark: f32, light: f32) -> f32 {
    if is_dark() { dark } else { light }
}

/// The accent, as a colour to mix.
pub(crate) fn accent_rgb() -> Rgb {
    let theme = theme();
    theme.accent.unwrap_or(theme.ink)
}

/// `colour` as this terminal can draw it.
pub(crate) fn paint(colour: Rgb) -> Color {
    if theme().truecolor {
        Color::Rgb(colour.0, colour.1, colour.2)
    } else {
        Color::Indexed(accent::nearest(colour))
    }
}

/// The page behind the panels.
pub(crate) fn page() -> Color {
    paint(theme().page)
}

/// The lower layer of a panel, where its settings and buttons are.
pub(crate) fn base() -> Color {
    paint(base_rgb())
}

pub(crate) fn base_rgb() -> Rgb {
    grey(either(0.045, 0.07))
}

/// The upper layer, where what matters is.
pub(crate) fn raised() -> Color {
    paint(raised_rgb())
}

pub(crate) fn raised_rgb() -> Rgb {
    grey(either(0.085, 0.035))
}

/// Under a button, or the row the keys are on.
pub(crate) fn tile() -> Color {
    paint(grey(either(0.16, 0.12)))
}

pub(crate) fn ink() -> Color {
    paint(theme().ink)
}

pub(crate) fn accent() -> Color {
    let colour = accent_rgb();
    if is_dark() || brightness(colour) < 0.4 {
        paint(colour)
    } else {
        paint(readable(colour))
    }
}

/// The accent as printed on paper, on a QR code: plain ink is black there.
pub(crate) fn print() -> Color {
    paint(theme().accent.unwrap_or(PAGE))
}

const DONE: Rgb = (0x5f, 0xd3, 0x9a);
const WRONG: Rgb = (0xff, 0x7b, 0x86);

/// A colour meant for a dark page, darkened until it reads on a light one.
fn readable(colour: Rgb) -> Rgb {
    if is_dark() {
        colour
    } else {
        mix(colour, (0, 0, 0), 0.4)
    }
}

/// Plain text.
pub(crate) fn text() -> Style {
    Style::new().fg(ink())
}

/// A name, a title: what the eye should land on.
pub(crate) fn strong() -> Style {
    text().add_modifier(Modifier::BOLD)
}

/// What goes with it.
pub(crate) fn muted() -> Style {
    Style::new().fg(paint(grey(either(0.62, 0.66))))
}

/// Hints, and what is not there yet.
pub(crate) fn faint() -> Style {
    Style::new().fg(paint(grey(either(0.4, 0.48))))
}

/// Something that worked.
pub(crate) fn done() -> Style {
    Style::new().fg(paint(done_rgb()))
}

pub(crate) fn done_rgb() -> Rgb {
    readable(DONE)
}

/// Something that did not.
pub(crate) fn wrong() -> Style {
    Style::new().fg(paint(readable(WRONG)))
}

/// The button Enter presses.
pub(crate) fn primary() -> Style {
    let accent = accent_rgb();
    let over = if brightness(accent) > 0.48 {
        (0x10, 0x10, 0x10)
    } else {
        (0xfa, 0xfa, 0xfa)
    };
    Style::new()
        .fg(paint(over))
        .bg(paint(accent))
        .add_modifier(Modifier::BOLD)
}

/// Any other button.
pub(crate) fn secondary() -> Style {
    text().bg(tile())
}

/// `colour`, as already drawn, further back: what a dialog is in front of.
pub(crate) fn behind(colour: Color) -> Color {
    let theme = theme();
    match colour {
        Color::Rgb(red, green, blue) => paint(mix((red, green, blue), theme.page, 0.62)),
        Color::Indexed(index) => paint(mix(accent::of_index(index), theme.page, 0.62)),
        other => other,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mixing_goes_from_one_to_the_other() {
        assert_eq!(mix((0, 0, 0), (200, 100, 50), 0.0), (0, 0, 0));
        assert_eq!(mix((0, 0, 0), (200, 100, 50), 0.5), (100, 50, 25));
        assert_eq!(mix((0, 0, 0), (200, 100, 50), 7.0), (200, 100, 50));
    }

    #[test]
    fn a_button_reads_on_its_accent() {
        set_accent(Some((0xf1, 0xae, 0x2e)));
        assert_eq!(primary().fg, Some(Color::Rgb(0x10, 0x10, 0x10)));
        set_accent(Some((0xca, 0x35, 0x00)));
        assert_eq!(primary().fg, Some(Color::Rgb(0xfa, 0xfa, 0xfa)));
        set_accent(None);
        assert_eq!(primary().bg, Some(Color::Rgb(INK.0, INK.1, INK.2)));
    }
}
