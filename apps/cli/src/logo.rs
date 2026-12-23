//! The colours a QR code is printed in, and whether the terminal has them.

/// Dark on light, whatever the terminal's theme: a QR code the other way round
/// is one that many cameras refuse.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Ink {
    /// What the code is printed on.
    Paper,
    /// The code.
    Print,
}

impl Ink {
    /// Red, green and blue.
    #[must_use]
    pub const fn rgb(self) -> (u8, u8, u8) {
        match self {
            Self::Paper => (0xf5, 0xf5, 0xf5),
            Self::Print => (0x12, 0x12, 0x12),
        }
    }
}

/// Whether the terminal says it takes 24-bit colour. SSH does not pass the
/// variable on, so over SSH this is usually no, and the 256 colours stand in.
#[must_use]
pub fn truecolor() -> bool {
    matches!(
        std::env::var("COLORTERM").as_deref(),
        Ok("truecolor" | "24bit")
    )
}
