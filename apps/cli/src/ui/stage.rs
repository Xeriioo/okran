//! What moves, and how fast the view should be redrawn for it.
//!
//! The sea rolls for a while after a key and then comes to rest, so a view
//! left open costs nothing. Over SSH it rests from the start, every frame
//! being bytes on the wire, except while something is sent.

use std::time::{Duration, Instant};

use ratatui::{buffer::Buffer, layout::Rect};

use super::{
    dots::{self, Point, RIPPLE, SPLASH, Sea, Surface, Swarm},
    icons::Mark,
    theme::Rgb,
};

/// How long the sea keeps rolling once nobody touches anything, and how long
/// it takes to come to rest after that.
const ROLLS: Duration = Duration::from_secs(20);
const RESTS: Duration = Duration::from_secs(4);

/// Between frames, for dots on the move, and for the sea alone.
const FAST: Duration = Duration::from_millis(40);
const SLOW: Duration = Duration::from_millis(85);

/// What a panel shows in dots.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Shown {
    Icon(Mark),
    Percent(u8),
}

/// The picture on a panel, and the ripples across it.
#[derive(Debug, Default)]
pub(crate) struct Panel {
    swarm: Swarm,
    shown: Option<Shown>,
    ripples: Vec<(Point, Instant)>,
    /// How full the surface is, and how full it is on its way to being.
    level: f32,
    goal: f32,
}

#[derive(Debug)]
pub(crate) struct Stage {
    /// Whether anything moves at all, as the settings have it.
    moves: bool,
    remote: bool,
    /// When the last frame was drawn, and when a key was last pressed.
    drawn: Instant,
    woken: Instant,
    /// Seconds the surfaces have been swelling for.
    seconds: f32,
    sea: Sea,
    splashes: Vec<Instant>,
    sending: bool,
    /// The panel beside a list, and the one of the dialog over it.
    pub(crate) side: Panel,
    pub(crate) front: Panel,
}

impl Stage {
    pub(crate) fn new() -> Self {
        let now = Instant::now();
        Self {
            moves: true,
            remote: std::env::var_os("SSH_CONNECTION").is_some(),
            drawn: now,
            woken: now,
            seconds: 0.0,
            sea: Sea {
                drift: 12.0,
                ..Sea::default()
            },
            splashes: Vec::new(),
            sending: false,
            side: Panel::default(),
            front: Panel::default(),
        }
    }

    pub(crate) const fn set_moves(&mut self, moves: bool) {
        self.moves = moves;
    }

    pub(crate) const fn moves(&self) -> bool {
        self.moves
    }

    /// Whether the small things move too, such as a picture changing with
    /// every press of an arrow: not over SSH, where each takes many frames.
    pub(crate) const fn fidgets(&self) -> bool {
        self.moves && !self.remote
    }

    /// Somebody is there: the sea rolls on.
    pub(crate) fn wake(&mut self) {
        self.woken = Instant::now();
    }

    /// Something left or landed: a wave runs out across the sea.
    pub(crate) fn splash(&mut self) {
        if self.moves {
            self.splashes.push(Instant::now());
        }
    }

    /// How much of its pace the sea has at `now`, from 0 to 1.
    fn pace_of_sea(&self, now: Instant) -> f32 {
        if !self.moves {
            0.0
        } else if self.sending || !self.splashes.is_empty() {
            1.0
        } else if self.remote {
            0.0
        } else {
            let idle = now.saturating_duration_since(self.woken);
            1.0 - dots::smooth(idle.saturating_sub(ROLLS).as_secs_f32() / RESTS.as_secs_f32())
        }
    }

    /// Moves everything on to now. `sending` roughens the sea.
    pub(crate) fn advance(&mut self, sending: bool) {
        let now = Instant::now();
        let step = now
            .saturating_duration_since(self.drawn)
            .as_secs_f32()
            .min(0.15);
        self.drawn = now;
        self.sending = sending;
        self.splashes
            .retain(|at| now.saturating_duration_since(*at).as_secs_f32() < SPLASH);
        let pace = self.pace_of_sea(now);
        let goal = if sending { 1.0 } else { 0.0 };
        self.sea.rough += (goal - self.sea.rough) * (step * 2.0).min(1.0);
        self.sea.drift += step * self.sea.rough.mul_add(2.5, 1.0) * pace;
        self.sea.splashes = self
            .splashes
            .iter()
            .map(|at| now.saturating_duration_since(*at).as_secs_f32())
            .collect();
        self.seconds += step * pace;
        for panel in [&mut self.side, &mut self.front] {
            panel.level = if self.moves {
                (panel.goal - panel.level).mul_add((step * 6.0).min(1.0), panel.level)
            } else {
                panel.goal
            };
            panel
                .ripples
                .retain(|(_, at)| now.saturating_duration_since(*at).as_secs_f32() < RIPPLE);
        }
    }

    /// How soon to draw again for what moves; never, when nothing does.
    pub(crate) fn pace(&self) -> Option<Duration> {
        let now = Instant::now();
        if !self.moves {
            return None;
        }
        let quick = [&self.side, &self.front].into_iter().any(|panel| {
            panel.swarm.moving(now)
                || !panel.ripples.is_empty()
                || (panel.goal - panel.level).abs() > 0.01
        });
        if quick || self.sending || !self.splashes.is_empty() {
            Some(FAST)
        } else if self.pace_of_sea(now) > 0.0 {
            Some(SLOW)
        } else {
            None
        }
    }

    pub(crate) fn draw_sea(&self, buffer: &mut Buffer, area: Rect) {
        self.sea.draw(buffer, area);
    }

    /// The surface of `panel` over `area`, whose colour is `behind`.
    pub(crate) fn draw_surface(&self, panel: &Panel, buffer: &mut Buffer, area: Rect, behind: Rgb) {
        let now = Instant::now();
        Surface {
            seconds: self.seconds,
            level: panel.level,
            ripples: panel
                .ripples
                .iter()
                .map(|(from, at)| (*from, now.saturating_duration_since(*at).as_secs_f32()))
                .collect(),
        }
        .draw(buffer, area, behind);
    }
}

impl Panel {
    /// Shows `shown` from now on, the dots regrouping into it.
    pub(crate) fn show(&mut self, shown: Shown, moves: bool) {
        if self.shown == Some(shown) {
            return;
        }
        let shape = match shown {
            Shown::Icon(mark) => dots::icon(mark),
            Shown::Percent(percent) => dots::percentage(percent),
        };
        let now = Instant::now();
        let counting = matches!(
            (self.shown, shown),
            (Some(Shown::Percent(_)), Shown::Percent(_))
        );
        // A number that counts up changes faster than the dots regroup, so
        // once it is there it is only redrawn.
        if !moves || (counting && !self.swarm.moving(now)) {
            self.swarm.place(shape);
        } else if !counting {
            let burst = if shown == Shown::Icon(Mark::Tick) {
                1.0
            } else {
                0.0
            };
            self.swarm.send(shape, now, burst);
        } else {
            // Still gathering into the number before: let it, and look again
            // at the next frame.
            return;
        }
        self.shown = Some(shown);
    }

    /// Starts from nothing, for a dialog that was not there before.
    pub(crate) fn clear(&mut self) {
        *self = Self::default();
    }

    /// Fills the surface to `level`, from 0 to 1.
    pub(crate) const fn fill(&mut self, level: f32) {
        self.goal = level;
    }

    /// How full it is drawn.
    pub(crate) const fn level(&self) -> f32 {
        self.level
    }

    /// Sends a ripple out from `from`, in parts of the width and height.
    pub(crate) fn ripple(&mut self, from: Point, moves: bool) {
        if moves {
            self.ripples.push((from, Instant::now()));
        }
    }

    pub(crate) fn draw(&self, buffer: &mut Buffer, area: Rect, colours: (Rgb, Rgb)) {
        self.swarm.draw(buffer, area, Instant::now(), colours);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_view_left_alone_comes_to_rest() {
        let mut stage = Stage::new();
        stage.remote = false;
        assert_eq!(stage.pace(), Some(SLOW));
        stage.woken = Instant::now()
            .checked_sub(ROLLS + RESTS)
            .expect("a past to go back to");
        assert_eq!(stage.pace(), None);
        stage.splash();
        assert_eq!(stage.pace(), Some(FAST));
    }

    #[test]
    fn nothing_moves_when_told_not_to() {
        let mut stage = Stage::new();
        stage.set_moves(false);
        stage.splash();
        stage.side.show(Shown::Icon(Mark::Folder), false);
        stage.side.show(Shown::Icon(Mark::Image), false);
        stage.side.ripple((0.5, 0.5), false);
        assert_eq!(stage.pace(), None);
    }
}
