//! The pictures drawn in dots: a kind of file, by its name alone, or a state.

use std::path::Path;

/// What a picture can stand for: a kind of file, a kind of share, or a state.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Mark {
    Archive,
    Audio,
    Cloud,
    Code,
    Document,
    Download,
    Files,
    Folder,
    Image,
    Link,
    Note,
    Other,
    Pdf,
    Table,
    Tick,
    Video,
}

impl Mark {
    /// The kind of file `name` is, by its extension, as the site sorts them.
    pub(crate) fn of(name: &str) -> Self {
        let extension = Path::new(name)
            .extension()
            .and_then(std::ffi::OsStr::to_str)
            .unwrap_or_default()
            .to_ascii_lowercase();
        match extension.as_str() {
            "zip" | "rar" | "7z" | "tar" | "gz" | "tgz" | "bz2" | "xz" | "zst" => Self::Archive,
            "mp3" | "m4a" | "aac" | "wav" | "flac" | "ogg" | "oga" | "opus" | "weba" | "aiff"
            | "mid" => Self::Audio,
            "js" | "jsx" | "ts" | "tsx" | "json" | "html" | "css" | "py" | "rs" | "go" | "java"
            | "kt" | "swift" | "c" | "h" | "cpp" | "cs" | "rb" | "php" | "sh" | "sql" | "xml"
            | "yaml" | "yml" | "toml" => Self::Code,
            "pdf" => Self::Pdf,
            "doc" | "docx" | "odt" | "rtf" | "txt" | "md" | "pages" | "epub" | "ppt" | "pptx"
            | "odp" | "key" => Self::Document,
            "png" | "jpg" | "jpeg" | "gif" | "webp" | "avif" | "bmp" | "svg" | "heic" | "heif"
            | "tif" | "tiff" | "psd" | "raw" | "dng" => Self::Image,
            "xls" | "xlsx" | "csv" | "tsv" | "ods" | "numbers" => Self::Table,
            "mp4" | "m4v" | "webm" | "mov" | "mkv" | "ogv" | "avi" => Self::Video,
            _ => Self::Other,
        }
    }

    /// Its rows, the leftmost dot in the highest of [`SIDE`] bits.
    pub(crate) const fn traced(self) -> &'static [u32; SIDE] {
        match self {
            Self::Archive => &ARCHIVE,
            Self::Audio => &AUDIO,
            Self::Cloud => &CLOUD,
            Self::Code => &CODE,
            Self::Document => &DOCUMENT,
            Self::Download => &DOWNLOAD,
            Self::Files => &FILES,
            Self::Folder => &FOLDER,
            Self::Image => &IMAGE,
            Self::Link => &LINK,
            Self::Note => &NOTE,
            Self::Other => &OTHER,
            Self::Pdf => &PDF,
            Self::Table => &TABLE,
            Self::Tick => &TICK,
            Self::Video => &VIDEO,
        }
    }
}

/// Dots along a side of a large picture.
pub(crate) const SIDE: usize = 28;

/// A large picture, a number to a row.
type Traced = [u32; SIDE];

// Traced from the Tabler icons the site uses, the way it does it itself in
// `apps/web/src/components/dots/glyph.ts`: the outline at a stroke of 1.7, and
// a dot where it covers enough of its square.
const ARCHIVE: Traced = [
    0x000_0000, 0x000_0000, 0x00f_f800, 0x03f_fc00, 0x07f_fe00, 0x060_1f00, 0x060_1f80, 0x060_19c0,
    0x060_1fe0, 0x060_0fe0, 0x060_0060, 0x060_0060, 0x060_0060, 0x060_0060, 0x060_0060, 0x000_0000,
    0x03c_0380, 0x07c_63e0, 0x03c_63e0, 0x01c_6360, 0x018_63e0, 0x038_63c0, 0x030_6300, 0x07c_6300,
    0x07c_6300, 0x03c_0000, 0x000_0000, 0x000_0000,
];
const AUDIO: Traced = [
    0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000, 0x000_1e00, 0x000_3f00, 0x000_3300, 0x000_7380,
    0x000_6180, 0x000_6180, 0x000_6180, 0x000_6180, 0x000_61c0, 0x1e0_60f8, 0x1f0_6078, 0x038_6000,
    0x018_6000, 0x018_6000, 0x018_6000, 0x018_6000, 0x01c_e000, 0x00c_c000, 0x00f_c000, 0x007_8000,
    0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000,
];
const CODE: Traced = [
    0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000, 0x000_1800, 0x000_1800, 0x000_1800, 0x000_1800,
    0x008_3100, 0x018_3180, 0x030_30c0, 0x060_3060, 0x0c0_6030, 0x180_6018, 0x180_6018, 0x0c0_6030,
    0x060_c060, 0x030_c0c0, 0x018_c180, 0x008_c100, 0x001_8000, 0x001_8000, 0x001_8000, 0x001_8000,
    0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000,
];
const DOCUMENT: Traced = [
    0x000_0000, 0x000_0000, 0x00f_f800, 0x03f_fc00, 0x07f_fe00, 0x060_1f00, 0x060_1f80, 0x060_19c0,
    0x060_1fe0, 0x063_0fe0, 0x067_8060, 0x063_0060, 0x060_0060, 0x060_0060, 0x063_fc60, 0x063_fc60,
    0x060_0060, 0x060_0060, 0x060_0060, 0x063_fc60, 0x063_fc60, 0x060_0060, 0x060_0060, 0x07f_ffe0,
    0x03f_ffc0, 0x00f_ff00, 0x000_0000, 0x000_0000,
];
const FILES: Traced = [
    0x000_0000, 0x000_0000, 0x000_fc00, 0x003_fe00, 0x003_ff00, 0x007_0f80, 0x007_0fc0, 0x01f_0ee0,
    0x07f_0ff0, 0x067_07f0, 0x067_0030, 0x067_0030, 0x067_0030, 0x067_0030, 0x067_0030, 0x067_0030,
    0x067_0030, 0x067_0030, 0x063_0030, 0x063_fff0, 0x061_ffe0, 0x060_0300, 0x060_0300, 0x07f_fe00,
    0x03f_fe00, 0x00f_f800, 0x000_0000, 0x000_0000,
];
const FOLDER: Traced = [
    0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000, 0x0ff_0000, 0x1ff_8000, 0x381_c000, 0x380_fff0,
    0x380_7ff8, 0x380_0018, 0x380_001c, 0x380_001c, 0x380_001c, 0x380_001c, 0x380_001c, 0x380_001c,
    0x380_001c, 0x380_001c, 0x380_001c, 0x380_001c, 0x180_0018, 0x1ff_fff8, 0x0ff_fff0, 0x000_0000,
    0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000,
];
const IMAGE: Traced = [
    0x000_0000, 0x000_0000, 0x03f_ffc0, 0x0ff_fff0, 0x1ff_fff8, 0x180_0018, 0x380_001c, 0x380_001c,
    0x380_041c, 0x380_0e1c, 0x380_001c, 0x387_801c, 0x38f_c01c, 0x39c_e31c, 0x3b8_77dc, 0x3f0_3ffc,
    0x3e0_1c7c, 0x3c0_0e3c, 0x380_071c, 0x380_021c, 0x380_001c, 0x380_001c, 0x180_0018, 0x1ff_fff8,
    0x0ff_fff0, 0x03f_ffc0, 0x000_0000, 0x000_0000,
];
const LINK: Traced = [
    0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000, 0x000_3f80, 0x000_7fc0, 0x000_e0e0, 0x000_c070,
    0x000_0030, 0x000_0430, 0x000_0e30, 0x000_1c30, 0x030_3830, 0x070_7070, 0x0e0_e0e0, 0x0c1_c0c0,
    0x0c3_8000, 0x0c7_0000, 0x0c2_0000, 0x0c0_0000, 0x0e0_3000, 0x070_7000, 0x03f_e000, 0x01f_c000,
    0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000,
];
const NOTE: Traced = [
    0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000, 0x0ff_fff0, 0x0ff_fff0,
    0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000, 0x0ff_f800, 0x0ff_f800, 0x000_0000,
    0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000, 0x0ff_ffc0, 0x0ff_ffc0, 0x000_0000, 0x000_0000,
    0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000,
];
const OTHER: Traced = [
    0x000_0000, 0x000_0000, 0x00f_f800, 0x03f_fc00, 0x07f_fe00, 0x060_1f00, 0x060_1f80, 0x060_19c0,
    0x060_1fe0, 0x060_0fe0, 0x060_0060, 0x060_0060, 0x060_0060, 0x060_0060, 0x060_0060, 0x060_0060,
    0x060_0060, 0x060_0060, 0x060_0060, 0x060_0060, 0x060_0060, 0x060_0060, 0x060_0060, 0x07f_ffe0,
    0x03f_ffc0, 0x00f_ff00, 0x000_0000, 0x000_0000,
];
const PDF: Traced = [
    0x000_0000, 0x000_0000, 0x00f_f800, 0x03f_fc00, 0x07f_fe00, 0x060_1f00, 0x060_1f80, 0x060_19c0,
    0x060_1fe0, 0x060_0fe0, 0x060_0060, 0x060_0060, 0x060_0060, 0x060_0060, 0x060_0060, 0x000_0000,
    0x030_60f0, 0x07c_f1f0, 0x07c_f9f0, 0x06c_d980, 0x07c_d9e0, 0x078_d9e0, 0x060_d980, 0x060_f980,
    0x060_f180, 0x000_6000, 0x000_0000, 0x000_0000,
];
const TABLE: Traced = [
    0x000_0000, 0x000_0000, 0x07f_ffe0, 0x1ff_fff8, 0x1ff_fff8, 0x381_801c, 0x381_801c, 0x381_801c,
    0x381_801c, 0x381_801c, 0x383_801c, 0x3ff_fffc, 0x3ff_fffc, 0x381_801c, 0x381_801c, 0x381_801c,
    0x381_801c, 0x381_801c, 0x381_801c, 0x381_801c, 0x381_801c, 0x381_801c, 0x381_801c, 0x1ff_fff8,
    0x1ff_fff8, 0x07f_ffe0, 0x000_0000, 0x000_0000,
];
const VIDEO: Traced = [
    0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000, 0x0ff_f800, 0x1ff_fc00,
    0x180_0c78, 0x380_0ff8, 0x380_0fdc, 0x380_0f1c, 0x380_0e1c, 0x380_0e1c, 0x380_0e1c, 0x380_0e1c,
    0x380_0f1c, 0x380_0fdc, 0x380_0ff8, 0x180_0c78, 0x1ff_fc00, 0x0ff_f800, 0x000_0000, 0x000_0000,
    0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000,
];

const CLOUD: Traced = [
    0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000, 0x001_fc00, 0x003_ff00, 0x007_0780,
    0x00c_0180, 0x01c_01c0, 0x078_00c0, 0x1f0_00c0, 0x180_00f8, 0x300_60fc, 0x300_f00e, 0x301_f806,
    0x303_fc06, 0x307_6e06, 0x382_6406, 0x1c0_600e, 0x0f8_60fc, 0x078_60f0, 0x000_6000, 0x000_6000,
    0x000_6000, 0x000_0000, 0x000_0000, 0x000_0000,
];
const TICK: Traced = [
    0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000, 0x000_0010, 0x000_0038,
    0x000_0078, 0x000_00f0, 0x000_01e0, 0x000_03c0, 0x060_0780, 0x0f0_0f00, 0x0f8_1e00, 0x07c_3c00,
    0x03e_7800, 0x01f_f000, 0x00f_e000, 0x007_c000, 0x003_8000, 0x001_0000, 0x000_0000, 0x000_0000,
    0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000,
];
const DOWNLOAD: Traced = [
    0x000_0000, 0x000_0000, 0x000_0000, 0x000_0000, 0x000_6000, 0x000_6000, 0x000_6000, 0x000_6000,
    0x000_6000, 0x000_6000, 0x000_6000, 0x000_6000, 0x018_6180, 0x01c_6380, 0x00e_6700, 0x007_6e00,
    0x003_fc00, 0x001_f800, 0x000_f000, 0x0c0_6030, 0x0c0_0030, 0x0c0_0030, 0x0c0_0030, 0x0ff_fff0,
    0x07f_ffe0, 0x03f_ffc0, 0x000_0000, 0x000_0000,
];

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_file_is_known_by_its_extension() {
        assert_eq!(Mark::of("trip/lake.JPG"), Mark::Image);
        assert_eq!(Mark::of("backup.tar.gz"), Mark::Archive);
        assert_eq!(Mark::of("itinerary.pdf"), Mark::Pdf);
        assert_eq!(Mark::of("README"), Mark::Other);
        assert_eq!(Mark::of(".env"), Mark::Other);
    }

    #[test]
    fn every_large_picture_keeps_to_its_square() {
        for mark in [Mark::Archive, Mark::Folder, Mark::Files, Mark::Link] {
            assert!(mark.traced().iter().all(|row| *row < 1 << SIDE));
            assert!(mark.traced().iter().any(|row| *row > 0));
        }
    }
}
