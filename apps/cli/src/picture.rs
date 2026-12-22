//! Photos, read small: the thumbnail a share shows for one, and the picture
//! the full-screen view draws of the file under the cursor.

use std::{io::BufReader, path::Path};

use image::{
    DynamicImage, ImageDecoder as _, ImageReader, Limits, Rgb, RgbImage, codecs::jpeg::JpegEncoder,
    metadata::Orientation,
};

/// The longest side of a thumbnail, as the web page makes them.
const EDGE: u32 = 640;
/// What the server takes (128 KiB), with a little room.
const MAX_THUMBNAIL: usize = 124 * 1024;
const QUALITIES: [u8; 4] = [80, 65, 50, 35];

/// Files past this are not opened for a picture of them.
const MAX_FILE: u64 = 64 * 1024 * 1024;
/// Enough for a 50-megapixel photo, and little enough not to matter.
const MAX_DECODED: u64 = 256 * 1024 * 1024;

/// Whether `name` ends like a picture this reads.
#[must_use]
pub fn is_picture(name: &str) -> bool {
    Path::new(name)
        .extension()
        .and_then(std::ffi::OsStr::to_str)
        .is_some_and(|extension| {
            ["jpg", "jpeg", "png", "webp", "gif"]
                .iter()
                .any(|known| extension.eq_ignore_ascii_case(known))
        })
}

/// The picture at `path`, upright and no larger than `edge` along its longest
/// side. `None` for anything that is not a picture this reads.
#[must_use]
pub fn small(path: &Path, edge: u32) -> Option<DynamicImage> {
    let file = std::fs::File::open(path).ok()?;
    if file.metadata().ok()?.len() > MAX_FILE {
        return None;
    }
    let mut reader = ImageReader::new(BufReader::new(file))
        .with_guessed_format()
        .ok()?;
    let mut limits = Limits::default();
    limits.max_alloc = Some(MAX_DECODED);
    reader.limits(limits);
    let mut decoder = reader.into_decoder().ok()?;
    let orientation = decoder.orientation().unwrap_or(Orientation::NoTransforms);
    let mut picture = DynamicImage::from_decoder(decoder).ok()?;
    if picture.width().max(picture.height()) > edge {
        picture = picture.thumbnail(edge, edge);
    }
    picture.apply_orientation(orientation);
    Some(picture)
}

/// A JPEG small enough for the server to keep as `path`'s thumbnail, without
/// any of its metadata, or `None` when it is not a picture this reads.
#[must_use]
pub fn thumbnail(path: &Path) -> Option<Vec<u8>> {
    let picture = on_white(&small(path, EDGE)?);
    QUALITIES.into_iter().find_map(|quality| {
        let mut bytes = Vec::new();
        JpegEncoder::new_with_quality(&mut bytes, quality)
            .encode_image(&picture)
            .ok()?;
        (bytes.len() <= MAX_THUMBNAIL).then_some(bytes)
    })
}

/// JPEG has no transparency, so what was see-through turns white.
fn on_white(picture: &DynamicImage) -> RgbImage {
    let picture = picture.to_rgba8();
    RgbImage::from_fn(picture.width(), picture.height(), |x, y| {
        let [red, green, blue, alpha] = picture.get_pixel(x, y).0;
        let over = |channel: u8| {
            let (channel, alpha) = (u32::from(channel), u32::from(alpha));
            u8::try_from((channel * alpha + 255 * (255 - alpha)) / 255).unwrap_or(u8::MAX)
        };
        Rgb([over(red), over(green), over(blue)])
    })
}

#[cfg(test)]
mod tests {
    use image::{ImageFormat, Rgba, RgbaImage};

    use super::*;

    #[test]
    fn a_thumbnail_is_a_small_jpeg_with_white_behind_it() {
        let dir = tempfile::tempdir().expect("a temp dir");
        let path = dir.path().join("wide.png");
        RgbaImage::from_pixel(1600, 400, Rgba([0, 0, 0, 0]))
            .save_with_format(&path, ImageFormat::Png)
            .expect("a picture");

        let bytes = thumbnail(&path).expect("a thumbnail");
        assert!(bytes.len() <= MAX_THUMBNAIL);
        let read = image::load_from_memory_with_format(&bytes, ImageFormat::Jpeg)
            .expect("a jpeg")
            .to_rgb8();
        assert_eq!(read.dimensions(), (640, 160));
        assert!(
            read.get_pixel(320, 80)
                .0
                .iter()
                .all(|channel| *channel > 250)
        );
    }

    #[test]
    fn what_is_not_a_picture_has_no_thumbnail() {
        let dir = tempfile::tempdir().expect("a temp dir");
        let path = dir.path().join("notes.jpg");
        std::fs::write(&path, "not a picture").expect("a file");
        assert!(thumbnail(&path).is_none());
        assert!(is_picture("a/B.JPEG"));
        assert!(!is_picture("a/b.tar"));
        assert!(!is_picture("jpg"));
    }
}
