//! Pictures made of dots, as the site draws them, eight to a cell.
//!
//! A braille character is a grid of dots two wide and four tall, which come
//! out evenly spaced on a terminal: the site's sea, surface and icons carry
//! over nearly dot for dot. What a cell cannot do is hold two colours, so
//! where things meet, the one drawn on top keeps the cell.

use std::time::{Duration, Instant};

use ratatui::{buffer::Buffer, layout::Rect};

use super::{
    icons::{Mark, SIDE},
    theme::{self, Rgb},
};

/// A place on a canvas, in dots from its top left.
pub(crate) type Point = (f32, f32);

/// CSS pixels between two dots of the site's surface, to use its measures.
const PIXELS: f32 = 4.0;

/// A count of a few hundred at most, to work out a place with.
#[expect(
    clippy::cast_precision_loss,
    clippy::as_conversions,
    reason = "far fewer than the 16 million an f32 counts exactly"
)]
pub(crate) const fn float(count: usize) -> f32 {
    count as f32
}

/// The dot at `place`, when it lies on the canvas side of zero.
pub(crate) fn whole(place: f32) -> Option<usize> {
    #[expect(
        clippy::cast_possible_truncation,
        clippy::cast_sign_loss,
        clippy::as_conversions,
        reason = "rounded and not negative, of a few hundred"
    )]
    let dot = (place >= -0.5).then(|| place.round().max(0.0) as usize);
    dot
}

/// From 0 to 1 as `at` goes from 0 to 1, slow at both ends.
pub(crate) fn smooth(at: f32) -> f32 {
    let at = at.clamp(0.0, 1.0);
    at * at * 2.0f32.mul_add(-at, 3.0)
}

/// Ordered dithering: a dot is drawn when its shade is above the threshold of
/// its place in a 4x4 tile, so a gradient thins out into a pattern.
pub(crate) fn threshold(column: usize, row: usize) -> f32 {
    const BAYER: [u8; 16] = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    let rank = BAYER.get((row % 4) * 4 + column % 4).copied().unwrap_or(15);
    (f32::from(rank) + 0.5) / 16.0
}

/// How a dot is drawn: in what, how strongly over what is behind it, and
/// above what.
#[derive(Debug, Clone, Copy)]
pub(crate) struct Ink {
    pub(crate) colour: Rgb,
    pub(crate) alpha: f32,
    pub(crate) layer: u8,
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
pub(crate) struct Canvas {
    columns: usize,
    rows: usize,
    cells: Vec<Cell>,
}

impl Canvas {
    pub(crate) fn over(area: Rect) -> Self {
        let (columns, rows) = (usize::from(area.width), usize::from(area.height));
        Self {
            columns,
            rows,
            cells: vec![Cell::default(); columns * rows],
        }
    }

    /// Its width and height, in dots.
    pub(crate) const fn size(&self) -> (usize, usize) {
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
    pub(crate) fn put(&mut self, place: Point, ink: Ink) {
        if let (Some(x), Some(y)) = (whole(place.0), whole(place.1)) {
            self.dot(x, y, ink);
        }
    }

    /// Draws the dots onto `area`, over what is there, which is `behind`.
    pub(crate) fn draw(&self, buffer: &mut Buffer, area: Rect, behind: Rgb) {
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

/// The sea behind everything, as it is at a moment.
#[derive(Debug, Clone, Default)]
pub(crate) struct Sea {
    /// How far the waves have travelled.
    pub(crate) drift: f32,
    /// How rough it is, from 0 to 1.
    pub(crate) rough: f32,
    /// Seconds since each splash.
    pub(crate) splashes: Vec<f32>,
}

/// How long a splash runs, in seconds.
pub(crate) const SPLASH: f32 = 4.0;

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

impl Sea {
    /// The wave the splashes send out, flattened as the view flattens the sea.
    fn lift(&self, (x, y): Point, (width, height): Point) -> f32 {
        self.splashes
            .iter()
            .map(|age| {
                let away = (x - width / 2.0).hypot((y - height * 0.25) * 2.2);
                (1.0 - (away - age * 420.0).abs() / 90.0).max(0.0) * (1.0 - age / SPLASH) * 2.2
            })
            .sum()
    }

    /// Rows of dots, closer together and fainter towards the horizon.
    pub(crate) fn draw(&self, buffer: &mut Buffer, area: Rect) {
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
            let swing = 20.0f32.mul_add(near, 4.0) * self.rough.mul_add(0.5, 1.0);
            let mut x = (width / 2.0) % gap - gap - (row % 2.0) * (gap / 2.0);
            while x < width + gap {
                let wave = height_at((x - width / 2.0) / gap * 9.0, row, self.drift);
                let lift = self.lift((x, line), (width, height));
                let y = (wave + lift).mul_add(-swing, line);
                let light =
                    0.36f32.mul_add(((wave + 1.2) / 2.6).max(0.0), 0.06) + lift.max(0.0) * 0.2;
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
        canvas.draw(buffer, area, theme::grey(0.0));
    }
}

// --- the surface of a panel ---

/// How long a ripple runs, in seconds.
pub(crate) const RIPPLE: f32 = 1.4;

/// A panel's surface at a moment.
#[derive(Debug, Clone, Default)]
pub(crate) struct Surface {
    pub(crate) seconds: f32,
    /// How full it is, from 0 to 1.
    pub(crate) level: f32,
    /// Where each ripple set off, as parts of the width and height, and how
    /// many seconds ago.
    pub(crate) ripples: Vec<(Point, f32)>,
}

impl Surface {
    /// Two rings, one behind the other, lit from the top left.
    fn ripples_at(&self, (x, y): Point, (width, height): Point) -> f32 {
        self.ripples
            .iter()
            .map(|((from_x, from_y), age)| {
                let (dx, dy) = (x - from_x * width, y - from_y * height);
                let distance = dx.hypot(dy);
                let front = age * 300.0;
                let first = (1.0 - (distance - front).abs() / 34.0).max(0.0);
                let second = if front > 70.0 {
                    (1.0 - (distance - front + 70.0).abs() / 34.0).max(0.0)
                } else {
                    0.0
                };
                second.mul_add(0.55, first) * (dx + dy) / distance.max(1.0)
                    * (1.0 - age / RIPPLE)
                    * 1.1
            })
            .sum()
    }

    /// A slow swell along the edges. The middle stays calm: the picture and
    /// the words are there.
    fn swell_at(&self, (x, y): Point, (width, height): Point) -> f32 {
        let clear = (((x - width / 2.0) / (width * 0.36))
            .hypot((y - height / 2.0) / (height * 0.42))
            - 0.62)
            .clamp(0.0, 1.0);
        let drift = y.mul_add(0.02, self.seconds * 0.5).sin() * 1.3;
        let swell = 0.6f32.mul_add(
            x.mul_add(0.017, self.seconds.mul_add(0.9, drift)).sin(),
            y.mul_add(0.031, x.mul_add(-0.008, self.seconds * -0.7))
                .sin()
                * 0.45,
        );
        swell.max(0.0) * clear * 0.36
    }

    /// Full from the bottom, brightest at the waterline.
    fn level_at(&self, (x, y): Point, height: f32) -> f32 {
        if self.level <= 0.0 {
            return 0.0;
        }
        let line = height.mul_add(
            1.0 - self.level,
            x.mul_add(0.03, self.seconds * 3.0).sin() * 5.0,
        );
        if y > line {
            0.34f32.mul_add((1.0 - (y - line) / 46.0).max(0.0), 0.16)
        } else {
            0.0
        }
    }

    /// Dithers it over `area`, whose colour is `behind`.
    pub(crate) fn draw(&self, buffer: &mut Buffer, area: Rect, behind: Rgb) {
        let mut canvas = Canvas::over(area);
        let (across, down) = canvas.size();
        let size = (float(across) * PIXELS, float(down) * PIXELS);
        let (light, shadow) = if theme::is_dark() {
            (
                Ink {
                    colour: (255, 255, 255),
                    alpha: 0.17,
                    layer: 0,
                },
                Ink {
                    colour: (0, 0, 0),
                    alpha: 0.7,
                    layer: 0,
                },
            )
        } else {
            (
                Ink {
                    colour: (0, 0, 0),
                    alpha: 0.13,
                    layer: 0,
                },
                Ink {
                    colour: (0, 0, 0),
                    alpha: 0.24,
                    layer: 0,
                },
            )
        };
        for row in 0..down {
            for column in 0..across {
                let at = ((float(column) + 0.5) * PIXELS, (float(row) + 0.5) * PIXELS);
                let shade =
                    self.ripples_at(at, size) - self.swell_at(at, size) - self.level_at(at, size.1);
                if shade.abs() > threshold(column, row) {
                    canvas.dot(column, row, if shade > 0.0 { shadow } else { light });
                }
            }
        }
        canvas.draw(buffer, area, behind);
    }
}

// --- pictures that turn into one another ---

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

/// How long the dots take from one picture to the next.
pub(crate) const MORPH: Duration = Duration::from_millis(520);

#[derive(Debug, Clone, Copy)]
struct Speck {
    from: Point,
    to: Point,
    chance: f32,
}

/// The dots of a picture, regrouping when it changes: from wherever they are,
/// so a change in the middle of another never jumps.
#[derive(Debug, Default)]
pub(crate) struct Swarm {
    specks: Vec<Speck>,
    since: Option<Instant>,
    /// How far they scatter on the way, from 0 to 1.
    burst: f32,
}

fn by_angle(shape: &mut Shape) {
    shape.sort_by(|a, b| a.1.atan2(a.0).total_cmp(&b.1.atan2(b.0)));
}

impl Swarm {
    /// How far along the change is at `now`, from 0 to 1.
    fn progress(&self, now: Instant) -> f32 {
        self.since.map_or(1.0, |since| {
            (now.saturating_duration_since(since).as_secs_f32() / MORPH.as_secs_f32()).min(1.0)
        })
    }

    /// Whether the dots are still on their way.
    pub(crate) fn moving(&self, now: Instant) -> bool {
        self.progress(now) < 1.0
    }

    /// Shows `shape` at once.
    pub(crate) fn place(&mut self, shape: Shape) {
        self.since = None;
        self.specks = shape
            .into_iter()
            .map(|to| Speck {
                from: to,
                to,
                chance: 0.0,
            })
            .collect();
    }

    /// Sends the dots to `shape`, scattering by `burst` on the way.
    pub(crate) fn send(&mut self, mut shape: Shape, now: Instant, burst: f32) {
        let mut from = self.at(now);
        if from.is_empty() || shape.is_empty() {
            self.place(shape);
            return;
        }
        by_angle(&mut from);
        by_angle(&mut shape);
        // With more dots on one side, several share one on the other.
        let count = from.len().max(shape.len());
        let nth = |points: &Shape, index: usize| {
            points
                .get(index * points.len() / count)
                .copied()
                .unwrap_or_default()
        };
        self.specks = (0..count)
            .map(|index| Speck {
                from: nth(&from, index),
                to: nth(&shape, index),
                chance: float(index * 7919 % 97) / 97.0,
            })
            .collect();
        self.since = Some(now);
        self.burst = burst;
    }

    /// Where the dots are at `now`, around the middle of the picture.
    fn at(&self, now: Instant) -> Shape {
        use std::f32::consts::PI;
        let progress = self.progress(now);
        if progress >= 1.0 {
            return self.specks.iter().map(|speck| speck.to).collect();
        }
        self.specks
            .iter()
            .map(|speck| {
                let at = smooth(progress.mul_add(1.5, speck.chance * -0.5));
                let away = (at * PI).sin() * self.burst.mul_add(7.0, 2.2);
                let turn = speck.chance * PI * 10.0;
                (
                    (speck.to.0 - speck.from.0).mul_add(at, speck.from.0) + turn.cos() * away,
                    (speck.to.1 - speck.from.1).mul_add(at, speck.from.1) + turn.sin() * away * 0.7,
                )
            })
            .collect()
    }

    /// Draws them around the middle of `area`, whose colour is `behind`.
    pub(crate) fn draw(
        &self,
        buffer: &mut Buffer,
        area: Rect,
        now: Instant,
        (colour, behind): (Rgb, Rgb),
    ) {
        let mut canvas = Canvas::over(area);
        let (width, height) = canvas.size();
        // On a whole dot, so that a picture at rest lands on the grid.
        let middle = (float(width / 2) - 0.5, float(height / 2) - 0.5);
        let ink = Ink {
            colour,
            alpha: 0.86,
            layer: 1,
        };
        for (x, y) in self.at(now) {
            canvas.put((middle.0 + x, middle.1 + y), ink);
        }
        canvas.draw(buffer, area, behind);
    }
}

/// `shape` in the middle of `area`, not moving.
pub(crate) fn still(buffer: &mut Buffer, area: Rect, shape: Shape, colours: (Rgb, Rgb)) {
    let mut swarm = Swarm::default();
    swarm.place(shape);
    swarm.draw(buffer, area, Instant::now(), colours);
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

    fn drawn(buffer: &Buffer) -> usize {
        buffer
            .content()
            .iter()
            .filter(|cell| cell.symbol() != " ")
            .count()
    }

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
    fn a_change_ends_on_the_new_picture_and_can_be_turned_back() {
        let start = Instant::now();
        let mut swarm = Swarm::default();
        swarm.send(icon(Mark::Folder), start, 0.0);
        assert!(!swarm.moving(start), "the first picture is just there");
        swarm.send(icon(Mark::Image), start, 0.0);
        let midway = start + MORPH / 2;
        assert!(swarm.moving(midway));
        let before = swarm.at(midway).len();
        swarm.send(icon(Mark::Folder), midway, 0.0);
        assert!(before > 0);
        let end = midway + MORPH;
        assert!(!swarm.moving(end));
        let mut dots = swarm.at(end);
        dots.sort_by(|a, b| a.partial_cmp(b).expect("numbers"));
        dots.dedup();
        assert_eq!(dots.len(), icon(Mark::Folder).len());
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

    #[test]
    fn a_level_fills_the_surface_from_the_bottom() {
        let area = Rect::new(0, 0, 30, 10);
        let dots = |level| {
            let mut buffer = Buffer::empty(area);
            Surface {
                level,
                ..Surface::default()
            }
            .draw(&mut buffer, area, (20, 20, 20));
            drawn(&buffer)
        };
        assert!(dots(1.0) > dots(0.4));
        assert!(dots(0.4) > dots(0.0));
    }
}
