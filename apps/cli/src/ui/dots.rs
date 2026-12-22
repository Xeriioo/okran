//! Pictures made of dots, as the site draws them, eight to a cell.
//!
//! A braille character is a grid of dots two wide and four tall, which come
//! out evenly spaced on a terminal: the site's sea, surface and icons carry
//! over nearly dot for dot. What a cell cannot do is hold two colours, so
//! where things meet, the one drawn on top keeps the cell.

use ratatui::{buffer::Buffer, layout::Rect};

use super::{
    icons::{Mark, SIDE},
    theme::{self, Rgb},
};

/// A place on a canvas, in dots from its top left.
type Point = (f32, f32);

/// CSS pixels between two dots of the site's surface, to use its measures.
const PIXELS: f32 = 4.0;

/// A count of a few hundred at most, to work out a place with.
#[expect(
    clippy::cast_precision_loss,
    clippy::as_conversions,
    reason = "far fewer than the 16 million an f32 counts exactly"
)]
const fn float(count: usize) -> f32 {
    count as f32
}

/// The dot at `place`, when it lies on the canvas side of zero.
fn whole(place: f32) -> Option<usize> {
    #[expect(
        clippy::cast_possible_truncation,
        clippy::cast_sign_loss,
        clippy::as_conversions,
        reason = "rounded and not negative, of a few hundred"
    )]
    let dot = (place >= -0.5).then(|| place.round().max(0.0) as usize);
    dot
}

/// Ordered dithering: a dot is drawn when its shade is above the threshold of
/// its place in a 4x4 tile, so a gradient thins out into a pattern.
fn threshold(column: usize, row: usize) -> f32 {
    const BAYER: [u8; 16] = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    let rank = BAYER.get((row % 4) * 4 + column % 4).copied().unwrap_or(15);
    (f32::from(rank) + 0.5) / 16.0
}

/// How a dot is drawn: in what, how strongly over what is behind it, and
/// above what.
#[derive(Debug, Clone, Copy)]
struct Ink {
    colour: Rgb,
    alpha: f32,
    layer: u8,
}

/// The dots of one cell, and what they are drawn in.
#[derive(Debug, Clone, Copy, Default)]
struct Cell {
    dots: u8,
    colour: Rgb,
    alpha: f32,
    layer: u8,
}

/// Dots to be drawn over an area of the screen.
struct Canvas {
    columns: usize,
    rows: usize,
    cells: Vec<Cell>,
}

impl Canvas {
    fn over(area: Rect) -> Self {
        let (columns, rows) = (usize::from(area.width), usize::from(area.height));
        Self {
            columns,
            rows,
            cells: vec![Cell::default(); columns * rows],
        }
    }

    /// Its width and height, in dots.
    const fn size(&self) -> (usize, usize) {
        (self.columns * 2, self.rows * 4)
    }

    fn dot(&mut self, x: usize, y: usize, ink: Ink) {
        const DOTS: [[u8; 2]; 4] = [[0x01, 0x08], [0x02, 0x10], [0x04, 0x20], [0x40, 0x80]];
        if x >= self.columns * 2 || ink.alpha < 0.02 {
            return;
        }
        let dot = DOTS
            .get(y % 4)
            .and_then(|row| row.get(x % 2))
            .copied()
            .unwrap_or(0);
        let Some(cell) = self.cells.get_mut(y / 4 * self.columns + x / 2) else {
            return;
        };
        if ink.layer < cell.layer {
            return;
        }
        if ink.layer > cell.layer {
            *cell = Cell {
                layer: ink.layer,
                ..Cell::default()
            };
        }
        cell.dots |= dot;
        // One colour to a cell: that of its strongest dot.
        if ink.alpha > cell.alpha {
            cell.alpha = ink.alpha;
            cell.colour = ink.colour;
        }
    }

    /// Puts a dot at the one nearest to `place`, if that is on the canvas.
    fn put(&mut self, place: Point, ink: Ink) {
        if let (Some(x), Some(y)) = (whole(place.0), whole(place.1)) {
            self.dot(x, y, ink);
        }
    }

    /// Draws the dots onto `area`, over what is there, which is `behind`.
    fn draw(&self, buffer: &mut Buffer, area: Rect, behind: Rgb) {
        for (at, cell) in self.cells.iter().enumerate() {
            if cell.dots == 0 || self.columns == 0 {
                continue;
            }
            let (Ok(x), Ok(y)) = (
                u16::try_from(at % self.columns),
                u16::try_from(at / self.columns),
            ) else {
                continue;
            };
            let drawn = char::from_u32(0x2800 + u32::from(cell.dots)).unwrap_or(' ');
            if let Some(spot) = buffer.cell_mut((area.x + x, area.y + y)) {
                spot.set_char(drawn);
                spot.fg = theme::paint(theme::mix(behind, cell.colour, cell.alpha));
            }
        }
    }
}

// --- the sea ---

/// Three swells across each other, from about -1.7 to 1.7.
fn height_at(across: f32, row: f32, drift: f32) -> f32 {
    0.4f32.mul_add(
        across.mul_add(0.03, row.mul_add(0.2, drift * 0.5)).sin(),
        0.6f32.mul_add(
            across.mul_add(0.05, row.mul_add(0.5, drift * -1.1)).sin(),
            across.mul_add(0.021, row.mul_add(-0.31, drift * 0.7)).sin() * 0.7,
        ),
    )
}

/// A panel of waves with a high-contrast symbol in its centre.
pub(crate) fn panel(buffer: &mut Buffer, area: Rect, drift: f32, shape: Shape) {
    const ROWS: usize = 34;
    let mut canvas = Canvas::over(area);
    let (across, down) = canvas.size();
    // A cell is taller than it is wide by a little over two, so the dots
    // are laid out in the site's pixels both ways.
    let (width, height) = (float(across) * PIXELS, float(down) * PIXELS);
    let colour = theme::grey(1.0);
    for row in 0..ROWS {
        let row = float(row);
        let near = row / float(ROWS - 1);
        let line = height.mul_add(near.powf(1.7), 24.0);
        let gap = 22.0f32.mul_add(near.powf(1.3), 9.0);
        let swing = 20.0f32.mul_add(near, 4.0);
        let mut x = (width / 2.0) % gap - gap - (row % 2.0) * (gap / 2.0);
        while x < width + gap {
            let wave = height_at((x - width / 2.0) / gap * 9.0, row, drift);
            let y = wave.mul_add(-swing, line);
            let light = 0.36f32.mul_add(((wave + 1.2) / 2.6).max(0.0), 0.06);
            canvas.put(
                (x / PIXELS, y / PIXELS),
                Ink {
                    colour,
                    alpha: light.min(0.6) * (row / 6.0 + 0.25).min(1.0),
                    layer: 0,
                },
            );
            x += gap;
        }
    }
    let middle = (float(across / 2) - 0.5, float(down / 2) - 0.5);
    let ink = Ink {
        colour: theme::accent_rgb(),
        alpha: 1.0,
        layer: 1,
    };
    for (x, y) in shape {
        canvas.put((middle.0 + x, middle.1 + y), ink);
    }
    canvas.draw(buffer, area, theme::raised_rgb());
}

/// Where the dots of a picture go, around its middle.
pub(crate) type Shape = Vec<Point>;

/// The dots of `mark`, large.
pub(crate) fn icon(mark: Mark) -> Shape {
    let half = (float(SIDE) - 1.0) / 2.0;
    let mut shape = Vec::new();
    for (y, row) in mark.traced().iter().enumerate() {
        for x in 0..SIDE {
            if row >> (SIDE - 1 - x) & 1 == 1 {
                shape.push((float(x) - half, float(y) - half));
            }
        }
    }
    shape
}

/// Digits, three pixels by five, a row at a time from the top.
const DIGITS: [u16; 10] = [
    0b111_101_101_101_111,
    0b010_110_010_010_111,
    0b111_001_111_100_111,
    0b111_001_111_001_111,
    0b101_101_111_001_001,
    0b111_100_111_001_111,
    0b111_100_111_101_111,
    0b111_001_010_010_010,
    0b111_101_111_101_111,
    0b111_101_111_001_111,
];

/// The same height in single dots, eight by ten.
const PERCENT: [u8; 10] = [
    0b1100_0001,
    0b1100_0011,
    0b0000_0110,
    0b0000_1100,
    0b0001_1000,
    0b0011_0000,
    0b0110_0000,
    0b1100_0000,
    0b1000_0011,
    0b0000_0011,
];

/// The dots of `percent`, as a number with its sign.
pub(crate) fn percentage(percent: u8) -> Shape {
    let mut shape = Vec::new();
    let mut left = 0;
    for digit in percent.min(100).to_string().bytes() {
        let bits = DIGITS
            .get(usize::from(digit.saturating_sub(b'0')))
            .copied()
            .unwrap_or(0);
        for at in 0..15 {
            if bits >> (14 - at) & 1 == 1 {
                let (x, y) = (left + at % 3 * 2, at / 3 * 2);
                shape.extend([(x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1)]);
            }
        }
        left += 8;
    }
    for (y, row) in PERCENT.iter().enumerate() {
        for x in 0..8 {
            if row >> (7 - x) & 1 == 1 {
                shape.push((left + x, y));
            }
        }
    }
    let middle = (float(left + 8) - 1.0) / 2.0;
    shape
        .into_iter()
        .map(|(x, y)| (float(x) - middle, float(y) - 4.5))
        .collect()
}

/// A bar of dots over `area`, one row tall, `part` full: solid behind the
/// front, thinning out just ahead of it.
pub(crate) fn bar(buffer: &mut Buffer, area: Rect, part: f32, (colour, behind): (Rgb, Rgb)) {
    let mut canvas = Canvas::over(Rect { height: 1, ..area });
    let (width, height) = canvas.size();
    let reach = 10.0_f32.min(float(width) / 4.0).max(1.0);
    // The front starts before the left edge and ends past the right one, so
    // that none is empty and all is full.
    let front = (float(width) + reach) * part.clamp(0.0, 1.0);
    for x in 0..width {
        let full = ((front - float(x)) / reach).clamp(0.0, 1.0);
        for y in 0..height {
            if full > threshold(x, y) {
                canvas.dot(
                    x,
                    y,
                    Ink {
                        colour,
                        alpha: 0.9,
                        layer: 1,
                    },
                );
            } else if y == 2 && x % 2 == 0 {
                canvas.dot(
                    x,
                    y,
                    Ink {
                        colour,
                        alpha: 0.25,
                        layer: 0,
                    },
                );
            }
        }
    }
    canvas.draw(buffer, area, behind);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_dot_lands_in_its_place_in_the_cell() {
        let area = Rect::new(0, 0, 2, 1);
        let mut canvas = Canvas::over(area);
        let ink = Ink {
            colour: (255, 255, 255),
            alpha: 1.0,
            layer: 0,
        };
        canvas.put((0.0, 0.0), ink);
        canvas.put((3.0, 3.0), ink);
        canvas.put((-4.0, 0.0), ink);
        canvas.put((9.0, 9.0), ink);
        let mut buffer = Buffer::empty(area);
        canvas.draw(&mut buffer, area, (0, 0, 0));
        assert_eq!(buffer.content()[0].symbol(), "⠁");
        assert_eq!(buffer.content()[1].symbol(), "⢀");
    }

    #[test]
    fn a_bar_fills_from_nothing_to_all_of_it() {
        let area = Rect::new(0, 0, 20, 1);
        let full = |part| {
            let mut buffer = Buffer::empty(area);
            bar(&mut buffer, area, part, ((255, 255, 255), (0, 0, 0)));
            buffer
                .content()
                .iter()
                .filter(|cell| cell.symbol() == "⣿")
                .count()
        };
        assert_eq!(full(0.0), 0);
        assert!(full(0.5) > 5 && full(0.5) < 15);
        assert_eq!(full(1.0), 20);
    }
}
