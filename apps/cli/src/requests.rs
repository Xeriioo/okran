//! `okran request`: links that ask for files instead of handing them out.

use std::path::PathBuf;

use time::{OffsetDateTime, format_description::well_known::Rfc3339};

use crate::{
    Error, Result,
    client::{Asked, Client, RequestLink},
    send, shares, style,
};

/// Where a request link stands.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum State {
    /// Taking files.
    Open,
    /// Closed by its owner, who can open it again.
    Closed,
    /// Past its end.
    Expired,
    /// Answered as many times as it may be.
    Full,
}

impl State {
    /// Its word in a list.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Open => "open",
            Self::Closed => "closed",
            Self::Expired => "expired",
            Self::Full => "full",
        }
    }
}

impl RequestLink {
    /// Where it stands at `now`.
    #[must_use]
    pub fn state(&self, now: OffsetDateTime) -> State {
        if self.closed {
            State::Closed
        } else if OffsetDateTime::parse(&self.expires_at, &Rfc3339).is_ok_and(|at| at <= now) {
            State::Expired
        } else if self
            .max_deposits
            .is_some_and(|max| self.deposit_count >= max)
        {
            State::Full
        } else {
            State::Open
        }
    }
}

/// Every request link the account has, newest first.
///
/// # Errors
///
/// When there is no token, or the server refuses.
pub async fn all_mine(client: &Client) -> Result<Vec<RequestLink>> {
    let mut links = Vec::new();
    let mut offset: u64 = 0;
    loop {
        let page = client.list_requests(offset).await?;
        let got = u64::try_from(page.data.len()).unwrap_or(u64::MAX);
        offset = offset.saturating_add(got);
        links.extend(page.data);
        if got == 0 || offset >= page.meta.total {
            return Ok(links);
        }
    }
}

/// Refuses files a request will not take before any of them is sent, since the
/// server only finds out once it comes to them.
///
/// # Errors
///
/// When one is larger than the request takes, of a type it does not, or cannot
/// be read.
pub fn check_files(asked: &Asked, paths: &[PathBuf]) -> Result<()> {
    let (entries, _) = send::expand(paths, &[], true)?;
    for entry in entries {
        let name = entry.name.to_lowercase();
        let taken = |extension: &String| {
            name.strip_suffix(extension.as_str())
                .is_some_and(|rest| rest.ends_with('.'))
        };
        if !asked.accepts.is_empty() && !asked.accepts.iter().any(taken) {
            return Err(Error::Usage(format!(
                "`{}` is not a type this request takes: {}",
                entry.name,
                asked.accepts.join(", ")
            )));
        }
        let size = std::fs::metadata(&entry.path)?.len();
        if size > asked.max_file_bytes {
            return Err(Error::Usage(format!(
                "`{}` is {}, and this request takes files up to {}",
                entry.name,
                style::bytes(size),
                style::bytes(asked.max_file_bytes)
            )));
        }
    }
    Ok(())
}

/// The links as aligned columns, with a header, styled for a terminal.
#[must_use]
pub fn table(links: &[RequestLink], now: OffsetDateTime) -> String {
    let rows: Vec<shares::Row<4>> = links
        .iter()
        .map(|link| shares::Row {
            cells: [
                link.code.clone(),
                match link.state(now) {
                    State::Open => shares::expires(Some(&link.expires_at), now),
                    ended => ended.as_str().to_owned(),
                },
                received(link),
                link.title.clone(),
            ],
            note: limits(link),
        })
        .collect();
    shares::columns(["CODE", "ENDS", "RECEIVED", "TITLE"], &rows)
}

/// How many times it was answered, and of how many when there is a limit.
pub(crate) fn received(link: &RequestLink) -> String {
    link.max_deposits.map_or_else(
        || link.deposit_count.to_string(),
        |max| format!("{}/{max}", link.deposit_count),
    )
}

fn limits(link: &RequestLink) -> String {
    let mut notes = Vec::new();
    if link.has_password {
        notes.push("password".to_owned());
    }
    if let Some(bytes) = link.max_file_bytes {
        notes.push(format!("files up to {}", style::bytes(bytes)));
    }
    notes.join(", ")
}

/// Reads a size as people write one: `500MB`, `2 GB`. A bare number is bytes.
///
/// # Errors
///
/// When it is not one.
pub fn size(text: &str) -> Result<u64> {
    let text = text.trim();
    let digits = text.trim_end_matches(|c: char| c.is_ascii_alphabetic());
    let unit = text.strip_prefix(digits).unwrap_or_default();
    match unit.to_ascii_uppercase().as_str() {
        "" | "B" => Some(1),
        "K" | "KB" => Some(1_000),
        "M" | "MB" => Some(1_000_000),
        "G" | "GB" => Some(1_000_000_000),
        "T" | "TB" => Some(1_000_000_000_000),
        _ => None,
    }
    .and_then(|unit| digits.trim_end().parse::<u64>().ok()?.checked_mul(unit))
    .filter(|bytes| *bytes > 0)
    .ok_or_else(|| {
        Error::Usage(format!(
            "`{text}` is not a size; write one like 500MB or 2GB"
        ))
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn link() -> RequestLink {
        RequestLink {
            code: "H3GBBRCT".to_owned(),
            title: "Photos from Saturday".to_owned(),
            expires_at: "2026-01-08T00:00:00Z".to_owned(),
            max_deposits: Some(3),
            deposit_count: 1,
            has_password: true,
            max_file_bytes: Some(1_000_000_000),
            ..RequestLink::default()
        }
    }

    fn at(day: u8) -> OffsetDateTime {
        OffsetDateTime::parse(&format!("2026-01-{day:02}T00:00:00Z"), &Rfc3339).expect("a time")
    }

    #[test]
    fn a_request_says_why_it_takes_nothing_more() {
        assert_eq!(link().state(at(1)), State::Open);
        assert_eq!(link().state(at(9)), State::Expired);
        let full = RequestLink {
            deposit_count: 3,
            ..link()
        };
        assert_eq!(full.state(at(1)), State::Full);
        let closed = RequestLink {
            closed: true,
            ..full
        };
        assert_eq!(closed.state(at(1)), State::Closed);
    }

    #[test]
    fn the_table_shows_what_came_in_and_the_limits() {
        let text = anstream::adapter::strip_str(&table(&[link()], at(1))).to_string();
        assert_eq!(
            text,
            "CODE      ENDS  RECEIVED  TITLE\n\
             H3GBBRCT  7d    1/3       Photos from Saturday  password, files up to 1.0 GB\n"
        );
    }

    #[test]
    fn sizes_read_the_way_people_write_them() {
        assert_eq!(size("500MB").expect("a size"), 500_000_000);
        assert_eq!(size("2 gb").expect("a size"), 2_000_000_000);
        assert_eq!(size("12").expect("a size"), 12);
        assert!(size("big").is_err());
        assert!(size("0").is_err());
    }
}
