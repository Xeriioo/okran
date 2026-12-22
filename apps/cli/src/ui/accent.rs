//! The site's accents, and the 256 colours for terminals that have no more.

use super::theme::Rgb;
use crate::{Error, Result};

/// The accent that is no colour at all: the ink of the page, as the site has
/// it unless told otherwise.
const PLAIN: &str = "ink";

/// Each colour the site offers: its name, and the lighter of its two shades
/// there, most terminals being dark.
const COLOURS: [(&str, Rgb); 7] = [
    ("violet", (0x9d, 0x72, 0xff)),
    ("rose", (0xf6, 0x5d, 0x6d)),
    ("orange", (0xe8, 0x59, 0x2a)),
    ("amber", (0xf1, 0xae, 0x2e)),
    ("green", (0x4b, 0xb7, 0x66)),
    ("teal", (0x31, 0xb5, 0xa5)),
    ("blue", (0x5b, 0x91, 0xff)),
];

/// Every accent's name, in the site's order.
pub(crate) const NAMES: [&str; 8] = [
    PLAIN,
    COLOURS[0].0,
    COLOURS[1].0,
    COLOURS[2].0,
    COLOURS[3].0,
    COLOURS[4].0,
    COLOURS[5].0,
    COLOURS[6].0,
];

/// The colour of the accent called `name`; none for the plain one, and for a
/// name from a newer site than this knows.
pub(crate) fn named(name: &str) -> Option<Rgb> {
    COLOURS
        .iter()
        .find(|(known, _)| *known == name)
        .map(|(_, colour)| *colour)
}

/// Refuses an accent in the config file that the site does not have.
///
/// # Errors
///
/// When `name` is not one of them.
pub(crate) fn check(name: &str) -> Result<()> {
    if NAMES.contains(&name) {
        return Ok(());
    }
    Err(Error::Usage(format!(
        "[ui] accent = \"{name}\" is not an accent; the accents are {}",
        NAMES.join(", ")
    )))
}

/// The six levels of the 256-colour cube along each axis.
const LEVELS: [u8; 6] = [0, 95, 135, 175, 215, 255];

/// The nearest of the 256 colours: from the cube, or for a grey, from the
/// ramp of them after it, which is what tells one surface from the next.
pub(crate) fn nearest((red, green, blue): Rgb) -> u8 {
    let step = |channel: u8| {
        LEVELS
            .iter()
            .enumerate()
            .min_by_key(|(_, level)| level.abs_diff(channel))
            .map_or(0, |(at, _)| u8::try_from(at).unwrap_or(0))
    };
    let cube = 16 + 36 * step(red) + 6 * step(green) + step(blue);
    // 24 greys, from 8 to 238, ten apart.
    let average = (u16::from(red) + u16::from(green) + u16::from(blue)) / 3;
    let ramp = 232 + u8::try_from((average.saturating_sub(3) / 10).min(23)).unwrap_or(0);
    let off = |candidate: u8| {
        let (r, g, b) = of_index(candidate);
        u32::from(r.abs_diff(red)).pow(2)
            + u32::from(g.abs_diff(green)).pow(2)
            + u32::from(b.abs_diff(blue)).pow(2)
    };
    if off(ramp) <= off(cube) { ramp } else { cube }
}

/// What the colour numbered `index` is. The first sixteen are the terminal's
/// to choose, so those are read as a middling grey.
pub(crate) fn of_index(index: u8) -> Rgb {
    let level = |step: u8| LEVELS.get(usize::from(step)).copied().unwrap_or(0);
    match index {
        0..16 => (128, 128, 128),
        16..232 => {
            let at = index - 16;
            (level(at / 36), level(at / 6 % 6), level(at % 6))
        }
        232.. => {
            let grey = 8 + 10 * (index - 232);
            (grey, grey, grey)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_accent_of_the_site_is_known() {
        for name in NAMES {
            assert!(check(name).is_ok(), "{name}");
        }
        assert_eq!(named("ink"), None);
        assert!(named("violet").is_some());
        let refusal = check("mauve").expect_err("not an accent").to_string();
        assert!(refusal.contains("ink, violet"), "{refusal}");
    }

    #[test]
    fn greys_come_from_the_ramp_and_colours_from_the_cube() {
        assert_eq!(nearest((0x1c, 0x1c, 0x1c)), 234);
        assert_eq!(nearest((0x26, 0x26, 0x26)), 235);
        assert_eq!(nearest((255, 255, 255)), 231);
        assert_eq!(nearest((0x5b, 0x91, 0xff)), 69);
        assert_eq!(of_index(69), (95, 135, 255));
    }
}
