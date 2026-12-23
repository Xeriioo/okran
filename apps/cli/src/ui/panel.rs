//! The site's panels: borderless, rounded, one laid on another.
//!
//! Half blocks along the top and bottom make both the corners and half a row
//! of room, which a drawn frame would take a whole row for.

use ratatui::{
    buffer::Buffer,
    layout::Rect,
    style::{Color, Style},
};

use super::theme;

/// Covers `area` with `colour` and nothing else.
pub(crate) fn fill(buffer: &mut Buffer, area: Rect, colour: Color) {
    for y in area.top()..area.bottom() {
        for x in area.left()..area.right() {
            if let Some(cell) = buffer.cell_mut((x, y)) {
                cell.reset();
                cell.set_style(theme::text().bg(colour));
            }
        }
    }
}

/// A rounded panel over the whole of `area`. Its first and last rows are its
/// edges: half of each its own, the other half whatever it is laid on.
pub(crate) fn card(buffer: &mut Buffer, area: Rect, colour: Color) {
    if area.height < 3 || area.width < 3 {
        fill(buffer, area, colour);
        return;
    }
    let edge = |buffer: &mut Buffer, y: u16, [left, middle, right]: [&str; 3]| {
        for x in area.left()..area.right() {
            if let Some(cell) = buffer.cell_mut((x, y)) {
                let behind = cell.bg;
                cell.reset();
                cell.set_symbol(if x == area.left() {
                    left
                } else if x + 1 == area.right() {
                    right
                } else {
                    middle
                });
                cell.set_style(Style::new().fg(colour).bg(behind));
            }
        }
    };
    edge(buffer, area.top(), ["▗", "▄", "▖"]);
    edge(buffer, area.bottom() - 1, ["▝", "▀", "▘"]);
    fill(buffer, within(area), colour);
}

/// What is between the edges of a panel over `area`.
pub(crate) const fn within(area: Rect) -> Rect {
    Rect {
        y: area.y.saturating_add(1),
        height: area.height.saturating_sub(2),
        ..area
    }
}

/// `area` less `columns` at either side.
pub(crate) const fn inset(area: Rect, columns: u16) -> Rect {
    Rect {
        x: area.x.saturating_add(columns),
        width: area.width.saturating_sub(columns * 2),
        ..area
    }
}

/// Row `offset` of `area`; empty when it has no such row.
pub(crate) const fn row(area: Rect, offset: u16) -> Rect {
    Rect {
        y: area.y.saturating_add(offset),
        height: if offset < area.height { 1 } else { 0 },
        ..area
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_panel_has_round_corners_and_covers_what_was_there() {
        let area = Rect::new(0, 0, 4, 3);
        let mut buffer = Buffer::filled(area, ratatui::buffer::Cell::new("x"));
        card(&mut buffer, area, Color::Red);
        let text: String = buffer
            .content()
            .iter()
            .map(ratatui::buffer::Cell::symbol)
            .collect();
        assert_eq!(text, "▗▄▄▖    ▝▀▀▘");
    }

    #[test]
    fn a_row_past_the_end_is_nowhere() {
        assert!(row(Rect::new(0, 0, 4, 2), 2).is_empty());
        assert_eq!(row(Rect::new(1, 5, 4, 2), 1), Rect::new(1, 6, 4, 1));
    }
}
