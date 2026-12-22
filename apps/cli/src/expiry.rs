//! How long something lasts, as a person writes it: `30m`, `24h`, `7d`.

use crate::{Error, Result};

const HOUR: u64 = 60;
const DAY: u64 = 24 * HOUR;

/// When a share stops being served.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Expiry {
    /// This many minutes from now.
    Minutes(u64),
    /// Never, where the instance allows it.
    Never,
}

impl Expiry {
    /// This many hours from now.
    #[must_use]
    pub const fn hours(hours: u64) -> Self {
        Self::Minutes(hours.saturating_mul(HOUR))
    }
}

/// Reads a lifetime. A bare number is hours, which is all `--expires` took
/// before it took units.
///
/// # Errors
///
/// When it is none of these, or no time at all.
pub fn parse(text: &str) -> Result<Expiry> {
    let text = text.trim();
    if text.eq_ignore_ascii_case("never") {
        return Ok(Expiry::Never);
    }
    let digits = text.trim_end_matches(|c: char| c.is_ascii_alphabetic());
    let unit = text.strip_prefix(digits).unwrap_or_default();
    let minutes = match unit.to_ascii_lowercase().as_str() {
        "m" | "min" => Some(1),
        "" | "h" => Some(HOUR),
        "d" => Some(DAY),
        "w" => Some(7 * DAY),
        _ => None,
    }
    .and_then(|unit| digits.trim_end().parse::<u64>().ok()?.checked_mul(unit))
    .filter(|minutes| *minutes > 0);
    minutes.map(Expiry::Minutes).ok_or_else(|| {
        Error::Usage(format!(
            "`{text}` is not a lifetime; write one like 30m, 24h or 7d, or never"
        ))
    })
}

/// Hours, for what only takes whole ones.
///
/// # Errors
///
/// When it is not a whole number of hours.
pub fn whole_hours(expiry: Expiry) -> Result<u64> {
    match expiry {
        Expiry::Minutes(minutes) if minutes % HOUR == 0 => Ok(minutes / HOUR),
        Expiry::Minutes(_) => Err(Error::Usage(
            "a request link lasts a whole number of hours".to_owned(),
        )),
        Expiry::Never => Err(Error::Usage(
            "a request link always ends; give it up to 90d".to_owned(),
        )),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lifetimes_read_the_way_people_write_them() {
        let read = |text| parse(text).expect(text);
        assert_eq!(read("24"), Expiry::Minutes(24 * 60));
        assert_eq!(read("30m"), Expiry::Minutes(30));
        assert_eq!(read("2H"), Expiry::Minutes(120));
        assert_eq!(read(" 7d "), Expiry::Minutes(7 * 24 * 60));
        assert_eq!(read("2w"), Expiry::Minutes(14 * 24 * 60));
        assert_eq!(read("never"), Expiry::Never);
        for wrong in ["", "0", "soon", "3y", "-1h", "1.5h"] {
            assert!(parse(wrong).is_err(), "{wrong}");
        }
    }

    #[test]
    fn a_request_link_takes_whole_hours_only() {
        assert_eq!(whole_hours(Expiry::Minutes(120)).expect("two hours"), 2);
        assert!(whole_hours(Expiry::Minutes(90)).is_err());
        assert!(whole_hours(Expiry::Never).is_err());
    }
}
