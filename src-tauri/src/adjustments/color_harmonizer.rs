use super::white_balance_picker::read_linear_rgb;
use crate::app::state::{AppState, PreviewTarget};
use crate::render::color_space::working_to_oklab;
use image::{DynamicImage, GenericImageView};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::ipc::Channel;

use crate::render::analytics::AnalyticsFrame;

const VIDEO_SAMPLE_LIMIT: usize = 4096;
const VIDEO_INTERVAL: Duration = Duration::from_millis(200);
const VIDEO_SUBSCRIBER_LIMIT: usize = 4;

struct VideoSubscriber {
    id: String,
    paths: Vec<String>,
    channel: Channel<Vec<f32>>,
}

struct VideoScope {
    subscribers: Vec<VideoSubscriber>,
    last_sample: Option<(String, Instant)>,
}

static VIDEO_SCOPE: Mutex<VideoScope> = Mutex::new(VideoScope {
    subscribers: Vec::new(),
    last_sample: None,
});
static VIDEO_SCOPE_VISIBLE: AtomicBool = AtomicBool::new(false);

#[tauri::command]
pub fn subscribe_color_harmony_video_histogram(
    subscription_id: String,
    paths: Vec<String>,
    channel: Channel<Vec<f32>>,
) -> Result<(), String> {
    if paths.is_empty() || paths.len() > 2 {
        return Err("Expected the active video and editor paths".into());
    }
    let mut scope = VIDEO_SCOPE.lock().unwrap_or_else(|e| e.into_inner());
    if scope.subscribers.len() >= VIDEO_SUBSCRIBER_LIMIT {
        return Err("Too many visible Color Harmonizers".into());
    }
    scope.subscribers.push(VideoSubscriber {
        id: subscription_id,
        paths,
        channel,
    });
    scope.last_sample = None;
    VIDEO_SCOPE_VISIBLE.store(true, Ordering::Release);
    Ok(())
}

#[tauri::command]
pub fn unsubscribe_color_harmony_video_histogram(subscription_id: String) {
    let mut scope = VIDEO_SCOPE.lock().unwrap_or_else(|e| e.into_inner());
    scope
        .subscribers
        .retain(|entry| entry.id != subscription_id);
    if scope.subscribers.is_empty() {
        scope.last_sample = None;
        VIDEO_SCOPE_VISIBLE.store(false, Ordering::Release);
    }
}

pub fn publish_video_histogram(path: &str, frame: &AnalyticsFrame) {
    if !VIDEO_SCOPE_VISIBLE.load(Ordering::Acquire) {
        return;
    }
    // Analytics are optional: never wait for a visibility change or retain frames.
    let Ok(mut scope) = VIDEO_SCOPE.try_lock() else {
        return;
    };
    if !scope
        .subscribers
        .iter()
        .any(|entry| entry.paths.iter().any(|p| p == path))
        || scope
            .last_sample
            .as_ref()
            .is_some_and(|(previous, at)| previous == path && at.elapsed() < VIDEO_INTERVAL)
    {
        return;
    }
    let bins = video_color_harmony_histogram(frame);
    scope.last_sample = Some((path.to_owned(), Instant::now()));
    scope.subscribers.retain(|entry| {
        !entry.paths.iter().any(|p| p == path) || entry.channel.send(bins.to_vec()).is_ok()
    });
    if scope.subscribers.is_empty() {
        scope.last_sample = None;
        VIDEO_SCOPE_VISIBLE.store(false, Ordering::Release);
    }
}

fn video_color_harmony_histogram(frame: &AnalyticsFrame) -> [f32; 72] {
    let mut bins = [0.0_f32; 72];
    let pixels = frame.width as usize * frame.height as usize;
    if pixels == 0 {
        return bins;
    }
    let stride = pixels.div_ceil(VIDEO_SAMPLE_LIMIT);
    let decode = frame.space.linear_srgb_decoder();
    let to_working = crate::render::color_space::srgb_to_working();
    for pixel in (0..pixels).step_by(stride) {
        let x = pixel % frame.width as usize;
        let y = pixel / frame.width as usize;
        let offset = y * frame.row_stride + x * 4;
        let rgba = &frame.data[offset..offset + 4];
        if rgba[3] == 0 {
            continue;
        }
        let rgb = decode([rgba[0], rgba[1], rgba[2]]);
        let working = (to_working * glam::Vec3::from_array(rgb)).to_array();
        let [_, a, b] = working_to_oklab(working);
        let chroma = a.hypot(b);
        if chroma > 0.01 {
            let hue = b.atan2(a).to_degrees().rem_euclid(360.0);
            bins[(hue / 5.0) as usize % 72] += chroma;
        }
    }
    let max = bins.iter().copied().fold(0.0_f32, f32::max);
    if max > 0.0 {
        bins.iter_mut().for_each(|bin| *bin = (*bin / max).sqrt());
    }
    bins
}

#[tauri::command]
pub async fn sample_color_harmony_histogram(
    image_path: String,
    state: tauri::State<'_, AppState>,
) -> Result<Vec<f32>, String> {
    let loaded = state
        .original_image
        .lock()
        .unwrap()
        .as_ref()
        .cloned()
        .ok_or("No image loaded")?;
    if loaded.path != image_path {
        return Err("Requested image is not loaded yet".into());
    }
    let preview = state
        .cached_preview_for(PreviewTarget::Editor)
        .lock()
        .unwrap()
        .as_ref()
        .cloned()
        .ok_or("Preview not ready")?;
    if preview.source != Arc::as_ptr(&loaded.image) as usize {
        return Err("Preview for requested image is not ready yet".into());
    }
    let image = preview.preview.image;
    tokio::task::spawn_blocking(move || color_harmony_histogram(&image, loaded.is_raw))
        .await
        .map_err(|error| error.to_string())?
}

fn color_harmony_histogram(image: &DynamicImage, is_raw: bool) -> Result<Vec<f32>, String> {
    let (width, height) = image.dimensions();
    if width == 0 || height == 0 {
        return Err("Empty preview".into());
    }

    let stride = (((width as f64 * height as f64) / 65_000.0).sqrt().ceil() as u32).max(1);
    let mut histogram = vec![0.0_f32; 72];
    for y in (0..height).step_by(stride as usize) {
        for x in (0..width).step_by(stride as usize) {
            let Some(rgb) = read_linear_rgb(image, x, y, is_raw) else {
                continue;
            };
            let [_, a, b2] = working_to_oklab(rgb);
            let chroma = a.hypot(b2);
            if chroma <= 0.01 {
                continue;
            }
            let hue = b2.atan2(a).to_degrees().rem_euclid(360.0);
            let idx = (hue / 5.0) as usize % 72;
            histogram[idx] += chroma;
        }
    }
    let max = histogram.iter().copied().fold(0.0_f32, f32::max);
    if max > 0.0 {
        histogram
            .iter_mut()
            .for_each(|value| *value = (*value / max).sqrt());
    }
    Ok(histogram)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::render::color_space::{srgb_encode, srgb_to_working};
    use glam::Vec3;
    use image::{ImageBuffer, Rgb};

    fn video_frame(width: u32, height: u32, row_stride: usize, data: Vec<u8>) -> AnalyticsFrame {
        AnalyticsFrame {
            data: crate::render::analytics::AnalyticsPixels::Owned(data),
            width,
            height,
            row_stride,
            peak: 1.0,
            space: crate::render::color_space::OutputColorSpace::Srgb,
        }
    }

    #[test]
    fn video_histogram_follows_current_frame_and_respects_row_padding() {
        for (color, expected_bin) in [([255, 0, 0], 5), ([0, 255, 0], 28), ([0, 0, 255], 52)] {
            let frame = video_frame(
                1,
                2,
                8,
                [
                    color.as_slice(),
                    &[255, 0, 255, 0, 255],
                    color.as_slice(),
                    &[255, 0, 255, 0, 255],
                ]
                .concat(),
            );
            let bins = video_color_harmony_histogram(&frame);
            assert_eq!(bins[expected_bin], 1.0);
            assert_eq!(bins.iter().sum::<f32>(), 1.0);
        }
    }

    #[test]
    fn video_histogram_ignores_transparent_and_neutral_pixels() {
        let frame = video_frame(2, 1, 8, vec![255, 0, 0, 0, 128, 128, 128, 255]);
        assert_eq!(video_color_harmony_histogram(&frame), [0.0; 72]);
        assert_eq!(
            video_color_harmony_histogram(&video_frame(0, 0, 0, vec![])),
            [0.0; 72]
        );
    }

    #[test]
    fn video_scope_stops_when_hidden_and_ignores_old_subscription_cleanup() {
        use std::sync::atomic::AtomicUsize;

        let received = Arc::new(AtomicUsize::new(0));
        let channel = |count: Arc<AtomicUsize>| {
            Channel::new(move |_| {
                count.fetch_add(1, Ordering::Relaxed);
                Ok(())
            })
        };
        let frame = video_frame(1, 1, 4, vec![255, 0, 0, 255]);
        subscribe_color_harmony_video_histogram(
            "old-wheel".into(),
            vec!["clip".into()],
            channel(Arc::clone(&received)),
        )
        .unwrap();
        publish_video_histogram("other-clip", &frame);
        assert_eq!(received.load(Ordering::Relaxed), 0);
        publish_video_histogram("clip", &frame);
        publish_video_histogram("clip", &frame);
        assert_eq!(received.load(Ordering::Relaxed), 1);

        subscribe_color_harmony_video_histogram(
            "new-wheel".into(),
            vec!["clip".into()],
            channel(Arc::clone(&received)),
        )
        .unwrap();
        unsubscribe_color_harmony_video_histogram("old-wheel".into());
        publish_video_histogram("clip", &frame);
        assert_eq!(received.load(Ordering::Relaxed), 2);
        unsubscribe_color_harmony_video_histogram("new-wheel".into());
        assert!(!VIDEO_SCOPE_VISIBLE.load(Ordering::Acquire));
        publish_video_histogram("clip", &frame);
        assert_eq!(received.load(Ordering::Relaxed), 2);
        assert!(VIDEO_SCOPE.lock().unwrap().subscribers.is_empty());
    }

    #[test]
    fn histogram_matches_source_hues_in_the_working_space() {
        for (srgb, expected_bin) in [
            ([1.0, 0.0, 0.0], 5),
            ([0.0, 1.0, 0.0], 28),
            ([0.0, 0.0, 1.0], 52),
        ] {
            let working = (srgb_to_working() * Vec3::from_array(srgb)).to_array();
            let linear = DynamicImage::ImageRgb32F(ImageBuffer::from_pixel(1, 1, Rgb(working)));
            let encoded = DynamicImage::ImageRgb32F(ImageBuffer::from_pixel(
                1,
                1,
                Rgb(working.map(srgb_encode)),
            ));
            let linear_bins = color_harmony_histogram(&linear, true).unwrap();
            let encoded_bins = color_harmony_histogram(&encoded, false).unwrap();

            assert_eq!(linear_bins[expected_bin], 1.0);
            assert_eq!(linear_bins.iter().sum::<f32>(), 1.0);
            assert_eq!(linear_bins, encoded_bins);
        }
    }

    #[test]
    fn neutral_working_colors_have_no_dominant_hue() {
        let image = DynamicImage::ImageRgb32F(ImageBuffer::from_pixel(1, 1, Rgb([0.5; 3])));
        assert!(
            color_harmony_histogram(&image, true)
                .unwrap()
                .iter()
                .all(|&bin| bin == 0.0)
        );
    }
}
